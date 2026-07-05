use std::fs;
use std::path::PathBuf;
use std::sync::Mutex;
use std::time::{SystemTime, UNIX_EPOCH};

use serde::de::DeserializeOwned;
use serde::{Deserialize, Serialize};
use tauri::{AppHandle, Manager};

use crate::domain::{Project, Resource};

pub struct AppState(pub Mutex<Option<String>>);

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct OpenedProject {
    pub name: String,
    pub dir: String,
    pub project: Project,
}

fn projects_dir(app: &AppHandle) -> Result<PathBuf, String> {
    let documents = app.path().document_dir().map_err(|e| e.to_string())?;
    Ok(documents.join("shirobako").join("projects"))
}

fn project_dir(app: &AppHandle, name: &str) -> Result<PathBuf, String> {
    Ok(projects_dir(app)?.join(name))
}

fn current_dir(app: &AppHandle, state: &tauri::State<AppState>) -> Result<PathBuf, String> {
    let current = state.0.lock().unwrap().clone();
    let name = current.ok_or("no project open")?;
    project_dir(app, &name)
}

fn write_default<T: Default + Serialize>(path: &PathBuf) -> Result<T, String> {
    let value = T::default();
    let raw = serde_json::to_string_pretty(&value).map_err(|e| e.to_string())?;
    fs::write(path, raw).map_err(|e| e.to_string())?;
    Ok(value)
}

fn load_part<T: Default + Serialize + DeserializeOwned>(
    dir: &PathBuf,
    name: &str,
) -> Result<T, String> {
    let path = dir.join(format!("{name}.json"));
    if !path.exists() {
        return write_default(&path);
    }
    let raw = fs::read_to_string(&path).map_err(|e| e.to_string())?;
    match serde_json::from_str(&raw) {
        Ok(value) => Ok(value),
        Err(_) => {
            let backup = dir.join(format!("{name}.json.bak"));
            fs::rename(&path, &backup).map_err(|e| e.to_string())?;
            write_default(&path)
        }
    }
}

fn save_part<T: Serialize>(dir: &PathBuf, name: &str, value: &T) -> Result<(), String> {
    let raw = serde_json::to_string_pretty(value).map_err(|e| e.to_string())?;
    fs::write(dir.join(format!("{name}.json")), raw).map_err(|e| e.to_string())
}

fn save_all(dir: &PathBuf, project: &Project) -> Result<(), String> {
    save_part(dir, "storyboard", &project.storyboard)?;
    save_part(dir, "ontology", &project.ontology)?;
    save_part(dir, "resource", &project.resources)?;
    save_part(dir, "task", &project.tasks)
}

#[tauri::command]
pub fn list_projects(app: AppHandle) -> Result<Vec<String>, String> {
    let dir = projects_dir(&app)?;
    fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
    let mut names: Vec<String> = fs::read_dir(&dir)
        .map_err(|e| e.to_string())?
        .filter_map(|entry| entry.ok())
        .filter(|entry| entry.path().is_dir())
        .filter_map(|entry| entry.file_name().into_string().ok())
        .collect();
    if names.is_empty() {
        fs::create_dir_all(dir.join("default")).map_err(|e| e.to_string())?;
        names.push("default".to_string());
    }
    names.sort();
    Ok(names)
}

fn valid_name(name: &str) -> Result<(), String> {
    if name.is_empty()
        || !name
            .chars()
            .all(|c| c.is_ascii_alphanumeric() || c == '-' || c == '_')
    {
        return Err("project names may only contain letters, digits, - and _".to_string());
    }
    Ok(())
}

#[tauri::command]
pub fn create_project(app: AppHandle, name: String) -> Result<(), String> {
    valid_name(&name)?;
    let dir = project_dir(&app, &name)?;
    if dir.exists() {
        return Err(format!("project {name} already exists"));
    }
    fs::create_dir_all(&dir).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn delete_project(
    app: AppHandle,
    state: tauri::State<AppState>,
    name: String,
) -> Result<(), String> {
    valid_name(&name)?;
    let dir = project_dir(&app, &name)?;
    if !dir.exists() {
        return Err(format!("project {name} does not exist"));
    }
    fs::remove_dir_all(&dir).map_err(|e| e.to_string())?;
    let mut current = state.0.lock().unwrap();
    if current.as_deref() == Some(name.as_str()) {
        *current = None;
    }
    Ok(())
}

#[tauri::command]
pub fn open_project(
    app: AppHandle,
    state: tauri::State<AppState>,
    name: String,
) -> Result<OpenedProject, String> {
    let dir = project_dir(&app, &name)?;
    fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
    let project = Project {
        storyboard: load_part(&dir, "storyboard")?,
        ontology: load_part(&dir, "ontology")?,
        resources: load_part(&dir, "resource")?,
        tasks: load_part(&dir, "task")?,
    };
    *state.0.lock().unwrap() = Some(name.clone());
    Ok(OpenedProject {
        name,
        dir: dir.to_string_lossy().to_string(),
        project,
    })
}

#[tauri::command]
pub fn save_project(
    app: AppHandle,
    state: tauri::State<AppState>,
    project: Project,
) -> Result<(), String> {
    let dir = current_dir(&app, &state)?;
    fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
    save_all(&dir, &project)
}

#[tauri::command]
pub fn upload_resource(
    app: AppHandle,
    state: tauri::State<AppState>,
    file_name: String,
    bytes: Vec<u8>,
) -> Result<Resource, String> {
    let dir = current_dir(&app, &state)?;
    let resources = dir.join("resources");
    fs::create_dir_all(&resources).map_err(|e| e.to_string())?;
    let stamp = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map_err(|e| e.to_string())?
        .as_millis();
    let id = format!("r{stamp}");
    let safe_name: String = file_name
        .chars()
        .map(|c| if c.is_alphanumeric() || c == '.' || c == '-' { c } else { '_' })
        .collect();
    let relative = format!("resources/{id}-{safe_name}");
    fs::write(dir.join(&relative), bytes).map_err(|e| e.to_string())?;
    Ok(Resource {
        id,
        path: relative,
        caption: String::new(),
    })
}
