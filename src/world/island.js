// Test level: golden-hour island with dunes, rocks and a jetty of crates (step, ledges, mantle heights).
// A level module builds its render meshes and their colliders together, adds its lights, and may register
// systems of its own (here: the sun's shadow camera follows the local player).
import * as THREE from 'three';
import { HeightfieldCollider, SphereCollider, BoxCollider } from '../physics/index.js';

export function groundHeight(x, z) {
  const r = Math.hypot(x, z);
  const dune = 0.15 * Math.sin(x * 0.35) * Math.cos(z * 0.28) + 0.08 * Math.sin(x * 1.3 + z * 0.9);
  return (r < 4 ? dune * (r / 4) : dune) - Math.max(0, r - 26) * 0.12;
}

export default function island(game) {
  const { scene } = game.service('renderer');
  const physics = game.service('physics');
  scene.background = new THREE.Color('#d98a4a');
  scene.fog = new THREE.Fog('#c98552', 18, 70);

  // warm low sun + cool sky fill + rim light: the era-MMO lighting recipe
  scene.add(new THREE.HemisphereLight('#ffd9b0', '#4a3a30', 0.9));
  const sun = new THREE.DirectionalLight('#ffc48a', 3.2);
  const SUN_OFFSET = new THREE.Vector3(-4, 6, 6);
  sun.position.copy(SUN_OFFSET);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -6, right: 6, top: 6, bottom: -6, near: 0.5, far: 30 });
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.02;
  scene.add(sun, sun.target);
  const rim = new THREE.DirectionalLight('#9fc0ff', 1.6);
  rim.position.set(4, 3, -6);
  scene.add(rim);

  // terrain
  physics.add(new HeightfieldCollider(groundHeight));
  const sandGeo = new THREE.CircleGeometry(40, 160);
  sandGeo.rotateX(-Math.PI / 2);
  const pos = sandGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) pos.setY(i, groundHeight(pos.getX(i), pos.getZ(i)));
  sandGeo.computeVertexNormals();
  const sand = new THREE.Mesh(sandGeo, new THREE.MeshStandardMaterial({ color: '#c9a27a', roughness: 0.95 }));
  sand.receiveShadow = true;
  scene.add(sand);
  const sea = new THREE.Mesh(new THREE.CircleGeometry(300, 64).rotateX(-Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: '#2f5d6b', roughness: 0.25, metalness: 0.1 }));
  sea.position.y = -1.2;
  scene.add(sea);

  // rocks (sphere colliders roughly matching their squashed shape)
  const rockMat = new THREE.MeshStandardMaterial({ color: '#6e5a48', roughness: 0.9, flatShading: true });
  let seed = 7;
  const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 14; i++) {
    const R = 0.4 + rand() * 1.2;
    const r = new THREE.Mesh(new THREE.DodecahedronGeometry(R, 0), rockMat);
    const a = rand() * Math.PI * 2, d = 7 + rand() * 16;
    r.position.set(Math.cos(a) * d, 0.1, Math.sin(a) * d);
    r.rotation.set(0, rand() * 6, 0);
    r.scale.y = 0.6;
    r.castShadow = r.receiveShadow = true;
    scene.add(r);
    const rho = R * 0.9;
    physics.add(new SphereCollider(new THREE.Vector3(r.position.x, 0.1 + 0.6 * R - rho, r.position.z), rho));
  }

  // a jetty of crates and steps to test climbing, ledges and step-up
  const woodMat = new THREE.MeshStandardMaterial({ color: '#7a5a3a', roughness: 0.85 });
  const crate = (x, y, z, w, h, d, ry = 0) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), woodMat);
    m.position.set(x, y + h / 2, z); m.rotation.y = ry;
    m.castShadow = m.receiveShadow = true;
    scene.add(m);
    physics.add(new BoxCollider(m.position, new THREE.Vector3(w / 2, h / 2, d / 2), m.quaternion));
  };
  const gy = groundHeight(3, -3);
  crate(3, gy - 0.3, -3, 1.2, 0.5, 1.2);            // 20 cm above the sand: walk up (step)
  crate(3, gy - 0.3, -4.2, 1.2, 0.75, 1.2);         // 45 cm: jump
  crate(3, gy - 0.3, -5.6, 1.6, 1.05, 1.6);         // 75 cm: jump from the previous one
  crate(5.2, gy - 0.3, -5.6, 2.8, 1.05, 1.0);       // ledge to walk off
  crate(-3, groundHeight(-3, 4) - 0.1, 4, 2.4, 1.0, 0.25);   // low thin wall: sprint at it to vault
  crate(-5.5, groundHeight(-5.5, -3) - 0.1, -3, 2.0, 1.9, 2.0);  // 1.8 m block: tall mantle

  game.addSystem({
    phase: 'camera',
    update(g) {
      const local = g.world.first('localPlayer', 'model');
      if (!local) return;
      const p = local[2].root.position;
      sun.target.position.copy(p);
      sun.position.copy(p).add(SUN_OFFSET);
    },
  });
  return { spawn: new THREE.Vector3(0, groundHeight(0, 0), 0) };
}
