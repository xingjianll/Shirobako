import { imagePicture, sceneShotPicture, type Resource } from "../../domain";
import { api } from "../../api";
import type { ResourceMap } from "../../preview";
import PictureView from "../PictureView/PictureView";
import "./ResourceCard.css";

const isWorld = (path: string) => /\.(json|glb|gltf)$/.test(path);

export default function ResourceCard({
  resource,
  resources,
  onChanged,
}: {
  resource: Resource;
  resources: ResourceMap;
  onChanged: () => void;
}) {
  return (
    <article className="resource-card">
      <div className="resource-thumb">
        <PictureView
          picture={
            isWorld(resource.path)
              ? sceneShotPicture(resource.id)
              : imagePicture(resource.id)
          }
          resources={resources}
        />
      </div>
      <p className="resource-id">{resource.id}</p>
      <p className="resource-path">{resource.path}</p>
      <input
        className="resource-caption"
        key={`${resource.id}-${resource.caption}`}
        defaultValue={resource.caption}
        placeholder="caption"
        onBlur={async (e) => {
          const caption = e.target.value;
          if (caption === resource.caption) return;
          await api.updateResource({ ...resource, caption });
          onChanged();
        }}
      />
    </article>
  );
}
