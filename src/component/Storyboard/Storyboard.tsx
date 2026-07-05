import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { api } from "../../api";
import {
  cutsDuration,
  emptyCut,
  segmentCount,
  type Cut,
  type Entity,
  type EntityId,
  type RichText as RichTextValue,
  type Scene,
  type Segment,
} from "../../domain";
import { entityPreview, type ResourceMap } from "../../preview";
import { uploadResource } from "../../upload";
import Player, { buildPlaylist } from "../Player/Player";
import PictureView from "../PictureView/PictureView";
import RichText, { type Ontology } from "../RichText/RichText";
import SceneView from "../SceneView/SceneView";
import GenerateView, { type CutRef } from "../GenerateView/GenerateView";
import Tap from "../Tap/Tap";
import "./Storyboard.css";

const HEADERS: string[] = [
  "CUT",
  "PICTURE",
  "DIALOGUE",
  "ACTION",
  "SOUNDEFFECT",
  "DUR",
];

type SegmentField = "dialogue" | "action" | "soundEffect";

const fieldValue = (segment: Segment, field: SegmentField): RichTextValue => {
  switch (field) {
    case "dialogue":
      return segment.dialogue.text;
    case "action":
      return segment.action.description;
    case "soundEffect":
      return segment.soundEffect.name;
  }
};

const withFieldValue = (
  cut: Cut,
  segmentIndex: number,
  field: SegmentField,
  value: RichTextValue,
): Cut => {
  const next = structuredClone(cut);
  const segment = next.segments[segmentIndex];
  switch (field) {
    case "dialogue":
      segment.dialogue.text = value;
      break;
    case "action":
      segment.action.description = value;
      break;
    case "soundEffect":
      segment.soundEffect.name = value;
      break;
  }
  return next;
};

const formatSeconds = (seconds: number) => `${seconds.toFixed(1)}s`;

function SlatePreview({
  entity,
  dir,
  resources,
}: {
  entity: Entity;
  dir: string;
  resources: ResourceMap;
}) {
  const [src, setSrc] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    entityPreview(dir, resources, entity)
      .preview()
      .then((url) => {
        if (alive && url) setSrc(url);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [dir, entity.id, entity.resources.join(",")]);
  return src ? (
    <div className="slate-preview">
      <img src={src} alt="" />
    </div>
  ) : null;
}

function SlateCell({
  scene,
  sceneIndex,
  rowCount,
  ontology,
  dir,
  resources,
  onOpen,
}: {
  scene: Scene;
  sceneIndex: number;
  rowCount: number;
  ontology: Ontology;
  dir: string;
  resources: ResourceMap;
  onOpen: () => void;
}) {
  const set = scene.set ? ontology[scene.set] : undefined;
  const names = (ids: EntityId[]) =>
    ids.map((id) => ontology[id]?.name ?? id).join(" · ");
  return (
    <td className="slate-cell" rowSpan={rowCount} onClick={onOpen}>
      <div className="slate-wrap">
        <p className="scene-no">
          SCENE {String(sceneIndex + 1).padStart(2, "0")}
        </p>
        <div className="slate-scroll">
          <div className="slate-inner">
            <div className="slate-body">
              <h2 className="scene-title">{set ? set.name : "—"}</h2>
              {set && set.resources.length > 0 ? (
                <SlatePreview entity={set} dir={dir} resources={resources} />
              ) : null}
              <dl className="meta">
                <div>
                  <dt>Characters</dt>
                  <dd>{names(scene.characters)}</dd>
                </div>
                <div>
                  <dt>Props</dt>
                  <dd>{names(scene.props)}</dd>
                </div>
              </dl>
            </div>
          </div>
          <div className="stats-zone">
            <dl className="stats">
              <div className="stat">
                <dt>Cuts</dt>
                <dd>{scene.cuts.length}</dd>
              </div>
              <div className="stat">
                <dt>Dur</dt>
                <dd>{formatSeconds(cutsDuration(scene.cuts))}</dd>
              </div>
            </dl>
          </div>
        </div>
        <div className="stats-spacer" />
      </div>
    </td>
  );
}

function PictureCell({
  segment,
  dir,
  resources,
  onUpload,
}: {
  segment: Segment;
  dir: string;
  resources: ResourceMap;
  onUpload: (file: File) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  return (
    <td className="pic-cell">
      <div className="picture">
        <PictureView picture={segment.picture} dir={dir} resources={resources} />
        <button
          className="pic-upload"
          onClick={() => inputRef.current?.click()}
        >
          ↑
        </button>
        <input
          ref={inputRef}
          type="file"
          accept="image/*"
          className="pic-upload-input"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) onUpload(file);
            e.target.value = "";
          }}
        />
      </div>
    </td>
  );
}

export default function Storyboard({
  dir,
  version,
  nav,
}: {
  dir: string;
  version: number;
  nav: ReactNode;
}) {
  const [scenes, setScenes] = useState<Scene[]>([]);
  const [ontology, setOntology] = useState<Ontology>({});
  const [resources, setResources] = useState<ResourceMap>({});
  const [playerIndex, setPlayerIndex] = useState<number | null>(null);
  const [editing, setEditing] = useState<string | null>(null);
  const [sceneView, setSceneView] = useState<number | null>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [genOpen, setGenOpen] = useState(false);

  const load = useCallback(async () => {
    const [storyboard, entities, resourceMap] = await Promise.all([
      api.getStoryboard(),
      api.getOntology(),
      api.getResources(),
    ]);
    setScenes(storyboard);
    setOntology(entities);
    setResources(resourceMap);
  }, []);

  useEffect(() => {
    load();
  }, [load, version]);

  const totalCuts = scenes.reduce((n, scene) => n + scene.cuts.length, 0);
  const totalTime = scenes.reduce(
    (total, scene) => total + cutsDuration(scene.cuts),
    0,
  );
  const playlist = useMemo(() => buildPlaylist(scenes), [scenes]);

  const toggleCut = (key: string) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });

  const selectedRefs: CutRef[] = [...selected]
    .map((key) => {
      const [sceneIndex, cutIndex] = key.split(":").map(Number);
      return { sceneIndex, cutIndex };
    })
    .filter((ref) => scenes[ref.sceneIndex]?.cuts[ref.cutIndex]);
  const selectedDuration = selectedRefs.reduce(
    (total, ref) =>
      total + cutsDuration([scenes[ref.sceneIndex].cuts[ref.cutIndex]]),
    0,
  );

  const addScene = async () => {
    await api.createScene({
      set: null,
      characters: [],
      props: [],
      dialogue: { speaker: "", text: "" },
      action: { description: "" },
      cuts: [emptyCut()],
    });
    await load();
  };

  const commitField = async (
    sceneIndex: number,
    cutIndex: number,
    segmentIndex: number,
    field: SegmentField,
    value: RichTextValue,
  ) => {
    const cut = scenes[sceneIndex]?.cuts[cutIndex];
    if (!cut) return;
    if (fieldValue(cut.segments[segmentIndex], field) !== value) {
      await api.updateCut(
        sceneIndex,
        cutIndex,
        withFieldValue(cut, segmentIndex, field, value),
      );
      await load();
    }
  };

  const commitDuration = async (
    sceneIndex: number,
    cutIndex: number,
    segmentIndex: number,
    value: number,
  ) => {
    const cut = scenes[sceneIndex]?.cuts[cutIndex];
    if (!cut || cut.segments[segmentIndex].duration === value) return;
    const next = structuredClone(cut);
    next.segments[segmentIndex].duration = value;
    await api.updateCut(sceneIndex, cutIndex, next);
    await load();
  };

  const uploadPicture = async (
    sceneIndex: number,
    cutIndex: number,
    segmentIndex: number,
    file: File,
  ) => {
    const cut = scenes[sceneIndex]?.cuts[cutIndex];
    if (!cut) return;
    const resource = await uploadResource(file);
    const next = structuredClone(cut);
    next.segments[segmentIndex].picture = { kind: "image", image: resource.id };
    await api.updateCut(sceneIndex, cutIndex, next);
    await load();
  };

  const editableCell = (
    sceneIndex: number,
    cutIndex: number,
    segmentIndex: number,
    field: SegmentField,
    segment: Segment,
  ) => {
    const key = `${sceneIndex}-${cutIndex}-${segmentIndex}-${field}`;
    if (editing === key) {
      return (
        <td className="cell-editing">
          <textarea
            className="cell-edit"
            autoFocus
            defaultValue={fieldValue(segment, field)}
            onBlur={(e) => {
              commitField(
                sceneIndex,
                cutIndex,
                segmentIndex,
                field,
                e.target.value,
              );
              setEditing(null);
            }}
          />
        </td>
      );
    }
    return (
      <td className="cell-editable" onClick={() => setEditing(key)}>
        <RichText text={fieldValue(segment, field)} ontology={ontology} />
      </td>
    );
  };

  const durationCell = (
    sceneIndex: number,
    cutIndex: number,
    segmentIndex: number,
    segment: Segment,
  ) => {
    const key = `${sceneIndex}-${cutIndex}-${segmentIndex}-duration`;
    if (editing === key) {
      return (
        <td className="cd dur">
          <div className="cd-box">
            <input
              className="dur-edit"
              type="number"
              step="0.1"
              min="0.1"
              autoFocus
              defaultValue={segment.duration}
              onBlur={(e) => {
                const value = Number(e.target.value);
                if (Number.isFinite(value) && value > 0) {
                  commitDuration(sceneIndex, cutIndex, segmentIndex, value);
                }
                setEditing(null);
              }}
            />
          </div>
        </td>
      );
    }
    return (
      <td className="cd dur cell-editable" onClick={() => setEditing(key)}>
        <div className="cd-box">{segment.duration}</div>
      </td>
    );
  };

  const rows: ReactNode[] = [];
  let cutNo = 0;

  scenes.forEach((scene, sceneIndex) => {
    const lastCut = scene.cuts.length - 1;
    const rowCount = segmentCount(scene.cuts);

    scene.cuts.forEach((cut, cutIndex) => {
      cutNo++;
      const isLastCut = cutIndex === lastCut;

      cut.segments.forEach((segment, segmentIndex) => {
        const isFirstRow = cutIndex === 0 && segmentIndex === 0;
        const isCutEnd = segmentIndex === cut.segments.length - 1;
        const rowClass =
          [
            isFirstRow && sceneIndex > 0 && "scene-start",
            isCutEnd && isLastCut && "scene-end",
          ]
            .filter(Boolean)
            .join(" ") || undefined;

        rows.push(
          <tr
            key={`${sceneIndex}-${cutIndex}-${segmentIndex}`}
            className={rowClass}
          >
            {isFirstRow ? (
              <SlateCell
                scene={scene}
                sceneIndex={sceneIndex}
                rowCount={rowCount}
                ontology={ontology}
                dir={dir}
                resources={resources}
                onOpen={() => setSceneView(sceneIndex)}
              />
            ) : null}
            {segmentIndex === 0 ? (
              <td
                className={
                  "cd cut-no" +
                  (isLastCut ? " scene-end" : "") +
                  (selected.has(`${sceneIndex}:${cutIndex}`)
                    ? " cut-selected"
                    : "")
                }
                rowSpan={cut.segments.length}
                onClick={() => toggleCut(`${sceneIndex}:${cutIndex}`)}
              >
                <div className="cd-box">{cutNo}</div>
              </td>
            ) : null}
            <PictureCell
              segment={segment}
              dir={dir}
              resources={resources}
              onUpload={(file) =>
                uploadPicture(sceneIndex, cutIndex, segmentIndex, file)
              }
            />
            {editableCell(sceneIndex, cutIndex, segmentIndex, "dialogue", segment)}
            {editableCell(sceneIndex, cutIndex, segmentIndex, "action", segment)}
            {editableCell(sceneIndex, cutIndex, segmentIndex, "soundEffect", segment)}
            {durationCell(sceneIndex, cutIndex, segmentIndex, segment)}
          </tr>,
        );
      });
    });
  });

  return (
    <main className="sheet">
      <Tap />

      <table className="board">
        <colgroup>
          <col className="col-scene" />
          <col className="col-cd" />
          <col className="col-pic" />
          <col />
          <col />
          <col />
          <col className="col-cd" />
        </colgroup>
        <thead>
          <tr>
            <th className="th-blank" />
            {HEADERS.map((en) => (
              <th key={en}>
                {en}
                {en === "PICTURE" ? (
                  <button
                    className="pic-play"
                    onClick={() => setPlayerIndex(0)}
                  >
                    ▶
                  </button>
                ) : null}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>{rows}</tbody>
      </table>

      <footer className="masthead">
        {nav}
        <div className="mast-right">
          <button
            className="save-btn"
            disabled={selected.size === 0 || selectedDuration >= 15}
            title={
              selectedDuration >= 15
                ? "Selected cuts must total under 15 seconds"
                : undefined
            }
            onClick={() => setGenOpen(true)}
          >
            {selected.size > 0
              ? `GENERATE ${selectedDuration.toFixed(1)}s`
              : "GENERATE"}
          </button>
          <button className="save-btn" onClick={addScene}>
            + SCENE
          </button>
          <p className="mast-total">
            {scenes.length} scenes · {totalCuts} cuts ·{" "}
            {formatSeconds(totalTime)}
          </p>
        </div>
      </footer>

      {playerIndex !== null ? (
        <Player
          playlist={playlist}
          initialIndex={playerIndex}
          dir={dir}
          resources={resources}
          ontology={ontology}
          onClose={() => setPlayerIndex(null)}
        />
      ) : null}

      {sceneView !== null && scenes[sceneView] ? (
        <SceneView
          sceneIndex={sceneView}
          scene={scenes[sceneView]}
          ontology={ontology}
          onChanged={load}
          onClose={() => setSceneView(null)}
        />
      ) : null}

      {genOpen ? (
        <GenerateView
          selection={selectedRefs}
          scenes={scenes}
          ontology={ontology}
          resources={resources}
          dir={dir}
          onClose={() => setGenOpen(false)}
        />
      ) : null}
    </main>
  );
}
