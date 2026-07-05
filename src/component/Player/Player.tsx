import { useEffect, useRef, useState } from "react";
import type { Scene, Segment } from "../../domain";
import type { ResourceMap } from "../../preview";
import "./Player.css";
import PictureView from "../PictureView/PictureView";
import RichText, { type Ontology } from "../RichText/RichText";

export type PlaylistItem = {
  segment: Segment;
  cutNo: number;
};

export const buildPlaylist = (scenes: Scene[]): PlaylistItem[] => {
  const items: PlaylistItem[] = [];
  let cutNo = 0;
  for (const scene of scenes) {
    for (const cut of scene.cuts) {
      cutNo++;
      for (const segment of cut.segments) {
        items.push({ segment, cutNo });
      }
    }
  }
  return items;
};

export default function Player({
  playlist,
  initialIndex,
  dir,
  resources,
  ontology,
  onClose,
}: {
  playlist: PlaylistItem[];
  initialIndex: number;
  dir: string;
  resources: ResourceMap;
  ontology: Ontology;
  onClose: () => void;
}) {
  const [index, setIndex] = useState(initialIndex);
  const [playing, setPlaying] = useState(true);
  const remainingRef = useRef(0);

  const item = playlist[index];
  const { segment, cutNo } = item;
  const isLast = index + 1 >= playlist.length;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  useEffect(() => {
    remainingRef.current = playlist[index].segment.duration * 1000;
  }, [playlist, index]);

  useEffect(() => {
    if (!playing) return;
    const started = performance.now();
    const timer = setTimeout(() => {
      if (isLast) setPlaying(false);
      else setIndex(index + 1);
    }, remainingRef.current);
    return () => {
      clearTimeout(timer);
      remainingRef.current = Math.max(
        0,
        remainingRef.current - (performance.now() - started),
      );
    };
  });

  return (
    <div className="player-overlay" onClick={onClose}>
      <div className="player-box" onClick={(e) => e.stopPropagation()}>
        <div className="player-stage">
          <div className="stage-card">
            <PictureView
              picture={segment.picture}
              dir={dir}
              resources={resources}
            />
          </div>
          <div className="stage-chip">CUT {cutNo}</div>
          {segment.dialogue.text ? (
            <div className="stage-dialogue">
              <RichText text={segment.dialogue.text} ontology={ontology} />
            </div>
          ) : null}
        </div>
        <div className="player-bar">
          <button className="play-btn" onClick={() => setPlaying(!playing)}>
            {playing ? "❚❚" : "▶"}
          </button>
          <span className="player-label">
            CUT {cutNo} · {index + 1}/{playlist.length}
          </span>
          <button className="play-btn player-close" onClick={onClose}>
            ✕
          </button>
        </div>
      </div>
    </div>
  );
}
