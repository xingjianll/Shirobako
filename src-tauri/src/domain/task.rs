use serde::{Deserialize, Serialize};

use super::entity::EntityId;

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
