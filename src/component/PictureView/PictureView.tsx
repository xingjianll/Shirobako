import { useEffect, useState } from "react";
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import type { Picture, ResourceId } from "../../domain";
import { resourceUrl, useProject } from "../../project-context";

const SHOT_WIDTH = 1280;
const SHOT_HEIGHT = 720;

const shotCache = new Map<ResourceId, Promise<string>>();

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

const renderShot = (url: string): Promise<string> => {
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

function SceneShot({ world }: { world: ResourceId }) {
  const handle = useProject();
  const [src, setSrc] = useState<string | null>(null);
  const url = resourceUrl(handle, world);
  useEffect(() => {
    if (!url) return;
    let alive = true;
    renderShot(url)
      .then((url) => {
        if (alive) setSrc(url);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [url]);
  return src ? <img src={src} alt="" /> : null;
}

export default function PictureView({ picture }: { picture: Picture }) {
  const handle = useProject();
  switch (picture.kind) {
    case "image": {
      const url = picture.image ? resourceUrl(handle, picture.image) : "";
      return url ? <img src={url} alt="" /> : null;
    }
    case "sceneShot":
      return picture.sceneShot ? <SceneShot world={picture.sceneShot} /> : null;
  }
}
