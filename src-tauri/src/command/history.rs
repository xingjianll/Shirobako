use crate::store::{
    redo_transaction, schedule_flush, undo_transaction, with_store, AppState,
};

#[tauri::command]
pub fn undo(state: tauri::State<AppState>) -> Result<bool, String> {
    let applied = with_store(&state, |store| Ok(undo_transaction(store)))?;
    if applied {
        schedule_flush(&state);
    }
    Ok(applied)
}

#[tauri::command]
pub fn redo(state: tauri::State<AppState>) -> Result<bool, String> {
    let applied = with_store(&state, |store| Ok(redo_transaction(store)))?;
    if applied {
        schedule_flush(&state);
    }
    Ok(applied)
}
