// Shows destruction (gameplay/systems/DestructionSystem.js): hides the instance of a broken placement, draws what came
// off it (the same model, cut to the piece's shape, with fresh inner faces), and throws chips and dust. Reads
// simulation state only.
import * as THREE from 'three';
import { MATERIALS } from '../content/materials.js';
import { cut } from '../world/destruction/fracture.js';
import { gradient } from './look.js';

const CHIPS = 260, PUFFS = 40, GONE = new THREE.Matrix4().makeScale(0, 0, 0);
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), _v = new THREE.Vector3(), _c = new THREE.Color();
const rnd = (a, b) => a + Math.random() * (b - a);

export class DestructionViewSystem {
  phase = 'animate';
  init(game) {
    this.game = game;
    this.scene = game.service('renderer').scene;
    this.shown = new Map();                                    // thing -> Group
    this.fading = [];
    this.shaking = new Map();                                  // placement -> {t, dir}
    this.cuts = new Map();                                     // cut geometry of kit pieces, kept for the next one
    this.inner = new Map();
    this.gashes = new Map();
    const chip = new THREE.TetrahedronGeometry(1).scale(1, 0.55, 0.8);
    this.chips = this.pool(chip, new THREE.MeshToonMaterial({ gradientMap: gradient(3) }), CHIPS);
    this.puffs = this.pool(new THREE.IcosahedronGeometry(1, 2), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.2, depthWrite: false }), PUFFS);
    const on = (t, f) => game.events.on(t, f);
    on('scenery.gone', ({ thing }) => { this.shaking.delete(thing); this.gash(thing, null); this.instance(thing, GONE); });
    on('debris.add', ({ thing }) => this.show(thing));
    on('debris.remove', ({ thing, burst }) => this.drop(thing, burst));
    on('scenery.hit', (e) => this.hit(e));
    on('scenery.burst', ({ mat, point, size }) => this.burst(mat, point, size));
    on('scenery.thud', ({ mat, point, energy }) => { const k = Math.min(1, energy / 5000); this.dust(point, 0.08 + 0.3 * k, 1 + Math.round(3 * k)); this.spray(mat, point, null, 1 + Math.round(4 * k), 1.5); });
  }
  pool(geometry, material, n) {
    const mesh = new THREE.InstancedMesh(geometry, material, n);
    mesh.frustumCulled = false;
    for (let i = 0; i < n; i++) { mesh.setMatrixAt(i, GONE); mesh.setColorAt(i, _c.set('#fff')); }
    this.scene.add(mesh);
    return { mesh, next: 0, items: Array.from({ length: n }, () => ({ t: 1, life: 0, p: new THREE.Vector3(), v: new THREE.Vector3(), q: new THREE.Quaternion(), w: new THREE.Vector3(), s: 0 })) };
  }
  spawn(pool, p, v, s, life, color) {
    const i = pool.next = (pool.next + 1) % pool.items.length, k = pool.items[i];
    k.p.copy(p); k.v.copy(v); k.s = s; k.life = life; k.t = 0;
    k.w.set(rnd(-9, 9), rnd(-9, 9), rnd(-9, 9)); k.q.setFromEuler(new THREE.Euler(rnd(0, 6), rnd(0, 6), 0));
    pool.mesh.setColorAt(i, _c.set(color)); pool.mesh.instanceColor.needsUpdate = true;
  }

  // --- effects
  hit({ thing, mat, point, dir, power, blocked, left }) {
    this.spray(mat, point, dir, blocked ? 2 : 4 + Math.round(8 * power), blocked ? 1.5 : 3);
    if (!blocked) this.dust(point, 0.05 + 0.08 * power, 1);
    if (!thing.body && !thing.gone && thing.index !== undefined) this.shaking.set(thing, { t: 0, dir: dir.clone(), k: blocked ? 0.3 : 1 });
    if (!blocked && !thing.body && thing.def.how === 'fell' && thing.index !== undefined) this.gash(thing, point, dir, 1 - left);
  }
  burst(mat, point, size) {
    this.spray(mat, point, null, Math.min(26, 8 + Math.round(size * 14)), 2.2 + size, size * 0.4);
    if (mat !== 'plant') this.dust(point, 0.12 + size * 0.2, 4);
  }
  spray(mat, point, dir, n, speed, spread = 0.05) {
    const { bits } = MATERIALS[mat], long = mat === 'plant' ? 0.06 : 0.035;
    for (let i = 0; i < n; i++) {
      _v.set(rnd(-1, 1), rnd(0.2, 1.4), rnd(-1, 1)).multiplyScalar(speed);
      if (dir) _v.addScaledVector(dir, -speed * 0.6);          // chips fly back at the one who hit
      this.spawn(this.chips, _s.set(rnd(-spread, spread), rnd(-spread, spread), rnd(-spread, spread)).add(point), _v, rnd(0.4, 1.3) * long, rnd(0.5, 1.1), bits[i % bits.length]);
    }
  }
  dust(point, size, n) {
    for (let i = 0; i < n; i++) this.spawn(this.puffs, _s.set(rnd(-size, size), rnd(0, size), rnd(-size, size)).multiplyScalar(0.7).add(point), _v.set(rnd(-0.6, 0.6), rnd(0.2, 0.7), rnd(-0.6, 0.6)), size * rnd(0.7, 1.2), rnd(0.5, 0.9), '#b59a72');
  }
  // the pale notch an axe leaves; grows with the damage
  gash(thing, point, dir, depth) {
    let g = this.gashes.get(thing);
    if (!point) { if (g) { this.scene.remove(g); this.gashes.delete(thing); } return; }
    if (!g) {
      g = new THREE.Mesh(this.notch ??= new THREE.OctahedronGeometry(1, 1), this.innerOf(thing.mat));
      const [x, y, z] = this.axisAt(thing, point);
      const flat = _v.set(point.x - x, 0, point.z - z), r = Math.max(0.05, thing.model.pieces.spine[0][3] * thing.scale * 0.8);
      if (flat.lengthSq() < 1e-6) flat.set(-dir.x, 0, -dir.z);
      flat.normalize();
      g.userData.r = r; g.position.set(x, y, z).addScaledVector(flat, r * 0.95); g.rotation.y = Math.atan2(flat.x, flat.z);
      this.scene.add(g); this.gashes.set(thing, g);
    }
    const r = g.userData.r;
    g.scale.set(r * (0.45 + 0.4 * depth), r * (0.18 + 0.35 * depth), r * (0.25 + 0.6 * depth));
  }
  axisAt(thing, point) {
    const spine = thing.model.pieces.spine, l = _s.copy(point).sub(thing.p).applyQuaternion(_q.copy(thing.q).invert()).divideScalar(thing.scale);
    const a = spine.reduce((b, s) => (Math.abs(s[1] - l.y) < Math.abs(b[1] - l.y) ? s : b));
    return new THREE.Vector3(a[0], l.y, a[2]).multiplyScalar(thing.scale).applyQuaternion(thing.q).add(thing.p).toArray();
  }

  // --- things
  instance(placement, matrix) {
    for (const im of this.game.service('scenery').meshes.get(placement.id) ?? []) { im.setMatrixAt(placement.index, matrix); im.instanceMatrix.needsUpdate = true; }
  }
  innerOf(mat) {
    if (!this.inner.has(mat)) this.inner.set(mat, new THREE.MeshToonMaterial({ color: MATERIALS[mat].inside, gradientMap: gradient(3), side: THREE.DoubleSide }));
    return this.inner.get(mat);
  }
  // a model part cut to a shape: group 0 = the model's surface, 1 = fresh breaks
  geometry(thing, part) {
    const key = `${thing.id}|${JSON.stringify(thing.shape)}`, keep = thing.gen === 1 && !thing.spine;
    if (this.cuts.has(key)) return this.cuts.get(key);
    const G = part.geometry, attrs = {};
    for (const [n, a] of Object.entries(G.attributes)) {
      const array = new Float32Array(a.count * a.itemSize);
      for (let i = 0; i < a.count; i++) for (let k = 0; k < a.itemSize; k++) array[i * a.itemSize + k] = a.getComponent(i, k);
      attrs[n] = { array, size: a.itemSize };
    }
    const { attrs: A, outer } = cut({ index: G.index.array, attrs }, thing.shape), out = new THREE.BufferGeometry(), all = A.position.array.length / 3;
    for (const [n, a] of Object.entries(A)) out.setAttribute(n, new THREE.BufferAttribute(a.array, a.size));
    out.addGroup(0, outer, 0); out.addGroup(outer, all - outer, 1);
    if (keep) this.cuts.set(key, out); else out.userData.own = true;
    return out;
  }
  show(thing) {
    let g = new THREE.Group();
    const whole = !thing.shape.comps && !thing.shape.planes, com = thing.com;
    let geometry = null;
    for (const part of thing.model.parts) {
      if (part.leaf && !thing.leaf) continue;
      let mesh;
      if (part.leaf || whole) mesh = new THREE.Mesh(part.geometry, part.material);
      else { geometry ??= this.geometry(thing, part); mesh = new THREE.Mesh(geometry, part.outline ? part.material : [part.material, this.innerOf(thing.mat)]); }
      mesh.castShadow = !part.outline; mesh.receiveShadow = !part.outline;
      mesh.scale.setScalar(thing.scale); mesh.position.copy(com).multiplyScalar(-thing.scale);
      g.add(mesh);
    }
    if (!thing.body) { g.position.copy(thing.p); g.quaternion.copy(thing.q); }
    else { g.position.copy(thing.body.position); g.quaternion.copy(thing.body.quaternion); }
    if (thing.body && thing.gen === 1 && MATERIALS[thing.mat].limp) {
      const outer = new THREE.Group(); outer.add(g); g.position.set(0, 0, 0); outer.position.copy(thing.body.position); outer.userData.sag = true; g = outer;
    }
    this.shown.set(thing, g); this.scene.add(g);
  }
  drop(thing, burst) {
    const g = this.shown.get(thing);
    if (!g) return;
    this.shown.delete(thing);
    if (burst || thing.gen !== 1 && thing.gen !== 2) this.discard(g); else this.fading.push({ g, t: 0 });
  }
  discard(g) {
    this.scene.remove(g);
    g.traverse((m) => { if (m.geometry?.userData.own) m.geometry.dispose(); });
  }
  run(pool, dt, f) {
    let any = false;
    pool.items.forEach((k, i) => {
      if (k.t >= k.life) return;
      any = true; k.t += dt;
      if (k.t >= k.life) pool.mesh.setMatrixAt(i, GONE);
      else { f(k); pool.mesh.setMatrixAt(i, _m.compose(k.p, k.q, _s.setScalar(k.now))); }
    });
    if (any) pool.mesh.instanceMatrix.needsUpdate = true;
  }
  update(game, dt, alpha) {
    for (const [t, g] of this.shown) {
      if (!t.body) continue;
      const body = g.userData.sag ? g.children[0] : g;
      t.body.interpolated(g.position, body.quaternion, t.body.sleeping ? 1 : alpha);
      if (!g.userData.sag) continue;                           // cloth folds up: flattened toward its lowest point
      const k = 1 - 0.68 * THREE.MathUtils.smoothstep(t.body.age, 0.15, 1.1), low = Math.min(...t.body.at.map((p) => p.y));
      g.scale.y = k; g.position.y = low + (g.position.y - low) * k;
    }
    this.fading = this.fading.filter((f) => {                  // old rubble sinks away
      f.t += dt; f.g.position.y -= dt * 0.35; f.g.scale.setScalar(Math.max(0.01, 1 - f.t / 0.9));
      if (f.t < 0.9) return true;
      this.discard(f.g); return false;
    });
    for (const [t, s] of this.shaking) {
      s.t += dt;
      const k = s.t < 0.25 && !t.gone ? s.k * 0.02 * Math.sin(s.t * 70) * (1 - s.t / 0.25) : 0;
      if (!t.gone) this.instance(t, k ? _m.compose(_v.copy(t.p).addScaledVector(s.dir, k), t.q, _s.setScalar(t.scale)) : t.m);
      if (!k && s.t > 0.05) this.shaking.delete(t);
    }
    const ground = game.services.scenery?.ground;
    this.run(this.chips, dt, (k) => {
      k.v.y -= 14 * dt; k.p.addScaledVector(k.v, dt);
      const y = ground ? ground(k.p.x, k.p.z) + 0.015 : -Infinity;
      if (k.p.y < y) { k.p.y = y; k.v.multiplyScalar(0.3); k.v.y = -k.v.y; k.w.multiplyScalar(0.2); }
      const w = k.w.length(); if (w > 0.1) k.q.premultiply(_q.setFromAxisAngle(_v.copy(k.w).divideScalar(w), w * dt));
      k.now = k.s * Math.min(1, (k.life - k.t) * 5);
    });
    this.run(this.puffs, dt, (k) => { const a = k.t / k.life; k.p.addScaledVector(k.v, dt); k.v.multiplyScalar(1 - 2 * dt); k.now = k.s * (0.5 + a) * (1 - a * a); });
  }
}
