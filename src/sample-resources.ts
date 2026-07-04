import type { Resource, ResourceId } from "./domain";

export const sampleResources: Resource[] = [
  { id: "placeholder", path: "/placeholder.svg" },
  { id: "studio-world", path: "/sample-world.json" },
];

export const resourcePath = (id: ResourceId): string =>
  sampleResources.find((resource) => resource.id === id)?.path ?? id;
