use std::collections::HashSet;
use std::fs;
use std::path::{Path, PathBuf};
use std::sync::{Arc, Mutex};
use std::time::{Instant, SystemTime, UNIX_EPOCH};

use serde::de::DeserializeOwned;
use serde::{Deserialize, Serialize};
use tauri::{AppHandle, Manager};

use crate::domain::{
    Cut, CutId, Entity, EntityId, Project, Resource, ResourceId, Scene, SceneId, Task,
};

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
}

type Step = Vec<Change>;

#[derive(Debug, Clone, PartialEq, Eq, Hash)]
pub enum Dirty {
    Entity(EntityId),
    Resource(ResourceId),
    Scene(SceneId),
    Cut(CutId),
    Task(String),
    Storyboard,
}

pub struct Store {
    pub name: String,
    pub dir: PathBuf,
    pub project: Project,
    pub undo: Vec<Step>,
    pub redo: Vec<Step>,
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
    let temp = path.with_extension("json.tmp");
    fs::write(&temp, raw).map_err(|e| e.to_string())?;
    fs::rename(&temp, path).map_err(|e| e.to_string())
}

fn entity_id(entity: &Entity) -> &str {
    match entity {
        Entity::Location { id, .. } => id,
        Entity::Character { id, .. } => id,
        Entity::Prop { id, .. } => id,
    }
}

fn json_entries(dir: &Path) -> Result<Vec<PathBuf>, String> {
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

    for path in json_entries(&dir.join("ontology"))? {
        if path.extension().and_then(|e| e.to_str()) == Some("json") {
            let entity: Entity = read_json(&path)?;
            project
                .ontology
                .insert(entity_id(&entity).to_string(), entity);
        }
    }

    for path in json_entries(&dir.join("resources"))? {
        let name = path.file_name().and_then(|n| n.to_str()).unwrap_or("");
        if name.ends_with(".meta.json") {
            let resource: Resource = read_json(&path)?;
            project.resources.insert(resource.id.clone(), resource);
        }
    }

    for path in json_entries(&dir.join("scenes"))? {
        if path.extension().and_then(|e| e.to_str()) == Some("json") {
            let scene: Scene = read_json(&path)?;
            project.scenes.insert(scene.id.clone(), scene);
        }
    }

    for path in json_entries(&dir.join("cuts"))? {
        if path.extension().and_then(|e| e.to_str()) == Some("json") {
            let cut: Cut = read_json(&path)?;
            project.cuts.insert(cut.id.clone(), cut);
        }
    }

    for path in json_entries(&dir.join("tasks"))? {
        if path.extension().and_then(|e| e.to_str()) == Some("json") {
            let task: Task = read_json(&path)?;
            project.tasks.insert(task.id.clone(), task);
        }
    }

    let order = dir.join("storyboard.json");
    if order.exists() {
        let ids: Vec<SceneId> = read_json(&order)?;
        project.storyboard = ids
            .into_iter()
            .filter(|id| project.scenes.contains_key(id))
            .collect();
    }

    Ok(project)
}

fn flush_store(store: &mut Store) -> Result<(), String> {
    let dirty: Vec<Dirty> = store.dirty.drain().collect();
    let dir = store.dir.clone();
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
            Dirty::Scene(id) => {
                let path = dir.join("scenes").join(format!("{id}.json"));
                match store.project.scenes.get(&id) {
                    Some(scene) => write_json(&path, scene)?,
                    None => {
                        let _ = fs::remove_file(&path);
                    }
                }
            }
            Dirty::Cut(id) => {
                let path = dir.join("cuts").join(format!("{id}.json"));
                match store.project.cuts.get(&id) {
                    Some(cut) => write_json(&path, cut)?,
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
            Dirty::Storyboard => {
                write_json(&dir.join("storyboard.json"), &store.project.storyboard)?;
            }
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

fn dirty_for(change: &Change) -> Dirty {
    match change {
        Change::Entity { id, .. } => Dirty::Entity(id.clone()),
        Change::Resource { id, .. } => Dirty::Resource(id.clone()),
        Change::Scene { id, .. } => Dirty::Scene(id.clone()),
        Change::Cut { id, .. } => Dirty::Cut(id.clone()),
        Change::Storyboard { .. } => Dirty::Storyboard,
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
    }
}

fn apply_step(project: &mut Project, step: &Step, backwards: bool) {
    if backwards {
        for change in step.iter().rev() {
            apply(project, change, true);
        }
    } else {
        for change in step {
            apply(project, change, false);
        }
    }
}

fn mutate(state: &tauri::State<AppState>, step: Step) -> Result<(), String> {
    if step.is_empty() {
        return Ok(());
    }
    with_store(state, |store| {
        apply_step(&mut store.project, &step, false);
        for change in &step {
            mark(store, dirty_for(change));
        }
        store.undo.push(step);
        if store.undo.len() > HISTORY_CAP {
            store.undo.remove(0);
        }
        store.redo.clear();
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
    let project = load_project_fs(&dir)?;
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
pub fn get_scenes(
    state: tauri::State<AppState>,
) -> Result<std::collections::BTreeMap<SceneId, Scene>, String> {
    with_store(&state, |store| Ok(store.project.scenes.clone()))
}

#[tauri::command]
pub fn get_cuts(
    state: tauri::State<AppState>,
) -> Result<std::collections::BTreeMap<CutId, Cut>, String> {
    with_store(&state, |store| Ok(store.project.cuts.clone()))
}

#[tauri::command]
pub fn get_storyboard(state: tauri::State<AppState>) -> Result<Vec<SceneId>, String> {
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
        vec![Change::Entity {
            id,
            before: None,
            after: Some(entity),
        }],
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
        vec![Change::Entity {
            id,
            before: Some(before),
            after: Some(entity),
        }],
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
        vec![Change::Entity {
            id,
            before: Some(before),
            after: None,
        }],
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
        vec![Change::Resource {
            id: resource.id.clone(),
            before: None,
            after: Some(resource.clone()),
        }],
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
        vec![Change::Resource {
            id: resource.id.clone(),
            before: Some(before),
            after: Some(resource),
        }],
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
        vec![Change::Resource {
            id,
            before: Some(before),
            after: None,
        }],
    )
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
    let mut step: Step = cuts
        .into_iter()
        .map(|cut| Change::Cut {
            id: cut.id.clone(),
            before: None,
            after: Some(cut),
        })
        .collect();
    let mut after = order.clone();
    after.push(scene.id.clone());
    step.push(Change::Scene {
        id: scene.id.clone(),
        before: None,
        after: Some(scene),
    });
    step.push(Change::Storyboard {
        before: order,
        after,
    });
    mutate(&state, step)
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
    let mut step: Step = cuts
        .into_iter()
        .map(|cut| Change::Cut {
            id: cut.id.clone(),
            before: Some(cut),
            after: None,
        })
        .collect();
    step.push(Change::Scene {
        id: id.clone(),
        before: Some(scene),
        after: None,
    });
    let after: Vec<SceneId> = order.iter().filter(|s| **s != id).cloned().collect();
    step.push(Change::Storyboard {
        before: order,
        after,
    });
    mutate(&state, step)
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

#[tauri::command]
pub fn create_cut(
    state: tauri::State<AppState>,
    scene_id: SceneId,
    cut: Cut,
) -> Result<(), String> {
    let scene = with_store(&state, |store| {
        if store.project.cuts.contains_key(&cut.id) {
            return Err(format!("cut {} already exists", cut.id));
        }
        store
            .project
            .scenes
            .get(&scene_id)
            .cloned()
            .ok_or(format!("scene {scene_id} does not exist"))
    })?;
    let mut after = scene.clone();
    after.cuts.push(cut.id.clone());
    mutate(
        &state,
        vec![
            Change::Cut {
                id: cut.id.clone(),
                before: None,
                after: Some(cut),
            },
            Change::Scene {
                id: scene_id,
                before: Some(scene),
                after: Some(after),
            },
        ],
    )
}

#[tauri::command]
pub fn update_cut(state: tauri::State<AppState>, cut: Cut) -> Result<(), String> {
    let before = with_store(&state, |store| {
        store
            .project
            .cuts
            .get(&cut.id)
            .cloned()
            .ok_or(format!("cut {} does not exist", cut.id))
    })?;
    mutate(
        &state,
        vec![Change::Cut {
            id: cut.id.clone(),
            before: Some(before),
            after: Some(cut),
        }],
    )
}

#[tauri::command]
pub fn delete_cut(
    state: tauri::State<AppState>,
    scene_id: SceneId,
    id: CutId,
) -> Result<(), String> {
    let (cut, scene) = with_store(&state, |store| {
        let cut = store
            .project
            .cuts
            .get(&id)
            .cloned()
            .ok_or(format!("cut {id} does not exist"))?;
        let scene = store
            .project
            .scenes
            .get(&scene_id)
            .cloned()
            .ok_or(format!("scene {scene_id} does not exist"))?;
        Ok((cut, scene))
    })?;
    let mut after = scene.clone();
    after.cuts.retain(|cut_id| *cut_id != id);
    mutate(
        &state,
        vec![
            Change::Cut {
                id,
                before: Some(cut),
                after: None,
            },
            Change::Scene {
                id: scene_id,
                before: Some(scene),
                after: Some(after),
            },
        ],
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
        let Some(step) = store.undo.pop() else {
            return Ok(false);
        };
        apply_step(&mut store.project, &step, true);
        for change in &step {
            mark(store, dirty_for(change));
        }
        store.redo.push(step);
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
        let Some(step) = store.redo.pop() else {
            return Ok(false);
        };
        apply_step(&mut store.project, &step, false);
        for change in &step {
            mark(store, dirty_for(change));
        }
        store.undo.push(step);
        Ok(true)
    })?;
    if applied {
        schedule_flush(&state);
    }
    Ok(applied)
}
