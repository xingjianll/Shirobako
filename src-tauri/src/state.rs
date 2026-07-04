use std::fs;
use std::path::PathBuf;
use std::sync::Mutex;

use serde::de::DeserializeOwned;
use serde::{Deserialize, Serialize};
use tauri::{AppHandle, Manager};

use crate::domain::{Entity, Resource, Scene};

const PROJECT: &str = "default";

#[derive(Debug, Clone, Default, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ProjectState {
    pub storyboard: Vec<Scene>,
    pub ontology: Vec<Entity>,
    pub resources: Vec<Resource>,
}

pub struct AppState(pub Mutex<ProjectState>);

fn project_dir(app: &AppHandle) -> Result<PathBuf, String> {
    let documents = app.path().document_dir().map_err(|e| e.to_string())?;
    Ok(documents.join("shirobako").join("projects").join(PROJECT))
}

fn load_part<T: Default + Serialize + DeserializeOwned>(
    dir: &PathBuf,
    name: &str,
) -> Result<T, String> {
    let path = dir.join(format!("{name}.json"));
    if path.exists() {
        let raw = fs::read_to_string(&path).map_err(|e| e.to_string())?;
        serde_json::from_str(&raw).map_err(|e| e.to_string())
    } else {
        let value = T::default();
        let raw = serde_json::to_string_pretty(&value).map_err(|e| e.to_string())?;
        fs::write(&path, raw).map_err(|e| e.to_string())?;
        Ok(value)
    }
}

fn save_part<T: Serialize>(dir: &PathBuf, name: &str, value: &T) -> Result<(), String> {
    let raw = serde_json::to_string_pretty(value).map_err(|e| e.to_string())?;
    fs::write(dir.join(format!("{name}.json")), raw).map_err(|e| e.to_string())
}

pub fn load_or_init(app: &AppHandle) -> Result<ProjectState, String> {
    let dir = project_dir(app)?;
    fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
    Ok(ProjectState {
        storyboard: load_part(&dir, "storyboard")?,
        ontology: load_part(&dir, "ontology")?,
        resources: load_part(&dir, "resource")?,
    })
}

pub fn save(app: &AppHandle, state: &ProjectState) -> Result<(), String> {
    let dir = project_dir(app)?;
    fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
    save_part(&dir, "storyboard", &state.storyboard)?;
    save_part(&dir, "ontology", &state.ontology)?;
    save_part(&dir, "resource", &state.resources)
}

#[tauri::command]
pub fn load_project(state: tauri::State<AppState>) -> ProjectState {
    state.0.lock().unwrap().clone()
}

#[tauri::command]
pub fn save_project(
    app: AppHandle,
    state: tauri::State<AppState>,
    project: ProjectState,
) -> Result<(), String> {
    *state.0.lock().unwrap() = project.clone();
    save(&app, &project)
}
