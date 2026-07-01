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

export type Cut = {
  segments: Segment[];
};
