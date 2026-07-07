import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { api } from "./api";
import type { Entity, Resource, ResourceId } from "./domain";

export type ResourceMap = Record<ResourceId, Resource>;

export const isWorld = (path: string) => /\.(json|glb|gltf)$/.test(path);

const MIME_TYPES: Record<string, string> = {
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  webp: "image/webp",
  gif: "image/gif",
  svg: "image/svg+xml",
  json: "application/json",
  glb: "model/gltf-binary",
  gltf: "model/gltf+json",
};

const mimeFor = (path: string): string => {
  const extension = path.split(".").pop()?.toLowerCase() ?? "";
  return MIME_TYPES[extension] ?? "application/octet-stream";
};

const toBlobUrl = (bytes: ArrayBuffer, type: string): string =>
  URL.createObjectURL(new Blob([bytes], { type }));

const fileCache = new Map<ResourceId, Promise<string>>();

export const resourceFileUrl = (resource: Resource): Promise<string> => {
  let url = fileCache.get(resource.id);
  if (!url) {
    url = api
      .readResource(resource.id)
      .then((bytes) => toBlobUrl(bytes, mimeFor(resource.path)));
    fileCache.set(resource.id, url);
    url.catch(() => fileCache.delete(resource.id));
  }
  return url;
};

const previewCache = new Map<string, Promise<string>>();

export const resourcePreviewUrl = (resource: Resource): Promise<string> => {
  const key = `r:${resource.id}`;
  let url = previewCache.get(key);
  if (!url) {
    url = api
      .previewResource(resource.id)
      .then((bytes) => toBlobUrl(bytes, mimeFor(resource.path)));
    previewCache.set(key, url);
    url.catch(() => previewCache.delete(key));
  }
  return url;
};

export const entityPreviewKey = (entity: Entity): string =>
  `e:${entity.id}:${entity.resources.join(",")}`;

export const entityPreviewUrl = (entity: Entity): Promise<string> => {
  const key = entityPreviewKey(entity);
  let url = previewCache.get(key);
  if (!url) {
    url = api
      .previewEntity(entity.id)
      .then((bytes) => toBlobUrl(bytes, "image/png"));
    previewCache.set(key, url);
    url.catch(() => previewCache.delete(key));
  }
  return url;
};

const toBase64 = (bytes: ArrayBuffer): string => {
  const view = new Uint8Array(bytes);
  let binary = "";
  const chunk = 0x8000;
  for (let offset = 0; offset < view.length; offset += chunk) {
    binary += String.fromCharCode(...view.subarray(offset, offset + chunk));
  }
  return btoa(binary);
};

export const entityPreviewDataUrl = async (entity: Entity): Promise<string> => {
  const bytes = await api.previewEntity(entity.id);
  return `data:image/png;base64,${toBase64(bytes)}`;
};

export const resourcePreviewDataUrl = async (
  resource: Resource,
): Promise<string> => {
  const bytes = await api.previewResource(resource.id);
  return `data:${mimeFor(resource.path)};base64,${toBase64(bytes)}`;
};

const SHOT_WIDTH = 1280;
const SHOT_HEIGHT = 720;

const shotCache = new Map<string, Promise<string>>();

const loadWorld = async (resource: Resource): Promise<THREE.Object3D> => {
  const url = await resourceFileUrl(resource);
  if (resource.path.endsWith(".glb") || resource.path.endsWith(".gltf")) {
    const gltf = await new GLTFLoader().loadAsync(url);
    return gltf.scene;
  }
  return new THREE.ObjectLoader().loadAsync(url);
};

const findCamera = (world: THREE.Object3D): THREE.Camera | null => {
  let camera: THREE.Camera | null = null;
  world.traverse((object) => {
    if (!camera && (object as THREE.Camera).isCamera) {
      camera = object as THREE.Camera;
    }
  });
  return camera;
};

const defaultCamera = (world: THREE.Object3D): THREE.PerspectiveCamera => {
  const camera = new THREE.PerspectiveCamera(
    50,
    SHOT_WIDTH / SHOT_HEIGHT,
    0.1,
    2000,
  );
  const box = new THREE.Box3().setFromObject(world);
  const center = box.getCenter(new THREE.Vector3());
  const size = box.getSize(new THREE.Vector3()).length() || 10;
  camera.position.copy(center).add(new THREE.Vector3(size, size * 0.6, size));
  camera.lookAt(center);
  return camera;
};

const hasLight = (world: THREE.Object3D): boolean => {
  let found = false;
  world.traverse((object) => {
    if ((object as THREE.Light).isLight) found = true;
  });
  return found;
};

export const renderShot = (resource: Resource): Promise<string> => {
  let shot = shotCache.get(resource.id);
  if (!shot) {
    shot = (async () => {
      const root = await loadWorld(resource);
      const scene =
        root instanceof THREE.Scene ? root : new THREE.Scene().add(root);
      if (!hasLight(scene)) {
        scene.add(new THREE.AmbientLight(0xffffff, 0.8));
        const sun = new THREE.DirectionalLight(0xffffff, 1.2);
        sun.position.set(5, 10, 7);
        scene.add(sun);
      }
      const camera = findCamera(scene) ?? defaultCamera(scene);
      if ((camera as THREE.PerspectiveCamera).isPerspectiveCamera) {
        const perspective = camera as THREE.PerspectiveCamera;
        perspective.aspect = SHOT_WIDTH / SHOT_HEIGHT;
        perspective.updateProjectionMatrix();
      }
      const renderer = new THREE.WebGLRenderer({
        antialias: true,
        preserveDrawingBuffer: true,
      });
      try {
        renderer.setSize(SHOT_WIDTH, SHOT_HEIGHT);
        renderer.render(scene, camera);
        return renderer.domElement.toDataURL("image/png");
      } finally {
        renderer.dispose();
      }
    })();
    shotCache.set(resource.id, shot);
    shot.catch(() => shotCache.delete(resource.id));
  }
  return shot;
};
