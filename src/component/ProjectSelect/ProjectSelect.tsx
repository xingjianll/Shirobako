import { useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import Tap from "../Tap/Tap";
import "../Storyboard/Storyboard.css";
import "./ProjectSelect.css";

export default function ProjectSelect({
  onOpen,
}: {
  onOpen: (name: string) => Promise<void>;
}) {
  const [projects, setProjects] = useState<string[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    invoke<string[]>("list_projects")
      .then(setProjects)
      .catch((e) => setError(String(e)));
  }, []);

  return (
    <main className="sheet project-sheet">
      <Tap />
      <h2 className="section-head">PROJECTS</h2>
      <div className="project-list">
        {error ? <p className="project-error">{error}</p> : null}
        {projects?.map((name) => (
          <button
            key={name}
            className="project-item"
            onClick={() => onOpen(name).catch((e) => setError(String(e)))}
          >
            <span className="project-name">{name}</span>
            <span className="project-open">OPEN →</span>
          </button>
        ))}
        {projects && projects.length === 0 ? (
          <p className="project-error">No projects found.</p>
        ) : null}
      </div>
      <footer className="masthead">
        <p className="eyebrow">SHIROBAKO</p>
        <p className="mast-total">{projects ? projects.length : "…"} projects</p>
      </footer>
    </main>
  );
}
