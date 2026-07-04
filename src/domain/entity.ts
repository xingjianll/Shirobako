import type { ResourceId } from "./resource";
import type { RichText } from "./rich-text";

export type EntityId = string;

export type Entity =
  | {
      kind: "location";
      id: EntityId;
      name: string;
      description: RichText;
      resources: ResourceId[];
    }
  | {
      kind: "character";
      id: EntityId;
      name: string;
      description: RichText;
      resources: ResourceId[];
    }
  | {
      kind: "prop";
      id: EntityId;
      name: string;
      description: RichText;
      resources: ResourceId[];
    };
