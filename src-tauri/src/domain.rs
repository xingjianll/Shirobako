use std::collections::BTreeMap;

use serde::{Deserialize, Serialize};

pub type RichText = String;

pub type ResourceId = String;

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Resource {
    pub id: ResourceId,
    pub path: String,
    #[serde(default)]
    pub caption: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(tag = "kind", rename_all = "camelCase", rename_all_fields = "camelCase")]
pub enum Picture {
    Image { image: ResourceId },
    SceneShot { scene_shot: ResourceId },
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Action {
    pub description: RichText,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Dialogue {
    pub speaker: RichText,
    pub text: RichText,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SoundEffect {
    pub name: RichText,
    pub asset_path: String,
}

pub type Duration = f64;

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Segment {
    pub picture: Picture,
    pub action: Action,
    pub dialogue: Dialogue,
    pub sound_effect: SoundEffect,
    pub duration: Duration,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Background {
    pub image_path: String,
}

pub type CutId = String;

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Cut {
    pub id: CutId,
    pub background: Background,
    pub segments: Vec<Segment>,
}

pub type EntityId = String;

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(tag = "kind", rename_all = "camelCase", rename_all_fields = "camelCase")]
pub enum Entity {
    Location {
        id: EntityId,
        name: String,
        description: RichText,
        resources: Vec<ResourceId>,
    },
    Character {
        id: EntityId,
        name: String,
        description: RichText,
        resources: Vec<ResourceId>,
    },
    Prop {
        id: EntityId,
        name: String,
        description: RichText,
        resources: Vec<ResourceId>,
    },
}

pub type SceneId = String;

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Scene {
    pub id: SceneId,
    #[serde(default)]
    pub set: Option<EntityId>,
    pub characters: Vec<EntityId>,
    pub props: Vec<EntityId>,
    pub dialogue: Dialogue,
    pub action: Action,
    pub cuts: Vec<CutId>,
}

pub type TaskId = String;

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Task {
    pub id: TaskId,
    pub generation_id: String,
    pub status: String,
    pub prompt: String,
    pub entities: Vec<EntityId>,
    #[serde(default)]
    pub video_url: String,
    pub created_at: String,
}

#[derive(Debug, Clone, Default, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Project {
    pub ontology: BTreeMap<EntityId, Entity>,
    pub resources: BTreeMap<ResourceId, Resource>,
    pub scenes: BTreeMap<SceneId, Scene>,
    pub cuts: BTreeMap<CutId, Cut>,
    pub storyboard: Vec<SceneId>,
    #[serde(default)]
    pub tasks: BTreeMap<TaskId, Task>,
}
