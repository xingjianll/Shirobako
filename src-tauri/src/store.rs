use std::collections::HashSet;
use std::path::PathBuf;
use std::sync::{Arc, Mutex};
use std::time::Instant;

use crate::domain::{Cut, CutId, Entity, EntityId, Project, Resource, ResourceId, Scene, SceneId};
use crate::persist;

const DEBOUNCE_MS: u64 = 700;
const MAX_DELAY_MS: u64 = 3000;
const HISTORY_CAP: usize = 100;

#[derive(Debug, Clone)]
pub enum Change {
    Entity {
        id: EntityId,
        before: Option<Entity>,
        after: Option<Entity>,
    },
    Resource {
        id: ResourceId,
        before: Option<Resource>,
        after: Option<Resource>,
    },
    Scene {
        id: SceneId,
        before: Option<Scene>,
        after: Option<Scene>,
    },
    Cut {
        id: CutId,
        before: Option<Cut>,
        after: Option<Cut>,
    },
    Storyboard {
        before: Vec<SceneId>,
        after: Vec<SceneId>,
    },
    Style {
        before: String,
        after: String,
    },
}

pub type Transaction = Vec<Change>;

#[derive(Debug, Clone, PartialEq, Eq, Hash)]
pub enum Dirty {
    Entity(EntityId),
    Resource(ResourceId),
    Scene(SceneId),
    Cut(CutId),
    Task(String),
    Storyboard,
    Style,
}

pub struct Store {
    pub name: String,
    pub dir: PathBuf,
    pub project: Project,
    pub undo: Vec<Transaction>,
    pub redo: Vec<Transaction>,
    pub dirty: HashSet<Dirty>,
    pub generation: u64,
    pub first_dirty: Option<Instant>,
}

impl Store {
    pub fn new(name: String, dir: PathBuf, project: Project) -> Self {
        Store {
            name,
            dir,
            project,
            undo: Vec::new(),
            redo: Vec::new(),
            dirty: HashSet::new(),
            generation: 0,
            first_dirty: None,
        }
    }
}

pub struct AppState(pub Arc<Mutex<Option<Store>>>);

pub fn with_store<T>(
    state: &tauri::State<AppState>,
    f: impl FnOnce(&mut Store) -> Result<T, String>,
) -> Result<T, String> {
    let mut guard = state.0.lock().unwrap();
    let store = guard.as_mut().ok_or("no project open")?;
    f(store)
}

pub fn mark(store: &mut Store, dirty: Dirty) {
    store.dirty.insert(dirty);
    store.generation += 1;
    if store.first_dirty.is_none() {
        store.first_dirty = Some(Instant::now());
    }
}

fn dirty_for(change: &Change) -> Dirty {
    match change {
        Change::Entity { id, .. } => Dirty::Entity(id.clone()),
        Change::Resource { id, .. } => Dirty::Resource(id.clone()),
        Change::Scene { id, .. } => Dirty::Scene(id.clone()),
        Change::Cut { id, .. } => Dirty::Cut(id.clone()),
        Change::Storyboard { .. } => Dirty::Storyboard,
        Change::Style { .. } => Dirty::Style,
    }
}

fn pick<T: Clone>(backwards: bool, before: &Option<T>, after: &Option<T>) -> Option<T> {
    if backwards {
        before.clone()
    } else {
        after.clone()
    }
}

fn apply(project: &mut Project, change: &Change, backwards: bool) {
    match change {
        Change::Entity { id, before, after } => {
            match pick(backwards, before, after) {
                Some(entity) => project.ontology.insert(id.clone(), entity),
                None => project.ontology.remove(id),
            };
        }
        Change::Resource { id, before, after } => {
            match pick(backwards, before, after) {
                Some(resource) => project.resources.insert(id.clone(), resource),
                None => project.resources.remove(id),
            };
        }
        Change::Scene { id, before, after } => {
            match pick(backwards, before, after) {
                Some(scene) => project.scenes.insert(id.clone(), scene),
                None => project.scenes.remove(id),
            };
        }
        Change::Cut { id, before, after } => {
            match pick(backwards, before, after) {
                Some(cut) => project.cuts.insert(id.clone(), cut),
                None => project.cuts.remove(id),
            };
        }
        Change::Storyboard { before, after } => {
            project.storyboard = if backwards {
                before.clone()
            } else {
                after.clone()
            };
        }
        Change::Style { before, after } => {
            project.style = if backwards {
                before.clone()
            } else {
                after.clone()
            };
        }
    }
}

fn apply_transaction(project: &mut Project, transaction: &Transaction, backwards: bool) {
    if backwards {
        for change in transaction.iter().rev() {
            apply(project, change, true);
        }
    } else {
        for change in transaction {
            apply(project, change, false);
        }
    }
}

pub fn mutate(state: &tauri::State<AppState>, transaction: Transaction) -> Result<(), String> {
    if transaction.is_empty() {
        return Ok(());
    }
    with_store(state, |store| {
        apply_transaction(&mut store.project, &transaction, false);
        for change in &transaction {
            mark(store, dirty_for(change));
        }
        store.undo.push(transaction);
        if store.undo.len() > HISTORY_CAP {
            store.undo.remove(0);
        }
        store.redo.clear();
        Ok(())
    })?;
    schedule_flush(state);
    Ok(())
}

pub fn undo_transaction(store: &mut Store) -> bool {
    let Some(transaction) = store.undo.pop() else {
        return false;
    };
    apply_transaction(&mut store.project, &transaction, true);
    for change in &transaction {
        mark(store, dirty_for(change));
    }
    store.redo.push(transaction);
    true
}

pub fn redo_transaction(store: &mut Store) -> bool {
    let Some(transaction) = store.redo.pop() else {
        return false;
    };
    apply_transaction(&mut store.project, &transaction, false);
    for change in &transaction {
        mark(store, dirty_for(change));
    }
    store.undo.push(transaction);
    true
}

fn flush_store(store: &mut Store) -> Result<(), String> {
    let dirty: Vec<Dirty> = store.dirty.drain().collect();
    let dir = store.dir.clone();
    for entry in dirty {
        match entry {
            Dirty::Entity(id) => persist::write_or_remove(
                &persist::entity_path(&dir, &id),
                store.project.ontology.get(&id),
            )?,
            Dirty::Resource(id) => persist::write_or_remove(
                &persist::resource_path(&dir, &id),
                store.project.resources.get(&id),
            )?,
            Dirty::Scene(id) => persist::write_or_remove(
                &persist::scene_path(&dir, &id),
                store.project.scenes.get(&id),
            )?,
            Dirty::Cut(id) => persist::write_or_remove(
                &persist::cut_path(&dir, &id),
                store.project.cuts.get(&id),
            )?,
            Dirty::Task(id) => persist::write_or_remove(
                &persist::task_path(&dir, &id),
                store.project.tasks.get(&id),
            )?,
            Dirty::Storyboard => persist::write_json(
                &persist::storyboard_path(&dir),
                &store.project.storyboard,
            )?,
            Dirty::Style => {
                persist::write_json(&persist::style_path(&dir), &store.project.style)?
            }
        }
    }
    store.first_dirty = None;
    Ok(())
}

pub fn schedule_flush(state: &tauri::State<AppState>) {
    let arc = state.0.clone();
    let generation = {
        let guard = arc.lock().unwrap();
        match guard.as_ref() {
            Some(store) => store.generation,
            None => return,
        }
    };
    tauri::async_runtime::spawn(async move {
        tokio::time::sleep(std::time::Duration::from_millis(DEBOUNCE_MS)).await;
        let mut guard = arc.lock().unwrap();
        if let Some(store) = guard.as_mut() {
            if store.dirty.is_empty() {
                return;
            }
            let quiet = store.generation == generation;
            let overdue = store
                .first_dirty
                .map(|t| t.elapsed().as_millis() as u64 >= MAX_DELAY_MS)
                .unwrap_or(false);
            if quiet || overdue {
                let _ = flush_store(store);
            }
        }
    });
}

pub fn flush_now(state: &AppState) {
    let mut guard = state.0.lock().unwrap();
    if let Some(store) = guard.as_mut() {
        if !store.dirty.is_empty() {
            let _ = flush_store(store);
        }
    }
}
