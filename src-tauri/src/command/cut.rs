use std::collections::BTreeMap;

use crate::domain::{Cut, CutId, SceneId};
use crate::store::{mutate, with_store, AppState, Change};

#[tauri::command]
pub fn get_cuts(state: tauri::State<AppState>) -> Result<BTreeMap<CutId, Cut>, String> {
    with_store(&state, |store| Ok(store.project.cuts.clone()))
}

#[tauri::command]
pub fn create_cut(
    state: tauri::State<AppState>,
    scene_id: SceneId,
    cut: Cut,
) -> Result<(), String> {
    let scene = with_store(&state, |store| {
        if store.project.cuts.contains_key(&cut.id) {
            return Err(format!("cut {} already exists", cut.id));
        }
        store
            .project
            .scenes
            .get(&scene_id)
            .cloned()
            .ok_or(format!("scene {scene_id} does not exist"))
    })?;
    let mut after = scene.clone();
    after.cuts.push(cut.id.clone());
    mutate(
        &state,
        vec![
            Change::Cut {
                id: cut.id.clone(),
                before: None,
                after: Some(cut),
            },
            Change::Scene {
                id: scene_id,
                before: Some(scene),
                after: Some(after),
            },
        ],
    )
}

#[tauri::command]
pub fn update_cut(state: tauri::State<AppState>, cut: Cut) -> Result<(), String> {
    let before = with_store(&state, |store| {
        store
            .project
            .cuts
            .get(&cut.id)
            .cloned()
            .ok_or(format!("cut {} does not exist", cut.id))
    })?;
    mutate(
        &state,
        vec![Change::Cut {
            id: cut.id.clone(),
            before: Some(before),
            after: Some(cut),
        }],
    )
}

#[tauri::command]
pub fn delete_cut(
    state: tauri::State<AppState>,
    scene_id: SceneId,
    id: CutId,
) -> Result<(), String> {
    let (cut, scene) = with_store(&state, |store| {
        let cut = store
            .project
            .cuts
            .get(&id)
            .cloned()
            .ok_or(format!("cut {id} does not exist"))?;
        let scene = store
            .project
            .scenes
            .get(&scene_id)
            .cloned()
            .ok_or(format!("scene {scene_id} does not exist"))?;
        Ok((cut, scene))
    })?;
    let mut after = scene.clone();
    after.cuts.retain(|cut_id| *cut_id != id);
    mutate(
        &state,
        vec![
            Change::Cut {
                id,
                before: Some(cut),
                after: None,
            },
            Change::Scene {
                id: scene_id,
                before: Some(scene),
                after: Some(after),
            },
        ],
    )
}
