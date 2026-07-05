import type { Resource } from "../../domain";
import PictureView from "../PictureView/PictureView";
import "./ResourceCard.css";

const isWorld = (path: string) => /\.(json|glb|gltf)$/.test(path);

export default function ResourceCard({ resource }: { resource: Resource }) {
  return (
    <article className="resource-card">
      <div className="resource-thumb">
        <PictureView
          picture={
            isWorld(resource.path)
              ? { kind: "sceneShot", sceneShot: resource.id }
              : { kind: "image", image: resource.id }
          }
        />
      </div>
      <p className="resource-id">{resource.id}</p>
      <p className="resource-path">{resource.path}</p>
    </article>
  );
}
