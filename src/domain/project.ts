import type { Cut, CutId } from "./cut";
import type { Entity, EntityId } from "./entity";
import type { Resource, ResourceId } from "./resource";
import type { Scene, SceneId } from "./scene";
import type { Task, TaskId } from "./task";

export type Project = {
  ontology: Record<EntityId, Entity>;
  resources: Record<ResourceId, Resource>;
  scenes: Record<SceneId, Scene>;
  cuts: Record<CutId, Cut>;
  storyboard: SceneId[];
  style: string;
  tasks: Record<TaskId, Task>;
};
