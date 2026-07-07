import type { EntityId } from "./entity";

export type TaskId = string;

export type TaskStatus = "submitted" | "running" | "completed" | "failed";

export type Provider = "openrouter" | "byteplus";

export type Task = {
  id: TaskId;
  generationId: string;
  provider: Provider;
  status: TaskStatus;
  prompt: string;
  entities: EntityId[];
  videoUrl: string;
  createdAt: string;
};
