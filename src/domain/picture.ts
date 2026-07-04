import type { ResourceId } from "./resource";

export type Picture =
  | { kind: "image"; image: ResourceId }
  | { kind: "sceneShot"; sceneShot: ResourceId };
