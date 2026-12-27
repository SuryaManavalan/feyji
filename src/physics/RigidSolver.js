import * as THREE from 'three';

// Rigid body step: contacts from sample spheres, then sequential impulses (non-penetration, Coulomb friction,
// restitution) and a direct position correction. Two substeps. Bodies at rest fall asleep and cost nothing until
// something wakes them. Hard contacts are reported to world.impacts: {body, other (body | null), collider, point,
// normal, speed, energy (J)} so gameplay can turn a falling trunk into damage.
const APART = 0.35;                                                    // s
const SUB = 2, ITER = 10, SLOP = 0.008, REST_SPEED = 1.0, SLEEP_AFTER = 0.5, MAX_SPEED = 30, MAX_SPIN = 14;
const _n = new THREE.Vector3(), _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _t = new THREE.Vector3(), _j = new THREE.Vector3(), _q = new THREE.Quaternion();

const pool = [];
let used = 0;
function contact() {
  return pool[used] ? pool[used++] : (pool[used++] = { n: new THREE.Vector3(), p: new THREE.Vector3(), ra: new THREE.Vector3(), rb: new THREE.Vector3(), jt: new THREE.Vector3() });
}

export function stepRigid(world, h) {
  const all = world.rigid;
  world.impacts.length = 0;
  let awake = 0;
  for (const b of all) { b.prev.copy(b.position); b.prevQ.copy(b.quaternion); if (!b.sleeping) { b.age += h; awake++; } }
  if (!awake) return;
  // static colliders near each awake body, once per step
  for (const b of all) {
    if (b.sleeping) continue;
    const reach = b.bound + b.velocity.length() * h + 0.05;
    b.near = world.colliders.filter((c) => !c.body && (c.bound === undefined || c.center.distanceToSquared(b.position) < (c.bound + reach) ** 2));
  }
  for (let s = 0; s < SUB; s++) substep(world, all, h / SUB);
  for (const b of all) {
    if (b.sleeping) continue;
    const e = b.velocity.lengthSq() + b.angular.lengthSq() * Math.min(1, b.bound * b.bound);
    b.still = e < 0.03 ? b.still + h : 0;
    if (b.still > SLEEP_AFTER) { b.sleeping = true; b.velocity.set(0, 0, 0); b.angular.set(0, 0, 0); }
  }
}

function substep(world, all, h) {
  for (const b of all) {
    if (b.sleeping) continue;
    b.velocity.y += world.gravity * h;
    b.velocity.multiplyScalar(1 - 0.05 * h).clampLength(0, MAX_SPEED);
    b.angular.multiplyScalar(1 - 0.6 * h).clampLength(0, MAX_SPIN);
  }
  for (const b of all) if (b.hinge && !b.sleeping) swing(b, 0);
  used = 0;
  for (let i = 0; i < all.length; i++) {
    const A = all[i];
    if (!A.sleeping) for (const c of A.near) if (!A.hinge?.skip?.has(c)) { touch(A, null, c); if (A.bound > 1) straddle(A, c); }
    for (let k = i + 1; k < all.length; k++) {
      const B = all[k];
      if ((A.sleeping && B.sleeping) || A.position.distanceToSquared(B.position) > (A.bound + B.bound) ** 2) continue;
      if (A.family && A.family === B.family && Math.min(A.age, B.age) < APART) continue;
      const from = used;
      for (const c of B.colliders) touch(A, B, c);
      for (const c of A.colliders) touch(B, A, c);
      if (used > from && A.sleeping !== B.sleeping) {                  // a hard enough knock wakes the sleeper
        const [S, M] = A.sleeping ? [A, B] : [B, A];
        if (M.velocity.length() * Math.min(1, M.mass / S.mass) > 0.35) S.wake();
        S.near ??= [];
      }
    }
  }
  for (let i = 0; i < used; i++) prepare(pool[i]);
  // up and down the list in turn, so no corner of a face is always solved first (stacks would creep and topple)
  for (let it = 0; it < ITER; it++) for (let i = 0; i < used; i++) solve(pool[it & 1 ? used - 1 - i : i]);
  for (const b of all) if (b.hinge && !b.sleeping) swing(b, h);
  for (let i = 0; i < used; i++) {
    const k = pool[i];
    if (k.vn > -2) continue;
    const energy = 0.5 * k.jn * -k.vn;                                 // what this contact took out of the motion
    if (energy > 3) world.impacts.push({ body: k.A, other: k.B, collider: k.collider, point: k.p.clone(), normal: k.n.clone(), speed: -k.vn, energy });
  }
  for (const b of all) {
    if (b.sleeping) continue;
    b.position.addScaledVector(b.velocity, h);
    const w = b.angular.length();
    if (w > 1e-5) b.quaternion.premultiply(_q.setFromAxisAngle(_a.copy(b.angular).divideScalar(w), w * h)).normalize();
  }
  // push overlaps apart (positions only, so it adds no speed)
  for (let i = 0; i < used; i++) {
    const k = pool[i], depth = Math.min(k.depth - SLOP, 0.12);
    if (depth <= 0) continue;
    const j = 0.2 * depth * k.mass;
    nudge(k.A, k.ra, k.n, j);
    if (k.B && !k.B.sleeping) nudge(k.B, k.rb, k.n, -j);
  }
  for (const b of all) if (!b.sleeping) b.sync();
}

// a hinged body keeps only the motion the hinge allows: its angular momentum about the anchor, along the axis
function swing(b, h) {
  const { local, anchor, axis } = b.hinge;
  const r = _a.copy(local).applyQuaternion(b.quaternion).negate();                 // anchor -> centre of mass
  const I = 1 / Math.max(1e-9, b.invI(axis, _b).dot(axis)), arm = r.lengthSq() - r.dot(axis) ** 2;
  const w = (b.mass * _c.crossVectors(r, b.velocity).dot(axis) + I * b.angular.dot(axis)) / (I + b.mass * arm);
  b.angular.copy(axis).multiplyScalar(w);
  b.velocity.crossVectors(b.angular, r);
  b.position.copy(anchor).add(r);
  if (!h) return;
  b.hinge.turned = (b.hinge.turned ?? 0) + w * h; b.hinge.time = (b.hinge.time ?? 0) + h;
  if (Math.abs(b.hinge.turned) > b.hinge.until || (b.hinge.time > 1 && Math.abs(w) < 0.1)) b.hinge = null;
}

function touch(A, B, c) {
  if (c.bound !== undefined && c.center.distanceToSquared(A.position) > (c.bound + A.bound) ** 2) return;
  for (let i = 0; i < A.samples.length; i++) {
    const r = A.samples[i].r, p = A.at[i];
    if (c.bound !== undefined && c.center.distanceToSquared(p) > (c.bound + r) ** 2) continue;
    const depth = c.contactBody ? c.contactBody(p, r, _n) : c.contact(p, r, _n);
    if (depth <= 0) continue;
    const k = contact();
    k.A = A; k.B = B; k.collider = c; k.depth = depth;
    k.n.copy(_n); k.p.copy(p).addScaledVector(_n, -r);
  }
}

// the other way round, for long bodies: a trunk's own samples are far apart and would straddle a fence. Points along the
// edges of the static shape against the body's boxes
const EDGE = 0.3, EDGE_R = 0.02;
function edgesOf(c) {
  if (c.edges) return c.edges;
  const out = [], h = c.half;
  if (c.q) {
    const steps = (l) => { const n = Math.max(1, Math.ceil(2 * l / EDGE)); return Array.from({ length: n + 1 }, (_, i) => (2 * i / n - 1) * l); };
    for (const [u, v, w] of [['x', 'y', 'z'], ['y', 'z', 'x'], ['z', 'x', 'y']]) for (const t of steps(h[u])) for (const s of [-1, 1]) for (const e of [-1, 1]) {
      const p = new THREE.Vector3(); p[u] = t; p[v] = s * h[v]; p[w] = e * h[w];
      out.push(p.applyQuaternion(c.q).add(c.center));
    }
  } else if (typeof h === 'number') {                                  // upright cylinder: its top rim
    for (let i = 0; i < 8; i++) out.push(new THREE.Vector3(Math.cos(i * Math.PI / 4) * c.radius, h, Math.sin(i * Math.PI / 4) * c.radius).add(c.center));
  }
  return (c.edges = out);
}
function straddle(A, c) {
  for (const e of edgesOf(c)) {
    if (e.distanceToSquared(A.position) > A.bound ** 2) continue;
    for (const k of A.colliders) {
      if (k.center.distanceToSquared(e) > (k.bound + EDGE_R) ** 2) continue;
      const depth = k.contact(e, EDGE_R, _n);
      if (depth <= 0) continue;
      const q = contact();
      q.A = A; q.B = null; q.collider = c; q.depth = depth; q.n.copy(_n).negate(); q.p.copy(e);
      break;
    }
  }
}

const invMass = (b) => (b && !b.sleeping ? b.invMass : 0);
function armMass(k, dir) {                                             // 1 / effective mass along dir
  let s = invMass(k.A) + invMass(k.B);
  if (!k.A.sleeping) s += _b.copy(k.A.invI(_a.crossVectors(k.ra, dir), _c)).cross(k.ra).dot(dir);
  if (k.B && !k.B.sleeping) s += _b.copy(k.B.invI(_a.crossVectors(k.rb, dir), _c)).cross(k.rb).dot(dir);
  return s;
}
function relative(k, out) {
  out.crossVectors(k.A.angular, k.ra).add(k.A.velocity);
  if (k.B) out.sub(_c.crossVectors(k.B.angular, k.rb)).sub(k.B.velocity);
  return out;
}
function prepare(k) {
  k.ra.subVectors(k.p, k.A.position);
  if (k.B) k.rb.subVectors(k.p, k.B.position);
  k.mass = 1 / Math.max(armMass(k, k.n), 1e-9);
  k.jn = 0; k.jt.set(0, 0, 0);
  k.vn = relative(k, _t).dot(k.n);
  k.bounce = k.vn < -REST_SPEED ? -k.vn * Math.min(k.A.restitution, k.B?.restitution ?? 1) : 0;
  k.mu = k.B ? Math.sqrt(k.A.friction * k.B.friction) : k.A.friction;
}
function push(k, j) {
  if (!k.A.sleeping) { k.A.velocity.addScaledVector(j, k.A.invMass); k.A.angular.add(k.A.invI(_a.crossVectors(k.ra, j), _c)); }
  if (k.B && !k.B.sleeping) { k.B.velocity.addScaledVector(j, -k.B.invMass); k.B.angular.sub(k.B.invI(_a.crossVectors(k.rb, j), _c)); }
}
function solve(k) {
  const vn = relative(k, _t).dot(k.n);
  const jn = Math.max(0, k.jn + (k.bounce - vn) * k.mass), d = jn - k.jn;
  k.jn = jn;
  if (d) push(k, _j.copy(k.n).multiplyScalar(d));
  // friction against the sliding direction, at most mu times the normal impulse
  const v = relative(k, _t);
  v.addScaledVector(k.n, -v.dot(k.n));
  if (v.lengthSq() < 1e-10) return;
  _j.copy(k.jt).addScaledVector(v, -k.mass * 0.6).clampLength(0, k.mu * k.jn);
  v.copy(_j).sub(k.jt); k.jt.copy(_j);
  push(k, _j.copy(v));
}
function nudge(b, r, n, j) {
  b.position.addScaledVector(n, j * b.invMass);
  const w = b.invI(_a.crossVectors(r, n), _c).multiplyScalar(j), l = w.length();
  if (l > 1e-7) b.quaternion.premultiply(_q.setFromAxisAngle(w.divideScalar(l), Math.min(l, 0.1))).normalize();
}
