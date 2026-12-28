import * as THREE from 'three';

// Kinematic capsule character controller (collide-and-slide, footprint ground probe, slope limit, step-up,
// ground snap, coyote time). Used by players, NPCs and (later) networked replicas alike.
const _cv = new THREE.Vector3(), _cd = new THREE.Vector3(), _sn = new THREE.Vector3(), _sc = new THREE.Vector3(), _sk = new THREE.Vector3();

// unit footprint for ground probes: centre + 8 around the capsule's rim
const FOOTPRINT = [[0, 0], ...Array.from({ length: 8 }, (_, i) => [Math.cos(i * Math.PI / 4), Math.sin(i * Math.PI / 4)])];
// Kinematic capsule (feet at `position`). Game code sets `wishVelocity` (horizontal m/s) and calls jump();
// the controller owns gravity, ground detection, sliding along walls and stepping up small ledges.
export class CharacterController {
  get isCharacterController() { return true; }
  constructor({
    position = new THREE.Vector3(), radius = 0.3, height = 1.72, stepHeight = 0.3, maxSlope = 50,
    accel = 24, airAccel = 8, airBrake = 2, decel = 14, snap = 0.25, coyote = 0.1,     // Lyra: 2400 / 1400 cm/s²
  } = {}) {
    this.position = position.clone(); this.prev = position.clone();
    this.velocity = new THREE.Vector3();
    this.wishVelocity = new THREE.Vector3();
    Object.assign(this, { radius, height, stepHeight, accel, airAccel, airBrake, decel, snap, coyote });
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
    this.carry = null;          // a rigid body this one holds and passes through (DragSystem)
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
  interpolated(out, alpha = 1) { return out.lerpVectors(this.prev, this.position, alpha); }

  fixedUpdate(h) {
    if (this.kinematic) return;      // scripted (mantle): game code moves `position` directly
    // everything this step can touch, gathered once: a step asks the world some forty times, and levels have hundreds of colliders
    const w = this.world, reach = this.height + 1.5 + 2 * h * (this.velocity.length() + this.external.length() + Math.abs(this._jump));
    w.local = w.near(_sc.copy(this.position).setY(this.position.y + this.height / 2), reach);
    try { this._update(h); } finally { w.local = null; }
  }
  _update(h) {
    const w = this.world, v = this.velocity;
    // horizontal: accelerate toward the wish velocity (less control in the air)
    // braking adds speed-proportional friction (UE: braking decel + ground friction x speed)
    const sp = Math.hypot(v.x, v.z);
    const ws = Math.hypot(this.wishVelocity.x, this.wishVelocity.z);
    if (this.grounded || ws < 1e-4) {
      // ground: accelerate toward the wish; braking adds speed-proportional friction (UE braking + friction x speed)
      const rate = this.grounded ? (ws > 0 ? this.accel * this.traction : (this.decel + this.friction * sp) * this.traction) : this.airBrake;
      _cv.set(this.wishVelocity.x - v.x, 0, this.wishVelocity.z - v.z);
      const dv = _cv.length(), maxDv = rate * h;
      if (dv > maxDv) _cv.multiplyScalar(maxDv / dv);
      v.x += _cv.x; v.z += _cv.z;
    } else {
      // air (UE falling): input adds acceleration, speed capped at max(wish, current): steer without losing momentum
      v.x += (this.wishVelocity.x / ws) * this.airAccel * h;
      v.z += (this.wishVelocity.z / ws) * this.airAccel * h;
      const cap = Math.max(ws, sp), now = Math.hypot(v.x, v.z);
      if (now > cap) { v.x *= cap / now; v.z *= cap / now; }
    }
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
    const probed = g && g.normal.y >= this.minGroundY && v.y <= 0.01 && gap <= (wasGrounded ? this.snap : 0.02);
    // held up where the footprint rays find nothing walkable: wedged in a crevice between two steep rocks, balanced
    // on a ridge or rim. The bottom sphere's contacts together hold it, so it stands instead of "falling" in place
    const supported = !probed && v.y <= 0.01 && this._support(this.position, _sn);
    if (probed || supported) {
      if (probed) { this.position.y -= gap; this.groundNormal.copy(g.normal); }    // snap down slopes / up steps
      else this.groundNormal.copy(_sn);
      this.grounded = true; this.airTime = 0;
      if (!wasGrounded) this.events.push({ type: 'land', speed: fallSpeed });
    } else {
      if (wasGrounded) this.events.push({ type: 'leave' });
      this.grounded = false; this.airTime += h;
    }
  }

  // the bottom sphere lowered by `drop`: the normalized sum of what it touches, if that sum is walkable (into out)
  _support(p, out, drop = 0.04) {
    const r = this.radius, c = _sc.set(p.x, p.y + r - drop, p.z);
    out.set(0, 0, 0);
    for (const k of this.world.local ?? this.world.colliders) {
      if (this.carry && k.body === this.carry) continue;
      if (k.bound !== undefined && k.center.distanceToSquared(c) > (k.bound + r) ** 2) continue;
      if (k.contact(c, r, _sk) > 1e-4) out.add(_sk);
    }
    if (out.lengthSq() < 1e-8) return false;
    out.normalize();
    return out.y >= this.minGroundY;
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
      const g = this.world.raycastDown(p.x + ox * r, p.y + this.stepHeight, p.z + oz * r, maxDist, undefined, this.carry);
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
      w.resolveSphere(c, this.radius, (n, depth, k) => {
        // remove velocity into the surface; walls stop horizontal motion, floors/ceilings vertical
        const vn = v.dot(n);
        if (k.body && vn < 0 && n.y < 0.5) k.body.applyImpulse(_sk.set(n.x, 0, n.z).multiplyScalar(vn * Math.min(k.body.mass, 12)), c);   // wade through rubble
        if (vn < 0) v.addScaledVector(n, -vn);
      }, 4, this.carry);
      // only the bottom sphere may lift the capsule (upper spheres never climb what they bump into)
      c.sub(before);
      if (y !== ys[0] && c.y > 0) c.y = 0;
      p.add(c);
    }
  }
}
