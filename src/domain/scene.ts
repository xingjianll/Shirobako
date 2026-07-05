import type { Action } from "./action";
import type { CutId } from "./cut";
import type { Dialogue } from "./dialogue";
import type { EntityId } from "./entity";

export type SceneId = string;

const random = () => Math.random().toString(36).slice(2, 8);

export const newSceneId = (): SceneId =>
  `s${Date.now().toString(36)}${random()}`;

export type Scene = {
  id: SceneId;
  set: EntityId | null;
  characters: EntityId[];
  props: EntityId[];
  dialogue: Dialogue;
  action: Action;
  cuts: CutId[];
};
