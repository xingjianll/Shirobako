use std::collections::BTreeMap;

use serde::{Deserialize, Serialize};

use super::cut::{Cut, CutId};
use super::entity::{Entity, EntityId};
use super::resource::{Resource, ResourceId};
use super::scene::{Scene, SceneId};
use super::task::{Task, TaskId};

#[derive(Debug, Clone, Default, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Project {
    pub ontology: BTreeMap<EntityId, Entity>,
    pub resources: BTreeMap<ResourceId, Resource>,
    pub scenes: BTreeMap<SceneId, Scene>,
    pub cuts: BTreeMap<CutId, Cut>,
    pub storyboard: Vec<SceneId>,
    #[serde(default)]
    pub style: String,
    #[serde(default)]
    pub tasks: BTreeMap<TaskId, Task>,
}
