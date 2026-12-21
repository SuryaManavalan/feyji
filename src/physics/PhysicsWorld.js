import * as THREE from 'three';

// Physics world: static colliders, dynamic bodies, kinematic character controllers; stepped at a fixed rate.
// This is the seam for a heavier engine later (e.g. Rapier): keep its public surface (add/remove/step/raycast/
// raycastDown/resolveSphere) and the rest of the game won't notice.
const _n = new THREE.Vector3(), _bt = new THREE.Vector3();

export class PhysicsWorld {
  constructor({ gravity = -22 } = {}) {
    this.gravity = gravity;
    this.colliders = []; this.bodies = []; this.controllers = [];
  }
  add(x) {
    if (x.isBody) this.bodies.push(x);
    else if (x.isCharacterController) { this.controllers.push(x); x.world = this; }
    else this.colliders.push(x);
    return x;
  }
  remove(x) {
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
  }
  // push a sphere out of all static colliders; calls onHit(normal, depth) per contact
  resolveSphere(p, r, onHit, iterations = 4) {
    for (let it = 0; it < iterations; it++) {
      let any = false;
      for (const c of this.colliders) {
        const depth = c.contact(p, r, _n);
        if (depth > 1e-5) { p.addScaledVector(_n, depth); onHit?.(_n, depth, c); any = true; }
      }
      if (!any) break;
    }
  }
  // nearest hit along a ray (d normalized): {distance, point, normal, collider} or null
  raycast(origin, dir, maxDist, out = { point: new THREE.Vector3(), normal: new THREE.Vector3() }) {
    let best = null;
    const hit = { point: new THREE.Vector3(), normal: new THREE.Vector3() };
    for (const c of this.colliders) {
      if (!c.raycast || !c.raycast(origin, dir, best ? best.distance : maxDist, hit)) continue;
      if (!best || hit.distance < best.distance) {
        best = out; out.distance = hit.distance; out.point.copy(hit.point); out.normal.copy(hit.normal); out.collider = c;
      }
    }
    return best;
  }
  // nearest ground below (x, y, z) within maxDist: {distance, point, normal, collider}
  raycastDown(x, y, z, maxDist = 1, out = { point: new THREE.Vector3(), normal: new THREE.Vector3() }) {
    let best = null;
    const hit = { point: new THREE.Vector3(), normal: new THREE.Vector3() };
    for (const c of this.colliders) {
      if (!c.raycastDown || !c.raycastDown(x, y, z, maxDist, hit)) continue;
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
