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
  newSceneId,
  segmentCount,
  imagePicture,
  sceneShotPicture,
  type Cut,
  type CutId,
  type Entity,
  type EntityId,
  type PictureReference,
  type Resource,
  type RichText as RichTextValue,
  type Scene,
  type SceneId,
  type Segment,
} from "../../domain";
import {
  entityPreviewKey,
  entityPreviewUrl,
  isWorld,
  type ResourceMap,
} from "../../preview";
import { uploadResource } from "../../upload";
import Player, { buildPlaylist } from "../Player/Player";
import PictureView from "../PictureView/PictureView";
import RichText, { type Ontology } from "../RichText/RichText";
import SceneView from "../SceneView/SceneView";
import GenerateView from "../GenerateView/GenerateView";
import Tap from "../Tap/Tap";
import "./Storyboard.css";

const HEADERS: string[] = [
  "CUT",
  "PICTURE",
  "DIALOGUE",
  "ACTION",
  "CAMERA",
  "SOUNDEFFECT",
  "DUR",
];

type SegmentField = "dialogue" | "action" | "camera" | "soundEffect";

const fieldValue = (segment: Segment, field: SegmentField): RichTextValue => {
  switch (field) {
    case "dialogue":
      return segment.dialogue.text;
    case "action":
      return segment.action.description;
    case "camera":
      return segment.camera.description;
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
    case "camera":
      segment.camera.description = value;
      break;
    case "soundEffect":
      segment.soundEffect.name = value;
      break;
  }
  return next;
};

const formatSeconds = (seconds: number) => `${seconds.toFixed(1)}s`;

function SlatePreview({ entity }: { entity: Entity }) {
  const [src, setSrc] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    entityPreviewUrl(entity)
      .then((url) => {
        if (alive && url) setSrc(url);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [entityPreviewKey(entity)]);
  return src ? (
    <div className="slate-preview">
      <img src={src} alt="" />
    </div>
  ) : null;
}

type SlateDrag = {
  dropTarget: boolean;
  onDragStart: () => void;
  onDragOver: () => void;
  onDrop: () => void;
  onDragEnd: () => void;
};

function SlateCell({
  scene,
  cuts,
  sceneNumber,
  rowCount,
  ontology,
  onOpen,
  drag,
}: {
  scene: Scene;
  cuts: Cut[];
  sceneNumber: number;
  rowCount: number;
  ontology: Ontology;
  onOpen: () => void;
  drag: SlateDrag;
}) {
  const set = scene.set ? ontology[scene.set] : undefined;
  const names = (ids: EntityId[]) =>
    ids.map((id) => ontology[id]?.name ?? id).join(" · ");
  return (
    <td
      className={"slate-cell" + (drag.dropTarget ? " slate-drop" : "")}
      rowSpan={rowCount}
      onClick={onOpen}
      draggable
      onDragStart={(e) => {
        e.dataTransfer.setData("text/plain", scene.id);
        e.dataTransfer.effectAllowed = "move";
        drag.onDragStart();
      }}
      onDragOver={(e) => {
        e.preventDefault();
        e.dataTransfer.dropEffect = "move";
        drag.onDragOver();
      }}
      onDrop={(e) => {
        e.preventDefault();
        drag.onDrop();
      }}
      onDragEnd={drag.onDragEnd}
    >
      <div className="slate-wrap">
        <p className="scene-no">
          SCENE {String(sceneNumber).padStart(2, "0")}
        </p>
        <div className="slate-scroll">
          <div className="slate-inner">
            <div className="slate-body">
              <h2 className="scene-title">{set ? set.name : "—"}</h2>
              {set && set.resources.length > 0 ? (
                <SlatePreview entity={set} />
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
                <dd>{cuts.length}</dd>
              </div>
              <div className="stat">
                <dt>Dur</dt>
                <dd>{formatSeconds(cutsDuration(cuts))}</dd>
              </div>
            </dl>
          </div>
        </div>
        <div className="stats-spacer" />
      </div>
    </td>
  );
}

function ResourcePicker({
  resources,
  onPick,
  onClose,
}: {
  resources: ResourceMap;
  onPick: (resource: Resource) => void;
  onClose: () => void;
}) {
  const all = Object.values(resources);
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
          <p className="picker-empty">No resources in this project yet.</p>
        )}
      </div>
    </div>
  );
}

const REFERENCE_FLAGS: { key: keyof PictureReference; label: string }[] = [
  { key: "composition", label: "COMPOSITION" },
  { key: "character", label: "CHARACTER" },
  { key: "objects", label: "OBJECTS" },
  { key: "style", label: "STYLE" },
];

function ReferencePanel({
  picture,
  onToggle,
  onClose,
}: {
  picture: Segment["picture"];
  onToggle: (key: keyof PictureReference) => void;
  onClose: () => void;
}) {
  return (
    <div className="scene-overlay" onClick={onClose}>
      <div className="ref-box" onClick={(e) => e.stopPropagation()}>
        <header className="picker-head">
          <p className="picker-title">PICTURE REFERENCE</p>
          <button className="pic-play" onClick={onClose}>
            ✕
          </button>
        </header>
        <p className="ref-line">Use picture as reference for:</p>
        <div className="ref-chips">
          {REFERENCE_FLAGS.map(({ key, label }) => (
            <button
              key={key}
              className={"ref-chip" + (picture[key] ? " ref-chip-on" : "")}
              onClick={() => onToggle(key)}
            >
              {label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

function PictureCell({
  segment,
  resources,
  onUpload,
  onPick,
  onClear,
  onReference,
}: {
  segment: Segment;
  resources: ResourceMap;
  onUpload: (file: File) => void;
  onPick: () => void;
  onClear: () => void;
  onReference: () => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const pictureId =
    segment.picture.kind === "image"
      ? segment.picture.image
      : segment.picture.sceneShot;
  return (
    <td className="pic-cell">
      <div className="picture">
        <PictureView picture={segment.picture} resources={resources} />
        {pictureId ? (
          <button
            className="pic-upload pic-ref"
            title="Reference settings"
            onClick={onReference}
          >
            ✱
          </button>
        ) : null}
        {pictureId ? (
          <button
            className="pic-upload pic-clear"
            title="Remove picture"
            onClick={onClear}
          >
            ×
          </button>
        ) : null}
        <button className="pic-upload pic-pick" title="Pick existing resource" onClick={onPick}>
          ▦
        </button>
        <button
          className="pic-upload"
          title="Upload new resource"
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
  version,
  nav,
}: {
  version: number;
  nav: ReactNode;
}) {
  const [order, setOrder] = useState<SceneId[]>([]);
  const [sceneMap, setSceneMap] = useState<Record<SceneId, Scene>>({});
  const [cutMap, setCutMap] = useState<Record<CutId, Cut>>({});
  const [ontology, setOntology] = useState<Ontology>({});
  const [resources, setResources] = useState<ResourceMap>({});
  const [playerIndex, setPlayerIndex] = useState<number | null>(null);
  const [editing, setEditing] = useState<string | null>(null);
  const [sceneView, setSceneView] = useState<SceneId | null>(null);
  const [selected, setSelected] = useState<Set<CutId>>(new Set());
  const [genOpen, setGenOpen] = useState(false);
  const [dragScene, setDragScene] = useState<SceneId | null>(null);
  const [dropScene, setDropScene] = useState<SceneId | null>(null);
  const [picking, setPicking] = useState<{
    cut: Cut;
    segmentIndex: number;
  } | null>(null);
  const [refPanel, setRefPanel] = useState<{
    cutId: CutId;
    segmentIndex: number;
  } | null>(null);
  const [style, setStyle] = useState("");

  const load = useCallback(async () => {
    const [storyboard, scenes, cuts, entities, resourceMap, projectStyle] =
      await Promise.all([
        api.getStoryboard(),
        api.getScenes(),
        api.getCuts(),
        api.getOntology(),
        api.getResources(),
        api.getStyle(),
      ]);
    setOrder(storyboard);
    setSceneMap(scenes);
    setCutMap(cuts);
    setOntology(entities);
    setResources(resourceMap);
    setStyle(projectStyle);
  }, []);

  useEffect(() => {
    load();
  }, [load, version]);

  const orderedScenes = useMemo(
    () =>
      order
        .map((id) => sceneMap[id])
        .filter((scene): scene is Scene => scene !== undefined),
    [order, sceneMap],
  );
  const sceneCuts = useCallback(
    (scene: Scene) =>
      scene.cuts
        .map((id) => cutMap[id])
        .filter((cut): cut is Cut => cut !== undefined),
    [cutMap],
  );

  const allCuts = useMemo(
    () => orderedScenes.flatMap(sceneCuts),
    [orderedScenes, sceneCuts],
  );
  const totalTime = cutsDuration(allCuts);
  const playlist = useMemo(() => buildPlaylist(allCuts), [allCuts]);

  const toggleCut = (id: CutId) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const selectedCuts = allCuts.filter((cut) => selected.has(cut.id));
  const selectedScenes = orderedScenes.filter((scene) =>
    scene.cuts.some((id) => selected.has(id)),
  );
  const selectedDuration = cutsDuration(selectedCuts);

  const addScene = async () => {
    const cut = emptyCut();
    await api.createScene(
      {
        id: newSceneId(),
        set: null,
        characters: [],
        props: [],
        dialogue: { text: "" },
        action: { description: "" },
        cuts: [cut.id],
      },
      [cut],
    );
    await load();
  };

  const commitField = async (
    cut: Cut,
    segmentIndex: number,
    field: SegmentField,
    value: RichTextValue,
  ) => {
    if (fieldValue(cut.segments[segmentIndex], field) !== value) {
      await api.updateCut(withFieldValue(cut, segmentIndex, field, value));
      await load();
    }
  };

  const commitDuration = async (
    cut: Cut,
    segmentIndex: number,
    value: number,
  ) => {
    if (cut.segments[segmentIndex].duration === value) return;
    const next = structuredClone(cut);
    next.segments[segmentIndex].duration = value;
    await api.updateCut(next);
    await load();
  };

  const uploadPicture = async (
    cut: Cut,
    segmentIndex: number,
    file: File,
  ) => {
    const resource = await uploadResource(file);
    const next = structuredClone(cut);
    next.segments[segmentIndex].picture = imagePicture(resource.id);
    await api.updateCut(next);
    await load();
  };

  const pickPicture = async (resource: Resource) => {
    if (!picking) return;
    const next = structuredClone(picking.cut);
    next.segments[picking.segmentIndex].picture = isWorld(resource.path)
      ? sceneShotPicture(resource.id)
      : imagePicture(resource.id);
    setPicking(null);
    await api.updateCut(next);
    await load();
  };

  const clearPicture = async (cut: Cut, segmentIndex: number) => {
    const next = structuredClone(cut);
    next.segments[segmentIndex].picture = imagePicture("");
    await api.updateCut(next);
    await load();
  };

  const toggleReference = async (key: keyof PictureReference) => {
    if (!refPanel) return;
    const cut = cutMap[refPanel.cutId];
    if (!cut) return;
    const next = structuredClone(cut);
    const picture = next.segments[refPanel.segmentIndex].picture;
    picture[key] = !picture[key];
    await api.updateCut(next);
    await load();
  };

  const editableCell = (
    cut: Cut,
    segmentIndex: number,
    field: SegmentField,
    segment: Segment,
  ) => {
    const key = `${cut.id}-${segmentIndex}-${field}`;
    if (editing === key) {
      return (
        <td className="cell-editing">
          <textarea
            className="cell-edit"
            autoFocus
            defaultValue={fieldValue(segment, field)}
            onBlur={(e) => {
              commitField(cut, segmentIndex, field, e.target.value);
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
    cut: Cut,
    segmentIndex: number,
    segment: Segment,
  ) => {
    const key = `${cut.id}-${segmentIndex}-duration`;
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
                  commitDuration(cut, segmentIndex, value);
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

  const removeCut = async (sceneId: SceneId, cutId: CutId) => {
    await api.deleteCut(sceneId, cutId);
    setSelected((prev) => {
      const next = new Set(prev);
      next.delete(cutId);
      return next;
    });
    await load();
  };

  const toggleContinuity = async (cut: Cut) => {
    await api.updateCut({ ...cut, continuesToNext: !cut.continuesToNext });
    await load();
  };

  const moveScene = async (source: SceneId, target: SceneId) => {
    if (source === target) return;
    const next = order.filter((id) => id !== source);
    const targetIndex = next.indexOf(target);
    if (targetIndex < 0) return;
    next.splice(targetIndex, 0, source);
    await api.updateStoryboard(next);
    await load();
  };

  const slateDrag = (sceneId: SceneId): SlateDrag => ({
    dropTarget: dropScene === sceneId,
    onDragStart: () => setDragScene(sceneId),
    onDragOver: () => {
      if (dragScene && dragScene !== sceneId) setDropScene(sceneId);
    },
    onDrop: () => {
      if (dragScene) moveScene(dragScene, sceneId);
      setDragScene(null);
      setDropScene(null);
    },
    onDragEnd: () => {
      setDragScene(null);
      setDropScene(null);
    },
  });

  const rows: ReactNode[] = [];
  let cutNo = 0;

  orderedScenes.forEach((scene, sceneIndex) => {
    const cuts = sceneCuts(scene);
    const lastCut = cuts.length - 1;
    const rowCount = segmentCount(cuts);

    if (cuts.length === 0) {
      rows.push(
        <tr
          key={scene.id}
          className={sceneIndex > 0 ? "scene-start scene-end" : "scene-end"}
        >
          <SlateCell
            scene={scene}
            cuts={cuts}
            sceneNumber={sceneIndex + 1}
            rowCount={1}
            ontology={ontology}
            onOpen={() => setSceneView(scene.id)}
            drag={slateDrag(scene.id)}
          />
          <td className="empty-scene" colSpan={7}>
            No cuts — open the scene to add one.
          </td>
        </tr>,
      );
      return;
    }

    cuts.forEach((cut, cutIndex) => {
      cutNo++;
      const isLastCut = cutIndex === lastCut;

      cut.segments.forEach((segment, segmentIndex) => {
        const isFirstRow = cutIndex === 0 && segmentIndex === 0;
        const isCutEnd = segmentIndex === cut.segments.length - 1;
        const rowClass =
          [
            isFirstRow && sceneIndex > 0 && "scene-start",
            isCutEnd && isLastCut && "scene-end",
            isCutEnd && !isLastCut && cut.continuesToNext && "cut-continuous",
          ]
            .filter(Boolean)
            .join(" ") || undefined;

        rows.push(
          <tr key={`${cut.id}-${segmentIndex}`} className={rowClass}>
            {isFirstRow ? (
              <SlateCell
                scene={scene}
                cuts={cuts}
                sceneNumber={sceneIndex + 1}
                rowCount={rowCount}
                ontology={ontology}
                onOpen={() => setSceneView(scene.id)}
                drag={slateDrag(scene.id)}
              />
            ) : null}
            {segmentIndex === 0 ? (
              <td
                className={
                  "cd cut-no" +
                  (isLastCut ? " scene-end" : "") +
                  (selected.has(cut.id) ? " cut-selected" : "") +
                  (!isLastCut && cut.continuesToNext ? " cut-linked" : "")
                }
                rowSpan={cut.segments.length}
                onClick={() => toggleCut(cut.id)}
              >
                {cutIndex > 0 ? (
                  <button
                    className={
                      "cut-link" +
                      (cuts[cutIndex - 1].continuesToNext
                        ? " cut-link-on"
                        : "")
                    }
                    title={
                      cuts[cutIndex - 1].continuesToNext
                        ? "Continuous with previous cut"
                        : "Mark continuous with previous cut"
                    }
                    onClick={(e) => {
                      e.stopPropagation();
                      toggleContinuity(cuts[cutIndex - 1]);
                    }}
                  >
                    ∞
                  </button>
                ) : null}
                <button
                  className="cut-remove"
                  title="Delete cut"
                  onClick={(e) => {
                    e.stopPropagation();
                    removeCut(scene.id, cut.id);
                  }}
                >
                  ×
                </button>
                <div className="cd-box">{cutNo}</div>
              </td>
            ) : null}
            <PictureCell
              segment={segment}
              resources={resources}
              onUpload={(file) => uploadPicture(cut, segmentIndex, file)}
              onPick={() => setPicking({ cut, segmentIndex })}
              onClear={() => clearPicture(cut, segmentIndex)}
              onReference={() => setRefPanel({ cutId: cut.id, segmentIndex })}
            />
            {editableCell(cut, segmentIndex, "dialogue", segment)}
            {editableCell(cut, segmentIndex, "action", segment)}
            {editableCell(cut, segmentIndex, "camera", segment)}
            {editableCell(cut, segmentIndex, "soundEffect", segment)}
            {durationCell(cut, segmentIndex, segment)}
          </tr>,
        );
      });
    });
  });

  const viewedScene = sceneView ? (sceneMap[sceneView] ?? null) : null;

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
          <input
            className="style-input"
            key={`style-${style}`}
            defaultValue={style}
            placeholder="global style"
            title="Global style, included in every generation prompt"
            onBlur={(e) => {
              if (e.target.value !== style) {
                api.updateStyle(e.target.value).then(load);
              }
            }}
          />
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
            {orderedScenes.length} scenes · {allCuts.length} cuts ·{" "}
            {formatSeconds(totalTime)}
          </p>
        </div>
      </footer>

      {playerIndex !== null ? (
        <Player
          playlist={playlist}
          initialIndex={playerIndex}
          resources={resources}
          ontology={ontology}
          onClose={() => setPlayerIndex(null)}
        />
      ) : null}

      {viewedScene ? (
        <SceneView
          scene={viewedScene}
          sceneNumber={order.indexOf(viewedScene.id) + 1}
          ontology={ontology}
          onChanged={load}
          onClose={() => setSceneView(null)}
        />
      ) : null}

      {picking ? (
        <ResourcePicker
          resources={resources}
          onPick={pickPicture}
          onClose={() => setPicking(null)}
        />
      ) : null}

      {refPanel && cutMap[refPanel.cutId]?.segments[refPanel.segmentIndex] ? (
        <ReferencePanel
          picture={
            cutMap[refPanel.cutId].segments[refPanel.segmentIndex].picture
          }
          onToggle={toggleReference}
          onClose={() => setRefPanel(null)}
        />
      ) : null}

      {genOpen ? (
        <GenerateView
          cuts={selectedCuts}
          scenes={selectedScenes}
          ontology={ontology}
          resources={resources}
          style={style}
          onClose={() => setGenOpen(false)}
        />
      ) : null}
    </main>
  );
}
