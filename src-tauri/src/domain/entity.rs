use serde::{Deserialize, Serialize};

use super::resource::ResourceId;
use super::rich_text::RichText;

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

impl Entity {
    pub fn id(&self) -> &str {
        match self {
            Entity::Location { id, .. } => id,
            Entity::Character { id, .. } => id,
            Entity::Prop { id, .. } => id,
        }
    }

    pub fn resources(&self) -> &[ResourceId] {
        match self {
            Entity::Location { resources, .. } => resources,
            Entity::Character { resources, .. } => resources,
            Entity::Prop { resources, .. } => resources,
        }
    }
}
