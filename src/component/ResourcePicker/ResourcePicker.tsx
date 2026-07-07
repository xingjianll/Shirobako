import {
  imagePicture,
  sceneShotPicture,
  type Resource,
  type ResourceId,
} from "../../domain";
import { isWorld, type ResourceMap } from "../../preview";
import PictureView from "../PictureView/PictureView";
import "./ResourcePicker.css";

export default function ResourcePicker({
  resources,
  exclude,
  onPick,
  onClose,
}: {
  resources: ResourceMap;
  exclude?: ResourceId[];
  onPick: (resource: Resource) => void;
  onClose: () => void;
}) {
  const excluded = new Set(exclude ?? []);
  const all = Object.values(resources).filter(
    (resource) => !excluded.has(resource.id),
  );
  return (
    <div className="scene-overlay" onClick={onClose}>
      <div className="picker-box" onClick={(e) => e.stopPropagation()}>
        <header className="picker-head">
          <p className="picker-title">SELECT RESOURCE</p>
          <button className="pic-play" onClick={onClose}>
            ✕
          </button>
        </header>
        {all.length > 0 ? (
          <div className="picker-grid">
            {all.map((resource) => (
              <button
                key={resource.id}
                className="picker-item"
                onClick={() => onPick(resource)}
              >
                <div className="picker-thumb">
                  <PictureView
                    picture={
                      isWorld(resource.path)
                        ? sceneShotPicture(resource.id)
                        : imagePicture(resource.id)
                    }
                    resources={resources}
                  />
                </div>
                <p className="picker-caption">
                  {resource.caption || resource.id}
                </p>
              </button>
            ))}
          </div>
        ) : (
          <p className="picker-empty">No selectable resources.</p>
        )}
      </div>
    </div>
  );
}
