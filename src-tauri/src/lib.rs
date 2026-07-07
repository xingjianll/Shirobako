use std::sync::{Arc, Mutex};

use tauri::Manager;

pub mod command;
pub mod domain;
pub mod generation;
pub mod pack;
pub mod persist;
pub mod poller;
pub mod preview;
pub mod store;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let _ = dotenvy::from_path(concat!(env!("CARGO_MANIFEST_DIR"), "/.env"));
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .setup(|app| {
            let state = Arc::new(Mutex::new(None));
            app.manage(store::AppState(state.clone()));
            poller::spawn(state);
            Ok(())
        })
        .on_window_event(|window, event| {
            if let tauri::WindowEvent::CloseRequested { .. } = event {
                let app_state = window.state::<store::AppState>();
                store::flush_now(&app_state);
            }
        })
        .invoke_handler(tauri::generate_handler![
            command::project::list_projects,
            command::project::create_project,
            command::project::delete_project,
            command::project::open_project,
            command::project::get_style,
            command::project::update_style,
            command::entity::get_ontology,
            command::entity::create_entity,
            command::entity::update_entity,
            command::entity::delete_entity,
            command::resource::get_resources,
            command::resource::upload_resource,
            command::resource::update_resource,
            command::resource::delete_resource,
            command::resource::read_resource,
            command::preview::preview_resource,
            command::preview::preview_entity,
            command::scene::get_scenes,
            command::scene::create_scene,
            command::scene::update_scene,
            command::scene::delete_scene,
            command::cut::get_cuts,
            command::cut::create_cut,
            command::cut::update_cut,
            command::cut::delete_cut,
            command::storyboard::get_storyboard,
            command::storyboard::update_storyboard,
            command::task::get_tasks,
            command::task::create_task,
            command::task::update_task,
            command::history::undo,
            command::history::redo,
            generation::submit_generation,
            generation::query_generation
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
