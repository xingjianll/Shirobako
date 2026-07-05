import { useRef, useState, type ReactNode } from "react";
import type { Entity, EntityId } from "../../domain";
import { useProject } from "../../project-context";
import { uploadResource } from "../../upload";
import ResourceCard from "../ResourceCard/ResourceCard";
import Tap from "../Tap/Tap";
import "../Storyboard/Storyboard.css";
import "./Ontology.css";

const KINDS: [Entity["kind"], string, string][] = [
  ["location", "LOCATIONS", "LOCATION"],
  ["character", "CHARACTERS", "CHARACTER"],
  ["prop", "PROPS", "PROP"],
];

const newEntityId = (kind: Entity["kind"], existing: EntityId[]): EntityId => {
  let n = 1;
  while (existing.includes(`${kind}-${n}`)) n++;
  return `${kind}-${n}`;
};

export default function Ontology({ nav }: { nav: ReactNode }) {
  const { project, update } = useProject();
  const entities = Object.values(project.ontology);
  const [selectedId, setSelectedId] = useState<EntityId | null>(
    entities[0]?.id ?? null,
  );
  const uploadRef = useRef<HTMLInputElement>(null);

  const selected = entities.find((entity) => entity.id === selectedId) ?? null;
  const kindMeta = selected
    ? KINDS.find(([kind]) => kind === selected.kind)
    : null;
  const linked = selected
    ? selected.resources
        .map((id) => project.resources[id])
        .filter((resource) => resource !== undefined)
    : [];

  const addEntity = (kind: Entity["kind"]) => {
    const id = newEntityId(
      kind,
      entities.map((entity) => entity.id),
    );
    update((p) => {
      p.ontology[id] = {
        kind,
        id,
        name: "Untitled",
        description: "",
        resources: [],
      };
    });
    setSelectedId(id);
  };

  const uploadToEntity = async (file: File) => {
    if (!selected) return;
    const id = selected.id;
    const resource = await uploadResource(file);
    update((p) => {
      p.resources[resource.id] = resource;
      p.ontology[id]?.resources.push(resource.id);
    });
  };

  return (
    <main className="sheet">
      <Tap />
      <div className="ontology">
        <aside className="entity-list">
          {KINDS.map(([kind, plural]) => {
            const list = entities.filter((entity) => entity.kind === kind);
            return (
              <section key={kind}>
                <h2 className="entity-group">
                  {plural}
                  <button
                    className="entity-add"
                    onClick={() => addEntity(kind)}
                  >
                    ＋
                  </button>
                </h2>
                {list.map((entity) => (
                  <button
                    key={entity.id}
                    className={
                      entity.id === selectedId
                        ? "entity-item entity-item-active"
                        : "entity-item"
                    }
                    onClick={() => setSelectedId(entity.id)}
                  >
                    <span className="entity-item-name">{entity.name}</span>
                    <span className="entity-item-id">{entity.id}</span>
                  </button>
                ))}
              </section>
            );
          })}
        </aside>
        <section className="entity-detail">
          {selected && kindMeta ? (
            <>
              <p className="entity-kind">{kindMeta[2]}</p>
              <header className="entity-title">
                <input
                  className="entity-name-input"
                  value={selected.name}
                  onChange={(e) =>
                    update((p) => {
                      const entity = p.ontology[selected.id];
                      if (entity) entity.name = e.target.value;
                    })
                  }
                />
                <span className="entity-id">{selected.id}</span>
              </header>
              <textarea
                className="entity-desc-input"
                value={selected.description}
                placeholder="Description — reference entities with [/id/]"
                onChange={(e) =>
                  update((p) => {
                    const entity = p.ontology[selected.id];
                    if (entity) entity.description = e.target.value;
                  })
                }
              />
              <h3 className="entity-res-head">
                RESOURCES
                <button
                  className="entity-add"
                  onClick={() => uploadRef.current?.click()}
                >
                  ＋ UPLOAD
                </button>
              </h3>
              <input
                ref={uploadRef}
                type="file"
                className="pic-upload-input"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) uploadToEntity(file);
                  e.target.value = "";
                }}
              />
              {linked.length > 0 ? (
                <div className="entity-res-grid">
                  {linked.map((resource) => (
                    <ResourceCard key={resource.id} resource={resource} />
                  ))}
                </div>
              ) : (
                <p className="entity-res-empty">No resources linked.</p>
              )}
            </>
          ) : (
            <p className="entity-res-empty">Select or create an entity.</p>
          )}
        </section>
      </div>
      <footer className="masthead">
        {nav}
        <p className="mast-total">{entities.length} entities</p>
      </footer>
    </main>
  );
}
