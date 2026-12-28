// What side goals look like (presentation): a waving banner where each can be started, garlanded hoops to run through, temple bells in their frames, the war drum, the circle to hold or fill.
// All of it stands in the kit `goals` (assets/environment/goals/spec.py). From afar a banner is found by its plume and the terns that circle over it (after dark: a lantern and rising sparks);
// close by one hears its cloth. ui/SideHud.js points the way to the nearest.
import * as THREE from 'three';
import { loadKit, wind } from './envkit.js';
import { flames, flicker } from './Flame.js';
import { plume, veil, halo, edge } from './GoalFx.js';
import { SIDE, KINDS, spotOf } from '../content/sides.js';

const DARK = new Set(['night', 'king']), HOOK = 4.0, HANG = 0.36, MID = 1.62;                        // islands with a lantern; m, as in the kit: the frame's hook, a bell's middle under its loop, a hoop's middle
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);

// one of a kit's models, standing by itself (the parts are shared; nothing to dispose)
export function stand(kit, ...names) {
  const g = new THREE.Group();
  for (const n of names) for (const p of kit.get(n)?.parts ?? []) { const x = new THREE.Mesh(p.geometry, p.material); x.castShadow = x.receiveShadow = !p.outline; if (p.depth) { x.customDepthMaterial = p.depth; x.frustumCulled = false; } g.add(x); }
  return g;
}

export class SideView {
  phase = 'animate';
  init(game) {
    const { scene } = game.service('renderer');
    this.root = new THREE.Group(); scene.add(this.root); this.flags = new Map(); this.t = 0; this.act = null; this.kit = null; this.wait = 3; this.rung = new Map();
    this.light = new THREE.PointLight('#ffab5e', 0, 13, 1.1); scene.add(this.light);                     // the only light the goals have: always there, so that no material has to be rebuilt
    loadKit('goals').then((k) => { this.kit = k; }, (e) => console.warn(`environment kit "goals" left out: ${e.message}`));
    const sfx = (...a) => game.services.sfx?.playAt(...a), near = { ref: 14, range: 70 };
    game.events.on('side.bell', ({ point, i }) => { game.services.sfx?.play(`pop${Math.min(12, i)}`, { gain: 0.6 }); sfx(`temple${(i - 1) % 5}`, point, { gain: 1.1, ...near }); this.act?.ring?.(point); });
    game.events.on('side.step', ({ spec, i }) => { if (spec.kind === 'waves') this.beat(game, spec, 1); if (spec.kind !== 'bells') game.services.sfx?.play(`pop${Math.min(12, i)}`, { gain: 0.8 }); });
    game.events.on('side.start', ({ spec }) => { if (spec.kind === 'waves') this.beat(game, spec, 3); else if (spec.kind === 'guard') sfx('ignite', this.ground(game, ...spec.at), near); });
    game.events.on('side.done', () => game.services.sfx?.play('cascade', { gain: 0.8 }));
  }
  ground(game, x, z) { return new THREE.Vector3(x, game.service('scenery').ground(x, z), z); }
  beat(game, spec, n) {
    const f = [...this.flags].find(([G]) => G.spec === spec)?.[1]; if (!f?.drum) return;
    for (let i = 0; i < n; i++) { game.services.sfx?.playAt(`wardrum${i % 2}`, f.drum.position, { at: i * 0.42, gain: 1.2, ref: 18, range: 90 }); f.beats.push(this.t + i * 0.42); }
  }
  // the banner of a goal and what belongs to it
  flag(game, spec, island) {
    const { kind } = spec, K = this.kit, at = spotOf(spec, 'flag'), me = this.ground(game, ...at), dark = DARK.has(island), g = stand(K, 'banner_pole', `flag_${kind}`), f = { g, all: new THREE.Group(), beats: [], seed: at[0] * 1.7 + at[1] };
    const from = (this.from ??= game.world.first('localPlayer', 'body')?.[2].position.clone() ?? new THREE.Vector3()); f.yaw = Math.atan2(from.x - at[0], from.z - at[1]) + Math.sin(f.seed) * 0.35;             // its broad side to where one landed
    g.position.copy(me); g.rotation.y = f.yaw; f.all.add(g);
    const tip = (y = 0) => _p.set(1.28, 6.5 + y, 0).applyAxisAngle(UP, f.yaw).add(me).clone();
    const pl = plume(KINDS[kind].color, { night: dark ? 1 : 0 }); pl.position.copy(tip(dark ? -0.6 : -0.1)); f.all.add(pl);
    if (dark) { const l = stand(K, 'lantern'); l.position.copy(tip()); f.lantern = l; f.all.add(l); f.flame = flames(game.service('renderer').scene).add({ p: tip(-0.46), size: 0.24, glow: 2.6, sparks: 0 }); }
    else if (K.get('bird')) {
      f.birds = K.get('bird').parts.filter((p) => !p.outline).map((p) => { const x = new THREE.InstancedMesh(p.geometry, wings(p.material), 4); x.frustumCulled = false; f.all.add(x); return x; }); f.top = me.y + 9.5;
    }
    if (kind === 'waves') { const [x, z] = spotOf(spec, 'drum'); f.drum = stand(K, 'drum_great'); f.drum.position.copy(this.ground(game, x, z)); f.drum.rotation.y = Math.atan2(spec.at[0] - x, spec.at[1] - z);             // its painted head looks at whoever beats it
      const s = stand(K, 'drum_small'); s.position.set(1.55, 0, 0.35).applyAxisAngle(UP, f.drum.rotation.y).add(f.drum.position); s.position.y = game.service('scenery').ground(s.position.x, s.position.z); s.rotation.y = f.drum.rotation.y + 0.4; f.keep = new THREE.Group(); f.keep.add(f.drum, s); }
    if (kind === 'guard') { const w = spec.fire ?? 'beacon', b = stand(K, w), s = K.get(w)?.sockets ?? {}, k = Object.values(s)[0]?.p ?? [0, 0.4, 0]; b.position.copy(this.ground(game, ...spec.at)); f.keep = new THREE.Group(); f.keep.add(b);
      f.fire = flames(game.service('renderer').scene).add({ p: b.position.clone().add(_p.set(...k)), size: { beacon: 1.7, brazier: 0.95, lamp: 0.6 }[w] ?? 1, glow: 1.1, sparks: 1, k: 0 }); }
    this.root.add(f.all); if (f.keep) this.root.add(f.keep); return f;
  }
  // what stands there only while one is under way
  build(game, A) {
    const g = new THREE.Group(), s = A.spec, K = this.kit, u = { A, g }, y = (x, z) => game.service('scenery').ground(x, z), sea = game.services.water?.level ?? -99, c = KINDS[s.kind].color;
    if (s.points) u.hoops = s.points.map(([x, z], i) => {
      const N = s.points.length, a = s.points[(i + N - 1) % N], b = s.points[(i + 1) % N], n = Math.hypot(x - a[0], z - a[1]) || 1, m = Math.hypot(b[0] - x, b[1] - z) || 1;
      const h = stand(K, i % 2 ? 'hoop_b' : 'hoop_a', 'hoop_cloth'), v = veil(c, 1.25); h.position.set(x, Math.max(y(x, z), sea - 0.1) - 0.05, z); h.rotation.y = Math.atan2((x - a[0]) / n + (b[0] - x) / m, (z - a[1]) / n + (b[1] - z) / m);
      v.position.y = MID; h.add(v); h.userData = { v, tint: null }; g.add(h); return h; });
    if (A.at) {
      u.bells = A.at.map((p, i) => {
        const b = stand(K, 'bell'), f = stand(K, 'bell_frame', 'bell_cloth'), G = y(p.x, p.z), hook = p.y + HANG; f.position.set(p.x, G, p.z); f.scale.y = (hook - G) / HOOK; f.rotation.y = b.rotation.y = Math.atan2(s.at[0] - p.x, s.at[1] - p.z) + Math.sin(i * 5) * 0.3;
        b.position.set(p.x, hook, p.z); b.rotation.order = 'YXZ'; const h = halo('#ffc860', 2.4); h.position.copy(p); g.add(f, b, h); return { b, h, p, hit: -1, i }; });
      u.ring = (p) => { const b = u.bells.find((x) => x.p.distanceTo(p) < 0.1); if (b) b.hit = this.t; };
    }
    if (s.r) {
      u.edge = edge(s.at, s.r, (x, z) => Math.max(y(x, z), sea + 0.02), c); g.add(u.edge.group); const n = Math.round(s.r * 5.2), sets = ['edge_a', 'edge_b', 'edge_c'].map((k) => [k, []]);
      for (let i = 0; i < n; i++) { const a = (i + Math.sin(i * 7.7) * 0.28) / n * Math.PI * 2, r = s.r + Math.sin(i * 3.1) * 0.09, x = s.at[0] + Math.sin(a) * r, z = s.at[1] + Math.cos(a) * r, k = 0.85 + 0.35 * Math.sin(i * 12.9) ** 2; sets[(i * 7 + (i >> 2)) % 3][1].push(_m.compose(_p.set(x, y(x, z), z), _q.setFromAxisAngle(UP, i * 2.4), _s.set(k, k, k)).clone()); }
      for (const [k, M] of sets) for (const p of K.get(k)?.parts ?? []) { const x = new THREE.InstancedMesh(p.geometry, p.material, M.length); M.forEach((q, i) => x.setMatrixAt(i, q)); x.castShadow = x.receiveShadow = !p.outline; g.add(x); u.own = [...(u.own ?? []), x]; }
    }
    this.root.add(g); return u;
  }
  clear(u) { this.root.remove(u.g); u.own?.forEach((x) => x.dispose()); u.g.traverse((o) => { if (o.material?.isShaderMaterial) { o.material.dispose(); if (o.geometry.attributes.position.count > 4 || u.hoops) o.geometry.dispose(); } }); }
  update(game, dt) {
    const S = game.services.sides; if (!S?.list.length || !this.kit) return; this.t += dt; const t = this.t, id = game.services.hunt?.spec.id, A = S.active, day = game.services.fires?.dawn, cam = game.service('camera').camera.position;
    this.light.intensity = 0; let ear = null, best = 26;
    for (const G of S.list) {
      let f = this.flags.get(G); if (!f) this.flags.set(G, (f = this.flag(game, G.spec, id)));
      const on = f.all.visible = !G.done && A?.G !== G; if (f.flame) f.flame.k = on ? (day ? 0.25 : 1) : 0;
      if (on && !A) { const d = cam.distanceTo(f.g.position); if (d < best) { best = d; ear = f; } }
      if (on && f.birds) this.fly(f, t);
      if (f.lantern) f.lantern.rotation.set(Math.sin(t * 1.1 + f.seed) * 0.12, f.yaw, Math.sin(t * 0.9 + f.seed) * 0.16);
      if (f.drum) { f.beats = f.beats.filter((b) => t - b < 0.6); let k = 0; for (const b of f.beats) if (t > b) k += Math.exp((b - t) * 9) * Math.sin((t - b) * 60); f.drum.scale.set(1 + k * 0.02, 1 - k * 0.02, 1 + k * 0.05); }
      if (f.fire) { const lit = A?.G === G; f.fire.k = THREE.MathUtils.damp(f.fire.k, lit ? 1 : 0, lit ? 1.6 : 0.8, dt); if (f.fire.k > 0.02) { this.light.position.copy(f.fire.p).y += 0.9; this.light.intensity = 13 * f.fire.k * flicker(t, 5); } }
    }
    if (ear && (this.wait -= dt) < 0) { this.wait = 1.6 + Math.random() * 3; const sh = Math.random() < 0.3; game.services.sfx?.playAt(sh ? `shells${+(Math.random() < 0.5)}` : `flap${Math.floor(Math.random() * 3)}`, _p.copy(ear.g.position).setY(ear.g.position.y + 4), { gain: sh ? 0.35 : 0.7, ref: 9, range: 32, ambient: true, rate: 0.92 + Math.random() * 0.16 }); }
    if (this.act?.A !== A) { if (this.act) this.clear(this.act); this.act = A ? this.build(game, A) : null; }
    if (!A) return; const u = this.act;
    u.hoops?.forEach((h, i) => { const N = u.hoops.length, to = (i - A.i % N + N) % N, left = A.i + to < A.n, k = !left ? 0 : to === 0 ? 1 : to === 1 ? 0.22 : 0; h.userData.v.userData.k.value = THREE.MathUtils.damp(h.userData.v.userData.k.value, k * (1 + 0.15 * Math.sin(t * 5)), 9, dt); h.userData.v.visible = h.userData.v.userData.k.value > 0.02;
      if (to === 0) { this.light.position.copy(h.position).y += MID; this.light.color.set(KINDS.race.color); this.light.intensity = 5; } });
    if (!u.hoops) this.light.color.set('#ffab5e');
    u.bells?.forEach((b) => { const hit = b.hit >= 0 || A.hit.has(b.i), k = b.hit >= 0 ? Math.exp((b.hit - t) * 0.7) : 0; b.b.rotation.x = Math.sin(t * 1.7 + b.i) * 0.05 + 0.75 * k * Math.sin((t - b.hit) * 6.5); b.h.userData.k.value = THREE.MathUtils.damp(b.h.userData.k.value, hit ? 0 : 0.75 + 0.2 * Math.sin(t * 2.2 + b.i), 6, dt); });
    if (u.edge) { const out = A.out > 0 ? 0.6 + 0.4 * Math.sin(t * 9) : 0; u.edge.alarm.value = THREE.MathUtils.damp(u.edge.alarm.value, out, 8, dt); }
  }
  fly(f, t) {
    const p = f.g.position;
    for (let i = 0; i < 4; i++) {
      const a = t * (0.42 + 0.05 * i) + i * 1.7 + f.seed, r = 2.6 + 1.1 * Math.sin(t * 0.21 + i * 2.1), y = f.top + i * 0.8 + 0.7 * Math.sin(t * 0.5 + i * 3);
      _m.compose(_p.set(p.x + Math.sin(a) * r, y, p.z + Math.cos(a) * r), _q.setFromEuler(new THREE.Euler(0, a + Math.PI / 2, -0.38, 'YXZ')), _s.setScalar(1.15)); f.birds.forEach((b) => b.setMatrixAt(i, _m));
    }
    f.birds.forEach((b) => { b.instanceMatrix.needsUpdate = true; });
  }
}

// wings that beat for a while and then glide: |x| is how far out on the wing a point is
let winged = null;
function wings(m) {
  if (winged) return winged; winged = m.clone(); winged.onBeforeCompile = (sh) => { sh.uniforms.uTime = wind.uTime; sh.vertexShader = 'uniform float uTime;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
  float who = instanceMatrix[3].y * 0.4 + instanceMatrix[0].x, out1 = abs(position.x), go = smoothstep(-0.2, 0.5, sin(uTime * 0.7 + who)); transformed.y += out1 * (0.30 + go * 0.85 * sin(uTime * 13.0 - out1 * 2.0)) * out1 * 1.6;`); };
  winged.customProgramCacheKey = () => 'wings'; return winged;
}
