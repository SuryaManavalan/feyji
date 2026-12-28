// What the finale leaves on a seated stone (content/binding.js MARKS), and leaves there: with each blow one of the three lines of ash is drawn on it, from the
// middle outward, bright and then dry (on the pale crystal sandal paste, or nobody would see them); a stone that lay in pieces also gets gold in a break. After the wave flowers come down round it and stay.
// The lines are laid on whatever shape the stone has: rays from outside toward its axis. Reads 'binding.*' events and the binding service only.
import * as THREE from 'three';
import { MARKS, SHAPE } from '../content/binding.js';
import { loadKit } from './envkit.js';

const ASH = new THREE.Color('#fffaf0'), GOLD = new THREE.Color('#e8a53a'), HOT = new THREE.Color(1.0, 0.72, 0.32);
const FLOWERS = [['marigold', 30], ['marigold_y', 26], ['jasmine', 44]], FALL = { over: 5.5, speed: 0.85, high: 4.2 };       // s over which they start, m/s, m
const rnd = (i, k) => { const s = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return s - Math.floor(s); };

export class ShrineView {
  phase = 'animate';
  init(game) {
    this.scene = game.service('renderer').scene; this.marks = []; this.falls = []; const on = (e, f) => game.events.on(e, f);
    on('build.complete', ({ site }) => { if (game.services.binding?.t != null) this.prepare(game, site); });
    on('binding.blow', ({ i }) => { for (const m of this.marks) if (m.blow === i) m.on = true; });
    // the hero's own idle is a fighter's, legs wide: here they stand straight, arms down (a landing's last pose, the idle's breath under it), until they kneel
    const hero = () => game.world.first('localPlayer', 'animator')?.[2];
    on('cutscene.cue', ({ cue }) => { if (cue.bind === 'gather') hero()?.overlay('jump_land', { from: 0.98, rate: 0, loop: true, weight: 0.86, fadeIn: 0.3, fadeOut: 0.7 }); else if (cue.bind === 'kneel') hero()?.stop('jump_land'); });
    on('binding.end', () => { hero()?.stop('jump_land'); for (const m of this.marks) m.on = true; if (this.site) this.offer(game); });      // skipped: it is all there anyway
  }
  prepare(game, id) {
    const site = game.services.build.sites.get(id), B = game.services.binding, M = MARKS[id] ?? MARKS.shrine, [, high] = SHAPE[id] ?? SHAPE.shrine; if (!site) return;
    this.site = { p: B.p.clone(), yaw: B.yaw, wide: (SHAPE[id] ?? SHAPE.shrine)[2] }; this.offered = false;
    const stone = new THREE.Group(), mat = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
    for (const s of site.slots) for (const part of game.service('scenery').model(s.spec.accepts)?.parts ?? []) if (!part.outline && !part.leaf) { const m = new THREE.Mesh(part.geometry, mat); m.position.copy(s.p); m.quaternion.copy(s.q); stone.add(m); }
    stone.updateMatrixWorld(true); const ray = new THREE.Raycaster();
    const touch = (y, a) => {                                              // the stone's skin at height y, a rad round from the side you come from
      const w = B.yaw + Math.PI + a, d = new THREE.Vector3(Math.sin(w), 0, Math.cos(w)); ray.set(new THREE.Vector3(B.p.x, B.p.y + y, B.p.z).addScaledVector(d, 3), d.clone().negate()); ray.far = 3;
      const h = ray.intersectObject(stone, true)[0]; return h ? h.point.addScaledVector(d, 0.006) : null;
    };
    const strip = (blow, y, half, round, steps, color, rough) => {        // from the middle outward, so that it can be drawn
      const at = [], ix = [], rows = [], edge = (i) => (round >= 180 ? 1 : Math.sqrt(Math.max(0, 1 - (Math.abs(i) / steps) ** 4)));
      for (let i = -steps; i <= steps; i++) { const a = i / steps * round * Math.PI / 180, up = rough ? (rnd(i === -steps ? steps : i, 3) - 0.5) * rough : (rnd(i, 7) - 0.5) * half * 0.35, h = half * edge(i) * (0.85 + 0.3 * rnd(i, 5)), P = touch(y + up + h, a), Q = touch(y + up - h, a); rows.push(P && Q ? at.push(P, Q) / 2 - 1 : null); }
      for (let k = 0; k < steps; k++) for (const i of [steps + k, steps - 1 - k]) { const u = rows[i], v = rows[i + 1]; if (u != null && v != null) ix.push(u * 2, u * 2 + 1, v * 2, v * 2, u * 2 + 1, v * 2 + 1); }
      if (!ix.length) return; const g = new THREE.BufferGeometry().setFromPoints(at); g.setIndex(ix); g.computeVertexNormals(); g.setDrawRange(0, 0);
      const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ color, side: THREE.DoubleSide, emissive: rough || color === ASH ? HOT.clone() : color.clone(), emissiveIntensity: 0, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
      m.name = rough ? 'shrine/gold' : 'shrine/ash'; m.receiveShadow = true; this.scene.add(m); this.marks.push({ m, blow, n: ix.length, t: 0, on: false, gold: !!rough });
    };
    M.lines.forEach((f, i) => strip(2 - i, f * high, M.half, M.round, 22, M.color ? new THREE.Color(M.color) : ASH, 0));                                      // the lowest first: it rises
    site.slots.slice(1).forEach((s, i) => strip(i, s.p.y - B.p.y, 0.011, 180, 40, GOLD, 0.03));
    mat.dispose();
  }
  // flowers, falling where nobody threw them, each to its own place on the ground or the seat
  async offer(game, late = 0) {
    if (this.offered) return; this.offered = true; const S = this.site, kit = await loadKit('finds').catch(() => null); if (!kit) return;
    let i = 0; for (const [name, n] of FLOWERS) {
      const parts = kit.get(name)?.parts ?? [], list = []; for (let k = 0; k < n; k++, i++) {
        const a = rnd(i, 1) * 6.283, r = S.wide * (0.42 + 1.9 * rnd(i, 2) ** 1.3), x = S.p.x + Math.sin(a) * r, z = S.p.z + Math.cos(a) * r, g = game.services.physics?.raycastDown(x, S.p.y + 0.6, z, 3); if (!g) continue;
        list.push({ x, z, y: g.point.y + 0.015, t: -rnd(i, 3) * FALL.over, a, v: FALL.speed * (0.8 + 0.4 * rnd(i, 4)), k: 0.62 + 0.4 * rnd(i, 6), i });
      }
      const meshes = parts.map((part) => { const m = new THREE.InstancedMesh(part.geometry, part.material, list.length); m.frustumCulled = false; m.castShadow = !part.outline; m.name = `shrine/${name}`; this.scene.add(m); return m; });
      this.falls.push({ list, meshes, t: late });
    }
  }
  update(game, dt) {
    const B = game.services.binding; if (B?.t != null && this.site && B.t > B.spec.flowers) this.offer(game);
    for (const m of this.marks) {
      if (!m.on || m.t > 12) continue; m.t += dt; const u = Math.min(1, m.t / (m.gold ? 0.9 : 0.55)); m.m.geometry.setDrawRange(0, Math.ceil(m.n / 6 * (1 - (1 - u) ** 2)) * 6);
      m.m.material.emissiveIntensity = 0.10 + 2.4 * Math.exp(-m.t * 1.1) + 0.45 * Math.exp(-m.t * 0.12);
    }
    const M = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3(), e = new THREE.Euler();
    for (const F of this.falls) {
      if (F.done) continue; F.t += dt; let moving = false;
      F.list.forEach((f, j) => {
        const t = F.t + f.t, y = f.y + FALL.high - Math.max(0, t) * f.v, down = y <= f.y, sway = down ? 0 : 0.22 * Math.min(1, (y - f.y) / 1.2); moving ||= !down;
        p.set(f.x + Math.sin(t * 1.7 + f.i) * sway, Math.max(f.y, y), f.z + Math.cos(t * 1.4 + f.i * 2) * sway); e.set(down ? 0.25 * Math.sin(f.i) : t * 1.6 + f.i, f.a, down ? 0.25 * Math.cos(f.i * 3) : t * 1.1); q.setFromEuler(e);
        M.compose(p, q, s.setScalar(t > 0 ? f.k : 0)); for (const m of F.meshes) m.setMatrixAt(j, M);
      });
      for (const m of F.meshes) m.instanceMatrix.needsUpdate = true; if (!moving) F.done = true;
    }
  }
}
