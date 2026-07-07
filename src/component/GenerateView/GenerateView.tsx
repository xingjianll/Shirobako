import { useEffect, useMemo, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { api } from "../../api";
import {
  cutsDuration,
  ENTITY_TAG,
  type Cut,
  type Entity,
  type Resource,
  type Scene,
} from "../../domain";
import {
  entityPreviewDataUrl,
  resourcePreviewDataUrl,
  type ResourceMap,
} from "../../preview";
import type { Ontology } from "../RichText/RichText";
import "./GenerateView.css";

const RATIOS = ["16:9", "4:3", "1:1", "3:4", "9:16", "21:9"];
const RESOLUTIONS = ["480p", "720p", "1080p", "2k", "4k"];
const MAX_IMAGES = 9;

const collectEntityIds = (cut: Cut): string[] => {
  const ids: string[] = [];
  for (const segment of cut.segments) {
    const texts = [
      segment.dialogue.text,
      segment.action.description,
      segment.camera.description,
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

type Asset =
  | { kind: "entity"; key: string; label: string; entity: Entity }
  | { kind: "resource"; key: string; label: string; resource: Resource };

export default function GenerateView({
  cuts,
  scenes,
  ontology,
  resources,
  style,
  onClose,
}: {
  cuts: Cut[];
  scenes: Scene[];
  ontology: Ontology;
  resources: ResourceMap;
  style: string;
  onClose: () => void;
}) {
  const [previews, setPreviews] = useState<Record<string, string>>({});
  const [ratio, setRatio] = useState("16:9");
  const [resolution, setResolution] = useState("720p");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const totalDuration = cutsDuration(cuts);

  const assets = useMemo(() => {
    const seen = new Set<string>();
    const list: Asset[] = [];

    const addEntity = (id: string) => {
      const key = `entity:${id}`;
      if (seen.has(key)) return;
      seen.add(key);
      const entity = ontology[id];
      if (entity) {
        list.push({ kind: "entity", key, label: entity.name, entity });
      }
    };
    const addResource = (id: string) => {
      const key = `resource:${id}`;
      if (seen.has(key)) return;
      seen.add(key);
      const resource = resources[id];
      if (resource) {
        list.push({
          kind: "resource",
          key,
          label: resource.caption || resource.id,
          resource,
        });
      }
    };

    for (const scene of scenes) {
      if (scene.set) addEntity(scene.set);
    }
    for (const cut of cuts) {
      for (const id of collectEntityIds(cut)) addEntity(id);
      for (const segment of cut.segments) {
        const pictureId =
          segment.picture.kind === "image"
            ? segment.picture.image
            : segment.picture.sceneShot;
        if (pictureId) addResource(pictureId);
      }
    }
    return list;
  }, [cuts, scenes, ontology, resources]);

  const entityClosure = useMemo(
    () =>
      assets.flatMap((asset) =>
        asset.kind === "entity" ? [asset.entity] : [],
      ),
    [assets],
  );

  const prompt = useMemo(() => {
    const body = {
      style,
      cuts: cuts.map((cut) => ({
        continuesToNext: cut.continuesToNext,
        segments: cut.segments.map((segment) => ({
          dialogue: segment.dialogue,
          action: segment.action.description,
          camera: segment.camera.description,
          soundEffect: segment.soundEffect.name,
          durationSeconds: segment.duration,
        })),
      })),
      entities: entityClosure.map((entity) => ({
        id: entity.id,
        kind: entity.kind,
        name: entity.name,
        description: entity.description,
      })),
    };
    return JSON.stringify(body, null, 2);
  }, [cuts, entityClosure, style]);

  useEffect(() => {
    let alive = true;
    assets.forEach((asset) => {
      const source =
        asset.kind === "entity"
          ? entityPreviewDataUrl(asset.entity)
          : resourcePreviewDataUrl(asset.resource);
      source
        .then((url) => {
          if (alive && url)
            setPreviews((prev) => ({ ...prev, [asset.key]: url }));
        })
        .catch(() => {});
    });
    return () => {
      alive = false;
    };
  }, [assets]);

  const images = assets
    .map((asset) => previews[asset.key])
    .filter(Boolean)
    .slice(0, MAX_IMAGES);

  const generate = async () => {
    setBusy(true);
    setError(null);
    try {
      const generationId = await invoke<string>("submit_generation", {
        prompt,
        images,
        duration: Math.min(15, Math.max(3, Math.round(totalDuration))),
        ratio,
        resolution,
      });
      await api.createTask({
        id: `t${Date.now()}`,
        generationId,
        status: "submitted",
        prompt,
        entities: entityClosure.map((entity) => entity.id),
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

        <div className="gen-config">
          <div className="gen-config-group">
            <p className="scene-label">RATIO</p>
            <div className="gen-chips">
              {RATIOS.map((value) => (
                <button
                  key={value}
                  className={
                    "gen-chip" + (ratio === value ? " gen-chip-on" : "")
                  }
                  onClick={() => setRatio(value)}
                >
                  {value}
                </button>
              ))}
            </div>
          </div>
          <div className="gen-config-group">
            <p className="scene-label">RESOLUTION</p>
            <div className="gen-chips">
              {RESOLUTIONS.map((value) => (
                <button
                  key={value}
                  className={
                    "gen-chip" + (resolution === value ? " gen-chip-on" : "")
                  }
                  onClick={() => setResolution(value)}
                >
                  {value}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="gen-body">
          <section className="gen-col">
            <p className="scene-label">
              ASSETS
              {assets.length > MAX_IMAGES
                ? ` · first ${MAX_IMAGES} of ${assets.length} sent`
                : ""}
            </p>
            {assets.length > 0 ? (
              <div className="gen-previews">
                {assets.map((asset) => (
                  <figure key={asset.key} className="gen-preview">
                    {previews[asset.key] ? (
                      <img src={previews[asset.key]} alt="" />
                    ) : (
                      <div className="gen-preview-pending" />
                    )}
                    <figcaption>{asset.label}</figcaption>
                  </figure>
                ))}
              </div>
            ) : (
              <p className="gen-empty">No assets referenced.</p>
            )}
          </section>

          <section className="gen-col">
            <p className="scene-label">PROMPT</p>
            <pre className="gen-json">{prompt}</pre>
          </section>
        </div>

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
