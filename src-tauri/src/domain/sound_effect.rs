use serde::{Deserialize, Serialize};

use super::rich_text::RichText;

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SoundEffect {
    pub name: RichText,
    pub asset_path: String,
}
