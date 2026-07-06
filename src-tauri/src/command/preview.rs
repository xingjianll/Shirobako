use crate::domain::{EntityId, ResourceId};
use crate::preview::Preview;
use crate::store::{with_store, AppState};

#[tauri::command]
pub fn preview_resource(
    state: tauri::State<AppState>,
    id: ResourceId,
) -> Result<tauri::ipc::Response, String> {
    let bytes = with_store(&state, |store| {
        let resource = store
            .project
            .resources
            .get(&id)
            .ok_or(format!("resource {id} does not exist"))?;
        resource.preview(&store.project, &store.dir)
    })?;
    Ok(tauri::ipc::Response::new(bytes))
}

#[tauri::command]
pub fn preview_entity(
    state: tauri::State<AppState>,
    id: EntityId,
) -> Result<tauri::ipc::Response, String> {
    let bytes = with_store(&state, |store| {
        let entity = store
            .project
            .ontology
            .get(&id)
            .ok_or(format!("entity {id} does not exist"))?;
        entity.preview(&store.project, &store.dir)
    })?;
    Ok(tauri::ipc::Response::new(bytes))
}
