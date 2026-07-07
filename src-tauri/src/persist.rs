use std::fs;
use std::path::{Path, PathBuf};

use serde::de::DeserializeOwned;
use serde::Serialize;
use tauri::{AppHandle, Manager};

use crate::domain::{Cut, Entity, Project, Resource, Scene, SceneId, Task};

pub fn projects_dir(app: &AppHandle) -> Result<PathBuf, String> {
    let documents = app.path().document_dir().map_err(|e| e.to_string())?;
    Ok(documents.join("shirobako").join("projects"))
}

pub fn project_dir(app: &AppHandle, name: &str) -> Result<PathBuf, String> {
    Ok(projects_dir(app)?.join(name))
}

pub fn valid_name(name: &str) -> Result<(), String> {
    if name.is_empty()
        || !name
            .chars()
            .all(|c| c.is_ascii_alphanumeric() || c == '-' || c == '_')
    {
        return Err("project names may only contain letters, digits, - and _".to_string());
    }
    Ok(())
}

pub fn read_json<T: DeserializeOwned>(path: &Path) -> Result<T, String> {
    let raw = fs::read_to_string(path).map_err(|e| e.to_string())?;
    serde_json::from_str(&raw).map_err(|e| format!("{}: {e}", path.display()))
}

pub fn write_json<T: Serialize>(path: &Path, value: &T) -> Result<(), String> {
    if let Some(parent) = path.parent() {
        fs::create_dir_all(parent).map_err(|e| e.to_string())?;
    }
    let raw = serde_json::to_string_pretty(value).map_err(|e| e.to_string())?;
    let temp = path.with_extension("json.tmp");
    fs::write(&temp, raw).map_err(|e| e.to_string())?;
    fs::rename(&temp, path).map_err(|e| e.to_string())
}

pub fn write_or_remove<T: Serialize>(path: &Path, value: Option<&T>) -> Result<(), String> {
    match value {
        Some(value) => write_json(path, value),
        None => {
            let _ = fs::remove_file(path);
            Ok(())
        }
    }
}

pub fn entity_path(dir: &Path, id: &str) -> PathBuf {
    dir.join("ontology").join(format!("{id}.json"))
}

pub fn resource_path(dir: &Path, id: &str) -> PathBuf {
    dir.join("resources").join(format!("{id}.meta.json"))
}

pub fn scene_path(dir: &Path, id: &str) -> PathBuf {
    dir.join("scenes").join(format!("{id}.json"))
}

pub fn cut_path(dir: &Path, id: &str) -> PathBuf {
    dir.join("cuts").join(format!("{id}.json"))
}

pub fn task_path(dir: &Path, id: &str) -> PathBuf {
    dir.join("tasks").join(format!("{id}.json"))
}

pub fn storyboard_path(dir: &Path) -> PathBuf {
    dir.join("storyboard.json")
}

pub fn style_path(dir: &Path) -> PathBuf {
    dir.join("style.json")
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

pub fn load_project(dir: &Path) -> Result<Project, String> {
    let mut project = Project::default();

    for path in json_entries(&dir.join("ontology"))? {
        if path.extension().and_then(|e| e.to_str()) == Some("json") {
            let entity: Entity = read_json(&path)?;
            project.ontology.insert(entity.id().to_string(), entity);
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

    let order = storyboard_path(dir);
    if order.exists() {
        let ids: Vec<SceneId> = read_json(&order)?;
        project.storyboard = ids
            .into_iter()
            .filter(|id| project.scenes.contains_key(id))
            .collect();
    }

    let style = style_path(dir);
    if style.exists() {
        project.style = read_json(&style)?;
    }

    Ok(project)
}
