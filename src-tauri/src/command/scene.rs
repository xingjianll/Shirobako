use std::collections::BTreeMap;

use crate::domain::{Cut, Scene, SceneId};
use crate::store::{mutate, with_store, AppState, Change, Transaction};

#[tauri::command]
pub fn get_scenes(
    state: tauri::State<AppState>,
) -> Result<BTreeMap<SceneId, Scene>, String> {
    with_store(&state, |store| Ok(store.project.scenes.clone()))
}

#[tauri::command]
pub fn create_scene(
    state: tauri::State<AppState>,
    scene: Scene,
    cuts: Vec<Cut>,
) -> Result<(), String> {
    let order = with_store(&state, |store| {
        if store.project.scenes.contains_key(&scene.id) {
            return Err(format!("scene {} already exists", scene.id));
        }
        for cut in &cuts {
            if store.project.cuts.contains_key(&cut.id) {
                return Err(format!("cut {} already exists", cut.id));
            }
        }
        Ok(store.project.storyboard.clone())
    })?;
    let mut transaction: Transaction = cuts
        .into_iter()
        .map(|cut| Change::Cut {
            id: cut.id.clone(),
            before: None,
            after: Some(cut),
        })
        .collect();
    let mut after = order.clone();
    after.push(scene.id.clone());
    transaction.push(Change::Scene {
        id: scene.id.clone(),
        before: None,
        after: Some(scene),
    });
    transaction.push(Change::Storyboard {
        before: order,
        after,
    });
    mutate(&state, transaction)
}

#[tauri::command]
pub fn update_scene(state: tauri::State<AppState>, scene: Scene) -> Result<(), String> {
    let before = with_store(&state, |store| {
        store
            .project
            .scenes
            .get(&scene.id)
            .cloned()
            .ok_or(format!("scene {} does not exist", scene.id))
    })?;
    mutate(
        &state,
        vec![Change::Scene {
            id: scene.id.clone(),
            before: Some(before),
            after: Some(scene),
        }],
    )
}

#[tauri::command]
pub fn delete_scene(state: tauri::State<AppState>, id: SceneId) -> Result<(), String> {
    let (scene, cuts, order) = with_store(&state, |store| {
        let scene = store
            .project
            .scenes
            .get(&id)
            .cloned()
            .ok_or(format!("scene {id} does not exist"))?;
        let cuts: Vec<Cut> = scene
            .cuts
            .iter()
            .filter_map(|cut_id| store.project.cuts.get(cut_id).cloned())
            .collect();
        Ok((scene, cuts, store.project.storyboard.clone()))
    })?;
    let mut transaction: Transaction = cuts
        .into_iter()
        .map(|cut| Change::Cut {
            id: cut.id.clone(),
            before: Some(cut),
            after: None,
        })
        .collect();
    transaction.push(Change::Scene {
        id: id.clone(),
        before: Some(scene),
        after: None,
    });
    let after: Vec<SceneId> = order.iter().filter(|s| **s != id).cloned().collect();
    transaction.push(Change::Storyboard {
        before: order,
        after,
    });
    mutate(&state, transaction)
}
