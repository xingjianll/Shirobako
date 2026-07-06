use serde::{Deserialize, Serialize};

use super::cut::{Action, CutId, Dialogue};
use super::entity::EntityId;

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
