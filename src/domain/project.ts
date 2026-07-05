import type { Entity, EntityId } from "./entity";
import type { Resource, ResourceId } from "./resource";
import type { Scene } from "./scene";

export type Project = {
  ontology: Record<EntityId, Entity>;
  resources: Record<ResourceId, Resource>;
  storyboard: Scene[];
};
