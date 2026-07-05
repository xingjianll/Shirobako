use std::sync::{Arc, Mutex};

use tauri::Manager;

pub mod domain;
pub mod generation;
pub mod state;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .setup(|app| {
            app.manage(state::AppState(Arc::new(Mutex::new(None))));
            Ok(())
        })
        .on_window_event(|window, event| {
            if let tauri::WindowEvent::CloseRequested { .. } = event {
                let app_state = window.state::<state::AppState>();
                state::flush_now(&app_state);
            }
        })
        .invoke_handler(tauri::generate_handler![
            state::list_projects,
            state::create_project,
            state::delete_project,
            state::open_project,
            state::get_ontology,
            state::get_resources,
            state::get_scenes,
            state::get_cuts,
            state::get_storyboard,
            state::get_tasks,
            state::create_entity,
            state::update_entity,
            state::delete_entity,
            state::upload_resource,
            state::update_resource,
            state::delete_resource,
            state::create_scene,
            state::update_scene,
            state::delete_scene,
            state::update_storyboard,
            state::create_cut,
            state::update_cut,
            state::delete_cut,
            state::create_task,
            state::update_task,
            state::undo,
            state::redo,
            generation::submit_generation,
            generation::query_generation
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
