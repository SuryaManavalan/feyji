import * as THREE from 'three';
import { stepRigid } from './RigidSolver.js';

// Physics world: static colliders, dynamic sphere bodies, rigid bodies (RigidBody.js), kinematic character controllers; stepped at a fixed rate.
// This is the seam for a heavier engine later (e.g. Rapier): keep its public surface (add/remove/step/raycast/
// raycastDown/resolveSphere) and the rest of the game won't notice.
const NONE = [], _hit = { point: new THREE.Vector3(), normal: new THREE.Vector3() };
const _n = new THREE.Vector3(), _bt = new THREE.Vector3();

// Broadphase: colliders may carry a bounding sphere (center, bound); levels have hundreds, only a few are ever near.
function nearSphere(c, p, r) { return c.bound === undefined || c.center.distanceToSquared(p) < (c.bound + r) ** 2; }
function nearRay(c, o, d, maxDist) {
  if (c.bound === undefined) return true;
  const x = c.center.x - o.x, y = c.center.y - o.y, z = c.center.z - o.z;
  const t = Math.max(0, Math.min(maxDist, x * d.x + y * d.y + z * d.z));
  return (x - d.x * t) ** 2 + (y - d.y * t) ** 2 + (z - d.z * t) ** 2 < c.bound ** 2;
}
function nearColumn(c, x, z) { return c.bound === undefined || (c.center.x - x) ** 2 + (c.center.z - z) ** 2 < c.bound ** 2; }

// Static colliders by where they stand: CELL metre squares of ground, each with those whose bounding sphere reaches it; `loose`: what is everywhere (the ground)
// or moves (rigid bodies). A ray looks only into the squares it crosses. `order` is the place in the world's list, so ties fall as if all were asked in turn.
const CELL = 4, cell = (v) => Math.floor(v / CELL), key = (i, j) => (i + 2048) * 4096 + (j + 2048);
class Grid {
  constructor(list) { this.of = list; this.n = 0; this.last = 0; this.stamp = 0; this.cells = new Map(); this.loose = []; for (const c of list) this.add(c); }
  each(c, f) { const b = c.bound; for (let i = cell(c.center.x - b); i <= cell(c.center.x + b); i++) for (let j = cell(c.center.z - b); j <= cell(c.center.z + b); j++) f(key(i, j)); }
  add(c) {
    c.order = this.last++; c.seen = 0; this.n++;
    if (c.bound === undefined || c.body) this.loose.push(c); else this.each(c, (k) => { const L = this.cells.get(k); if (L) L.push(c); else this.cells.set(k, [c]); });
  }
  remove(c) {
    this.n--; const cut = (L) => { const i = L ? L.indexOf(c) : -1; if (i >= 0) L.splice(i, 1); return i >= 0; };
    if (!cut(this.loose)) this.each(c, (k) => cut(this.cells.get(k)));
  }
  at(x, z) { return this.cells.get(key(cell(x), cell(z))); }
}

export class PhysicsWorld {
  constructor({ gravity = -22 } = {}) {
    this.gravity = gravity;
    this.colliders = []; this.bodies = []; this.rigid = []; this.controllers = [];
    this.local = null;          // while one character moves: the colliders near it (CharacterController.fixedUpdate)
    this.impacts = [];          // hard rigid contacts of the last step (RigidSolver.js)
  }
  add(x) {
    if (x.isRigidBody) { const g = this.grid(); this.rigid.push(x); x.world = this; this.colliders.push(...x.colliders); x.colliders.forEach((c) => g.add(c)); return x; }
    if (x.isBody) this.bodies.push(x);
    else if (x.isCharacterController) { this.controllers.push(x); x.world = this; }
    else { const g = this.grid(); this.colliders.push(x); g.add(x); }
    return x;
  }
  remove(x) {
    if (x.isRigidBody) {
      const i = this.rigid.indexOf(x);
      if (i >= 0) this.rigid.splice(i, 1);
      const g = this.grid(), gone = this.colliders.filter((c) => c.body === x);
      this.colliders = this.colliders.filter((c) => c.body !== x); gone.forEach((c) => g.remove(c)); g.of = this.colliders;
      return;
    }
    const g = this.grid(); if (this.colliders.includes(x)) g.remove(x);
    for (const list of [this.colliders, this.bodies, this.controllers]) {
      const i = list.indexOf(x); if (i >= 0) list.splice(i, 1);
    }
  }
  // the grid; made anew if somebody changed the list by hand
  grid() { const g = this._grid; return g && g.of === this.colliders && g.n === this.colliders.length ? g : (this._grid = new Grid(this.colliders)); }
  // one fixed step (the game loop owns the clock; see core/Loop.js)
  step(h) {
    for (const c of this.controllers) c.prev.copy(c.position);
    for (const b of this.bodies) b.prev.copy(b.position);
    for (const c of this.controllers) c.fixedUpdate(h);
    for (const b of this.bodies) this._integrate(b, h);
    stepRigid(this, h);
  }
  // wakes every rigid body within r of p (something it may have rested on is gone)
  wake(p, r) { for (const b of this.rigid) if (b.position.distanceToSquared(p) < (r + b.bound) ** 2) b.wake(); }
  // the colliders within r of p, in the world's order (so a query over them answers the same as over all)
  near(p, r) {
    const g = this.grid(), out = g.loose.filter((c) => nearSphere(c, p, r)), t = ++g.stamp;
    for (let i = cell(p.x - r); i <= cell(p.x + r); i++) for (let j = cell(p.z - r); j <= cell(p.z + r); j++) for (const c of g.cells.get(key(i, j)) ?? NONE) if (c.seen !== t) { c.seen = t; if (nearSphere(c, p, r)) out.push(c); }
    return out.sort((a, b) => a.order - b.order);
  }
  // push a sphere out of all static colliders; calls onHit(normal, depth, collider) per contact; skip: a body to pass through
  resolveSphere(p, r, onHit, iterations = 4, skip = null) {
    for (let it = 0; it < iterations; it++) {
      let any = false;
      for (const c of this.local ?? this.colliders) {
        if (!nearSphere(c, p, r) || (skip && c.body === skip)) continue;
        const depth = c.contact(p, r, _n);
        if (depth > 1e-5) { p.addScaledVector(_n, depth); onHit?.(_n, depth, c); any = true; }
      }
      if (!any) break;
    }
  }
  // nearest hit along a ray (d normalized): {distance, point, normal, collider} or null; skip(collider): leave some out
  raycast(origin, dir, maxDist, out = { point: new THREE.Vector3(), normal: new THREE.Vector3() }, skip = null) {
    let best = null;
    const hit = _hit, g = this.grid(), t = ++g.stamp;
    const ask = (L) => {
      for (const c of L) {
        if (c.seen === t) continue; c.seen = t;
        if (!c.raycast || !nearRay(c, origin, dir, best ? best.distance : maxDist) || skip?.(c) || !c.raycast(origin, dir, best ? best.distance : maxDist, hit)) continue;
        if (!best || hit.distance < best.distance || (hit.distance === best.distance && c.order < best.collider.order)) {
          best = out; out.distance = hit.distance; out.point.copy(hit.point); out.normal.copy(hit.normal); out.collider = c;
        }
      }
    };
    ask(g.loose);
    // square by square along the ray, until the next one begins behind the nearest hit
    let i = cell(origin.x), j = cell(origin.z); const si = dir.x > 0 ? 1 : -1, sj = dir.z > 0 ? 1 : -1, di = Math.abs(CELL / dir.x), dj = Math.abs(CELL / dir.z);
    let ti = dir.x ? ((i + (si > 0 ? 1 : 0)) * CELL - origin.x) / dir.x : Infinity, tj = dir.z ? ((j + (sj > 0 ? 1 : 0)) * CELL - origin.z) / dir.z : Infinity;
    for (let from = 0; from <= (best ? best.distance : maxDist);) {
      const L = g.cells.get(key(i, j)); if (L) ask(L);
      if (ti < tj) { from = ti; ti += di; i += si; } else { from = tj; tj += dj; j += sj; }
    }
    return best;
  }
  // nearest ground below (x, y, z) within maxDist: {distance, point, normal, collider}
  raycastDown(x, y, z, maxDist = 1, out = { point: new THREE.Vector3(), normal: new THREE.Vector3() }, skip = null) {
    let best = null;
    const hit = _hit, ask = (L) => {
      for (const c of L) {
        if (!c.raycastDown || (skip && c.body === skip) || !nearColumn(c, x, z) || !c.raycastDown(x, y, z, maxDist, hit)) continue;
        if (!best || hit.distance < best.distance || (hit.distance === best.distance && c.order < best.collider.order)) {
          best = out; out.distance = hit.distance; out.point.copy(hit.point); out.normal.copy(hit.normal); out.collider = c;
        }
      }
    };
    if (this.local) ask(this.local); else { const g = this.grid(); ask(g.loose); ask(g.at(x, z) ?? NONE); }
    return best;
  }
  _integrate(b, h) {
    if (b.sleeping) return;
    b.velocity.y += this.gravity * b.gravityScale * h;
    b.position.addScaledVector(b.velocity, h);
    this.resolveSphere(b.position, b.radius, (n) => {
      const vn = b.velocity.dot(n);
      if (vn < 0) {
        b.velocity.addScaledVector(n, -(1 + b.restitution) * vn);
        _bt.copy(b.velocity).addScaledVector(n, -b.velocity.dot(n));     // tangential part
        b.velocity.addScaledVector(_bt, -Math.min(1, b.friction * 8 * h));
      }
    });
    if (b.velocity.lengthSq() < 0.0004) b.sleeping = true;
  }
}
