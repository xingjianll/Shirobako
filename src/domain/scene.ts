import type { Action } from "./action";
import type { Cut } from "./cut";
import type { Dialogue } from "./dialogue";
import type { EntityId } from "./entity";

export type Scene = {
  set: EntityId | null;
  characters: EntityId[];
  props: EntityId[];
  dialogue: Dialogue;
  action: Action;
  cuts: Cut[];
};
