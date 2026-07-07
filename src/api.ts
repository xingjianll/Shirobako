import { invoke } from "@tauri-apps/api/core";
import type {
  Cut,
  CutId,
  Entity,
  EntityId,
  Resource,
  ResourceId,
  Scene,
  SceneId,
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
  getScenes: () => invoke<Record<SceneId, Scene>>("get_scenes"),
  getCuts: () => invoke<Record<CutId, Cut>>("get_cuts"),
  getStoryboard: () => invoke<SceneId[]>("get_storyboard"),
  getStyle: () => invoke<string>("get_style"),
  updateStyle: (style: string) => invoke<void>("update_style", { style }),
  getTasks: () => invoke<Record<TaskId, Task>>("get_tasks"),

  createEntity: (entity: Entity) => invoke<void>("create_entity", { entity }),
  updateEntity: (entity: Entity) => invoke<void>("update_entity", { entity }),
  deleteEntity: (id: EntityId) => invoke<void>("delete_entity", { id }),

  updateResource: (resource: Resource) =>
    invoke<void>("update_resource", { resource }),
  deleteResource: (id: ResourceId) => invoke<void>("delete_resource", { id }),
  readResource: (id: ResourceId) =>
    invoke<ArrayBuffer>("read_resource", { id }),
  previewResource: (id: ResourceId) =>
    invoke<ArrayBuffer>("preview_resource", { id }),
  previewEntity: (id: EntityId) =>
    invoke<ArrayBuffer>("preview_entity", { id }),

  createScene: (scene: Scene, cuts: Cut[]) =>
    invoke<void>("create_scene", { scene, cuts }),
  updateScene: (scene: Scene) => invoke<void>("update_scene", { scene }),
  deleteScene: (id: SceneId) => invoke<void>("delete_scene", { id }),
  updateStoryboard: (order: SceneId[]) =>
    invoke<void>("update_storyboard", { order }),

  createCut: (sceneId: SceneId, cut: Cut) =>
    invoke<void>("create_cut", { sceneId, cut }),
  updateCut: (cut: Cut) => invoke<void>("update_cut", { cut }),
  deleteCut: (sceneId: SceneId, id: CutId) =>
    invoke<void>("delete_cut", { sceneId, id }),

  createTask: (task: Task) => invoke<void>("create_task", { task }),
  updateTask: (task: Task) => invoke<void>("update_task", { task }),

  undo: () => invoke<boolean>("undo"),
  redo: () => invoke<boolean>("redo"),
};
