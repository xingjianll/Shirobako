use std::sync::Mutex;

use tauri::Manager;

pub mod domain;
pub mod generation;
pub mod state;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .setup(|app| {
            app.manage(state::AppState(Mutex::new(None)));
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            state::list_projects,
            state::create_project,
            state::delete_project,
            state::open_project,
            state::save_project,
            state::upload_resource,
            generation::submit_generation,
            generation::query_generation
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
