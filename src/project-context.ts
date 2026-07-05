import { createContext, useContext } from "react";
import { convertFileSrc } from "@tauri-apps/api/core";
import type { Project, ResourceId } from "./domain";

export type ProjectHandle = {
  project: Project;
  dir: string;
  update: (mutate: (project: Project) => void) => void;
};

export const ProjectContext = createContext<ProjectHandle | null>(null);

export const useProject = (): ProjectHandle => {
  const handle = useContext(ProjectContext);
  if (!handle) throw new Error("no project open");
  return handle;
};

export const resourceUrl = (handle: ProjectHandle, id: ResourceId): string => {
  const resource = handle.project.resources[id];
  if (!resource) return "";
  return resource.path.startsWith("resources/")
    ? convertFileSrc(`${handle.dir}/${resource.path}`)
    : resource.path;
};
