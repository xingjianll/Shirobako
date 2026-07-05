import { useEffect } from "react";
import { api } from "../../api";
import {
  emptyCut,
  type Entity,
  type EntityId,
  type Scene,
} from "../../domain";
import type { Ontology } from "../RichText/RichText";
import "./SceneView.css";

export default function SceneView({
  sceneIndex,
  scene,
  ontology,
  onChanged,
  onClose,
}: {
  sceneIndex: number;
  scene: Scene;
  ontology: Ontology;
  onChanged: () => void;
  onClose: () => void;
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const entities = Object.values(ontology);
  const locations = entities.filter((entity) => entity.kind === "location");
  const byKind = (kind: Entity["kind"]) =>
    entities.filter((entity) => entity.kind === kind);

  const commit = async (mutate: (scene: Scene) => void) => {
    const next = structuredClone(scene);
    mutate(next);
    await api.updateScene(sceneIndex, next);
    onChanged();
  };

  const listEditor = (
    label: string,
    kind: Entity["kind"],
    list: EntityId[],
    pickList: (scene: Scene) => EntityId[],
  ) => {
    const options = byKind(kind).filter((entity) => !list.includes(entity.id));
    return (
      <div className="scene-field">
        <p className="scene-label">{label}</p>
        <div className="scene-chips">
          {list.map((id, index) => (
            <span key={id} className="scene-chip">
              {ontology[id]?.name ?? id}
              <button
                className="scene-chip-remove"
                onClick={() => commit((s) => pickList(s).splice(index, 1))}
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
                if (id) commit((s) => pickList(s).push(id));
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
            value={scene.set ?? ""}
            onChange={(e) =>
              commit((s) => {
                s.set = e.target.value || null;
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
              key={`speaker-${scene.dialogue.speaker}`}
              defaultValue={scene.dialogue.speaker}
              placeholder="speaker"
              onBlur={(e) => {
                if (e.target.value !== scene.dialogue.speaker)
                  commit((s) => {
                    s.dialogue.speaker = e.target.value;
                  });
              }}
            />
            <textarea
              className="scene-input"
              key={`text-${scene.dialogue.text}`}
              defaultValue={scene.dialogue.text}
              onBlur={(e) => {
                if (e.target.value !== scene.dialogue.text)
                  commit((s) => {
                    s.dialogue.text = e.target.value;
                  });
              }}
            />
          </div>
        </div>

        <div className="scene-field">
          <p className="scene-label">CUTS</p>
          <button
            className="save-btn"
            onClick={async () => {
              await api.createCut(sceneIndex, emptyCut());
              onChanged();
            }}
          >
            + CUT
          </button>
        </div>

        <div className="scene-field">
          <p className="scene-label">ACTION</p>
          <textarea
            className="scene-input"
            key={`action-${scene.action.description}`}
            defaultValue={scene.action.description}
            onBlur={(e) => {
              if (e.target.value !== scene.action.description)
                commit((s) => {
                  s.action.description = e.target.value;
                });
            }}
          />
        </div>
      </div>
    </div>
  );
}
