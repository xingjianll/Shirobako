import {
  useCallback,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { invoke } from "@tauri-apps/api/core";
import { api } from "../../api";
import type { Task, TaskId, TaskStatus } from "../../domain";
import Tap from "../Tap/Tap";
import "../Storyboard/Storyboard.css";
import "./Tasks.css";

type GenerationStatus = { status: string; videoUrl: string | null };

const mapStatus = (remote: string): TaskStatus => {
  switch (remote) {
    case "succeeded":
      return "completed";
    case "running":
      return "running";
    case "queued":
      return "submitted";
    default:
      return "failed";
  }
};

export default function Tasks({
  version,
  nav,
}: {
  version: number;
  nav: ReactNode;
}) {
  const [taskMap, setTaskMap] = useState<Record<TaskId, Task>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});

  const load = useCallback(async () => {
    setTaskMap(await api.getTasks());
  }, []);

  useEffect(() => {
    load();
  }, [load, version]);

  useEffect(() => {
    const timer = setInterval(load, 15000);
    return () => clearInterval(timer);
  }, [load]);

  const tasks = Object.values(taskMap).sort((a, b) =>
    b.createdAt.localeCompare(a.createdAt),
  );

  const check = async (task: Task) => {
    try {
      const result = await invoke<GenerationStatus>("query_generation", {
        generationId: task.generationId,
        provider: task.provider,
      });
      await api.updateTask({
        ...task,
        status: mapStatus(result.status),
        videoUrl: result.videoUrl ?? task.videoUrl,
      });
      setErrors((prev) => ({ ...prev, [task.id]: "" }));
      await load();
    } catch (e) {
      setErrors((prev) => ({ ...prev, [task.id]: String(e) }));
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
              <span className="task-gen">
                {task.provider} · {task.generationId}
              </span>
              <span className="task-date">
                {task.createdAt.replace("T", " ").slice(0, 19)}
              </span>
              <button className="save-btn" onClick={() => check(task)}>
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
