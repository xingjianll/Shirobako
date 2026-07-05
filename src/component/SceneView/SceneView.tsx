import { useEffect } from "react";
import { emptyCut, type Entity } from "../../domain";
import { useProject } from "../../project-context";
import "./SceneView.css";

export default function SceneView({
  sceneIndex,
  onClose,
}: {
  sceneIndex: number;
  onClose: () => void;
}) {
  const { project, update } = useProject();
  const scene = project.storyboard[sceneIndex];

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  if (!scene) return null;

  const entities = Object.values(project.ontology);
  const locations = entities.filter((entity) => entity.kind === "location");
  const byKind = (kind: Entity["kind"]) =>
    entities.filter((entity) => entity.kind === kind);

  const listEditor = (
    label: string,
    kind: Entity["kind"],
    list: Entity[],
    mutateList: (scene: (typeof project.storyboard)[number]) => Entity[],
  ) => {
    const options = byKind(kind).filter(
      (entity) => !list.some((present) => present.id === entity.id),
    );
    return (
      <div className="scene-field">
        <p className="scene-label">{label}</p>
        <div className="scene-chips">
          {list.map((entity, index) => (
            <span key={entity.id} className="scene-chip">
              {entity.name}
              <button
                className="scene-chip-remove"
                onClick={() =>
                  update((p) => {
                    mutateList(p.storyboard[sceneIndex]).splice(index, 1);
                  })
                }
              >
                ×
              </button>
            </span>
          ))}
          {options.length > 0 ? (
            <select
              className="scene-add"
              value=""
              onChange={(e) => {
                const id = e.target.value;
                if (!id) return;
                update((p) => {
                  const entity = p.ontology[id];
                  if (entity)
                    mutateList(p.storyboard[sceneIndex]).push(
                      structuredClone(entity),
                    );
                });
              }}
            >
              <option value="">+ add</option>
              {options.map((entity) => (
                <option key={entity.id} value={entity.id}>
                  {entity.name}
                </option>
              ))}
            </select>
          ) : null}
        </div>
      </div>
    );
  };

  return (
    <div className="scene-overlay" onClick={onClose}>
      <div className="scene-box" onClick={(e) => e.stopPropagation()}>
        <header className="scene-box-head">
          <p className="scene-box-no">
            SCENE {String(sceneIndex + 1).padStart(2, "0")}
          </p>
          <button className="play-btn" onClick={onClose}>
            ✕
          </button>
        </header>

        <div className="scene-field">
          <p className="scene-label">SET</p>
          <select
            className="scene-select"
            value={scene.set?.id ?? ""}
            onChange={(e) =>
              update((p) => {
                const entity = p.ontology[e.target.value];
                p.storyboard[sceneIndex].set = entity
                  ? structuredClone(entity)
                  : null;
              })
            }
          >
            <option value="">—</option>
            {locations.map((entity) => (
              <option key={entity.id} value={entity.id}>
                {entity.name}
              </option>
            ))}
          </select>
        </div>

        {listEditor("CHARACTERS", "character", scene.characters, (s) => s.characters)}
        {listEditor("PROPS", "prop", scene.props, (s) => s.props)}

        <div className="scene-field">
          <p className="scene-label">DIALOGUE</p>
          <div className="scene-dialogue">
            <input
              className="scene-input scene-speaker"
              value={scene.dialogue.speaker}
              placeholder="speaker"
              onChange={(e) =>
                update((p) => {
                  p.storyboard[sceneIndex].dialogue.speaker = e.target.value;
                })
              }
            />
            <textarea
              className="scene-input"
              value={scene.dialogue.text}
              onChange={(e) =>
                update((p) => {
                  p.storyboard[sceneIndex].dialogue.text = e.target.value;
                })
              }
            />
          </div>
        </div>

        <div className="scene-field">
          <p className="scene-label">CUTS</p>
          <button
            className="save-btn"
            onClick={() =>
              update((p) => {
                p.storyboard[sceneIndex].cuts.push(emptyCut());
              })
            }
          >
            + CUT
          </button>
        </div>

        <div className="scene-field">
          <p className="scene-label">ACTION</p>
          <textarea
            className="scene-input"
            value={scene.action.description}
            onChange={(e) =>
              update((p) => {
                p.storyboard[sceneIndex].action.description = e.target.value;
              })
            }
          />
        </div>
      </div>
    </div>
  );
}
