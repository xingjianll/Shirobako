import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { api } from "../../api";
import type { Entity, EntityId, Resource } from "../../domain";
import type { ResourceMap } from "../../preview";
import { uploadResource } from "../../upload";
import type { Ontology as OntologyMap } from "../RichText/RichText";
import ResourceCard from "../ResourceCard/ResourceCard";
import ResourcePicker from "../ResourcePicker/ResourcePicker";
import RichText from "../RichText/RichText";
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

export default function Ontology({
  version,
  nav,
}: {
  version: number;
  nav: ReactNode;
}) {
  const [ontology, setOntology] = useState<OntologyMap>({});
  const [resources, setResources] = useState<ResourceMap>({});
  const [selectedId, setSelectedId] = useState<EntityId | null>(null);
  const [picking, setPicking] = useState(false);
  const uploadRef = useRef<HTMLInputElement>(null);

  const load = useCallback(async () => {
    const [entities, resourceMap] = await Promise.all([
      api.getOntology(),
      api.getResources(),
    ]);
    setOntology(entities);
    setResources(resourceMap);
    setSelectedId((prev) =>
      prev && entities[prev] ? prev : (Object.keys(entities)[0] ?? null),
    );
  }, []);

  useEffect(() => {
    load();
  }, [load, version]);

  const entities = Object.values(ontology);
  const selected = selectedId ? (ontology[selectedId] ?? null) : null;
  const kindMeta = selected
    ? KINDS.find(([kind]) => kind === selected.kind)
    : null;
  const linked = selected
    ? selected.resources
        .map((id) => resources[id])
        .filter((resource) => resource !== undefined)
    : [];

  const addEntity = async (kind: Entity["kind"]) => {
    const id = newEntityId(
      kind,
      entities.map((entity) => entity.id),
    );
    await api.createEntity({
      kind,
      id,
      name: "Untitled",
      description: "",
      resources: [],
    });
    await load();
    setSelectedId(id);
  };

  const uploadToEntity = async (file: File) => {
    if (!selected) return;
    const resource = await uploadResource(file);
    await api.updateEntity({
      ...selected,
      resources: [...selected.resources, resource.id],
    });
    await load();
  };

  const linkToEntity = async (resource: Resource) => {
    if (!selected) return;
    setPicking(false);
    if (selected.resources.includes(resource.id)) return;
    await api.updateEntity({
      ...selected,
      resources: [...selected.resources, resource.id],
    });
    await load();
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
                  key={`${selected.id}-name-${selected.name}`}
                  defaultValue={selected.name}
                  onBlur={async (e) => {
                    if (e.target.value !== selected.name) {
                      await api.updateEntity({
                        ...selected,
                        name: e.target.value,
                      });
                      await load();
                    }
                  }}
                />
                <span className="entity-id">{selected.id}</span>
              </header>
              <textarea
                className="entity-desc-input"
                key={`${selected.id}-desc-${selected.description}`}
                defaultValue={selected.description}
                placeholder="Description — reference entities with [/id/]"
                onBlur={async (e) => {
                  if (e.target.value !== selected.description) {
                    await api.updateEntity({
                      ...selected,
                      description: e.target.value,
                    });
                    await load();
                  }
                }}
              />
              {selected.description ? (
                <p className="entity-desc-view">
                  <RichText text={selected.description} ontology={ontology} />
                </p>
              ) : null}
              <h3 className="entity-res-head">
                RESOURCES
                <span className="entity-res-actions">
                  <button
                    className="entity-add"
                    onClick={() => setPicking(true)}
                  >
                    ＋ SELECT
                  </button>
                  <button
                    className="entity-add"
                    onClick={() => uploadRef.current?.click()}
                  >
                    ＋ UPLOAD
                  </button>
                </span>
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
                    <ResourceCard
                      key={resource.id}
                      resource={resource}
                      resources={resources}
                      onChanged={load}
                    />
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
      {picking && selected ? (
        <ResourcePicker
          resources={resources}
          exclude={selected.resources}
          onPick={linkToEntity}
          onClose={() => setPicking(false)}
        />
      ) : null}
      <footer className="masthead">
        {nav}
        <p className="mast-total">{entities.length} entities</p>
      </footer>
    </main>
  );
}
