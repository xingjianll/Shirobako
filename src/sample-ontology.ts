import type { Entity, EntityId } from "./domain";

export const sampleEntities: Entity[] = [
  {
    kind: "location",
    id: "apartment",
    name: "Apartment interior — morning",
    description: "Home of [/aoi/]. Cramped, lived-in, morning light.",
    resources: [],
  },
  {
    kind: "location",
    id: "studio",
    name: "Musashino Animation — production floor",
    description: "Open-plan desks stacked with cuts and cold coffee.",
    resources: ["studio-world"],
  },
  {
    kind: "character",
    id: "aoi",
    name: "Aoi",
    description: "Production assistant. Runs on deadlines and willpower.",
    resources: ["placeholder"],
  },
  {
    kind: "character",
    id: "ema",
    name: "Ema",
    description: "Key animator, friend of [/aoi/].",
    resources: [],
  },
  {
    kind: "character",
    id: "honda",
    name: "Honda",
    description: "Production desk. Perpetually stressed.",
    resources: [],
  },
  {
    kind: "prop",
    id: "alarm-clock",
    name: "Alarm clock",
    description: "Rings every morning. Ignored by [/aoi/] every morning.",
    resources: [],
  },
  {
    kind: "prop",
    id: "phone",
    name: "Phone",
    description: "Buzzes with messages from [/ema/].",
    resources: [],
  },
  {
    kind: "prop",
    id: "layout-drafts",
    name: "Layout drafts",
    description: "Twenty cuts due today.",
    resources: [],
  },
  {
    kind: "prop",
    id: "layout-stack",
    name: "Layout stack",
    description: "The same twenty cuts, delivered.",
    resources: [],
  },
  {
    kind: "prop",
    id: "desk",
    name: "Desk",
    description: "The desk of [/honda/].",
    resources: [],
  },
  {
    kind: "prop",
    id: "coffee-cup",
    name: "Coffee cup",
    description: "Long since gone cold.",
    resources: [],
  },
];

export const entityById = (id: EntityId): Entity | undefined =>
  sampleEntities.find((entity) => entity.id === id);
