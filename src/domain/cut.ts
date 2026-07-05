import type { Background } from "./background";
import type { Duration } from "./duration";
import type { Segment } from "./segment";

export type CutId = string;

export type Cut = {
  id: CutId;
  background: Background;
  segments: Segment[];
};

const random = () => Math.random().toString(36).slice(2, 8);

export const newCutId = (): CutId => `c${Date.now().toString(36)}${random()}`;

export const emptySegment = (): Segment => ({
  picture: { kind: "image", image: "" },
  action: { description: "" },
  dialogue: { speaker: "", text: "" },
  soundEffect: { name: "", assetPath: "" },
  duration: 1,
});

export const emptyCut = (): Cut => ({
  id: newCutId(),
  background: { imagePath: "" },
  segments: [emptySegment()],
});

export const cutsDuration = (cuts: Cut[]): Duration =>
  cuts.reduce(
    (total, cut) =>
      cut.segments.reduce((sum, segment) => sum + segment.duration, total),
    0,
  );

export const segmentCount = (cuts: Cut[]): number =>
  cuts.reduce((count, cut) => count + cut.segments.length, 0);
