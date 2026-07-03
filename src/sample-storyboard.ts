import type { Scene } from "./cut";

export const sampleScenes: Scene[] = [
  {
    set: { name: "Apartment interior — morning" },
    characters: [{ name: "Aoi" }, { name: "Ema" }],
    props: [{ name: "Alarm clock" }, { name: "Phone" }, { name: "Layout drafts" }],
    action: {
      description: "Aoi oversleeps on layout deadline day and races to the studio.",
    },
    dialogue: { speaker: "Aoi", text: "We're gonna make it!" },
    cuts: [
      {
        background: { imagePath: "" },
        segments: [
          {
            picture: { layoutPath: "/placeholder.svg", gengaPath: "" },
            action: { description: "Alarm clock rattles on the desk" },
            dialogue: { speaker: "", text: "" },
            soundEffect: { name: "Alarm clock ringing", assetPath: "" },
            duration: 3,
          },
        ],
      },
      {
        background: { imagePath: "" },
        segments: [
          {
            picture: { layoutPath: "/placeholder.svg", gengaPath: "" },
            action: { description: "Aoi rolls over, pulls the blanket up" },
            dialogue: { speaker: "Aoi", text: "...five more minutes." },
            soundEffect: { name: "", assetPath: "" },
            duration: 2.5,
          },
          {
            picture: { layoutPath: "/placeholder.svg", gengaPath: "" },
            action: { description: "Her eyes snap open" },
            dialogue: { speaker: "Aoi", text: "...wait, what time is it?!" },
            soundEffect: { name: "Clock ticking", assetPath: "" },
            duration: 1.5,
          },
        ],
      },
      {
        background: { imagePath: "" },
        segments: [
          {
            picture: { layoutPath: "/placeholder.svg", gengaPath: "" },
            action: { description: "She bolts upright" },
            dialogue: { speaker: "", text: "" },
            soundEffect: { name: "Door slams shut", assetPath: "" },
            duration: 1.5,
          },
        ],
      },
      {
        background: { imagePath: "" },
        segments: [
          {
            picture: { layoutPath: "/placeholder.svg", gengaPath: "" },
            action: { description: "Ema leans in through the doorway" },
            dialogue: { speaker: "Ema", text: "Aoi! The layouts are due today!" },
            soundEffect: { name: "Phone buzzing", assetPath: "" },
            duration: 4,
          },
          {
            picture: { layoutPath: "/placeholder.svg", gengaPath: "" },
            action: { description: "Aoi sprints down the hallway" },
            dialogue: { speaker: "Aoi", text: "We're gonna make it!" },
            soundEffect: { name: "Fast footsteps", assetPath: "" },
            duration: 3.5,
          },
        ],
      },
    ],
  },
  {
    set: { name: "Musashino Animation — production floor" },
    characters: [{ name: "Aoi" }, { name: "Honda" }],
    props: [{ name: "Layout stack" }, { name: "Desk" }, { name: "Coffee cup" }],
    action: {
      description: "Aoi delivers the layouts with minutes to spare.",
    },
    dialogue: { speaker: "Honda", text: "Cutting it close, Miyamori!" },
    cuts: [
      {
        background: { imagePath: "" },
        segments: [
          {
            picture: { layoutPath: "/placeholder.svg", gengaPath: "" },
            action: { description: "Aoi bursts through the studio door" },
            dialogue: { speaker: "Aoi", text: "Sorry! Layouts, coming through!" },
            soundEffect: { name: "Door bang", assetPath: "" },
            duration: 2.5,
          },
        ],
      },
      {
        background: { imagePath: "" },
        segments: [
          {
            picture: { layoutPath: "/placeholder.svg", gengaPath: "" },
            action: { description: "She slides the stack across Honda's desk" },
            dialogue: { speaker: "Aoi", text: "All twenty cuts. Counted twice." },
            soundEffect: { name: "Paper thump", assetPath: "" },
            duration: 3,
          },
          {
            picture: { layoutPath: "/placeholder.svg", gengaPath: "" },
            action: { description: "She slumps into a chair, exhales" },
            dialogue: { speaker: "", text: "" },
            soundEffect: { name: "Chair creak", assetPath: "" },
            duration: 2,
          },
        ],
      },
      {
        background: { imagePath: "" },
        segments: [
          {
            picture: { layoutPath: "/placeholder.svg", gengaPath: "" },
            action: { description: "Slow pan across the production floor" },
            dialogue: { speaker: "", text: "" },
            soundEffect: { name: "Studio ambience", assetPath: "" },
            duration: 4,
          },
        ],
      },
    ],
  },
];
