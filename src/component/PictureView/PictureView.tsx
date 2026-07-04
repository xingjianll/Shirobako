import { useEffect, useState } from "react";
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import type { Picture, ResourceId } from "../../domain";
import { resourcePath } from "../../sample-resources";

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

const renderShot = (world: ResourceId): Promise<string> => {
  let shot = shotCache.get(world);
  if (!shot) {
    shot = (async () => {
      const root = await loadWorld(resourcePath(world));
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
    shotCache.set(world, shot);
    shot.catch(() => shotCache.delete(world));
  }
  return shot;
};

function SceneShot({ world }: { world: ResourceId }) {
  const [src, setSrc] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    renderShot(world)
      .then((url) => {
        if (alive) setSrc(url);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [world]);
  return src ? <img src={src} alt="" /> : null;
}

export default function PictureView({ picture }: { picture: Picture }) {
  switch (picture.kind) {
    case "image":
      return picture.image ? <img src={resourcePath(picture.image)} alt="" /> : null;
    case "sceneShot":
      return picture.sceneShot ? <SceneShot world={picture.sceneShot} /> : null;
  }
}
