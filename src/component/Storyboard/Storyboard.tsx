import { useMemo, useRef, useState, type ReactNode } from "react";
import {
  cutsDuration,
  emptyCut,
  segmentCount,
  type Entity,
  type RichText as RichTextValue,
  type Scene,
  type Segment,
} from "../../domain";
import { useProject } from "../../project-context";
import { uploadResource } from "../../upload";
import Player, { buildPlaylist } from "../Player/Player";
import PictureView from "../PictureView/PictureView";
import RichText from "../RichText/RichText";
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

const setFieldValue = (
  segment: Segment,
  field: SegmentField,
  value: RichTextValue,
) => {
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
};

const formatSeconds = (seconds: number) => `${seconds.toFixed(1)}s`;

const names = (entities: Entity[]) =>
  entities.map((entity) => entity.name).join(" · ");

function SlateCell({
  scene,
  sceneIndex,
  rowCount,
  onOpen,
}: {
  scene: Scene;
  sceneIndex: number;
  rowCount: number;
  onOpen: () => void;
}) {
  return (
    <td className="slate-cell" rowSpan={rowCount} onClick={onOpen}>
      <div className="slate-wrap">
        <p className="scene-no">
          SCENE {String(sceneIndex + 1).padStart(2, "0")}
        </p>
        <div className="slate-scroll">
          <div className="slate-inner">
            <div className="slate-body">
              <h2 className="scene-title">{scene.set.name}</h2>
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
  onUpload,
}: {
  segment: Segment;
  onUpload: (file: File) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  return (
    <td className="pic-cell">
      <div className="picture">
        <PictureView picture={segment.picture} />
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

export default function Storyboard({ nav }: { nav: ReactNode }) {
  const { project, update } = useProject();
  const scenes = project.storyboard;
  const totalCuts = scenes.reduce((n, scene) => n + scene.cuts.length, 0);
  const totalTime = scenes.reduce(
    (total, scene) => total + cutsDuration(scene.cuts),
    0,
  );
  const playlist = useMemo(() => buildPlaylist(scenes), [scenes]);
  const [playerIndex, setPlayerIndex] = useState<number | null>(null);
  const [editing, setEditing] = useState<string | null>(null);
  const [sceneView, setSceneView] = useState<number | null>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [genOpen, setGenOpen] = useState(false);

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
              const value = e.target.value;
              update((p) => {
                setFieldValue(
                  p.storyboard[sceneIndex].cuts[cutIndex].segments[
                    segmentIndex
                  ],
                  field,
                  value,
                );
              });
              setEditing(null);
            }}
          />
        </td>
      );
    }
    return (
      <td className="cell-editable" onClick={() => setEditing(key)}>
        <RichText text={fieldValue(segment, field)} />
      </td>
    );
  };

  const uploadPicture = async (
    sceneIndex: number,
    cutIndex: number,
    segmentIndex: number,
    file: File,
  ) => {
    const resource = await uploadResource(file);
    update((p) => {
      p.resources[resource.id] = resource;
      p.storyboard[sceneIndex].cuts[cutIndex].segments[segmentIndex].picture = {
        kind: "image",
        image: resource.id,
      };
    });
  };

  const addScene = () =>
    update((p) => {
      let location = Object.values(p.ontology).find(
        (entity) => entity.kind === "location",
      );
      if (!location) {
        let n = 1;
        while (p.ontology[`location-${n}`]) n++;
        location = {
          kind: "location",
          id: `location-${n}`,
          name: "Untitled location",
          description: "",
          resources: [],
        };
        p.ontology[location.id] = location;
      }
      p.storyboard.push({
        set: structuredClone(location),
        characters: [],
        props: [],
        dialogue: { speaker: "", text: "" },
        action: { description: "" },
        cuts: [emptyCut()],
      });
    });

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
              onUpload={(file) =>
                uploadPicture(sceneIndex, cutIndex, segmentIndex, file)
              }
            />
            {editableCell(sceneIndex, cutIndex, segmentIndex, "dialogue", segment)}
            {editableCell(sceneIndex, cutIndex, segmentIndex, "action", segment)}
            {editableCell(sceneIndex, cutIndex, segmentIndex, "soundEffect", segment)}
            <td className="cd dur">
              <div className="cd-box">{segment.duration}</div>
            </td>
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
          onClose={() => setPlayerIndex(null)}
        />
      ) : null}

      {sceneView !== null ? (
        <SceneView sceneIndex={sceneView} onClose={() => setSceneView(null)} />
      ) : null}

      {genOpen ? (
        <GenerateView
          selection={selectedRefs}
          onClose={() => setGenOpen(false)}
        />
      ) : null}
    </main>
  );
}
