// Breaks the scenery. Blows (attack.strike), shots (projectile.hit) and hard landings (physics.impacts) all arrive as
// energy and go through one function, damage(); what the material does with it is data (content/materials.js), what the
// object turns into as well (content/destructibles.js, public/models/env/pieces.json).
// A "thing" is anything breakable: a placement of the Scenery (static), or something that came off one, which has a
// `body` (RigidBody) or, for stumps, its own static `colliders`. Its shape is a part of a kit model:
//   {id: 'kit/model', scale, shape: {comps | planes} (world/destruction/fracture.js), com (model space), leaf}
// Emits (for views, sound): scenery.hit {thing, mat, point, dir, power 0..1, blocked, needs}, scenery.gone {thing} (a
// placement's instance disappears), debris.add {thing}, debris.remove {thing, burst}, scenery.burst {thing, point, size}.
import * as THREE from 'three';
import { RigidBody, BoxCollider, CylinderCollider } from '../../physics/index.js';
import { MATERIALS } from '../../content/materials.js';
import { destructible } from '../../content/destructibles.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const LIMIT = 48;                        // rigid things alive at once: the oldest resting debris goes first
const LIFE = { small: 14, big: 45 };     // s a broken piece stays (small: under BIG m^3)
const BIG = 0.08, SMALLEST = 0.0008;     // m^3; anything smaller is only shown as chips
const GROUND_HARD = 0.35;
const _p = V(), _n = V();

export class DestructionSystem {
  phase = 'postSim';
  init(game) {
    this.game = game;
    game.provide('destruction', this);
    this.things = new Set();             // everything that came off a placement
    this.watch = [];                     // fallen supports: what rests on them follows once they move
    this.queue = [];
    this.seed = 12345;
    game.events.on('attack.strike', (e) => this.queue.push(() => this.strike(e)));
    game.events.on('projectile.hit', (e) => { if (e.target == null) this.queue.push(() => this.shot(e)); });
  }
  rnd(a = 0, b = 1) { this.seed = (this.seed * 16807) % 2147483647; return a + (b - a) * this.seed / 2147483647; }
  get scenery() { return this.game.services.scenery ?? null; }
  get physics() { return this.game.service('physics'); }

  // --- blows
  strike({ id, base, tip, tolerance, impact }) {
    if (!impact || !this.scenery) return;
    const dir = tip.clone().sub(base).normalize(), len = base.distanceTo(tip) + 0.1, r = Math.max(0.1, tolerance * 0.5);
    const E = 0.5 * impact.mass * impact.speed ** 2, blow = { energy: E, kinds: impact, dir, push: impact.mass * impact.speed, source: id };
    const reach = { p: base.clone().add(tip).multiplyScalar(0.5), r: len / 2 + r };
    // undergrowth along the swing goes too, whatever else is hit
    for (const t of this.scenery.placements()) {
      if (t.gone || t.colliders.length || t.p.distanceToSquared(reach.p) > (reach.r + 2) ** 2) continue;
      const [min, max] = [t.model.min, t.model.max], mid = _p.set(0, Math.min(1, (min[1] + max[1]) / 2), 0).multiplyScalar(t.scale).applyQuaternion(t.q).add(t.p);
      const size = Math.min(0.8, (max[0] - min[0]) * 0.35 * t.scale);
      if (segPoint(base, tip, mid) < r + size) this.damage(t, { ...blow, point: mid.clone() });
    }
    const near = this.physics.colliders.filter((c) => (c.thing || c.body) && c.center.distanceToSquared(reach.p) < (reach.r + c.bound) ** 2);
    if (!near.length) return;
    for (let s = 0; s <= len; s += 0.06) {
      const p = base.clone().addScaledVector(dir, s);
      let best = null, deep = 0;
      for (const c of near) { const d = c.contact(p, r, _n); if (d > deep) { deep = d; best = c; } }
      if (best) { best.contact(p, r, _n); this.damage(best.thing ?? best.body.data, { ...blow, point: p.addScaledVector(_n, -(r - deep)) }); return; }
    }
  }
  shot({ kind, owner, point, speed }) {
    const impact = this.shotImpact(kind);
    if (!impact) return;
    let best = null, deep = 0;
    for (const c of this.physics.colliders) {
      if (!(c.thing || c.body) || c.center.distanceToSquared(point) > (c.bound + 0.1) ** 2) continue;
      const d = c.contact(point, 0.08, _n);
      if (d > deep) { deep = d; best = c; }
    }
    if (best) this.damage(best.thing ?? best.body.data, { energy: 0.5 * impact.mass * speed ** 2, kinds: impact, dir: _n.clone().negate(), push: impact.mass * speed, point: point.clone(), source: owner });
  }
  // ammo -> the impact of the item that shoots it
  shotImpact(kind) { return this.game.registry('item').all().find((d) => d.ranged?.ammo === kind)?.impact ?? null; }

  // --- the one way anything breaks. blow: {energy (J), kinds: {cut, pierce, blunt}, point, dir, push (N s)}
  damage(t, blow) {
    if (!t || t.gone) return 0;
    if (t.corpse != null) {                                               // a ragdoll (RagdollSystem): never breaks, is shoved
      if (blow.push) t.body.applyImpulse(_p.copy(blow.dir).multiplyScalar(Math.min(blow.push, t.body.mass * 3)), blow.point);
      return 0;
    }
    this.prepare(t);
    const M = MATERIALS[t.mat], how = t.def.how;
    const share = Math.max(...['cut', 'pierce', 'blunt'].map((k) => (blow.kinds[k] ?? 0) * M.takes[k]));
    const E = blow.energy * share, fixed = how === 'fixed', blocked = fixed || E < M.threshold;
    if (blow.quiet && (blocked || t.def.bedded)) return 0;
    if (!blocked) t.hp -= E;
    this.game.events.emit('scenery.hit', { thing: t, mat: t.mat, point: blow.point, dir: blow.dir, power: Math.min(1, E / 250), blocked, needs: blocked && !fixed ? M.needs : '', left: Math.max(0, t.hp / t.hpMax), source: blow.source ?? null });
    if (!blocked && t.hp <= 0) { this.break(t, blow); return E; }
    // it holds: things that aren't planted are shoved instead
    if (blow.push && !fixed) {
      if (!t.body && t.def.loose && blow.push / this.mass(t) > 0.05) t = this.release(t);
      if (t.body) t.body.applyImpulse(_p.copy(blow.dir).multiplyScalar(Math.min(blow.push, t.body.mass * 4)), blow.point);
    }
    return blocked ? 0 : E;
  }
  prepare(t) {
    if (t.hp !== undefined) return t;
    t.def ??= destructible(t.id);
    t.mat ??= t.def.mat;
    if (t.vol === undefined) {
      const s = t.model.pieces?.vol ?? t.model.vol, [a, b] = [t.model.min, t.model.max];
      t.vol = (s ?? (b[0] - a[0]) * (b[1] - a[1]) * (b[2] - a[2]) * 0.05) * t.scale ** 3;
    }
    t.hp = t.hpMax = MATERIALS[t.mat].strength * Math.sqrt(t.vol) * (t.def.tough ?? 1);
    return t;
  }
  mass(t) { this.prepare(t); return Math.max(0.2, t.vol * MATERIALS[t.mat].density); }

  break(t, blow) {
    const how = t.gen >= 1 ? (t.spine ? 'logs' : 'burst') : t.def.how;
    if (how === 'fell' && !t.body && t.model.pieces?.spine) return this.fell(t, blow);
    if (how === 'shatter' && t.model.pieces?.pieces.length) return this.shatter(t, blow);
    if (t.spine) return this.logs(t, blow);
    this.game.events.emit('scenery.burst', { thing: t, mat: t.mat, point: blow.point.clone(), size: Math.cbrt(t.vol) });
    this.take(t, true);
  }
  shatter(t, blow) {
    const { P, Q } = pose(t), M = MATERIALS[t.mat], v0 = Math.min(5, Math.sqrt(2 * 0.35 * blow.energy / this.mass(t)));
    const from = t.body?.velocity.clone() ?? V();
    this.game.events.emit('scenery.burst', { thing: t, mat: t.mat, point: blow.point.clone(), size: Math.cbrt(t.vol) });
    this.take(t);
    const mid = V(...centre(t.model)).multiplyScalar(t.scale).applyQuaternion(Q).add(P);
    for (const piece of t.model.pieces.pieces) {
      const vol = piece.vol * t.scale ** 3;
      if (vol < SMALLEST) continue;
      // a box of the piece's own volume: its bounds would overlap the neighbours' and jam the heap
      const half = V(...piece.half).multiplyScalar(t.scale * 0.95 * THREE.MathUtils.clamp(Math.cbrt(piece.vol / (8 * piece.half[0] * piece.half[1] * piece.half[2])), 0.6, 1) * (M.limp ?? 1)), com = V(...piece.c), at = com.clone().multiplyScalar(t.scale).applyQuaternion(Q).add(P);
      const body = new RigidBody({ position: at, quaternion: Q, boxes: [{ c: V(), half }], mass: Math.max(0.15, vol * M.density), friction: M.friction, restitution: 0.12, family: t });
      const near = 1 / (1 + 2 * at.distanceToSquared(blow.point));                    // what was hit flies, the rest just falls
      body.velocity.copy(from).addScaledVector(blow.dir, v0 * near).add(_p.set(at.x - mid.x, Math.max(0, at.y - mid.y) * 0.5, at.z - mid.z).setLength(this.rnd(1.1, 2.2))).add(_p.set(0, 0.5 + 0.6 * v0 * near, 0))   // apart, or it would stand there cracked
        .addScaledVector(blow.dir, this.rnd(0.5, 1.9) * Math.max(0, at.y - mid.y + 0.4)).add(_p.set(this.rnd(-0.5, 0.5), 0, this.rnd(-0.5, 0.5)));      // the top leans over
      body.angular.set(this.rnd(-1, 1), this.rnd(-1, 1), this.rnd(-1, 1)).multiplyScalar(4 * near + 1.8);
      this.add({ id: t.id, model: t.model, def: t.def, mat: t.mat, scale: t.scale, shape: { comps: piece.comps, planes: piece.planes }, com, vol, gen: 1, life: vol < BIG ? LIFE.small : LIFE.big, body });
    }
  }
  // chopped through at the height it was hit: a stump stays, the rest topples away from the blow
  fell(t, blow) {
    const spine = t.model.pieces.spine, top = spine.at(-1)[1], s = t.scale;
    const y = THREE.MathUtils.clamp(blow.point.clone().sub(t.p).applyQuaternion(t.q.clone().invert()).y / s, 0.25, Math.min(1.4, top * 0.45));
    const model = t.model, { p: P, q: Q } = t, vol = t.vol;
    this.take(t);
    // stump: the trunk's colliders up to the cut
    const cols = [];
    for (const c of model.colliders) {
      if (c.type !== 'cylinder' || c.c[1] - c.half >= y) continue;
      const lo = c.c[1] - c.half, hi = Math.min(y, c.c[1] + c.half);
      cols.push(new CylinderCollider(V(c.c[0], (lo + hi) / 2, c.c[2]).multiplyScalar(s).applyQuaternion(Q).add(P), c.r * s, (hi - lo) / 2 * s));
    }
    const low = share(spine, 0, y);
    this.add({ id: t.id, model, def: t.def, mat: t.mat, scale: s, p: P, q: Q, shape: { planes: [[0, 1, 0, y]] }, com: V(), vol: Math.max(0.004, vol * low), gen: 2, colliders: cols });
    const away = V(blow.dir.x, 0, blow.dir.z);
    if (away.lengthSq() < 1e-4) away.set(1, 0, 0);
    away.normalize();
    const trunk = this.trunk({ ...t, colliders: undefined, body: null, model, vol }, y, Infinity, P, Q, 1);
    if (!trunk) return;
    // start it over, turning about the cut
    const w = V(0, 1, 0).cross(away).multiplyScalar(0.45), foot = V(spine[0][0], y, spine[0][2]).multiplyScalar(s).applyQuaternion(Q).add(P);
    foot.addScaledVector(away, Math.min(0, trunk.body.position.clone().sub(foot).dot(away) - 0.3));       // however it leans, it goes over
    trunk.body.angular.copy(w);                                      // the uncut wood holds as a hinge for most of the way
    trunk.body.hinge = { local: foot.clone().sub(trunk.body.position).applyQuaternion(Q.clone().invert()), anchor: foot, axis: w.clone().normalize(), until: 1.15, skip: new Set(cols) };
    trunk.leaf = true;
    this.add(trunk);
  }
  // the stretch y0..y1 (model space) of a trunk as a thing with a body; P, Q: the pose of the model's origin
  trunk(t, y0, y1, P, Q, gen) {
    const s = t.scale, pts = t.model.pieces.spine, line = [];
    const at = (y) => { const i = Math.max(1, pts.findIndex((q) => q[1] >= y)), k = i < 1 ? pts.length - 1 : i, [a, b] = [pts[k - 1], pts[k]], f = (y - a[1]) / (b[1] - a[1]); return a.map((x, j) => x + (b[j] - x) * f); };
    const end = Math.min(y1, pts.at(-1)[1] + (pts[1][1] - pts[0][1]) * 0.5);
    if (end - y0 < 0.1) return null;
    line.push(at(y0 + 0.03), ...pts.filter((q) => q[1] > y0 + 0.15 && q[1] < end - 0.15), at(end));
    const com = V(), boxes = [], thick = pts[0][3] * 1.3;           // a crown gives way: it props the trunk up only a little
    let w = 0;
    for (let i = 1; i < line.length; i++) {
      const a = V(...line[i - 1]), b = V(...line[i]), r = Math.max(0.04, Math.min(thick, (line[i - 1][3] + line[i][3]) / 2) * 0.85), l = a.distanceTo(b), m = l * r * r;
      com.addScaledVector(a.clone().add(b), m / 2); w += m;
      boxes.push({ mid: a.clone().add(b).multiplyScalar(0.5), half: V(r, l / 2, r).multiplyScalar(s), q: new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), b.sub(a).normalize()) });
    }
    com.divideScalar(w);
    const M = MATERIALS[t.mat], vol = Math.max(0.002, (t.whole ?? t.vol) * share(pts, y0, end));
    const body = new RigidBody({ position: com.clone().multiplyScalar(s).applyQuaternion(Q).add(P), quaternion: Q, mass: vol * M.density, friction: M.friction, restitution: 0.05,
      boxes: boxes.map((b) => ({ c: b.mid.sub(com).multiplyScalar(s), half: b.half, q: b.q })) });
    const planes = [[0, -1, 0, -y0]];
    if (y1 !== Infinity) planes.push([0, 1, 0, y1]);
    return { id: t.id, model: t.model, def: t.def, mat: t.mat, scale: s, shape: { planes }, com, vol, whole: t.whole ?? t.vol, gen, spine: gen === 1 ? [y0, end] : null, body };
  }
  // a felled trunk cut up: three or four lengths, the crown goes to bits
  logs(t, blow) {
    const [y0, y1] = t.spine, n = (y1 - y0) * t.scale > 5 ? 4 : 3, { P, Q } = pose(t), v = t.body.velocity.clone();
    this.game.events.emit('scenery.burst', { thing: t, mat: 'plant', point: V(0, y1 * 0.85, 0).multiplyScalar(t.scale).applyQuaternion(Q).add(P), size: 1.5 });
    this.take(t);
    for (let i = 0; i < n; i++) {
      const log = this.trunk(t, y0 + (y1 - y0) * i / n, y0 + (y1 - y0) * (i + 1) / n, P, Q, 2);
      if (!log) continue;
      log.body.velocity.copy(v).add(_p.set(this.rnd(-0.4, 0.4), this.rnd(0.2, 0.7), this.rnd(-0.4, 0.4))).addScaledVector(blow.dir, 0.3);
      log.life = LIFE.big;
      this.add(log);
    }
  }

  // --- bookkeeping
  add(t) {
    this.prepare(t);
    this.things.add(t);
    if (t.body) { t.body.data = t; this.physics.add(t.body); }
    for (const c of t.colliders ?? []) { c.thing = t; this.physics.add(c); }
    this.game.events.emit('debris.add', { thing: t });
    return t;
  }
  // removes a thing from the world; what leaned on it, grew on it or slept on it reacts
  take(t, burst = false) {
    if (t.gone) return;
    t.gone = true;
    if (t.hangs) this.take(t.hangs, true);                                // its banner, the skins on it (world/camps/place.js)
    if (t.body) { this.physics.wake(t.body.position, t.body.bound); this.physics.remove(t.body); }
    const cols = t.colliders ?? [];
    for (const c of cols) this.physics.remove(c);
    if (this.things.delete(t)) this.game.events.emit('debris.remove', { thing: t, burst });
    else this.game.events.emit('scenery.gone', { thing: t });
    this.unsupport(cols);
  }
  // a placement that stops being scenery and becomes a rigid body, whole
  release(t, watch = true) {
    if (t.gone || t.body) return t;
    this.prepare(t);
    const s = t.scale, com = V(...centre(t.model)), cols = t.colliders, [min, max] = [t.model.min, t.model.max];
    const boxes = t.model.colliders.map((c) => {
      const q = c.q ? new THREE.Quaternion(...c.q) : undefined;
      if (c.type === 'box') return { c: V(...c.c), half: V(...c.half), q };
      if (c.type === 'cylinder') return { c: V(...c.c), half: V(c.r * 0.88, c.half, c.r * 0.88) };
      return { c: V(...min).add(V(...max)).multiplyScalar(0.5), half: V(...max).sub(V(...min)).multiplyScalar(0.42) };
    }).map((b) => ({ ...b, c: b.c.sub(com).multiplyScalar(s), half: b.half.multiplyScalar(s) }));
    const body = new RigidBody({ position: com.clone().multiplyScalar(s).applyQuaternion(t.q).add(t.p), quaternion: t.q, boxes, mass: this.mass(t), friction: MATERIALS[t.mat].friction });
    t.gone = true;                                                    // the placement; `n` carries on
    for (const c of cols) this.physics.remove(c);
    this.game.events.emit('scenery.gone', { thing: t });
    const n = this.add({ id: t.id, model: t.model, def: t.def, mat: t.mat, scale: s, shape: {}, com, vol: t.vol, hp: t.hp, hpMax: t.hpMax, gen: 0, body, leaf: true });
    if (watch) this.watch.push({ body, at: body.position.clone(), cols });
    t.becomes = n;
    return n;
  }
  // unplanted placements that touched these (removed) colliders lose their hold; small growth on them goes
  unsupport(cols) {
    if (!cols.length || !this.scenery) return;
    for (const t of this.scenery.placements()) {
      if (t.gone) continue;
      const near = cols.some((c) => c.center.distanceToSquared(t.p) < (c.bound + (t.reach ?? 2)) ** 2);
      if (!near || t.p.y - this.scenery.ground(t.p.x, t.p.z) < 0.14) continue;             // planted
      if (!t.colliders.length) {
        if (cols.some((c) => c.contact(t.p, 0.25, _n) > 0)) { this.prepare(t); this.game.events.emit('scenery.burst', { thing: t, mat: t.mat, point: t.p.clone(), size: 0.4 }); this.take(t, true); }
      } else if ((this.prepare(t).def.how !== 'fixed' || t.def.loose) && this.stoodOn(t, cols) && !this.stands(t)) this.release(t);
    }
    for (const c of cols) this.physics.wake(c.center, c.bound);
  }

  // points along the underside of a placement
  feet(t) { return (t.feet ??= t.colliders.flatMap((c) => surface(c).filter((p) => p.y < c.center.y - 0.01))); }
  stoodOn(t, cols) {
    return t.colliders.some((a) => cols.some((c) => a.center.distanceToSquared(c.center) < (a.bound + c.bound + 0.05) ** 2)) && this.feet(t).some((p) => cols.some((c) => c.contact(p, 0.05, _n) > 0 && _n.y > 0.5 - (c.center.y < p.y ? 1 : 0)));
  }
  // is its centre of mass still over what holds it up?
  stands(t) {
    const near = this.physics.colliders.filter((c) => c.thing !== t && !c.body && (c.bound === undefined || c.center.distanceToSquared(t.p) < (c.bound + t.reach + 0.1) ** 2));
    const held = this.feet(t).filter((p) => near.some((c) => c.contact(p, 0.05, _n) > 0));
    const mid = V(...centre(t.model)).multiplyScalar(t.scale).applyQuaternion(t.q).add(t.p);
    for (let i = 0; i < 8; i++) {                                    // something holds it on every side
      const x = Math.cos(i * Math.PI / 4), z = Math.sin(i * Math.PI / 4);
      if (!held.some((p) => (p.x - mid.x) * x + (p.z - mid.z) * z > 0.03)) return false;
    }
    return true;
  }

  update(game, h) {
    for (const f of this.queue.splice(0)) f();
    const physics = this.physics;
    // hard landings: the energy goes into what was hit and, for whole things, into the thing itself
    const blows = new Map();
    for (const k of physics.impacts) {
      const a = k.body.data, b = k.other ? k.other.data : k.collider.thing;
      if (!a || a.corpse != null || b?.corpse != null) continue;
      if (k.body.holders?.size || k.body.carried) k.energy *= k.body.carried ? 0.02 : 0.25;                      // steered by somebody, not flung
      const add = (t, energy, dir) => { if (!t) return; const e = blows.get(t) ?? { energy: 0, kinds: { blunt: 1 }, point: k.point.clone(), dir, quiet: true }; e.energy += energy; blows.set(t, e); };
      const hardB = b ? MATERIALS[b.mat ?? destructible(b.id).mat].hard : GROUND_HARD;
      if (!(b?.body && b.gen >= 1)) add(b, k.energy * MATERIALS[a.mat].hard, k.normal.clone().negate());    // rubble doesn't grind itself up
      if (a.gen === 0) add(a, k.energy * hardB, k.normal.clone());
      if (b?.body && b.gen === 0) add(b, 0, k.normal);
      if (k.energy > 60) game.events.emit('scenery.thud', { mat: a.mat, point: k.point.clone(), energy: k.energy });
    }
    for (const [t, blow] of blows) this.damage(t, blow);
    // what stood on something that has now shifted comes down with it
    for (const w of this.watch.splice(0)) {
      if (!w.body.data.gone && w.body.position.distanceToSquared(w.at) < 0.0016) { if (!w.body.sleeping) this.watch.push(w); }
      else this.unsupport(w.cols);
    }
    this.crush(game);
    // old debris goes; never more bodies than LIMIT
    let bodies = 0;
    for (const t of this.things) {
      if (!t.body) continue;
      bodies++;
      if (t.body.holders?.size) { t.rest = 0; continue; }
      if (t.body.position.y < -40 || (t.life && t.body.age + (t.rest = (t.rest ?? 0) + (t.body.sleeping ? h : 0)) > t.life)) this.take(t);
    }
    if (bodies > LIMIT) for (const t of this.things) { if (t.body && t.gen >= 1 && !t.spine && !t.body.holders?.size) { this.take(t); if (--bodies <= LIMIT) break; } }
  }
  // moving rubble and trunks hurt whoever they hit
  crush(game) {
    for (const b of this.physics.rigid) {
      if (b.sleeping || b.mass < 4 || b.velocity.lengthSq() + b.angular.lengthSq() * b.bound ** 2 < 6 || (b.data.calm ?? 0) > game.time) continue;
      for (const [id, c] of game.world.query('body')) {
        if (!c.isCharacterController || c.carry === b || c.position.distanceToSquared(b.position) > (b.bound + 2) ** 2) continue;
        for (const y of [0.35, 0.85, 1.4]) {
          _p.set(c.position.x, c.position.y + y, c.position.z);
          if (!b.colliders.some((k) => k.contact(_p, c.radius + 0.12, _n) > 0)) continue;
          const v = b.velocityAt(_p, V()), into = v.dot(_n);
          if (into < 2) break;
          b.data.calm = game.time + 0.8;
          game.events.emit('damage', { id, source: null, amount: Math.round(Math.min(90, 4 + Math.sqrt(0.5 * Math.min(b.mass, 400) * into * into))), knockback: b.mass * into > 60, dir: { x: _n.x, z: _n.z }, kind: 'debris' });
          break;
        }
      }
    }
  }
}

// pose of the model's origin
function pose(t) {
  if (!t.body) return { P: t.p.clone(), Q: t.q.clone() };
  const Q = t.body.quaternion.clone();
  return { P: t.com.clone().multiplyScalar(-t.scale).applyQuaternion(Q).add(t.body.position), Q };
}
function centre(model) {
  const L = model.pieces?.pieces ?? [], w = L.reduce((a, p) => a + p.vol, 0);
  return w ? [0, 1, 2].map((k) => L.reduce((a, p) => a + p.c[k] * p.vol, 0) / w) : model.min.map((x, k) => (x + model.max[k]) / 2);
}
// the part of a trunk's volume between two heights
function share(spine, y0, y1) {
  let all = 0, part = 0;
  const d = spine[1][1] - spine[0][1];
  for (const [, y, , r] of spine) { const a = y - d / 2, b = y + d / 2, R = Math.min(r, spine[0][3]) ** 2; all += R * d; part += R * Math.max(0, Math.min(b, y1) - Math.max(a, y0)); }
  return part / all;
}
function segPoint(a, b, p) {
  const d = b.clone().sub(a), t = THREE.MathUtils.clamp(p.clone().sub(a).dot(d) / Math.max(1e-9, d.lengthSq()), 0, 1);
  return d.multiplyScalar(t).add(a).distanceTo(p);
}
// points on a static collider's surface
function surface(c) {
  const h = c instanceof BoxCollider ? c.half : c instanceof CylinderCollider ? V(c.radius * 0.8, c.half, c.radius * 0.8) : V(c.bound, c.bound, c.bound).multiplyScalar(0.55), out = [];
  for (const x of [-1, -0.5, 0, 0.5, 1]) for (const y of [-1, 0, 1]) for (const z of [-1, -0.5, 0, 0.5, 1]) { const p = V(x * h.x, y * h.y, z * h.z); if (c.q) p.applyQuaternion(c.q); out.push(p.add(c.center)); }
  return out;
}
