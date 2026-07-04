import type { Cut, Entity, EntityId, Scene, Segment } from "./domain";
import { entityById } from "./sample-ontology";

const ent = (id: EntityId): Entity => {
  const entity = entityById(id);
  if (!entity) throw new Error(id);
  return entity;
};

const seg = (
  action: string,
  duration: number,
  extra: { speaker?: string; text?: string; se?: string } = {},
): Segment => ({
  picture: { kind: "image", image: "placeholder" },
  action: { description: action },
  dialogue: { speaker: extra.speaker ?? "", text: extra.text ?? "" },
  soundEffect: { name: extra.se ?? "", assetPath: "" },
  duration,
});

const cut = (...segments: Segment[]): Cut => ({
  background: { imagePath: "" },
  segments,
});

export const sampleScenes: Scene[] = [
  {
    set: ent("apartment"),
    characters: [ent("aoi"), ent("ema")],
    props: [ent("alarm-clock"), ent("phone"), ent("layout-drafts")],
    action: {
      description: "Aoi oversleeps on layout deadline day and races to the studio.",
    },
    dialogue: { speaker: "Aoi", text: "We're gonna make it!" },
    cuts: [
      cut(
        seg("Alarm clock rattles on the desk", 3, {
          se: "Alarm clock ringing",
        }),
      ),
      cut(
        seg("Aoi rolls over, pulls the blanket up", 2.5, {
          speaker: "Aoi",
          text: "...five more minutes.",
        }),
        seg("Her eyes snap open", 1.5, {
          speaker: "Aoi",
          text: "...wait, what time is it?!",
          se: "Clock ticking",
        }),
      ),
      cut(
        seg("She bolts upright", 1.5, {
          se: "Door slams shut",
        }),
      ),
      cut(
        seg("Ema leans in through the doorway", 4, {
          speaker: "Ema",
          text: "Aoi! The layouts are due today!",
          se: "Phone buzzing",
        }),
        seg("Aoi sprints down the hallway", 3.5, {
          speaker: "Aoi",
          text: "We're gonna make it!",
          se: "Fast footsteps",
        }),
      ),
    ],
  },
  {
    set: ent("studio"),
    characters: [ent("aoi"), ent("honda")],
    props: [ent("layout-stack"), ent("desk"), ent("coffee-cup")],
    action: {
      description: "Aoi delivers the layouts with minutes to spare.",
    },
    dialogue: { speaker: "Honda", text: "Cutting it close, Miyamori!" },
    cuts: [
      cut(
        seg("Aoi bursts through the studio door", 2.5, {
          speaker: "Aoi",
          text: "Sorry! Layouts, coming through!",
          se: "Door bang",
        }),
      ),
      cut(
        seg("She slides the stack across Honda's desk", 3, {
          speaker: "Aoi",
          text: "All twenty cuts. Counted twice.",
          se: "Paper thump",
        }),
        seg("She slumps into a chair, exhales", 2, { se: "Chair creak" }),
      ),
      cut({
        picture: { kind: "sceneShot", sceneShot: "studio-world" },
        action: { description: "Slow pan across the production floor" },
        dialogue: { speaker: "", text: "" },
        soundEffect: { name: "Studio ambience", assetPath: "" },
        duration: 4,
      }),
    ],
  },
];
