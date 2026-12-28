// The things bought or found (content/cosmetics.js), made and put on: the hero's on their bones, the ship's on its hull. Looks only.
//   WornView (system) dresses the player and the ship at the landing, again whenever the purse changes
//   dressShip(group, worn, boat) for any other ship: the title's (group in the ship's own frame: x to the bow, y up from the water)
import * as THREE from 'three';
import { COSMETICS, cosmetic } from '../content/cosmetics.js';
import { outlineFor } from './look.js';
import { loadKit } from './envkit.js';

const V = (...a) => new THREE.Vector3(...a), UP = V(0, 1, 0);
let KIT = null;                                                       // kit 'finds' (assets/environment/finds/spec.py), once it is loaded
const ready = () => loadKit('finds').then((k) => (KIT = k));
const inks = new Map();                                               // the kit's ink is made for things in the hand; on the ship it has to be seen from the sand
const ink = (part) => { if (!inks.has(part.geometry)) inks.set(part.geometry, outlineFor(new THREE.Mesh(part.geometry), { width: 0.013, color: [0.05, 0.035, 0.025], fog: true }).material); return inks.get(part.geometry); };
// a model of the kit, or many of it in one go (list of matrices)
function model(name, { at = null, big = false } = {}) {
  const g = new THREE.Group();
  for (const p of KIT.get(name).parts) {
    const mat = big && p.outline && !p.cloth ? ink(p) : p.material, m = at ? new THREE.InstancedMesh(p.geometry, mat, at.length) : new THREE.Mesh(p.geometry, mat);
    if (at) { at.forEach((M, i) => m.setMatrixAt(i, M)); m.computeBoundingSphere(); } if (p.depth) { m.customDepthMaterial = p.depth; m.frustumCulled = false; } m.castShadow = !p.outline; g.add(m);
  }
  return g;
}
// things strung along a curve, `names` in turn, `r` their radius there; out(point, i): the way each faces
function strung(points, { names, r, size, gap = 1.5, closed = false, out, turn = 1, hang = false }) {
  const c = new THREE.CatmullRomCurve3(points, closed), n = Math.max(4, Math.round(c.getLength() / (r * gap))), g = new THREE.Group(), L = names.map(() => []), q = new THREE.Quaternion(), e = new THREE.Quaternion();
  for (let i = 0; i < n; i++) {
    const p = c.getPointAt((i + (closed ? 0 : 0.5)) / n), s = (r / size) * (1 + 0.14 * Math.sin(i * 12.9)); if (hang) q.setFromAxisAngle(UP, Math.atan2(out(p, i).x, out(p, i).z)).multiply(e.setFromAxisAngle(V(0, 0, 1), 0.28 * Math.sin(i * 7.7)));
    else q.setFromUnitVectors(UP, out(p, i)).multiply(e.setFromAxisAngle(UP, i * 2.4 * turn));      // the kit's +Z is up in the game
    L[i % L.length].push(new THREE.Matrix4().compose(p, q.clone(), V(s, s, s)));
  }
  names.forEach((nm, k) => L[k].length && g.add(model(nm, { at: L[k], big: r > 0.05 }))); return g;
}
const middle = (P) => { const m = P.reduce((a, p) => a.add(p), V()).divideScalar(P.length); return (p) => V(p.x - m.x, 0.25 * (p.y - m.y) + 0.02, p.z - m.z).normalize(); };      // away from the body

// ---- the hero. Shapes are made where they sit on the model as it was built (arms down, facing +Z), then hung on a bone
// how far out the body's surface is at (x, y), to the front (s 1) or the back (-1)
function surface(P, x, y, s, r = 0.035) { let z = null; for (let i = 0; i < P.count; i++) { const px = P.getX(i), py = P.getY(i); if (Math.abs(px - x) < r && Math.abs(py - y) < r) { const v = P.getZ(i) * s; if (z === null || v > z) z = v; } } return (z ?? 0.06) * s; }
// round the neck, `drop` m down the front; its depth is evened out along the way so it lies over the clothes and never dips into them
function ring(P, drop, half) {
  const N = 28, L = Array.from({ length: N }, (_, i) => { const a = i / N * Math.PI * 2, f = Math.cos(a), x = Math.sin(a) * half * (1 - 0.18 * Math.max(0, f)); return [x, 1.455 - drop * Math.max(0, f) ** 1.3 - 0.015 * Math.max(0, -f), f]; });
  const z = L.map(([x, y, f]) => { const s = f >= -0.05 ? 1 : -1; return surface(P, x, y, s, 0.05) + s * 0.016; });
  const top = z.map((v, i) => { const f = L[i][2], n = [z.at(i - 1), v, z[(i + 1) % N]]; return f > 0.1 ? Math.max(...n) : f < -0.2 ? Math.min(...n) : v; });
  return L.map(([x, y], i) => V(x, y, (top.at(i - 1) + 2 * top[i] + top[(i + 1) % N]) / 4 + (L[i][2] > 0.1 ? 0.008 : 0)));
}
const HERO = {
  garland: (P, L) => { const R = ring(P, 0.30, 0.135), g = strung(R, { names: L.names, r: 0.021, size: 0.046, closed: true, gap: 1.3, out: middle(R) }), t = model('tassel'); t.position.copy(R[0]).add(V(0, -0.028, 0.012)); t.scale.setScalar(1.15); g.add(t); return [['Spine2', g]]; },
  beads: (P, L) => { const R = ring(P, 0.20, 0.115), c = new THREE.CatmullRomCurve3(R, true), n = Math.round(c.getLength() / 0.0215), at = [[], []];
    for (let i = 0; i < n; i++) { const u = i / n, M = new THREE.Matrix4().compose(c.getPointAt(u), new THREE.Quaternion().setFromUnitVectors(UP, c.getTangentAt(u)), V(0.92, 0.92, 0.92)); at[i % 4 === 3 ? 1 : 0].push(M); }
    const g = new THREE.Group(), t = model('amulet'); g.add(model('small_bead', { at: at[0] }), model('spacer', { at: at[1] })); t.position.copy(R[0]).add(V(0, -0.026, 0.006)); g.add(t); return [['Spine2', g]]; },
  armlets: (P, L) => [-1, 1].map((s) => {
    const a = V(s * 0.192, 1.405, -0.012), b = V(s * 0.36, 1.174, -0.012), d = b.clone().sub(a).normalize(), at = a.clone().lerp(b, 0.52), g = model(L.model); let r = 0.03;
    for (let i = 0; i < P.count; i++) { const p = V(P.getX(i), P.getY(i), P.getZ(i)).sub(at), t = p.dot(d); if (Math.abs(t) < 0.02) { const q = p.addScaledVector(d, -t).length(); if (q < 0.09) r = Math.max(r, q); } }
    // its axis along the arm with the crest toward the shoulder, its face outward and a little forward
    const y = d.clone().negate(), x = V(s, 0, 0.75).addScaledVector(y, -V(s, 0, 0.75).dot(y)).normalize(); g.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, V().crossVectors(x, y))); g.scale.setScalar((r + 0.003) / 0.050); g.position.copy(at); return [s > 0 ? 'LeftArm' : 'RightArm', g];
  }),
};
export function dressHero(model, worn) {
  for (const o of model.dressed ?? []) o.removeFromParent();
  model.dressed = [];
  let skin = null; model.root.traverse((o) => { if (o.isSkinnedMesh && (!skin || o.geometry.attributes.position.count > skin.geometry.attributes.position.count)) skin = o; });
  if (!skin) return; if (!KIT) { ready().then(() => dressHero(model, worn)); return; }
  for (const id of Object.values(worn)) {
    const c = cosmetic(id), make = c?.on === 'hero' && HERO[c.look.shape]; if (!make) continue;
    for (const [name, g] of make(skin.geometry.attributes.position, c.look)) {
      const i = skin.skeleton.bones.findIndex((b) => b.name === name); if (i < 0) continue;
      const hang = new THREE.Group(); hang.applyMatrix4(skin.skeleton.boneInverses[i]); hang.add(g); hang.traverse((o) => { o.frustumCulled = false; }); skin.skeleton.bones[i].add(hang); model.dressed.push(hang);
    }
  }
}

// ---- the ship: where things hang on each hull. yard: x, y, half width; rail: y at a few x; bow: points outside the rail, up to the stem (measured on the built models)
export const HULLS = {
  boat: { yard: [0.5, 9.2, 3.5], lamps: [[-5.6, 3.25, 2.4], [2.7, 2.3, 2.7]], bow: [[2.6, 2.35, 2.95], [4.8, 2.95, 2.45], [6.8, 3.5, 1.72], [8.5, 4.15, 0.2]], mast: [0.25, 3.75] },
  galley: { yard: [0.2, 10.4, 4.2], lamps: [[-6, 4.6, 2.6], [3, 3.3, 3.0]], bow: [[4, 4.6, 3.1], [6.5, 3.9, 2.7], [9, 4.6, 1.8], [11.6, 5.6, 0.2]], mast: [0, 7.2] },
};
const flames = { uTime: { value: 0 } };
let fire = null, drop = null;
// a small flame: a card that turns to the eye, licking upward
export function flame(at, h) {
  drop ??= new THREE.PlaneGeometry(1, 1, 1, 1).translate(0, 0.5, 0);
  fire ??= new THREE.ShaderMaterial({ uniforms: flames, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: `uniform float uTime; varying vec2 vUv; varying float vPh;
void main() { vUv = uv; vec4 c = modelMatrix * vec4(0.0, 0.0, 0.0, 1.0); vPh = c.x * 7.3 + c.z * 3.1; float s = length(modelMatrix[1].xyz); vec3 r = normalize(vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]));
  gl_Position = projectionMatrix * viewMatrix * vec4(c.xyz + r * position.x * s * 0.62 + vec3(0.0, position.y * s, 0.0), 1.0); }`,
    fragmentShader: `uniform float uTime; varying vec2 vUv; varying float vPh;
void main() { vec2 p = (floor(vUv * vec2(14.0, 22.0)) + 0.5) / vec2(14.0, 22.0); float x = (p.x - 0.5 + 0.10 * p.y * sin(uTime * 7.0 + vPh + p.y * 5.0)) * 2.0, w = 0.62 * sqrt(p.y + 0.02) * (1.0 - p.y) * 1.9 * (0.92 + 0.08 * sin(uTime * 13.0 + vPh)), k = 1.0 - abs(x) / max(w, 0.001);
  if (k < 0.0) discard; vec3 c = k > 0.62 - 0.3 * p.y ? vec3(1.0, 0.93, 0.66) : k > 0.3 ? vec3(1.0, 0.66, 0.20) : vec3(0.95, 0.32, 0.06); gl_FragColor = vec4(c * 1.5, 0.95); }` });
  const m = new THREE.Mesh(drop, fire); m.position.copy(at); m.scale.setScalar(h); return m;
}
const SHIP = {
  pennant: (H, L) => [-1, 1].map((s) => { const g = model(L.model); g.position.set(H.yard[0], H.yard[1], s * H.yard[2]); return g; }),      // its cloth waves by itself (Cloth.js)
  lamps: (H) => H.lamps.flatMap(([x, y, z]) => [-1, 1].map((s) => { const g = model('deck_lamp', { big: true }); for (let i = 0; i < 4; i++) { const a = Math.PI / 4 + i * Math.PI / 2; g.add(flame(V(Math.cos(a) * 0.185, 0.545, Math.sin(a) * 0.185), 0.13)); } g.position.set(x, y, s * z); g.rotation.y = s * 0.6 + x; g.scale.setScalar(1.15); return g; })),
  bow: (H, L) => [-1, 1].flatMap((s) => H.bow.slice(1).flatMap((e, i) => { const a = V(H.bow[i][0], H.bow[i][1], s * H.bow[i][2]), b = V(e[0], e[1], s * e[2]), out = V(-(b.z - a.z), 0, b.x - a.x).multiplyScalar(s).normalize();
    const P = Array.from({ length: 7 }, (_, k) => { const p = a.clone().lerp(b, k / 6), d = Math.sin(Math.PI * k / 6); p.y -= d * 0.5; return p.addScaledVector(out, 0.04 + d * 0.05); });
    return [strung(P, { names: L.names, r: 0.085, size: 0.046, gap: 1.35, out: () => out }), strung(P, { names: ['mango_leaf'], r: 0.24, size: 0.24, gap: 0.95, hang: true, out: () => out })]; })),
  bells: (H) => { const g = model('mast_bells', { big: true }); g.position.set(H.mast[0], H.mast[1], 0); return [g]; },
};
export function dressShip(group, worn, boat = 'boat') {
  group.userData.dressed?.removeFromParent(); const g = (group.userData.dressed = new THREE.Group()), H = HULLS[boat] ?? HULLS.boat; group.add(g);
  const put = () => { for (const id of Object.values(worn)) { const c = cosmetic(id), make = c?.on === 'ship' && SHIP[c.look.shape]; if (make) g.add(...make(H, c.look)); } };
  if (KIT) put(); else ready().then(put); return g;
}
export function wave(t) { flames.uTime.value = t; }

export class WornView {
  phase = 'animate';
  init(game) { this.t = 0; this.dirty = true; game.events.on('purse.change', () => { this.dirty = true; }); this.on = null; }
  update(game, dt) {
    wave(this.t += dt);
    const P = game.services.purse, me = game.world.first('localPlayer', 'model')?.[2]; if (!P) return;
    if (this.dirty || me !== this.on) {
      const key = JSON.stringify(P.worn); if (me && (key !== this.key || me !== this.on)) dressHero(me, P.worn);
      const S = game.services.scenery, at = S?.placements().find((x) => /^(longboat\/boat|ship\/galley)$/.test(x.id));
      if (at && (key !== this.key || !this.ship)) { if (!this.ship) { this.ship = new THREE.Group(); this.ship.position.copy(at.p); this.ship.quaternion.copy(at.q); game.service('renderer').scene.add(this.ship); } dressShip(this.ship, P.worn, at.id.split('/')[1]); }
      this.on = me; this.dirty = !me || !at; this.key = me && at ? key : this.key;
    }
  }
}
