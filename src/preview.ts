import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { convertFileSrc } from "@tauri-apps/api/core";
import type { Entity, Resource, ResourceId } from "./domain";
import { packRects } from "./pack";

export type Preview = {
  preview: () => Promise<string>;
};

export type ResourceMap = Record<ResourceId, Resource>;

export const resourceUrl = (
  dir: string,
  resources: ResourceMap,
  id: ResourceId,
): string => {
  const resource = resources[id];
  if (!resource) return "";
  return resource.path.startsWith("resources/")
    ? convertFileSrc(`${dir}/${resource.path}`)
    : resource.path;
};

const SHOT_WIDTH = 1280;
const SHOT_HEIGHT = 720;
const TILE = 320;

export const isWorld = (path: string) => /\.(json|glb|gltf)$/.test(path);

const shotCache = new Map<string, Promise<string>>();

const loadWorld = async (path: string): Promise<THREE.Object3D> => {
  if (path.endsWith(".glb") || path.endsWith(".gltf")) {
    const gltf = await new GLTFLoader().loadAsync(path);
    return gltf.scene;
  }
  return new THREE.ObjectLoader().loadAsync(path);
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

export const renderShot = (url: string): Promise<string> => {
  let shot = shotCache.get(url);
  if (!shot) {
    shot = (async () => {
      const root = await loadWorld(url);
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
    shotCache.set(url, shot);
    shot.catch(() => shotCache.delete(url));
  }
  return shot;
};

const loadImage = (src: string): Promise<HTMLImageElement | null> =>
  new Promise((resolve) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => resolve(null);
    image.src = src;
  });

export const resourcePreview = (
  dir: string,
  resources: ResourceMap,
  resource: Resource,
): Preview => ({
  preview: async () => {
    const url = resourceUrl(dir, resources, resource.id);
    if (!url) return "";
    return isWorld(resource.path) ? renderShot(url) : url;
  },
});

export const entityPreview = (
  dir: string,
  resources: ResourceMap,
  entity: Entity,
): Preview => ({
  preview: async () => {
    const linked = entity.resources
      .map((id) => resources[id])
      .filter((resource) => resource !== undefined);
    const urls = await Promise.all(
      linked.map((resource) =>
        resourcePreview(dir, resources, resource).preview(),
      ),
    );
    const images = (
      await Promise.all(urls.filter(Boolean).map(loadImage))
    ).filter((image): image is HTMLImageElement => image !== null);

    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d");
    if (!ctx) return "";

    if (images.length === 0) {
      canvas.width = 640;
      canvas.height = 360;
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.fillStyle = "#1132f5";
      ctx.font = "600 28px Avenir Next, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(entity.name, canvas.width / 2, canvas.height / 2);
      return canvas.toDataURL("image/png");
    }

    const sizes = images.map((image) => {
      const scale = TILE / Math.max(image.naturalWidth, image.naturalHeight, 1);
      return {
        width: Math.max(1, Math.round(image.naturalWidth * scale)),
        height: Math.max(1, Math.round(image.naturalHeight * scale)),
      };
    });
    const packing = packRects(sizes);
    canvas.width = packing.width;
    canvas.height = packing.height;
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    packing.boxes.forEach((box, index) => {
      if (box) ctx.drawImage(images[index], box.x, box.y, box.width, box.height);
    });
    return canvas.toDataURL("image/png");
  },
});
