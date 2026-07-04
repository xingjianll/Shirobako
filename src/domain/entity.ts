import type { ResourceId } from "./resource";

export type EntityId = string;

export type Entity =
  | {
      kind: "location";
      id: EntityId;
      name: string;
      description: string;
      resources: ResourceId[];
    }
  | {
      kind: "character";
      id: EntityId;
      name: string;
      description: string;
      resources: ResourceId[];
    }
  | {
      kind: "prop";
      id: EntityId;
      name: string;
      description: string;
      resources: ResourceId[];
    };
