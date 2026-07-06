use crate::domain::SceneId;
use crate::store::{mutate, with_store, AppState, Change};

#[tauri::command]
pub fn get_storyboard(state: tauri::State<AppState>) -> Result<Vec<SceneId>, String> {
    with_store(&state, |store| Ok(store.project.storyboard.clone()))
}

#[tauri::command]
pub fn update_storyboard(
    state: tauri::State<AppState>,
    order: Vec<SceneId>,
) -> Result<(), String> {
    let before = with_store(&state, |store| Ok(store.project.storyboard.clone()))?;
    mutate(
        &state,
        vec![Change::Storyboard {
            before,
            after: order,
        }],
    )
}
