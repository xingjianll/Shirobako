import { useEffect, useState } from "react";
import type { Picture, ResourceId } from "../../domain";
import { renderShot } from "../../preview";
import { resourceUrl, useProject } from "../../project-context";

function SceneShot({ world }: { world: ResourceId }) {
  const handle = useProject();
  const [src, setSrc] = useState<string | null>(null);
  const url = resourceUrl(handle, world);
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

export default function PictureView({ picture }: { picture: Picture }) {
  const handle = useProject();
  switch (picture.kind) {
    case "image": {
      const url = picture.image ? resourceUrl(handle, picture.image) : "";
      return url ? <img src={url} alt="" /> : null;
    }
    case "sceneShot":
      return picture.sceneShot ? <SceneShot world={picture.sceneShot} /> : null;
  }
}
