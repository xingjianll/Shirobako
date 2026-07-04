import type { ResourceId } from "./resource";

export type Entity = {
  name: string;
  resources: ResourceId[];
};
