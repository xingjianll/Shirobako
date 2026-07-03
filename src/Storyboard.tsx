import type { ReactNode } from "react";
import { sampleScenes } from "./sample-storyboard";
import "./Storyboard.css";

export default function Storyboard() {
  const lastScene = sampleScenes.length - 1;
  const totalCuts = sampleScenes.reduce((n, s) => n + s.cuts.length, 0);
  const totalTime = sampleScenes
    .flatMap((s) => s.cuts)
    .flatMap((c) => c.segments)
    .reduce((sum, seg) => sum + seg.duration, 0);

  const rows: ReactNode[] = [];
  let cutNo = 0;

  sampleScenes.forEach((scene, sceneIndex) => {
    const isLastScene = sceneIndex === lastScene;
    const lastCut = scene.cuts.length - 1;
    const sceneRowCount = scene.cuts.reduce(
      (n, cut) => n + cut.segments.length,
      0,
    );
    const sceneTime = scene.cuts
      .flatMap((c) => c.segments)
      .reduce((sum, seg) => sum + seg.duration, 0);
    let firstRowOfScene = true;

    scene.cuts.forEach((cut, cutIndex) => {
      cutNo++;
      const cutLabel = cutNo;
      const isLastCut = cutIndex === lastCut;

      cut.segments.forEach((segment, segmentIndex) => {
        const isCutEnd = segmentIndex === cut.segments.length - 1;
        const classes: string[] = [];
        if (firstRowOfScene && sceneIndex > 0) classes.push("scene-start");
        if (isCutEnd && isLastCut) classes.push("scene-end");
        else if (isCutEnd) classes.push("cut-end");

        const cells: ReactNode[] = [];

        if (firstRowOfScene) {
          firstRowOfScene = false;
          cells.push(
            <td key="slate" className="slate-cell" rowSpan={sceneRowCount}>
              <div className="slate-wrap">
              <div className="slate-scroll">
              <div className="slate-inner">
                <p className="scene-no">
                  SCENE {String(sceneIndex + 1).padStart(2, "0")}
                </p>
                <div className="slate-body">
                <h2 className="scene-title">{scene.set.name}</h2>
                <dl className="meta">
                  <div>
                    <dt>Characters</dt>
                    <dd>{scene.characters.map((c) => c.name).join(" · ")}</dd>
                  </div>
                  <div>
                    <dt>Props</dt>
                    <dd>{scene.props.map((p) => p.name).join(" · ")}</dd>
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
                  <dd>{sceneTime.toFixed(1)}s</dd>
                </div>
              </dl>
              </div>
              </div>
              <div className="stats-spacer" />
              </div>
            </td>,
          );
        }

        if (segmentIndex === 0) {
          cells.push(
            <td
              key="cut"
              className={isLastCut ? "cd cut-no cut-no-last" : "cd cut-no"}
              rowSpan={cut.segments.length}
            >
              <div className="cd-box">{cutLabel}</div>
            </td>,
          );
        }

        cells.push(
          <td key="pic" className="pic-cell">
            <div className="picture">
              {segment.picture.layoutPath ? (
                <img src={segment.picture.layoutPath} alt="" />
              ) : null}
            </div>
          </td>,
          <td key="dlg">{segment.dialogue.text}</td>,
          <td key="act">{segment.action.description}</td>,
          <td key="se">{segment.soundEffect.name}</td>,
          <td key="dur" className="cd dur">
            <div className="cd-box">{segment.duration}</div>
          </td>,
        );

        rows.push(
          <tr
            key={`${sceneIndex}-${cutIndex}-${segmentIndex}`}
            className={classes.length ? classes.join(" ") : undefined}
          >
            {cells}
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
            <th>
              CUT<span className="jp">カット</span>
            </th>
            <th>
              PICTURE<span className="jp">画面</span>
            </th>
            <th>
              DIALOGUE<span className="jp">セリフ</span>
            </th>
            <th>
              ACTION<span className="jp">アクション</span>
            </th>
            <th>
              SOUNDEFFECT<span className="jp">効果音</span>
            </th>
            <th>
              DUR<span className="jp">秒</span>
            </th>
          </tr>
        </thead>
        <tbody>{rows}</tbody>
      </table>

      <footer className="masthead">
        <p className="eyebrow">絵コンテ STORYBOARD</p>
        <p className="mast-total">
          {sampleScenes.length} scenes · {totalCuts} cuts ·{" "}
          {totalTime.toFixed(1)}s
        </p>
      </footer>
    </main>
  );
}
