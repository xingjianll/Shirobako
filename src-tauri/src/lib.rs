use std::sync::Mutex;

use tauri::Manager;

pub mod domain;
pub mod state;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .setup(|app| {
            let project = state::load_or_init(app.handle())?;
            app.manage(state::AppState(Mutex::new(project)));
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            state::load_project,
            state::save_project
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
