import type { Entity, EntityId } from "./entity";
import type { Resource, ResourceId } from "./resource";
import type { Scene } from "./scene";
import type { Task, TaskId } from "./task";

export type Project = {
  ontology: Record<EntityId, Entity>;
  resources: Record<ResourceId, Resource>;
  storyboard: Scene[];
  tasks: Record<TaskId, Task>;
};
