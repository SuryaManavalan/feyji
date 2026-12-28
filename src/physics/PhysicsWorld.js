import * as THREE from 'three';
import { stepRigid } from './RigidSolver.js';

// Physics world: static colliders, dynamic sphere bodies, rigid bodies (RigidBody.js), kinematic character controllers; stepped at a fixed rate.
// This is the seam for a heavier engine later (e.g. Rapier): keep its public surface (add/remove/step/raycast/
// raycastDown/resolveSphere) and the rest of the game won't notice.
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

export class PhysicsWorld {
  constructor({ gravity = -22 } = {}) {
    this.gravity = gravity;
    this.colliders = []; this.bodies = []; this.rigid = []; this.controllers = [];
    this.local = null;          // while one character moves: the colliders near it (CharacterController.fixedUpdate)
    this.impacts = [];          // hard rigid contacts of the last step (RigidSolver.js)
  }
  add(x) {
    if (x.isRigidBody) { this.rigid.push(x); x.world = this; this.colliders.push(...x.colliders); return x; }
    if (x.isBody) this.bodies.push(x);
    else if (x.isCharacterController) { this.controllers.push(x); x.world = this; }
    else this.colliders.push(x);
    return x;
  }
  remove(x) {
    if (x.isRigidBody) {
      const i = this.rigid.indexOf(x);
      if (i >= 0) this.rigid.splice(i, 1);
      this.colliders = this.colliders.filter((c) => c.body !== x);
      return;
    }
    for (const list of [this.colliders, this.bodies, this.controllers]) {
      const i = list.indexOf(x); if (i >= 0) list.splice(i, 1);
    }
  }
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
  near(p, r) { return this.colliders.filter((c) => nearSphere(c, p, r)); }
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
    const hit = { point: new THREE.Vector3(), normal: new THREE.Vector3() };
    for (const c of this.local ?? this.colliders) {
      if (skip?.(c)) continue;
      if (!c.raycast || !nearRay(c, origin, dir, maxDist) || !c.raycast(origin, dir, best ? best.distance : maxDist, hit)) continue;
      if (!best || hit.distance < best.distance) {
        best = out; out.distance = hit.distance; out.point.copy(hit.point); out.normal.copy(hit.normal); out.collider = c;
      }
    }
    return best;
  }
  // nearest ground below (x, y, z) within maxDist: {distance, point, normal, collider}
  raycastDown(x, y, z, maxDist = 1, out = { point: new THREE.Vector3(), normal: new THREE.Vector3() }, skip = null) {
    let best = null;
    const hit = { point: new THREE.Vector3(), normal: new THREE.Vector3() };
    for (const c of this.local ?? this.colliders) {
      if (!c.raycastDown || (skip && c.body === skip) || !nearColumn(c, x, z) || !c.raycastDown(x, y, z, maxDist, hit)) continue;
      if (!best || hit.distance < best.distance) {
        best = out; out.distance = hit.distance; out.point.copy(hit.point); out.normal.copy(hit.normal); out.collider = c;
      }
    }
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
