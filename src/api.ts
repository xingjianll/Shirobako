import { invoke } from "@tauri-apps/api/core";
import type {
  Cut,
  Entity,
  EntityId,
  Resource,
  ResourceId,
  Scene,
  Task,
  TaskId,
} from "./domain";

export type OpenedProject = { name: string; dir: string };

export const api = {
  listProjects: () => invoke<string[]>("list_projects"),
  createProject: (name: string) => invoke<void>("create_project", { name }),
  deleteProject: (name: string) => invoke<void>("delete_project", { name }),
  openProject: (name: string) =>
    invoke<OpenedProject>("open_project", { name }),

  getOntology: () => invoke<Record<EntityId, Entity>>("get_ontology"),
  getResources: () => invoke<Record<ResourceId, Resource>>("get_resources"),
  getStoryboard: () => invoke<Scene[]>("get_storyboard"),
  getTasks: () => invoke<Record<TaskId, Task>>("get_tasks"),

  createEntity: (entity: Entity) => invoke<void>("create_entity", { entity }),
  updateEntity: (entity: Entity) => invoke<void>("update_entity", { entity }),
  deleteEntity: (id: EntityId) => invoke<void>("delete_entity", { id }),

  updateResource: (resource: Resource) =>
    invoke<void>("update_resource", { resource }),
  deleteResource: (id: ResourceId) => invoke<void>("delete_resource", { id }),

  createScene: (scene: Scene) => invoke<number>("create_scene", { scene }),
  updateScene: (index: number, scene: Scene) =>
    invoke<void>("update_scene", { index, scene }),
  deleteScene: (index: number) => invoke<void>("delete_scene", { index }),

  createCut: (scene: number, cut: Cut) =>
    invoke<number>("create_cut", { scene, cut }),
  updateCut: (scene: number, index: number, cut: Cut) =>
    invoke<void>("update_cut", { scene, index, cut }),
  deleteCut: (scene: number, index: number) =>
    invoke<void>("delete_cut", { scene, index }),

  createTask: (task: Task) => invoke<void>("create_task", { task }),
  updateTask: (task: Task) => invoke<void>("update_task", { task }),

  undo: () => invoke<boolean>("undo"),
  redo: () => invoke<boolean>("redo"),
};
