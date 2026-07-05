import type { Resource } from "../../domain";
import { useProject } from "../../project-context";
import PictureView from "../PictureView/PictureView";
import "./ResourceCard.css";

const isWorld = (path: string) => /\.(json|glb|gltf)$/.test(path);

export default function ResourceCard({ resource }: { resource: Resource }) {
  const { update } = useProject();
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
      <input
        className="resource-caption"
        value={resource.caption}
        placeholder="caption"
        onChange={(e) =>
          update((p) => {
            const target = p.resources[resource.id];
            if (target) target.caption = e.target.value;
          })
        }
      />
    </article>
  );
}
