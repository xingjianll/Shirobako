import { useEffect, useMemo, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { api } from "../../api";
import {
  cutsDuration,
  type Cut,
  type Provider,
  type Scene,
} from "../../domain";
import {
  entityPreviewDataUrl,
  resourcePreviewDataUrl,
  type ResourceMap,
} from "../../preview";
import type { Ontology } from "../RichText/RichText";
import PromptEditor from "./PromptEditor";
import { collectAssets, compilePrompt } from "./prompt";
import "./GenerateView.css";

const PROVIDERS: Provider[] = ["byteplus", "openrouter"];
const RATIOS = ["16:9", "4:3", "1:1", "3:4", "9:16", "21:9"];
const RESOLUTIONS = ["480p", "720p", "1080p", "2K", "4K"];
const MAX_IMAGES = 9;

export default function GenerateView({
  cuts,
  scenes,
  ontology,
  resources,
  style,
  onStyleSaved,
  onClose,
}: {
  cuts: Cut[];
  scenes: Scene[];
  ontology: Ontology;
  resources: ResourceMap;
  style: string;
  onStyleSaved: (style: string) => void;
  onClose: () => void;
}) {
  const [previews, setPreviews] = useState<Record<string, string>>({});
  const [provider, setProvider] = useState<Provider>("byteplus");
  const [ratio, setRatio] = useState("16:9");
  const [resolution, setResolution] = useState("720p");
  const [styleText, setStyleText] = useState(style);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const totalDuration = cutsDuration(cuts);

  const assets = useMemo(
    () => collectAssets(cuts, scenes, ontology, resources),
    [cuts, scenes, ontology, resources],
  );

  const compiled = useMemo(
    () =>
      compilePrompt({
        style: styleText,
        cuts,
        scenes,
        ontology,
        assets,
        maxImages: MAX_IMAGES,
      }),
    [styleText, cuts, scenes, ontology, assets],
  );

  const [prompt, setPrompt] = useState(compiled);
  useEffect(() => setPrompt(compiled), [compiled]);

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
        .catch((e) => {
          if (alive) setError(`Failed to prepare ${asset.label}: ${e}`);
        });
    });
    return () => {
      alive = false;
    };
  }, [assets]);

  const referenced = assets.slice(0, MAX_IMAGES);
  const imagesReady = referenced.every((asset) => previews[asset.key]);
  const images = referenced
    .map((asset) => previews[asset.key])
    .filter(Boolean);

  const generate = async () => {
    setBusy(true);
    setError(null);
    try {
      const entityIds = assets.flatMap((asset) =>
        asset.kind === "entity" ? [asset.entity.id] : [],
      );
      const generationId = await invoke<string>("submit_generation", {
        prompt,
        images,
        duration: Math.min(15, Math.max(3, Math.round(totalDuration))),
        ratio,
        resolution,
        provider,
      });
      await api.createTask({
        id: `t${Date.now()}`,
        generationId,
        provider,
        status: "submitted",
        prompt,
        entities: entityIds,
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

        <div className="gen-style">
          <p className="scene-label">STYLE</p>
          <input
            className="gen-style-input"
            value={styleText}
            placeholder="global style, applied to every generation in this project"
            onChange={(e) => setStyleText(e.target.value)}
            onBlur={() => {
              if (styleText !== style) {
                api
                  .updateStyle(styleText)
                  .then(() => onStyleSaved(styleText))
                  .catch((e) => setError(String(e)));
              }
            }}
          />
        </div>

        <div className="gen-config">
          <div className="gen-config-group">
            <p className="scene-label">PROVIDER</p>
            <div className="gen-chips">
              {PROVIDERS.map((value) => (
                <button
                  key={value}
                  className={
                    "gen-chip" + (provider === value ? " gen-chip-on" : "")
                  }
                  onClick={() => setProvider(value)}
                >
                  {value.toUpperCase()}
                </button>
              ))}
            </div>
          </div>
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
          <section className="gen-col gen-col-assets">
            <p className="scene-label">
              ASSETS
              {assets.length > MAX_IMAGES
                ? ` · first ${MAX_IMAGES} of ${assets.length} sent`
                : ""}
            </p>
            {assets.length > 0 ? (
              <div className="gen-previews">
                {assets.map((asset, index) => (
                  <figure key={asset.key} className="gen-preview">
                    {previews[asset.key] ? (
                      <img src={previews[asset.key]} alt="" />
                    ) : (
                      <div className="gen-preview-pending" />
                    )}
                    <figcaption>
                      {index < MAX_IMAGES ? (
                        <span className="gen-preview-ref">
                          @Image {index + 1}
                        </span>
                      ) : null}
                      {asset.label}
                    </figcaption>
                  </figure>
                ))}
              </div>
            ) : (
              <p className="gen-empty">No assets referenced.</p>
            )}
          </section>

          <section className="gen-col">
            <p className="scene-label">PROMPT</p>
            <PromptEditor value={prompt} onChange={setPrompt} />
          </section>
        </div>

        {error ? <p className="gen-error">{error}</p> : null}

        <footer className="gen-foot">
          <button
            className="save-btn"
            disabled={
              busy || totalDuration >= 15 || cuts.length === 0 || !imagesReady
            }
            onClick={generate}
          >
            {busy
              ? "SUBMITTING…"
              : imagesReady
                ? "GENERATE"
                : "PREPARING IMAGES…"}
          </button>
        </footer>
      </div>
    </div>
  );
}
