// Feyji: golden-hour island test scene for pipeline characters.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { loadCharacter, setShading, updateOutline } from './character.js';
import { World, HeightfieldCollider, SphereCollider, BoxCollider } from './physics.js';
import { Player } from './player.js';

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

// ---------------------------------------------------------------- island (render mesh + colliders)
const world = new World({ gravity: -22 });
function groundHeight(x, z) {
  const r = Math.hypot(x, z);
  const dune = 0.15 * Math.sin(x * 0.35) * Math.cos(z * 0.28) + 0.08 * Math.sin(x * 1.3 + z * 0.9);
  return (r < 4 ? dune * (r / 4) : dune) - Math.max(0, r - 26) * 0.12;
}
world.add(new HeightfieldCollider(groundHeight));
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
  world.add(new SphereCollider(new THREE.Vector3(r.position.x, 0.1 + 0.6 * R - rho, r.position.z), rho));
}
// a jetty of crates and steps to test climbing, ledges and step-up
const woodMat = new THREE.MeshStandardMaterial({ color: '#7a5a3a', roughness: 0.85 });
function crate(x, y, z, w, h, d, ry = 0) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), woodMat);
  m.position.set(x, y + h / 2, z); m.rotation.y = ry;
  m.castShadow = m.receiveShadow = true;
  scene.add(m);
  world.add(new BoxCollider(m.position, new THREE.Vector3(w / 2, h / 2, d / 2), m.quaternion));
}
const gy = groundHeight(3, -3);
crate(3, gy - 0.3, -3, 1.2, 0.5, 1.2);            // 20 cm above the sand: walk up (step)
crate(3, gy - 0.3, -4.2, 1.2, 0.75, 1.2);         // 45 cm: jump
crate(3, gy - 0.3, -5.6, 1.6, 1.05, 1.6);         // 75 cm: jump from the previous one
crate(5.2, gy - 0.3, -5.6, 2.8, 1.05, 1.0);       // ledge to walk off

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
  if (e.code === 'Space' && player) player.jump();        // Space: jump (physics)
  if (e.code === 'KeyF' && player) player.attack();       // F: attack with whatever is held (works on the move)
  if (e.code === 'KeyO' && hero) {          // O: toggle ink outlines
    hero.root.traverse((o) => { if (o.userData.outline) o.visible = !o.visible; });
  }
});
addEventListener('keyup', (e) => keys.delete(e.code));
const hud = document.getElementById('state');

let hero = null, player = null;
loadCharacter(CHARACTER).then((c) => {
  hero = c;
  player = new Player(world, c, { position: new THREE.Vector3(0, groundHeight(0, 0), 0) });
  window.__hero = c;          // debug handles (pose checks from the console / tests)
  window.__player = player;
  scene.add(c.root);
  shading = c.meta.style?.shading ?? 'toon';
  updateHud();
}).catch((e) => { hud.textContent = `failed to load ${CHARACTER}: ${e.message}`; console.error(e); });

const timer = new THREE.Timer();
const last = new THREE.Vector3();

function tick() {
  timer.update();
  const dt = Math.min(timer.getDelta(), 0.05);
  if (player) {
    last.copy(hero.root.position);
    const input = {
      forward: (keys.has('KeyW') ? 1 : 0) - (keys.has('KeyS') ? 1 : 0),
      right: (keys.has('KeyD') ? 1 : 0) - (keys.has('KeyA') ? 1 : 0),
      run: keys.has('ShiftLeft') || keys.has('ShiftRight'),
    };
    const p = player.update(dt, input, camera);
    // camera follows horizontally; height is eased below
    const step = last.sub(p).negate(); step.y = 0;
    camera.position.add(step);
    controls.target.add(step);
    sun.target.position.copy(p);
    sun.position.copy(p).add(new THREE.Vector3(-4, 6, 6));
  }
  // MMO-style camera: the look-at point rises from the chest to the face as you zoom in
  if (hero) {
    const dist = camera.position.distanceTo(controls.target);
    updateOutline(dist);
    const want = THREE.MathUtils.lerp(1.0, 1.58, THREE.MathUtils.clamp((4.0 - dist) / 2.8, 0, 1));
    const dy = (hero.root.position.y + want) - controls.target.y;
    const rate = Math.min(1, dt * (player?.body.grounded ? 8 : 2.5));   // lazier in the air: jumps read as jumps
    controls.target.y += dy * rate;
    camera.position.y += dy * rate;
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
