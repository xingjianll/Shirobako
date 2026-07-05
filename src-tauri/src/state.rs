use std::collections::HashSet;
use std::fs;
use std::path::{Path, PathBuf};
use std::sync::{Arc, Mutex};
use std::time::{Instant, SystemTime, UNIX_EPOCH};

use serde::de::DeserializeOwned;
use serde::{Deserialize, Serialize};
use tauri::{AppHandle, Manager};

use crate::domain::{Cut, Entity, EntityId, Project, Resource, ResourceId, Scene, Task};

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
        index: usize,
        before: Option<Scene>,
        after: Option<Scene>,
    },
    Cut {
        scene: usize,
        index: usize,
        before: Option<Cut>,
        after: Option<Cut>,
    },
}

#[derive(Debug, Clone, PartialEq, Eq, Hash)]
pub enum Dirty {
    Entity(EntityId),
    Resource(ResourceId),
    Task(String),
    Cut(usize, usize),
    Board,
}

pub struct Store {
    pub name: String,
    pub dir: PathBuf,
    pub project: Project,
    pub undo: Vec<Change>,
    pub redo: Vec<Change>,
    pub dirty: HashSet<Dirty>,
    pub generation: u64,
    pub first_dirty: Option<Instant>,
}

pub struct AppState(pub Arc<Mutex<Option<Store>>>);

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct OpenedProject {
    pub name: String,
    pub dir: String,
}

fn projects_dir(app: &AppHandle) -> Result<PathBuf, String> {
    let documents = app.path().document_dir().map_err(|e| e.to_string())?;
    Ok(documents.join("shirobako").join("projects"))
}

fn project_dir(app: &AppHandle, name: &str) -> Result<PathBuf, String> {
    Ok(projects_dir(app)?.join(name))
}

fn valid_name(name: &str) -> Result<(), String> {
    if name.is_empty()
        || !name
            .chars()
            .all(|c| c.is_ascii_alphanumeric() || c == '-' || c == '_')
    {
        return Err("project names may only contain letters, digits, - and _".to_string());
    }
    Ok(())
}

fn read_json<T: DeserializeOwned>(path: &Path) -> Result<T, String> {
    let raw = fs::read_to_string(path).map_err(|e| e.to_string())?;
    serde_json::from_str(&raw).map_err(|e| format!("{}: {e}", path.display()))
}

fn write_json<T: Serialize>(path: &Path, value: &T) -> Result<(), String> {
    if let Some(parent) = path.parent() {
        fs::create_dir_all(parent).map_err(|e| e.to_string())?;
    }
    let raw = serde_json::to_string_pretty(value).map_err(|e| e.to_string())?;
    fs::write(path, raw).map_err(|e| e.to_string())
}

fn scene_dir(dir: &Path, index: usize) -> PathBuf {
    dir.join("storyboard").join(format!("{index:04}"))
}

fn scene_meta(scene: &Scene) -> Scene {
    let mut meta = scene.clone();
    meta.cuts = Vec::new();
    meta
}

fn write_scene_tree(dir: &Path, index: usize, scene: &Scene) -> Result<(), String> {
    let sdir = scene_dir(dir, index);
    write_json(&sdir.join("scene.json"), &scene_meta(scene))?;
    for (j, cut) in scene.cuts.iter().enumerate() {
        write_json(&sdir.join(format!("cut-{j:04}.json")), cut)?;
    }
    Ok(())
}

fn write_board(dir: &Path, storyboard: &[Scene]) -> Result<(), String> {
    let board = dir.join("storyboard");
    if board.exists() {
        fs::remove_dir_all(&board).map_err(|e| e.to_string())?;
    }
    fs::create_dir_all(&board).map_err(|e| e.to_string())?;
    for (i, scene) in storyboard.iter().enumerate() {
        write_scene_tree(dir, i, scene)?;
    }
    Ok(())
}

fn sorted_entries(dir: &Path) -> Result<Vec<PathBuf>, String> {
    if !dir.exists() {
        return Ok(Vec::new());
    }
    let mut entries: Vec<PathBuf> = fs::read_dir(dir)
        .map_err(|e| e.to_string())?
        .filter_map(|entry| entry.ok())
        .map(|entry| entry.path())
        .collect();
    entries.sort();
    Ok(entries)
}

fn load_project_fs(dir: &Path) -> Result<Project, String> {
    let mut project = Project::default();

    for path in sorted_entries(&dir.join("ontology"))? {
        if path.extension().and_then(|e| e.to_str()) == Some("json") {
            let entity: Entity = read_json(&path)?;
            project.ontology.insert(entity_id(&entity).to_string(), entity);
        }
    }

    for path in sorted_entries(&dir.join("resources"))? {
        let name = path.file_name().and_then(|n| n.to_str()).unwrap_or("");
        if name.ends_with(".meta.json") {
            let resource: Resource = read_json(&path)?;
            project.resources.insert(resource.id.clone(), resource);
        }
    }

    for path in sorted_entries(&dir.join("tasks"))? {
        if path.extension().and_then(|e| e.to_str()) == Some("json") {
            let task: Task = read_json(&path)?;
            project.tasks.insert(task.id.clone(), task);
        }
    }

    for sdir in sorted_entries(&dir.join("storyboard"))? {
        if !sdir.is_dir() {
            continue;
        }
        let meta = sdir.join("scene.json");
        if !meta.exists() {
            continue;
        }
        let mut scene: Scene = read_json(&meta)?;
        scene.cuts = Vec::new();
        for cut_path in sorted_entries(&sdir)? {
            let name = cut_path.file_name().and_then(|n| n.to_str()).unwrap_or("");
            if name.starts_with("cut-") && name.ends_with(".json") {
                scene.cuts.push(read_json(&cut_path)?);
            }
        }
        project.storyboard.push(scene);
    }

    Ok(project)
}

fn entity_id(entity: &Entity) -> &str {
    match entity {
        Entity::Location { id, .. } => id,
        Entity::Character { id, .. } => id,
        Entity::Prop { id, .. } => id,
    }
}

fn migrate_legacy(dir: &Path) -> Result<Option<Project>, String> {
    let legacy = dir.join("ontology.json");
    if dir.join("ontology").exists() || !legacy.exists() {
        return Ok(None);
    }
    let mut project = Project::default();
    project.ontology = read_json(&dir.join("ontology.json")).unwrap_or_default();
    project.resources = read_json(&dir.join("resource.json")).unwrap_or_default();
    project.storyboard = read_json(&dir.join("storyboard.json")).unwrap_or_default();
    project.tasks = read_json(&dir.join("task.json")).unwrap_or_default();
    for name in ["ontology", "resource", "storyboard", "task"] {
        let path = dir.join(format!("{name}.json"));
        if path.exists() {
            let _ = fs::rename(&path, dir.join(format!("{name}.json.bak")));
        }
    }
    Ok(Some(project))
}

fn persist_all(dir: &Path, project: &Project) -> Result<(), String> {
    for (id, entity) in &project.ontology {
        write_json(&dir.join("ontology").join(format!("{id}.json")), entity)?;
    }
    for (id, resource) in &project.resources {
        write_json(
            &dir.join("resources").join(format!("{id}.meta.json")),
            resource,
        )?;
    }
    for (id, task) in &project.tasks {
        write_json(&dir.join("tasks").join(format!("{id}.json")), task)?;
    }
    write_board(dir, &project.storyboard)
}

fn flush_store(store: &mut Store) -> Result<(), String> {
    let dirty: Vec<Dirty> = store.dirty.drain().collect();
    let dir = store.dir.clone();
    let board_dirty = dirty.iter().any(|d| matches!(d, Dirty::Board));
    if board_dirty {
        write_board(&dir, &store.project.storyboard)?;
    }
    for entry in dirty {
        match entry {
            Dirty::Entity(id) => {
                let path = dir.join("ontology").join(format!("{id}.json"));
                match store.project.ontology.get(&id) {
                    Some(entity) => write_json(&path, entity)?,
                    None => {
                        let _ = fs::remove_file(&path);
                    }
                }
            }
            Dirty::Resource(id) => {
                let path = dir.join("resources").join(format!("{id}.meta.json"));
                match store.project.resources.get(&id) {
                    Some(resource) => write_json(&path, resource)?,
                    None => {
                        let _ = fs::remove_file(&path);
                    }
                }
            }
            Dirty::Task(id) => {
                let path = dir.join("tasks").join(format!("{id}.json"));
                match store.project.tasks.get(&id) {
                    Some(task) => write_json(&path, task)?,
                    None => {
                        let _ = fs::remove_file(&path);
                    }
                }
            }
            Dirty::Cut(scene, index) if !board_dirty => {
                if let Some(cut) = store
                    .project
                    .storyboard
                    .get(scene)
                    .and_then(|s| s.cuts.get(index))
                {
                    write_json(
                        &scene_dir(&dir, scene).join(format!("cut-{index:04}.json")),
                        cut,
                    )?;
                }
            }
            _ => {}
        }
    }
    store.first_dirty = None;
    Ok(())
}

fn schedule_flush(state: &tauri::State<AppState>) {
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

fn with_store<T>(
    state: &tauri::State<AppState>,
    f: impl FnOnce(&mut Store) -> Result<T, String>,
) -> Result<T, String> {
    let mut guard = state.0.lock().unwrap();
    let store = guard.as_mut().ok_or("no project open")?;
    f(store)
}

fn mark(store: &mut Store, dirty: Dirty) {
    store.dirty.insert(dirty);
    store.generation += 1;
    if store.first_dirty.is_none() {
        store.first_dirty = Some(Instant::now());
    }
}

fn push_change(store: &mut Store, change: Change) {
    store.undo.push(change);
    if store.undo.len() > HISTORY_CAP {
        store.undo.remove(0);
    }
    store.redo.clear();
}

fn dirty_for(change: &Change) -> Dirty {
    match change {
        Change::Entity { id, .. } => Dirty::Entity(id.clone()),
        Change::Resource { id, .. } => Dirty::Resource(id.clone()),
        Change::Scene { .. } => Dirty::Board,
        Change::Cut {
            scene,
            index,
            before,
            after,
        } => {
            if before.is_some() && after.is_some() {
                Dirty::Cut(*scene, *index)
            } else {
                Dirty::Board
            }
        }
    }
}

fn pick<T: Clone>(backwards: bool, before: &Option<T>, after: &Option<T>) -> Option<T> {
    if backwards {
        before.clone()
    } else {
        after.clone()
    }
}

fn apply(project: &mut Project, change: &Change, backwards: bool) -> Result<(), String> {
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
        Change::Scene {
            index,
            before,
            after,
        } => {
            let value = pick(backwards, before, after);
            let had = if backwards {
                after.is_some()
            } else {
                before.is_some()
            };
            match (had, value) {
                (true, Some(scene)) => {
                    let slot = project
                        .storyboard
                        .get_mut(*index)
                        .ok_or("scene index out of range")?;
                    *slot = scene;
                }
                (true, None) => {
                    if *index < project.storyboard.len() {
                        project.storyboard.remove(*index);
                    }
                }
                (false, Some(scene)) => {
                    let at = (*index).min(project.storyboard.len());
                    project.storyboard.insert(at, scene);
                }
                (false, None) => {}
            }
        }
        Change::Cut {
            scene,
            index,
            before,
            after,
        } => {
            let cuts = &mut project
                .storyboard
                .get_mut(*scene)
                .ok_or("scene index out of range")?
                .cuts;
            let value = pick(backwards, before, after);
            let had = if backwards {
                after.is_some()
            } else {
                before.is_some()
            };
            match (had, value) {
                (true, Some(cut)) => {
                    let slot = cuts.get_mut(*index).ok_or("cut index out of range")?;
                    *slot = cut;
                }
                (true, None) => {
                    if *index < cuts.len() {
                        cuts.remove(*index);
                    }
                }
                (false, Some(cut)) => {
                    let at = (*index).min(cuts.len());
                    cuts.insert(at, cut);
                }
                (false, None) => {}
            }
        }
    }
    Ok(())
}

fn mutate(
    state: &tauri::State<AppState>,
    change: Change,
) -> Result<(), String> {
    with_store(state, |store| {
        apply(&mut store.project, &change, false)?;
        mark(store, dirty_for(&change));
        push_change(store, change);
        Ok(())
    })?;
    schedule_flush(state);
    Ok(())
}

#[tauri::command]
pub fn list_projects(app: AppHandle) -> Result<Vec<String>, String> {
    let dir = projects_dir(&app)?;
    fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
    let mut names: Vec<String> = fs::read_dir(&dir)
        .map_err(|e| e.to_string())?
        .filter_map(|entry| entry.ok())
        .filter(|entry| entry.path().is_dir())
        .filter_map(|entry| entry.file_name().into_string().ok())
        .collect();
    if names.is_empty() {
        fs::create_dir_all(dir.join("default")).map_err(|e| e.to_string())?;
        names.push("default".to_string());
    }
    names.sort();
    Ok(names)
}

#[tauri::command]
pub fn create_project(app: AppHandle, name: String) -> Result<(), String> {
    valid_name(&name)?;
    let dir = project_dir(&app, &name)?;
    if dir.exists() {
        return Err(format!("project {name} already exists"));
    }
    fs::create_dir_all(&dir).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn delete_project(
    app: AppHandle,
    state: tauri::State<AppState>,
    name: String,
) -> Result<(), String> {
    valid_name(&name)?;
    let dir = project_dir(&app, &name)?;
    if !dir.exists() {
        return Err(format!("project {name} does not exist"));
    }
    fs::remove_dir_all(&dir).map_err(|e| e.to_string())?;
    let mut guard = state.0.lock().unwrap();
    if guard.as_ref().map(|s| s.name.as_str()) == Some(name.as_str()) {
        *guard = None;
    }
    Ok(())
}

#[tauri::command]
pub fn open_project(
    app: AppHandle,
    state: tauri::State<AppState>,
    name: String,
) -> Result<OpenedProject, String> {
    valid_name(&name)?;
    let dir = project_dir(&app, &name)?;
    fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
    let project = match migrate_legacy(&dir)? {
        Some(project) => {
            persist_all(&dir, &project)?;
            project
        }
        None => load_project_fs(&dir)?,
    };
    flush_now(&state);
    let mut guard = state.0.lock().unwrap();
    *guard = Some(Store {
        name: name.clone(),
        dir: dir.clone(),
        project,
        undo: Vec::new(),
        redo: Vec::new(),
        dirty: HashSet::new(),
        generation: 0,
        first_dirty: None,
    });
    Ok(OpenedProject {
        name,
        dir: dir.to_string_lossy().to_string(),
    })
}

#[tauri::command]
pub fn get_ontology(
    state: tauri::State<AppState>,
) -> Result<std::collections::BTreeMap<EntityId, Entity>, String> {
    with_store(&state, |store| Ok(store.project.ontology.clone()))
}

#[tauri::command]
pub fn get_resources(
    state: tauri::State<AppState>,
) -> Result<std::collections::BTreeMap<ResourceId, Resource>, String> {
    with_store(&state, |store| Ok(store.project.resources.clone()))
}

#[tauri::command]
pub fn get_storyboard(state: tauri::State<AppState>) -> Result<Vec<Scene>, String> {
    with_store(&state, |store| Ok(store.project.storyboard.clone()))
}

#[tauri::command]
pub fn get_tasks(
    state: tauri::State<AppState>,
) -> Result<std::collections::BTreeMap<String, Task>, String> {
    with_store(&state, |store| Ok(store.project.tasks.clone()))
}

#[tauri::command]
pub fn create_entity(state: tauri::State<AppState>, entity: Entity) -> Result<(), String> {
    let id = entity_id(&entity).to_string();
    with_store(&state, |store| {
        if store.project.ontology.contains_key(&id) {
            return Err(format!("entity {id} already exists"));
        }
        Ok(())
    })?;
    mutate(
        &state,
        Change::Entity {
            id,
            before: None,
            after: Some(entity),
        },
    )
}

#[tauri::command]
pub fn update_entity(state: tauri::State<AppState>, entity: Entity) -> Result<(), String> {
    let id = entity_id(&entity).to_string();
    let before = with_store(&state, |store| {
        store
            .project
            .ontology
            .get(&id)
            .cloned()
            .ok_or(format!("entity {id} does not exist"))
    })?;
    mutate(
        &state,
        Change::Entity {
            id,
            before: Some(before),
            after: Some(entity),
        },
    )
}

#[tauri::command]
pub fn delete_entity(state: tauri::State<AppState>, id: EntityId) -> Result<(), String> {
    let before = with_store(&state, |store| {
        store
            .project
            .ontology
            .get(&id)
            .cloned()
            .ok_or(format!("entity {id} does not exist"))
    })?;
    mutate(
        &state,
        Change::Entity {
            id,
            before: Some(before),
            after: None,
        },
    )
}

#[tauri::command]
pub fn upload_resource(
    state: tauri::State<AppState>,
    file_name: String,
    bytes: Vec<u8>,
) -> Result<Resource, String> {
    let resource = with_store(&state, |store| {
        let resources = store.dir.join("resources");
        fs::create_dir_all(&resources).map_err(|e| e.to_string())?;
        let stamp = SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .map_err(|e| e.to_string())?
            .as_millis();
        let id = format!("r{stamp}");
        let safe_name: String = file_name
            .chars()
            .map(|c| {
                if c.is_ascii_alphanumeric() || c == '.' || c == '-' {
                    c
                } else {
                    '_'
                }
            })
            .collect();
        let relative = format!("resources/{id}-{safe_name}");
        fs::write(store.dir.join(&relative), bytes).map_err(|e| e.to_string())?;
        Ok(Resource {
            id,
            path: relative,
            caption: String::new(),
        })
    })?;
    mutate(
        &state,
        Change::Resource {
            id: resource.id.clone(),
            before: None,
            after: Some(resource.clone()),
        },
    )?;
    Ok(resource)
}

#[tauri::command]
pub fn update_resource(state: tauri::State<AppState>, resource: Resource) -> Result<(), String> {
    let before = with_store(&state, |store| {
        store
            .project
            .resources
            .get(&resource.id)
            .cloned()
            .ok_or(format!("resource {} does not exist", resource.id))
    })?;
    mutate(
        &state,
        Change::Resource {
            id: resource.id.clone(),
            before: Some(before),
            after: Some(resource),
        },
    )
}

#[tauri::command]
pub fn delete_resource(state: tauri::State<AppState>, id: ResourceId) -> Result<(), String> {
    let before = with_store(&state, |store| {
        store
            .project
            .resources
            .get(&id)
            .cloned()
            .ok_or(format!("resource {id} does not exist"))
    })?;
    mutate(
        &state,
        Change::Resource {
            id,
            before: Some(before),
            after: None,
        },
    )
}

#[tauri::command]
pub fn create_scene(state: tauri::State<AppState>, scene: Scene) -> Result<usize, String> {
    let index = with_store(&state, |store| Ok(store.project.storyboard.len()))?;
    mutate(
        &state,
        Change::Scene {
            index,
            before: None,
            after: Some(scene),
        },
    )?;
    Ok(index)
}

#[tauri::command]
pub fn update_scene(
    state: tauri::State<AppState>,
    index: usize,
    scene: Scene,
) -> Result<(), String> {
    let before = with_store(&state, |store| {
        store
            .project
            .storyboard
            .get(index)
            .cloned()
            .ok_or(format!("scene {index} does not exist"))
    })?;
    mutate(
        &state,
        Change::Scene {
            index,
            before: Some(before),
            after: Some(scene),
        },
    )
}

#[tauri::command]
pub fn delete_scene(state: tauri::State<AppState>, index: usize) -> Result<(), String> {
    let before = with_store(&state, |store| {
        store
            .project
            .storyboard
            .get(index)
            .cloned()
            .ok_or(format!("scene {index} does not exist"))
    })?;
    mutate(
        &state,
        Change::Scene {
            index,
            before: Some(before),
            after: None,
        },
    )
}

#[tauri::command]
pub fn create_cut(
    state: tauri::State<AppState>,
    scene: usize,
    cut: Cut,
) -> Result<usize, String> {
    let index = with_store(&state, |store| {
        store
            .project
            .storyboard
            .get(scene)
            .map(|s| s.cuts.len())
            .ok_or(format!("scene {scene} does not exist"))
    })?;
    mutate(
        &state,
        Change::Cut {
            scene,
            index,
            before: None,
            after: Some(cut),
        },
    )?;
    Ok(index)
}

#[tauri::command]
pub fn update_cut(
    state: tauri::State<AppState>,
    scene: usize,
    index: usize,
    cut: Cut,
) -> Result<(), String> {
    let before = with_store(&state, |store| {
        store
            .project
            .storyboard
            .get(scene)
            .and_then(|s| s.cuts.get(index))
            .cloned()
            .ok_or(format!("cut {scene}/{index} does not exist"))
    })?;
    mutate(
        &state,
        Change::Cut {
            scene,
            index,
            before: Some(before),
            after: Some(cut),
        },
    )
}

#[tauri::command]
pub fn delete_cut(state: tauri::State<AppState>, scene: usize, index: usize) -> Result<(), String> {
    let before = with_store(&state, |store| {
        store
            .project
            .storyboard
            .get(scene)
            .and_then(|s| s.cuts.get(index))
            .cloned()
            .ok_or(format!("cut {scene}/{index} does not exist"))
    })?;
    mutate(
        &state,
        Change::Cut {
            scene,
            index,
            before: Some(before),
            after: None,
        },
    )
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

#[tauri::command]
pub fn undo(state: tauri::State<AppState>) -> Result<bool, String> {
    let applied = with_store(&state, |store| {
        let Some(change) = store.undo.pop() else {
            return Ok(false);
        };
        apply(&mut store.project, &change, true)?;
        mark(store, dirty_for(&change));
        store.redo.push(change);
        Ok(true)
    })?;
    if applied {
        schedule_flush(&state);
    }
    Ok(applied)
}

#[tauri::command]
pub fn redo(state: tauri::State<AppState>) -> Result<bool, String> {
    let applied = with_store(&state, |store| {
        let Some(change) = store.redo.pop() else {
            return Ok(false);
        };
        apply(&mut store.project, &change, false)?;
        mark(store, dirty_for(&change));
        store.undo.push(change);
        Ok(true)
    })?;
    if applied {
        schedule_flush(&state);
    }
    Ok(applied)
}
