import { useState, type ReactNode } from "react";
import { invoke } from "@tauri-apps/api/core";
import type { TaskStatus } from "../../domain";
import { useProject } from "../../project-context";
import Tap from "../Tap/Tap";
import "../Storyboard/Storyboard.css";
import "./Tasks.css";

type GenerationStatus = { status: string; videoUrl: string | null };

const mapStatus = (remote: string): TaskStatus => {
  switch (remote) {
    case "COMPLETED":
      return "completed";
    case "IN_PROGRESS":
      return "running";
    case "IN_QUEUE":
      return "submitted";
    default:
      return "failed";
  }
};

export default function Tasks({ nav }: { nav: ReactNode }) {
  const { project, update } = useProject();
  const [errors, setErrors] = useState<Record<string, string>>({});
  const tasks = Object.values(project.tasks).sort((a, b) =>
    b.createdAt.localeCompare(a.createdAt),
  );

  const check = async (taskId: string, generationId: string) => {
    try {
      const result = await invoke<GenerationStatus>("query_generation", {
        generationId,
      });
      update((p) => {
        const task = p.tasks[taskId];
        if (!task) return;
        task.status = mapStatus(result.status);
        if (result.videoUrl) task.videoUrl = result.videoUrl;
      });
      setErrors((prev) => ({ ...prev, [taskId]: "" }));
    } catch (e) {
      setErrors((prev) => ({ ...prev, [taskId]: String(e) }));
    }
  };

  return (
    <main className="sheet">
      <Tap />
      <h2 className="section-head">TASKS</h2>
      <div className="task-list">
        {tasks.length === 0 ? (
          <p className="task-empty">
            No tasks yet. Select cuts in the storyboard and click GENERATE.
          </p>
        ) : null}
        {tasks.map((task) => (
          <article key={task.id} className="task-card">
            <header className="task-head">
              <span className={`task-status task-status-${task.status}`}>
                {task.status.toUpperCase()}
              </span>
              <span className="task-id">{task.id}</span>
              <span className="task-gen">{task.generationId}</span>
              <span className="task-date">
                {task.createdAt.replace("T", " ").slice(0, 19)}
              </span>
              <button
                className="save-btn"
                onClick={() => check(task.id, task.generationId)}
              >
                CHECK
              </button>
            </header>
            <p className="task-entities">{task.entities.join(" · ")}</p>
            {task.videoUrl ? (
              <a
                className="task-video"
                href={task.videoUrl}
                target="_blank"
                rel="noreferrer"
              >
                {task.videoUrl}
              </a>
            ) : null}
            {errors[task.id] ? (
              <p className="task-error">{errors[task.id]}</p>
            ) : null}
            <details className="task-prompt">
              <summary>prompt</summary>
              <pre>{task.prompt}</pre>
            </details>
          </article>
        ))}
      </div>
      <footer className="masthead">
        {nav}
        <p className="mast-total">{tasks.length} tasks</p>
      </footer>
    </main>
  );
}
