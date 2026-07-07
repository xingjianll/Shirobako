use std::fs;

use serde::{Deserialize, Serialize};
use tauri::AppHandle;

use crate::persist;
use crate::store::{flush_now, mutate, with_store, AppState, Change, Store};

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct OpenedProject {
    pub name: String,
    pub dir: String,
}

#[tauri::command]
pub fn get_style(state: tauri::State<AppState>) -> Result<String, String> {
    with_store(&state, |store| Ok(store.project.style.clone()))
}

#[tauri::command]
pub fn update_style(state: tauri::State<AppState>, style: String) -> Result<(), String> {
    let before = with_store(&state, |store| Ok(store.project.style.clone()))?;
    mutate(&state, vec![Change::Style { before, after: style }])
}

#[tauri::command]
pub fn list_projects(app: AppHandle) -> Result<Vec<String>, String> {
    let dir = persist::projects_dir(&app)?;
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

#[tauri::command]
pub fn create_project(app: AppHandle, name: String) -> Result<(), String> {
    persist::valid_name(&name)?;
    let dir = persist::project_dir(&app, &name)?;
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
    persist::valid_name(&name)?;
    let dir = persist::project_dir(&app, &name)?;
    if !dir.exists() {
        return Err(format!("project {name} does not exist"));
    }
    fs::remove_dir_all(&dir).map_err(|e| e.to_string())?;
    let mut guard = state.0.lock().unwrap();
    if guard.as_ref().map(|s| s.name.as_str()) == Some(name.as_str()) {
        *guard = None;
    }
    Ok(())
}

#[tauri::command]
pub fn open_project(
    app: AppHandle,
    state: tauri::State<AppState>,
    name: String,
) -> Result<OpenedProject, String> {
    persist::valid_name(&name)?;
    let dir = persist::project_dir(&app, &name)?;
    fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
    let project = persist::load_project(&dir)?;
    flush_now(&state);
    let mut guard = state.0.lock().unwrap();
    *guard = Some(Store::new(name.clone(), dir.clone(), project));
    Ok(OpenedProject {
        name,
        dir: dir.to_string_lossy().to_string(),
    })
}
