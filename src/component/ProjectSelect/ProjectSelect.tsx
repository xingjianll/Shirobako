import { useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import Tap from "../Tap/Tap";
import "../Storyboard/Storyboard.css";
import "./ProjectSelect.css";

const VALID_NAME = /^[A-Za-z0-9_-]+$/;

export default function ProjectSelect({
  onOpen,
}: {
  onOpen: (name: string) => Promise<void>;
}) {
  const [projects, setProjects] = useState<string[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [name, setName] = useState("");

  const refresh = () =>
    invoke<string[]>("list_projects")
      .then(setProjects)
      .catch((e) => setError(String(e)));

  useEffect(() => {
    refresh();
  }, []);

  const create = async () => {
    if (!VALID_NAME.test(name)) return;
    try {
      await invoke("create_project", { name });
      setName("");
      setError(null);
      await refresh();
    } catch (e) {
      setError(String(e));
    }
  };

  const remove = async (target: string) => {
    if (!window.confirm(`Delete project "${target}" and all of its files?`))
      return;
    try {
      await invoke("delete_project", { name: target });
      setError(null);
      await refresh();
    } catch (e) {
      setError(String(e));
    }
  };

  return (
    <main className="sheet project-sheet">
      <Tap />
      <h2 className="section-head">PROJECTS</h2>
      <div className="project-create">
        <input
          className="project-name-input"
          value={name}
          placeholder="new-project-name"
          onChange={(e) => setName(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") create();
          }}
        />
        <button
          className="save-btn"
          disabled={!VALID_NAME.test(name)}
          onClick={create}
        >
          CREATE
        </button>
      </div>
      <div className="project-list">
        {error ? <p className="project-error">{error}</p> : null}
        {projects?.map((project) => (
          <div key={project} className="project-item">
            <button
              className="project-open-btn"
              onClick={() => onOpen(project).catch((e) => setError(String(e)))}
            >
              <span className="project-name">{project}</span>
              <span className="project-open">OPEN →</span>
            </button>
            <button
              className="project-delete"
              onClick={() => remove(project)}
            >
              ✕
            </button>
          </div>
        ))}
        {projects && projects.length === 0 ? (
          <p className="project-error">No projects yet — create one above.</p>
        ) : null}
      </div>
      <footer className="masthead">
        <p className="eyebrow">SHIROBAKO</p>
        <p className="mast-total">{projects ? projects.length : "…"} projects</p>
      </footer>
    </main>
  );
}
