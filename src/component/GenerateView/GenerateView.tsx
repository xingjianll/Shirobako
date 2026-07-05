import { useEffect, useMemo, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { api } from "../../api";
import {
  cutsDuration,
  ENTITY_TAG,
  type Cut,
  type Entity,
  type Scene,
} from "../../domain";
import { entityPreview, type ResourceMap } from "../../preview";
import type { Ontology } from "../RichText/RichText";
import "./GenerateView.css";

export type CutRef = { sceneIndex: number; cutIndex: number };

const collectEntityIds = (cut: Cut): string[] => {
  const ids: string[] = [];
  for (const segment of cut.segments) {
    const texts = [
      segment.dialogue.speaker,
      segment.dialogue.text,
      segment.action.description,
      segment.soundEffect.name,
    ];
    for (const text of texts) {
      for (const match of text.matchAll(ENTITY_TAG)) {
        ids.push(match[1]);
      }
    }
  }
  return ids;
};

export default function GenerateView({
  selection,
  scenes,
  ontology,
  resources,
  dir,
  onClose,
}: {
  selection: CutRef[];
  scenes: Scene[];
  ontology: Ontology;
  resources: ResourceMap;
  dir: string;
  onClose: () => void;
}) {
  const [previews, setPreviews] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const cuts = selection
    .map((ref) => scenes[ref.sceneIndex]?.cuts[ref.cutIndex])
    .filter((cut): cut is Cut => cut !== undefined);
  const totalDuration = cutsDuration(cuts);

  const closure = useMemo(() => {
    const seen = new Set<string>();
    const entities: Entity[] = [];
    for (const cut of cuts) {
      for (const id of collectEntityIds(cut)) {
        if (seen.has(id)) continue;
        seen.add(id);
        const entity = ontology[id];
        if (entity) entities.push(entity);
      }
    }
    return entities;
  }, [scenes, selection, ontology]);

  const prompt = useMemo(() => {
    const body = {
      cuts: cuts.map((cut) => ({
        segments: cut.segments.map((segment) => ({
          dialogue: segment.dialogue,
          action: segment.action.description,
          soundEffect: segment.soundEffect.name,
          durationSeconds: segment.duration,
        })),
      })),
      entities: closure.map((entity) => ({
        id: entity.id,
        kind: entity.kind,
        name: entity.name,
        description: entity.description,
      })),
    };
    return JSON.stringify(body, null, 2);
  }, [cuts, closure]);

  useEffect(() => {
    let alive = true;
    closure.forEach((entity) => {
      entityPreview(dir, resources, entity)
        .preview()
        .then((url) => {
          if (alive && url)
            setPreviews((prev) => ({ ...prev, [entity.id]: url }));
        })
        .catch(() => {});
    });
    return () => {
      alive = false;
    };
  }, [closure, dir, resources]);

  const generate = async () => {
    setBusy(true);
    setError(null);
    try {
      const images = closure
        .map((entity) => previews[entity.id])
        .filter(Boolean);
      const generationId = await invoke<string>("submit_generation", {
        prompt,
        images,
        duration: Math.min(15, Math.max(3, Math.round(totalDuration))),
      });
      await api.createTask({
        id: `t${Date.now()}`,
        generationId,
        status: "submitted",
        prompt,
        entities: closure.map((entity) => entity.id),
        videoUrl: "",
        createdAt: new Date().toISOString(),
      });
      onClose();
    } catch (e) {
      setError(String(e));
      setBusy(false);
    }
  };

  return (
    <div className="scene-overlay" onClick={onClose}>
      <div className="gen-box" onClick={(e) => e.stopPropagation()}>
        <header className="gen-head">
          <p className="gen-title">
            GENERATE · {cuts.length} cuts · {totalDuration.toFixed(1)}s / 15s
          </p>
          <button className="play-btn" onClick={onClose}>
            ✕
          </button>
        </header>

        <p className="scene-label">CLOSURE</p>
        {closure.length > 0 ? (
          <div className="gen-previews">
            {closure.map((entity) => (
              <figure key={entity.id} className="gen-preview">
                {previews[entity.id] ? (
                  <img src={previews[entity.id]} alt="" />
                ) : (
                  <div className="gen-preview-pending" />
                )}
                <figcaption>{entity.name}</figcaption>
              </figure>
            ))}
          </div>
        ) : (
          <p className="gen-empty">No entities referenced.</p>
        )}

        <p className="scene-label">PROMPT</p>
        <pre className="gen-json">{prompt}</pre>

        {error ? <p className="gen-error">{error}</p> : null}

        <footer className="gen-foot">
          <button
            className="save-btn"
            disabled={busy || totalDuration >= 15 || cuts.length === 0}
            onClick={generate}
          >
            {busy ? "SUBMITTING…" : "GENERATE"}
          </button>
        </footer>
      </div>
    </div>
  );
}
