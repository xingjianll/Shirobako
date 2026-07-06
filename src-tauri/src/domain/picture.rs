use serde::{Deserialize, Serialize};

use super::resource::ResourceId;

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(tag = "kind", rename_all = "camelCase", rename_all_fields = "camelCase")]
pub enum Picture {
    Image { image: ResourceId },
    SceneShot { scene_shot: ResourceId },
}
