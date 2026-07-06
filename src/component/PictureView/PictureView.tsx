import { useEffect, useState } from "react";
import type { Picture, Resource } from "../../domain";
import {
  isWorld,
  renderShot,
  resourcePreviewUrl,
  type ResourceMap,
} from "../../preview";

function ResourceImage({ resource }: { resource: Resource }) {
  const [src, setSrc] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    const source = isWorld(resource.path)
      ? renderShot(resource)
      : resourcePreviewUrl(resource);
    source
      .then((url) => {
        if (alive && url) setSrc(url);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [resource.id, resource.path]);
  return src ? <img src={src} alt="" /> : null;
}

export default function PictureView({
  picture,
  resources,
}: {
  picture: Picture;
  resources: ResourceMap;
}) {
  const id = picture.kind === "image" ? picture.image : picture.sceneShot;
  const resource = id ? resources[id] : undefined;
  return resource ? <ResourceImage resource={resource} /> : null;
}
