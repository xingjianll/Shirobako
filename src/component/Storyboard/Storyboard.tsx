import { useMemo, useState, type ReactNode } from "react";
import { cutsDuration, segmentCount, type Entity, type Scene } from "../../domain";
import Player, { buildPlaylist } from "../Player/Player";
import PictureView from "../PictureView/PictureView";
import "./Storyboard.css";

const HEADERS: [string, string][] = [
  ["CUT", "カット"],
  ["PICTURE", "画面"],
  ["DIALOGUE", "セリフ"],
  ["ACTION", "アクション"],
  ["SOUNDEFFECT", "効果音"],
  ["DUR", "秒"],
];

const formatSeconds = (seconds: number) => `${seconds.toFixed(1)}s`;

const names = (entities: Entity[]) =>
  entities.map((entity) => entity.name).join(" · ");

function SlateCell({
  scene,
  sceneIndex,
  rowCount,
}: {
  scene: Scene;
  sceneIndex: number;
  rowCount: number;
}) {
  return (
    <td className="slate-cell" rowSpan={rowCount}>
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

export default function Storyboard({ scenes }: { scenes: Scene[] }) {
  const totalCuts = scenes.reduce((n, scene) => n + scene.cuts.length, 0);
  const totalTime = scenes.reduce(
    (total, scene) => total + cutsDuration(scene.cuts),
    0,
  );
  const playlist = useMemo(() => buildPlaylist(scenes), [scenes]);
  const [playerIndex, setPlayerIndex] = useState<number | null>(null);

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
              />
            ) : null}
            {segmentIndex === 0 ? (
              <td
                className={"cd cut-no" + (isLastCut ? " scene-end" : "")}
                rowSpan={cut.segments.length}
              >
                <div className="cd-box">{cutNo}</div>
              </td>
            ) : null}
            <td className="pic-cell">
              <div className="picture">
                <PictureView picture={segment.picture} />
              </div>
            </td>
            <td>{segment.dialogue.text}</td>
            <td>{segment.action.description}</td>
            <td>{segment.soundEffect.name}</td>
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
      <svg
        className="tap"
        viewBox="0 0 480 12"
        width="480"
        height="12"
        aria-hidden="true"
      >
        <circle cx="6" cy="6" r="5" />
        <rect x="225" y="1" width="30" height="10" rx="5" />
        <circle cx="474" cy="6" r="5" />
      </svg>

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
            {HEADERS.map(([en, jp]) => (
              <th key={en}>
                {en}
                <span className="jp">{jp}</span>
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
        <p className="eyebrow">絵コンテ STORYBOARD</p>
        <p className="mast-total">
          {scenes.length} scenes · {totalCuts} cuts · {formatSeconds(totalTime)}
        </p>
      </footer>

      {playerIndex !== null ? (
        <Player
          playlist={playlist}
          initialIndex={playerIndex}
          onClose={() => setPlayerIndex(null)}
        />
      ) : null}
    </main>
  );
}
