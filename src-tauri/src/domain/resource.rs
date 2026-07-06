use serde::{Deserialize, Serialize};

pub type ResourceId = String;

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Resource {
    pub id: ResourceId,
    pub path: String,
    #[serde(default)]
    pub caption: String,
}
