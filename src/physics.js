// Minimal game physics: a fixed-step world of static colliders, simple dynamic bodies, and a kinematic
// capsule character controller (collide-and-slide, ground snapping, slope limit, step-up).
// No dependencies beyond three's math. Units: metres, seconds; +Y up.
import * as THREE from 'three';

// scratch vectors: each owned by one function family, so calls can't clobber a caller's temporaries
const _v = new THREE.Vector3(), _w = new THREE.Vector3(), _n = new THREE.Vector3();     // shapes only
const _bt = new THREE.Vector3();                                                         // bodies
const _cv = new THREE.Vector3(), _cd = new THREE.Vector3();                              // controller

// ---------------------------------------------------------------- shapes (static)
// Every collider answers one question: closest point on its surface to p, plus the outward normal there.
// That's all capsule/sphere contact needs. `contact(p, r, out)` returns penetration depth (>0 if the
// sphere (p, r) overlaps) and writes the push-out normal into out.

export class HeightfieldCollider {
  // height(x, z) -> y. Normal by central differences.
  constructor(height, { eps = 0.05 } = {}) { this.height = height; this.eps = eps; }
  normalAt(x, z, out) {
    const e = this.eps, h = this.height;
    return out.set(h(x - e, z) - h(x + e, z), 2 * e, h(x, z - e) - h(x, z + e)).normalize();
  }
  contact(p, r, out) {
    const y = this.height(p.x, p.z);
    this.normalAt(p.x, p.z, out);
    // walkable terrain pushes straight up (no sideways creep on slopes); steep terrain along its normal
    if (out.y >= 0.6) { out.set(0, 1, 0); return r - (p.y - y); }
    return r - (p.y - y) * out.y;
  }
  raycast(o, d, maxDist, hit) {
    const step = 0.25;
    let prev = 0, prevAbove = o.y - this.height(o.x, o.z) > 0;
    if (!prevAbove) return false;
    for (let t = step; t <= maxDist + step; t += step) {
      const tt = Math.min(t, maxDist);
      const y = o.y + d.y * tt, above = y - this.height(o.x + d.x * tt, o.z + d.z * tt) > 0;
      if (!above) {
        let a = prev, b = tt;
        for (let i = 0; i < 12; i++) {
          const m = (a + b) / 2;
          if (o.y + d.y * m - this.height(o.x + d.x * m, o.z + d.z * m) > 0) a = m; else b = m;
        }
        hit.distance = a; hit.point.copy(o).addScaledVector(d, a); this.normalAt(hit.point.x, hit.point.z, hit.normal);
        return true;
      }
      prev = tt;
      if (tt >= maxDist) break;
    }
    return false;
  }
  raycastDown(x, y, z, maxDist, hit) {
    const g = this.height(x, z);
    if (y - g > maxDist || y < g - 0.5) return false;
    hit.distance = y - g; hit.point.set(x, g, z); this.normalAt(x, z, hit.normal);
    return true;
  }
}

export class SphereCollider {
  constructor(center, radius) { this.center = center.clone(); this.radius = radius; }
  contact(p, r, out) {
    out.subVectors(p, this.center);
    const d = out.length();
    if (d < 1e-6) { out.set(0, 1, 0); return r + this.radius; }
    out.divideScalar(d);
    return r + this.radius - d;
  }
  raycast(o, d, maxDist, hit) {
    const oc = _v.subVectors(o, this.center), b = oc.dot(d), c = oc.lengthSq() - this.radius ** 2;
    const disc = b * b - c;
    if (disc < 0) return false;
    const t = -b - Math.sqrt(disc);
    if (t < 0 || t > maxDist) return false;
    hit.distance = t; hit.point.copy(o).addScaledVector(d, t); hit.normal.subVectors(hit.point, this.center).normalize();
    return true;
  }
  raycastDown(x, y, z, maxDist, hit) {
    const dx = x - this.center.x, dz = z - this.center.z, q = this.radius ** 2 - dx * dx - dz * dz;
    if (q < 0) return false;
    const top = this.center.y + Math.sqrt(q);
    if (y < top - 0.5 || y - top > maxDist) return false;
    hit.distance = y - top; hit.point.set(x, top, z);
    hit.normal.subVectors(hit.point, this.center).normalize();
    return true;
  }
}

export class BoxCollider {
  // oriented box: centre, half extents, rotation (quaternion)
  constructor(center, half, quaternion = new THREE.Quaternion()) {
    this.center = center.clone(); this.half = half.clone(); this.q = quaternion.clone();
    this.qi = this.q.clone().invert();
  }
  _local(p, out) { return out.subVectors(p, this.center).applyQuaternion(this.qi); }
  contact(p, r, out) {
    const l = this._local(p, _w);
    const h = this.half;
    const c = _v.set(THREE.MathUtils.clamp(l.x, -h.x, h.x), THREE.MathUtils.clamp(l.y, -h.y, h.y),
      THREE.MathUtils.clamp(l.z, -h.z, h.z));
    out.subVectors(l, c);
    let d = out.length();
    if (d > 1e-6) { out.divideScalar(d).applyQuaternion(this.q); return r - d; }
    // centre inside: push out through the nearest face
    const fx = h.x - Math.abs(l.x), fy = h.y - Math.abs(l.y), fz = h.z - Math.abs(l.z);
    if (fx < fy && fx < fz) { out.set(Math.sign(l.x) || 1, 0, 0); d = fx; }
    else if (fy < fz) { out.set(0, Math.sign(l.y) || 1, 0); d = fy; }
    else { out.set(0, 0, Math.sign(l.z) || 1); d = fz; }
    out.applyQuaternion(this.q);
    return r + d;
  }
  raycast(o, d, maxDist, hit) {
    // slab test in box space
    const lo = this._local(o, _w), ld = _n.copy(d).applyQuaternion(this.qi);
    let t0 = 0, t1 = maxDist, axis = -1, sign = 1;
    for (const [k, i] of [['x', 0], ['y', 1], ['z', 2]]) {
      const h = this.half[k];
      if (Math.abs(ld[k]) < 1e-9) { if (Math.abs(lo[k]) > h) return false; continue; }
      let a = (-h - lo[k]) / ld[k], b = (h - lo[k]) / ld[k], s = -1;
      if (a > b) { [a, b] = [b, a]; s = 1; }
      if (a > t0) { t0 = a; axis = i; sign = s; }
      t1 = Math.min(t1, b);
      if (t0 > t1) return false;
    }
    if (axis < 0) return false;          // started inside
    hit.distance = t0; hit.point.copy(o).addScaledVector(d, t0);
    hit.normal.set(axis === 0 ? sign : 0, axis === 1 ? sign : 0, axis === 2 ? sign : 0).applyQuaternion(this.q);
    return true;
  }
  raycastDown(x, y, z, maxDist, hit) {
    // march down in small steps (boxes are few; good enough for ground probes)
    for (let s = -0.5; s <= maxDist; s += 0.02) {
      _n.set(x, y - s, z);
      const l = this._local(_n, _w);
      if (Math.abs(l.x) <= this.half.x && Math.abs(l.y) <= this.half.y && Math.abs(l.z) <= this.half.z) {
        hit.distance = s; hit.point.copy(_n); hit.normal.set(0, 1, 0).applyQuaternion(this.q);
        if (hit.normal.y < 0) hit.normal.negate();
        return true;
      }
    }
    return false;
  }
}

// ---------------------------------------------------------------- dynamic bodies
// Spheres with gravity, restitution and friction against the static world (crates, thrown things, loot).
export class Body {
  constructor({ position, radius = 0.25, mass = 1, restitution = 0.3, friction = 0.4, gravityScale = 1 }) {
    this.position = position.clone(); this.prev = position.clone();
    this.velocity = new THREE.Vector3();
    Object.assign(this, { radius, mass, restitution, friction, gravityScale, sleeping: false });
  }
  applyImpulse(j) { this.velocity.addScaledVector(j, 1 / this.mass); this.sleeping = false; }
}

// ---------------------------------------------------------------- world
export class World {
  constructor({ gravity = -22, step = 1 / 60, maxSteps = 5 } = {}) {
    this.gravity = gravity; this.step = step; this.maxSteps = maxSteps;
    this.colliders = []; this.bodies = []; this.controllers = [];
    this.acc = 0;
    this.alpha = 0;           // interpolation factor for rendering between steps
  }
  add(x) {
    if (x instanceof Body) this.bodies.push(x);
    else if (x instanceof CharacterController) { this.controllers.push(x); x.world = this; }
    else this.colliders.push(x);
    return x;
  }
  remove(x) {
    for (const list of [this.colliders, this.bodies, this.controllers]) {
      const i = list.indexOf(x); if (i >= 0) list.splice(i, 1);
    }
  }
  // advance by real dt using fixed steps; returns the number of steps taken
  update(dt) {
    this.acc = Math.min(this.acc + dt, this.step * this.maxSteps);
    let n = 0;
    while (this.acc >= this.step) {
      for (const c of this.controllers) c.prev.copy(c.position);
      for (const b of this.bodies) b.prev.copy(b.position);
      for (const c of this.controllers) c.fixedUpdate(this.step);
      for (const b of this.bodies) this._integrate(b, this.step);
      this.acc -= this.step; n++;
    }
    this.alpha = this.acc / this.step;
    return n;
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

// ---------------------------------------------------------------- character controller
// unit footprint for ground probes: centre + 8 around the capsule's rim
const FOOTPRINT = [[0, 0], ...Array.from({ length: 8 }, (_, i) => [Math.cos(i * Math.PI / 4), Math.sin(i * Math.PI / 4)])];
// Kinematic capsule (feet at `position`). Game code sets `wishVelocity` (horizontal m/s) and calls jump();
// the controller owns gravity, ground detection, sliding along walls and stepping up small ledges.
export class CharacterController {
  constructor({
    position = new THREE.Vector3(), radius = 0.3, height = 1.72, stepHeight = 0.3, maxSlope = 50,
    accel = 24, airAccel = 8, decel = 14, snap = 0.25, coyote = 0.1,     // Lyra: 2400 / 1400 cm/s²
  } = {}) {
    this.position = position.clone(); this.prev = position.clone();
    this.velocity = new THREE.Vector3();
    this.wishVelocity = new THREE.Vector3();
    Object.assign(this, { radius, height, stepHeight, accel, airAccel, decel, snap, coyote });
    this.friction = 8;          // Lyra ground friction (1/s)
    this.traction = 1;          // scales ground accel/braking (slides lower it)
    this.kinematic = false;
    this.minGroundY = Math.cos(THREE.MathUtils.degToRad(maxSlope));
    this.grounded = true;       // spawned standing; the first probe corrects it
    this.groundNormal = new THREE.Vector3(0, 1, 0);
    this.airTime = 0;           // seconds since last grounded
    this.events = [];           // 'jump' | 'land' (with fall speed) | 'leave', drained by the game each frame
    this._jump = 0;             // pending jump velocity
    this.external = new THREE.Vector3();   // extra displacement velocity this step (root motion, knockback)
    this.world = null;
  }
  // sphere centres along the capsule: bottom, middle, top
  _spheres() {
    const r = this.radius, top = this.height - r;
    return [r, (r + top) / 2, top];
  }
  canJump() { return this.grounded || this.airTime < this.coyote; }
  jump(speed) {
    if (!this.canJump()) return false;
    this._jump = speed; return true;
  }
  interpolated(out) { return out.lerpVectors(this.prev, this.position, this.world?.alpha ?? 1); }

  fixedUpdate(h) {
    if (this.kinematic) return;      // scripted (mantle): game code moves `position` directly
    const w = this.world, v = this.velocity;
    // horizontal: accelerate toward the wish velocity (less control in the air)
    // braking adds speed-proportional friction (UE: braking decel + ground friction x speed)
    const sp = Math.hypot(v.x, v.z);
    const rate = this.grounded ? (this.wishVelocity.lengthSq() > 0 ? this.accel * this.traction : (this.decel + this.friction * sp) * this.traction) : this.airAccel;
    _cv.set(this.wishVelocity.x - v.x, 0, this.wishVelocity.z - v.z);
    const dv = _cv.length(), maxDv = rate * h;
    if (dv > maxDv) _cv.multiplyScalar(maxDv / dv);
    v.x += _cv.x; v.z += _cv.z;
    // vertical
    if (this._jump) {
      v.y = this._jump; this._jump = 0; this.grounded = false; this.airTime = this.coyote;
      this.events.push({ type: 'jump' });
    } else if (this.grounded) {
      v.y = 0;
    } else {
      v.y += w.gravity * h;
    }
    const wasGrounded = this.grounded, fallSpeed = -v.y;
    // move: on the ground, follow the slope (project the step onto the ground plane)
    const d = _cd.copy(v).add(this.external).multiplyScalar(h);
    if (this.grounded) {
      const n = this.groundNormal;
      d.addScaledVector(n, -d.dot(n));
    }
    this._stepMove(d);
    if (wasGrounded && v.y > 0) v.y = 0;      // edge contacts while walking must not launch the capsule
    // ground probe
    const g = this._probe(this.position, this.stepHeight + (wasGrounded ? this.snap : 0.02));
    const gap = g ? g.distance - this.stepHeight : Infinity;
    if (g && g.normal.y >= this.minGroundY && v.y <= 0.01 && gap <= (wasGrounded ? this.snap : 0.02)) {
      this.position.y -= gap;                 // snap down slopes / up small steps
      this.grounded = true; this.groundNormal.copy(g.normal); this.airTime = 0;
      if (!wasGrounded) this.events.push({ type: 'land', speed: fallSpeed });
    } else {
      if (wasGrounded) this.events.push({ type: 'leave' });
      this.grounded = false; this.airTime += h;
    }
  }

  // move, and when grounded and blocked, retry the horizontal part lifted by stepHeight (stairs, crates, kerbs)
  _stepMove(d) {
    const p = this.position, v = this.velocity;
    const start = p.clone(), v0 = v.clone();
    this._moveAndSlide(p, d, v);
    const want = Math.hypot(d.x, d.z);
    if (!this.grounded || want < 1e-5) return;
    const got = Math.hypot(p.x - start.x, p.z - start.z);
    if (got > want * 0.7) return;
    const p2 = start.clone(), v2 = v0.clone();
    p2.y += this.stepHeight;
    this._moveAndSlide(p2, new THREE.Vector3(0, 0, 0), v2);            // room to stand up there?
    if (p2.y < start.y + this.stepHeight - 1e-3) return;
    this._moveAndSlide(p2, new THREE.Vector3(d.x, 0, d.z), v2);
    p2.y -= this.stepHeight;
    const g = this._probe(p2, this.stepHeight + 0.02);
    if (!g || Math.hypot(p2.x - start.x, p2.z - start.z) <= got + 1e-4) return;
    p.set(p2.x, p2.y + this.stepHeight - g.distance, p2.z);
    v.x = v2.x; v.z = v2.z;
  }

  // ground under the capsule's footprint: rays at the centre and around it, highest walkable hit wins.
  // Casts from stepHeight above the feet; returns {distance (from that origin), point, normal} or null.
  _probe(p, maxDist) {
    let best = null;
    const r = this.radius * 0.95;
    for (const [ox, oz] of FOOTPRINT) {
      const g = this.world.raycastDown(p.x + ox * r, p.y + this.stepHeight, p.z + oz * r, maxDist);
      if (!g || g.normal.y < this.minGroundY) continue;
      if (!best || g.distance < best.distance) {
        best = { distance: g.distance, point: g.point.clone(), normal: g.normal.clone() };
      }
    }
    return best;
  }

  _moveAndSlide(p, d, v) {
    const w = this.world;
    p.add(d);
    const ys = this._spheres();
    const c = new THREE.Vector3();
    for (const y of ys) {
      c.set(p.x, p.y + y, p.z);
      const before = c.clone();
      w.resolveSphere(c, this.radius, (n) => {
        // remove velocity into the surface; walls stop horizontal motion, floors/ceilings vertical
        const vn = v.dot(n);
        if (vn < 0) v.addScaledVector(n, -vn);
      });
      // only the bottom sphere may lift the capsule (upper spheres never climb what they bump into)
      c.sub(before);
      if (y !== ys[0] && c.y > 0) c.y = 0;
      p.add(c);
    }
  }
}
