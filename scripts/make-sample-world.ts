import * as THREE from "three";
import { writeFileSync } from "node:fs";

const scene = new THREE.Scene();
scene.background = new THREE.Color(0xf4f7ff);

const floor = new THREE.Mesh(
  new THREE.PlaneGeometry(30, 20),
  new THREE.MeshStandardMaterial({ color: 0xdde5f5 }),
);
floor.rotation.x = -Math.PI / 2;
scene.add(floor);

const deskMaterial = new THREE.MeshStandardMaterial({ color: 0x8fa5d8 });
const monitorMaterial = new THREE.MeshStandardMaterial({ color: 0x1132f5 });
for (let row = 0; row < 3; row++) {
  for (let col = 0; col < 4; col++) {
    const desk = new THREE.Mesh(new THREE.BoxGeometry(2, 0.8, 1), deskMaterial);
    desk.position.set(col * 3 - 4.5, 0.4, row * 3 - 3);
    scene.add(desk);
    const monitor = new THREE.Mesh(
      new THREE.BoxGeometry(0.9, 0.6, 0.06),
      monitorMaterial,
    );
    monitor.position.set(col * 3 - 4.5, 1.1, row * 3 - 3.2);
    scene.add(monitor);
  }
}

const wall = new THREE.Mesh(
  new THREE.BoxGeometry(30, 6, 0.2),
  new THREE.MeshStandardMaterial({ color: 0xeef2fc }),
);
wall.position.set(0, 3, -6);
scene.add(wall);

scene.add(new THREE.AmbientLight(0xffffff, 0.7));
const sun = new THREE.DirectionalLight(0xffffff, 1.4);
sun.position.set(8, 12, 6);
scene.add(sun);

const camera = new THREE.PerspectiveCamera(45, 16 / 9, 0.1, 100);
camera.position.set(9, 5, 11);
camera.lookAt(0, 0.8, -1);
scene.add(camera);

writeFileSync("public/sample-world.json", JSON.stringify(scene.toJSON()));
console.log("wrote public/sample-world.json");
