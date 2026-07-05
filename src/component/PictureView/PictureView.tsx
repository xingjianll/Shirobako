import { useEffect, useState } from "react";
import type { Picture, ResourceId } from "../../domain";
import { renderShot, resourceUrl, type ResourceMap } from "../../preview";

function SceneShot({
  world,
  dir,
  resources,
}: {
  world: ResourceId;
  dir: string;
  resources: ResourceMap;
}) {
  const [src, setSrc] = useState<string | null>(null);
  const url = resourceUrl(dir, resources, world);
  useEffect(() => {
    if (!url) return;
    let alive = true;
    renderShot(url)
      .then((rendered) => {
        if (alive) setSrc(rendered);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [url]);
  return src ? <img src={src} alt="" /> : null;
}

export default function PictureView({
  picture,
  dir,
  resources,
}: {
  picture: Picture;
  dir: string;
  resources: ResourceMap;
}) {
  switch (picture.kind) {
    case "image": {
      const url = picture.image
        ? resourceUrl(dir, resources, picture.image)
        : "";
      return url ? <img src={url} alt="" /> : null;
    }
    case "sceneShot":
      return picture.sceneShot ? (
        <SceneShot world={picture.sceneShot} dir={dir} resources={resources} />
      ) : null;
  }
}
