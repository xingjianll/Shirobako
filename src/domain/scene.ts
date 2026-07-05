import type { Action } from "./action";
import type { Cut } from "./cut";
import type { Dialogue } from "./dialogue";
import type { Entity } from "./entity";

export type Scene = {
  set: Entity | null;
  characters: Entity[];
  props: Entity[];
  dialogue: Dialogue;
  action: Action;
  cuts: Cut[];
};
