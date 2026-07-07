use serde::{Deserialize, Serialize};

use super::resource::ResourceId;

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(tag = "kind", rename_all = "camelCase", rename_all_fields = "camelCase")]
pub enum Picture {
    Image {
        image: ResourceId,
        #[serde(default)]
        composition: bool,
        #[serde(default)]
        character: bool,
        #[serde(default)]
        objects: bool,
        #[serde(default)]
        style: bool,
        #[serde(default)]
        overlay: bool,
    },
    SceneShot {
        scene_shot: ResourceId,
        #[serde(default)]
        composition: bool,
        #[serde(default)]
        character: bool,
        #[serde(default)]
        objects: bool,
        #[serde(default)]
        style: bool,
        #[serde(default)]
        overlay: bool,
    },
}
