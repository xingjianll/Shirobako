import type { ResourceId } from "./resource";

export type PictureReference = {
  composition: boolean;
  character: boolean;
  objects: boolean;
  style: boolean;
  overlay: boolean;
};

export type Picture =
  | ({ kind: "image"; image: ResourceId } & PictureReference)
  | ({ kind: "sceneShot"; sceneShot: ResourceId } & PictureReference);

export const emptyReference = (): PictureReference => ({
  composition: false,
  character: false,
  objects: false,
  style: false,
  overlay: false,
});

export const imagePicture = (image: ResourceId): Picture => ({
  kind: "image",
  image,
  ...emptyReference(),
});

export const sceneShotPicture = (sceneShot: ResourceId): Picture => ({
  kind: "sceneShot",
  sceneShot,
  ...emptyReference(),
});
