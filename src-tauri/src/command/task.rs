use std::collections::BTreeMap;

use crate::domain::{Task, TaskId};
use crate::store::{mark, schedule_flush, with_store, AppState, Dirty};

#[tauri::command]
pub fn get_tasks(state: tauri::State<AppState>) -> Result<BTreeMap<TaskId, Task>, String> {
    with_store(&state, |store| Ok(store.project.tasks.clone()))
}

#[tauri::command]
pub fn create_task(state: tauri::State<AppState>, task: Task) -> Result<(), String> {
    with_store(&state, |store| {
        let id = task.id.clone();
        store.project.tasks.insert(id.clone(), task);
        mark(store, Dirty::Task(id));
        Ok(())
    })?;
    schedule_flush(&state);
    Ok(())
}

#[tauri::command]
pub fn update_task(state: tauri::State<AppState>, task: Task) -> Result<(), String> {
    with_store(&state, |store| {
        let id = task.id.clone();
        if !store.project.tasks.contains_key(&id) {
            return Err(format!("task {id} does not exist"));
        }
        store.project.tasks.insert(id.clone(), task);
        mark(store, Dirty::Task(id));
        Ok(())
    })?;
    schedule_flush(&state);
    Ok(())
}
