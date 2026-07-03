export type Picture = {
  layoutPath: string;
  gengaPath: string;
};

export type Action = {
  description: string;
};

export type Dialogue = {
  speaker: string;
  text: string;
};

export type SoundEffect = {
  name: string;
  assetPath: string;
};

export type Duration = number;

export type Segment = {
  picture: Picture;
  action: Action;
  dialogue: Dialogue;
  soundEffect: SoundEffect;
  duration: Duration;
};

export type Background = {
  imagePath: string;
};

export type Cut = {
  background: Background;
  segments: Segment[];
};

export type Entity = {
  name: string;
};

export type Scene = {
  set: Entity;
  characters: Entity[];
  props: Entity[];
  dialogue: Dialogue;
  action: Action;
  cuts: Cut[];
};

export const cutsDuration = (cuts: Cut[]): Duration =>
  cuts.reduce(
    (total, cut) =>
      cut.segments.reduce((sum, segment) => sum + segment.duration, total),
    0,
  );

export const segmentCount = (cuts: Cut[]): number =>
  cuts.reduce((count, cut) => count + cut.segments.length, 0);
