use serde::{Deserialize, Serialize};

use super::background::Background;
use super::picture::Picture;
use super::rich_text::RichText;
use super::sound_effect::SoundEffect;

pub type CutId = String;

pub type Duration = f64;

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Action {
    pub description: RichText,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Dialogue {
    pub text: RichText,
}

#[derive(Debug, Clone, Default, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Camera {
    pub description: RichText,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Segment {
    pub picture: Picture,
    pub action: Action,
    pub dialogue: Dialogue,
    #[serde(default)]
    pub camera: Camera,
    pub sound_effect: SoundEffect,
    pub duration: Duration,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Cut {
    pub id: CutId,
    pub background: Background,
    pub segments: Vec<Segment>,
    #[serde(default)]
    pub continues_to_next: bool,
}
