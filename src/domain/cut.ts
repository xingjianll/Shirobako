import type { Background } from "./background";
import type { Duration } from "./duration";
import type { Segment } from "./segment";

export const emptySegment = (): Segment => ({
  picture: { kind: "image", image: "" },
  action: { description: "" },
  dialogue: { speaker: "", text: "" },
  soundEffect: { name: "", assetPath: "" },
  duration: 1,
});

export const emptyCut = (): Cut => ({
  background: { imagePath: "" },
  segments: [emptySegment()],
});

export type Cut = {
  background: Background;
  segments: Segment[];
};

export const cutsDuration = (cuts: Cut[]): Duration =>
  cuts.reduce(
    (total, cut) =>
      cut.segments.reduce((sum, segment) => sum + segment.duration, total),
    0,
  );

export const segmentCount = (cuts: Cut[]): number =>
  cuts.reduce((count, cut) => count + cut.segments.length, 0);
