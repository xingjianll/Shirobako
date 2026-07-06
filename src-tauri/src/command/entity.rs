use std::collections::BTreeMap;

use crate::domain::{Entity, EntityId};
use crate::store::{mutate, with_store, AppState, Change};

#[tauri::command]
pub fn get_ontology(
    state: tauri::State<AppState>,
) -> Result<BTreeMap<EntityId, Entity>, String> {
    with_store(&state, |store| Ok(store.project.ontology.clone()))
}

#[tauri::command]
pub fn create_entity(state: tauri::State<AppState>, entity: Entity) -> Result<(), String> {
    let id = entity.id().to_string();
    with_store(&state, |store| {
        if store.project.ontology.contains_key(&id) {
            return Err(format!("entity {id} already exists"));
        }
        Ok(())
    })?;
    mutate(
        &state,
        vec![Change::Entity {
            id,
            before: None,
            after: Some(entity),
        }],
    )
}

#[tauri::command]
pub fn update_entity(state: tauri::State<AppState>, entity: Entity) -> Result<(), String> {
    let id = entity.id().to_string();
    let before = with_store(&state, |store| {
        store
            .project
            .ontology
            .get(&id)
            .cloned()
            .ok_or(format!("entity {id} does not exist"))
    })?;
    mutate(
        &state,
        vec![Change::Entity {
            id,
            before: Some(before),
            after: Some(entity),
        }],
    )
}

#[tauri::command]
pub fn delete_entity(state: tauri::State<AppState>, id: EntityId) -> Result<(), String> {
    let before = with_store(&state, |store| {
        store
            .project
            .ontology
            .get(&id)
            .cloned()
            .ok_or(format!("entity {id} does not exist"))
    })?;
    mutate(
        &state,
        vec![Change::Entity {
            id,
            before: Some(before),
            after: None,
        }],
    )
}
