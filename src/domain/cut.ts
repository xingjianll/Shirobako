import type { Background } from "./background";
import { imagePicture, type Picture } from "./picture";
import type { RichText } from "./rich-text";
import type { SoundEffect } from "./sound-effect";

export type CutId = string;

export type Duration = number;

export type Action = {
  description: RichText;
};

export type Dialogue = {
  text: RichText;
};

export type Camera = {
  description: RichText;
};

export type Segment = {
  picture: Picture;
  action: Action;
  dialogue: Dialogue;
  camera: Camera;
  soundEffect: SoundEffect;
  duration: Duration;
};

export type Cut = {
  id: CutId;
  background: Background;
  segments: Segment[];
  continuesToNext: boolean;
};

const random = () => Math.random().toString(36).slice(2, 8);

export const newCutId = (): CutId => `c${Date.now().toString(36)}${random()}`;

export const emptySegment = (): Segment => ({
  picture: imagePicture(""),
  action: { description: "" },
  dialogue: { text: "" },
  camera: { description: "" },
  soundEffect: { name: "", assetPath: "" },
  duration: 1,
});

export const emptyCut = (): Cut => ({
  id: newCutId(),
  background: { imagePath: "" },
  segments: [emptySegment()],
  continuesToNext: false,
});

export const cutsDuration = (cuts: Cut[]): Duration =>
  cuts.reduce(
    (total, cut) =>
      cut.segments.reduce((sum, segment) => sum + segment.duration, total),
    0,
  );

export const segmentCount = (cuts: Cut[]): number =>
  cuts.reduce((count, cut) => count + cut.segments.length, 0);
