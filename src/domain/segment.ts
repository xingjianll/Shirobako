import type { Action } from "./action";
import type { Dialogue } from "./dialogue";
import type { Duration } from "./duration";
import type { Picture } from "./picture";
import type { SoundEffect } from "./sound-effect";

export type Segment = {
  picture: Picture;
  action: Action;
  dialogue: Dialogue;
  soundEffect: SoundEffect;
  duration: Duration;
};
