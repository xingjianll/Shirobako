import { invoke } from "@tauri-apps/api/core";
import type { Resource } from "./domain";

export const uploadResource = async (file: File): Promise<Resource> => {
  const bytes = Array.from(new Uint8Array(await file.arrayBuffer()));
  return invoke<Resource>("upload_resource", { fileName: file.name, bytes });
};
