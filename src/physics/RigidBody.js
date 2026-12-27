import * as THREE from 'three';
import { BoxCollider } from './colliders/BoxCollider.js';

// Rigid body: mass, rotation and a compound shape of boxes. It touches the world through sample spheres set into the
// boxes' corners (and along long edges), tested with the same contact(p, r, out) every collider has, so it lands on any
// terrain, wall or other body. Its boxes are ordinary colliders of the world (collider.body = this) that move along, so
// characters stand on it and rays hit it. Stepped by RigidSolver.js. Origin = centre of mass.
// hinge (optional): {local, anchor, axis, until, skip}: swings about `axis` (unit) through the world point `anchor`, which
// sits at `local` in the body, until it has turned `until` radians or is stopped; ignores the colliders in `skip` (Set)
// family: bodies with the same one (pieces of one thing) pass through each other for their first moments, to come apart
//   boxes: [{c: Vector3, half: Vector3, q?: Quaternion}] in body space;  mass in kg
const _q = new THREE.Quaternion(), _v = new THREE.Vector3(), _w = new THREE.Vector3();
const SPACING = 0.75, MAX_SAMPLES = 32;

export class RigidBody {
  get isRigidBody() { return true; }
  constructor({ position, quaternion = new THREE.Quaternion(), boxes, mass = 1, restitution = 0.15, friction = 0.6, data = null, hinge = null, family = null }) {
    this.position = position.clone(); this.prev = position.clone();
    this.quaternion = quaternion.clone(); this.prevQ = quaternion.clone();
    this.velocity = new THREE.Vector3(); this.angular = new THREE.Vector3();      // m/s, rad/s (world)
    Object.assign(this, { mass, invMass: 1 / mass, restitution, friction, data, hinge, family, sleeping: false, still: 0, age: 0, world: null });
    this.boxes = boxes.map((b) => ({ c: b.c.clone(), half: b.half.clone(), q: b.q?.clone() ?? new THREE.Quaternion() }));
    this.samples = samplesOf(this.boxes);
    this.at = this.samples.map(() => new THREE.Vector3());                        // sample centres in the world
    this.colliders = this.boxes.map((b) => Object.assign(new BoxCollider(b.c, b.half, b.q), { body: this }));
    this.bound = Math.max(...this.boxes.map((b) => b.c.length() + b.half.length())) + 0.02;
    // inertia of the box around it all, about its principal (body) axes
    const e = new THREE.Vector3();
    for (const b of this.boxes) for (const s of [[1, 1, 1], [1, 1, -1], [1, -1, 1], [-1, 1, 1]]) {
      _v.set(...s).multiply(b.half).applyQuaternion(b.q);
      e.max(_w.set(Math.abs(b.c.x) + Math.abs(_v.x), Math.abs(b.c.y) + Math.abs(_v.y), Math.abs(b.c.z) + Math.abs(_v.z)));
    }
    const I = (a, b) => 3 / (mass * Math.max(a * a + b * b, 0.004));               // 1 / (m (a^2 + b^2) / 3), half extents
    this.invInertia = new THREE.Vector3(I(e.y, e.z), I(e.x, e.z), I(e.x, e.y));
    this.sync();
  }
  // moves the shape to the body's pose
  sync() {
    this.samples.forEach((s, i) => this.at[i].copy(s.p).applyQuaternion(this.quaternion).add(this.position));
    this.colliders.forEach((c, i) => {
      const b = this.boxes[i];
      c.center.copy(b.c).applyQuaternion(this.quaternion).add(this.position);
      c.q.multiplyQuaternions(this.quaternion, b.q); c.qi.copy(c.q).invert();
    });
  }
  wake() { this.sleeping = false; this.still = 0; }
  // world inverse inertia times a vector
  invI(v, out) { return out.copy(v).applyQuaternion(_q.copy(this.quaternion).invert()).multiply(this.invInertia).applyQuaternion(this.quaternion); }
  velocityAt(p, out) { return out.subVectors(p, this.position).cross(_v.copy(this.angular)).negate().add(this.velocity); }
  // impulse j (N s) at world point p (default: centre of mass)
  applyImpulse(j, p = null) {
    this.velocity.addScaledVector(j, this.invMass);
    if (p) this.angular.add(this.invI(_w.subVectors(p, this.position).cross(j), _v));
    this.wake();
  }
  interpolated(outP, outQ, alpha = 1) { outP.lerpVectors(this.prev, this.position, alpha); outQ.slerpQuaternions(this.prevQ, this.quaternion, alpha); }
}

function samplesOf(boxes) {
  const out = [];
  for (const b of boxes) {
    const r = Math.min(0.02, Math.min(b.half.x, b.half.y, b.half.z) * 0.6);
    const axis = (h) => { const n = Math.max(2, Math.min(6, Math.ceil((h * 2) / SPACING) + 1)); return Array.from({ length: n }, (_, i) => ((i / (n - 1)) * 2 - 1) * (h - r)); };
    const X = axis(b.half.x), Y = axis(b.half.y), Z = axis(b.half.z);
    const end = (L, i) => i === 0 || i === L.length - 1;
    X.forEach((x, i) => Y.forEach((y, j) => Z.forEach((z, k) => {
      if (end(X, i) + end(Y, j) + end(Z, k) >= 2) out.push({ p: new THREE.Vector3(x, y, z).applyQuaternion(b.q).add(b.c), r });   // corners and edges
    })));
  }
  if (out.length <= MAX_SAMPLES) return out;
  // too many: keep the ones farthest apart, starting with the extremes
  const keep = [out.reduce((a, s) => (s.p.lengthSq() > a.p.lengthSq() ? s : a))], gap = new Map(out.map((s) => [s, Infinity]));
  while (keep.length < MAX_SAMPLES) {
    const last = keep[keep.length - 1];
    let best = null;
    for (const s of out) { const d = Math.min(gap.get(s), s.p.distanceToSquared(last.p)); gap.set(s, d); if (!best || d > gap.get(best)) best = s; }
    keep.push(best);
  }
  return keep;
}
