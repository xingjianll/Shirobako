use std::collections::BTreeMap;
use std::fs;
use std::time::{SystemTime, UNIX_EPOCH};

use crate::domain::{Resource, ResourceId};
use crate::store::{mutate, with_store, AppState, Change};

#[tauri::command]
pub fn get_resources(
    state: tauri::State<AppState>,
) -> Result<BTreeMap<ResourceId, Resource>, String> {
    with_store(&state, |store| Ok(store.project.resources.clone()))
}

#[tauri::command]
pub fn upload_resource(
    state: tauri::State<AppState>,
    file_name: String,
    bytes: Vec<u8>,
) -> Result<Resource, String> {
    let resource = with_store(&state, |store| {
        let resources = store.dir.join("resources");
        fs::create_dir_all(&resources).map_err(|e| e.to_string())?;
        let stamp = SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .map_err(|e| e.to_string())?
            .as_millis();
        let id = format!("r{stamp}");
        let safe_name: String = file_name
            .chars()
            .map(|c| {
                if c.is_ascii_alphanumeric() || c == '.' || c == '-' {
                    c
                } else {
                    '_'
                }
            })
            .collect();
        let relative = format!("resources/{id}-{safe_name}");
        fs::write(store.dir.join(&relative), bytes).map_err(|e| e.to_string())?;
        Ok(Resource {
            id,
            path: relative,
            caption: String::new(),
        })
    })?;
    mutate(
        &state,
        vec![Change::Resource {
            id: resource.id.clone(),
            before: None,
            after: Some(resource.clone()),
        }],
    )?;
    Ok(resource)
}

#[tauri::command]
pub fn update_resource(state: tauri::State<AppState>, resource: Resource) -> Result<(), String> {
    let before = with_store(&state, |store| {
        store
            .project
            .resources
            .get(&resource.id)
            .cloned()
            .ok_or(format!("resource {} does not exist", resource.id))
    })?;
    mutate(
        &state,
        vec![Change::Resource {
            id: resource.id.clone(),
            before: Some(before),
            after: Some(resource),
        }],
    )
}

#[tauri::command]
pub fn delete_resource(state: tauri::State<AppState>, id: ResourceId) -> Result<(), String> {
    let before = with_store(&state, |store| {
        store
            .project
            .resources
            .get(&id)
            .cloned()
            .ok_or(format!("resource {id} does not exist"))
    })?;
    mutate(
        &state,
        vec![Change::Resource {
            id,
            before: Some(before),
            after: None,
        }],
    )
}

#[tauri::command]
pub fn read_resource(
    state: tauri::State<AppState>,
    id: ResourceId,
) -> Result<tauri::ipc::Response, String> {
    let path = with_store(&state, |store| {
        let resource = store
            .project
            .resources
            .get(&id)
            .ok_or(format!("resource {id} does not exist"))?;
        Ok(store.dir.join(&resource.path))
    })?;
    let bytes = fs::read(&path).map_err(|e| e.to_string())?;
    Ok(tauri::ipc::Response::new(bytes))
}
