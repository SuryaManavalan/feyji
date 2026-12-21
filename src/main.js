// Feyji: golden-hour island test scene for pipeline characters.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { loadCharacter, setShading, updateOutline } from './character.js';

const CHARACTER = new URLSearchParams(location.search).get('c') || 'chola_warrior';

// ---------------------------------------------------------------- renderer / scene
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
document.body.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const sky = new THREE.Color('#d98a4a');
scene.background = sky;
scene.fog = new THREE.Fog('#c98552', 18, 70);

const camera = new THREE.PerspectiveCamera(45, innerWidth / innerHeight, 0.05, 300);
camera.position.set(1.6, 1.7, 3.4);

// warm low sun + cool sky fill + rim light: the era-MMO lighting recipe
const hemi = new THREE.HemisphereLight('#ffd9b0', '#4a3a30', 0.9);
scene.add(hemi);
const sun = new THREE.DirectionalLight('#ffc48a', 3.2);  // key light, front-left of the start view
sun.position.set(-4, 6, 6);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -6, right: 6, top: 6, bottom: -6, near: 0.5, far: 30 });
sun.shadow.bias = -0.0004;
sun.shadow.normalBias = 0.02;
scene.add(sun, sun.target);
const rim = new THREE.DirectionalLight('#9fc0ff', 1.6);
rim.position.set(4, 3, -6);
scene.add(rim);

// ---------------------------------------------------------------- island
const sandGeo = new THREE.CircleGeometry(40, 128);
sandGeo.rotateX(-Math.PI / 2);
const pos = sandGeo.attributes.position;
for (let i = 0; i < pos.count; i++) {
  const x = pos.getX(i), z = pos.getZ(i);
  const r = Math.hypot(x, z);
  const dune = 0.15 * Math.sin(x * 0.35) * Math.cos(z * 0.28) + 0.08 * Math.sin(x * 1.3 + z * 0.9);
  pos.setY(i, (r < 4 ? dune * (r / 4) : dune) - Math.max(0, r - 26) * 0.12);
}
sandGeo.computeVertexNormals();
const sand = new THREE.Mesh(sandGeo, new THREE.MeshStandardMaterial({ color: '#c9a27a', roughness: 0.95 }));
sand.receiveShadow = true;
scene.add(sand);
const sea = new THREE.Mesh(new THREE.CircleGeometry(300, 64).rotateX(-Math.PI / 2),
  new THREE.MeshStandardMaterial({ color: '#2f5d6b', roughness: 0.25, metalness: 0.1 }));
sea.position.y = -1.2;
scene.add(sea);

// a few rocks for scale
const rockMat = new THREE.MeshStandardMaterial({ color: '#6e5a48', roughness: 0.9, flatShading: true });
for (let i = 0; i < 14; i++) {
  const r = new THREE.Mesh(new THREE.DodecahedronGeometry(0.4 + Math.random() * 1.2, 0), rockMat);
  const a = Math.random() * Math.PI * 2, d = 7 + Math.random() * 16;
  r.position.set(Math.cos(a) * d, 0.1, Math.sin(a) * d);
  r.rotation.set(Math.random(), Math.random(), Math.random());
  r.scale.y = 0.6;
  r.castShadow = r.receiveShadow = true;
  scene.add(r);
}

// ---------------------------------------------------------------- post
const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
composer.addPass(new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.35, 0.6, 0.85));
composer.addPass(new OutputPass());

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.minDistance = 1.2;
controls.maxDistance = 12;
controls.maxPolarAngle = Math.PI * 0.49;
controls.target.set(0, 1.0, 0);

// ---------------------------------------------------------------- character + controller
const keys = new Set();
let shading = 'toon';
const WEAPONS = ['spear', 'sword', 'mace', null];
function updateHud() {
  const w = hero.equipped.hand_R?.name ?? 'unarmed';
  hud.textContent = `${hero.meta.name} · ${hero.meta.tris} tris · ${w} · Q weapon · F attack · Space jump · T shading · O outline`;
}
addEventListener('keydown', (e) => {
  keys.add(e.code);
  if (e.code === 'KeyT' && hero) {          // T: compare toon (pixel-art look) vs PBR shading
    shading = shading === 'toon' ? 'pbr' : 'toon';
    setShading(hero.root, shading);
  }
  if (e.code === 'KeyQ' && hero) {          // Q: cycle the right-hand weapon
    const i = (WEAPONS.indexOf(hero.equipped.hand_R?.name ?? null) + 1) % WEAPONS.length;
    hero.equip('hand_R', WEAPONS[i]).then(() => updateHud());
  }
  if (e.code === 'Space' && hero) hero.action('jump');      // Space: jump
  if (e.code === 'KeyF' && hero) hero.action('attack');    // F: attack with whatever is held
  if (e.code === 'KeyO' && hero) {          // O: toggle ink outlines
    hero.root.traverse((o) => { if (o.userData.outline) o.visible = !o.visible; });
  }
});
addEventListener('keyup', (e) => keys.delete(e.code));
const hud = document.getElementById('state');

let hero = null;
loadCharacter(CHARACTER).then((c) => {
  hero = c;
  window.__hero = c;          // debug handle (pose checks from the console / tests)
  scene.add(c.root);
  shading = c.meta.style?.shading ?? 'toon';
  updateHud();
}).catch((e) => { hud.textContent = `failed to load ${CHARACTER}: ${e.message}`; console.error(e); });

const fwd = new THREE.Vector3(), right = new THREE.Vector3(), move = new THREE.Vector3();
const timer = new THREE.Timer();

function tick() {
  timer.update();
  const dt = Math.min(timer.getDelta(), 0.05);
  if (hero) {
    camera.getWorldDirection(fwd); fwd.y = 0; fwd.normalize();
    right.crossVectors(fwd, THREE.Object3D.DEFAULT_UP).normalize();
    move.set(0, 0, 0);
    if (keys.has('KeyW')) move.add(fwd);
    if (keys.has('KeyS')) move.sub(fwd);
    if (keys.has('KeyD')) move.add(right);
    if (keys.has('KeyA')) move.sub(right);
    const running = keys.has('ShiftLeft') || keys.has('ShiftRight');
    if (move.lengthSq() > 0) {
      move.normalize();
      const gait = running ? 'run' : 'walk';
      hero.play(gait);
      const slow = hero.busy?.startsWith('attack') ? 0.25 : 1;     // attacks root you mostly in place
      const step = move.clone().multiplyScalar(hero.speed(gait) * dt * slow);
      hero.root.position.add(step);
      camera.position.add(step);
      controls.target.add(step);
      // glTF characters face +Z; turn smoothly toward the move direction
      const target = Math.atan2(move.x, move.z);
      let d = target - hero.root.rotation.y;
      d = Math.atan2(Math.sin(d), Math.cos(d));
      hero.root.rotation.y += d * Math.min(1, dt * 10);
    } else {
      hero.play('idle');
    }
    hero.update(dt);
    sun.target.position.copy(hero.root.position);
    sun.position.copy(hero.root.position).add(new THREE.Vector3(-4, 6, 6));
  }
  // MMO-style camera: the look-at point rises from the chest to the face as you zoom in
  if (hero) {
    const dist = camera.position.distanceTo(controls.target);
    updateOutline(dist);
    const want = THREE.MathUtils.lerp(1.0, 1.58, THREE.MathUtils.clamp((4.0 - dist) / 2.8, 0, 1));
    const dy = (hero.root.position.y + want) - controls.target.y;
    controls.target.y += dy * Math.min(1, dt * 8);
    camera.position.y += dy * Math.min(1, dt * 8);
  }
  controls.update();
  composer.render();
  requestAnimationFrame(tick);
}
tick();

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
  composer.setSize(innerWidth, innerHeight);
});
