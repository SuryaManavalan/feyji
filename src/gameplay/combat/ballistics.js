// Ballistics: pure functions shared by the projectile simulation, the ranged weapon and (later) a trajectory
// preview or NPC aim. Projectiles are points (small spheres) under constant gravity: no drag, so a shot's drop is
// exactly g t^2 / 2 and anyone (tests, AI) can predict it.
import * as THREE from 'three';

const _d = new THREE.Vector3(), _w = new THREE.Vector3(), _a = new THREE.Vector3(), _b = new THREE.Vector3();

// position after t seconds from p0 with velocity v0 under gravity g (m/s^2, negative = down)
export function positionAt(p0, v0, g, t, out = new THREE.Vector3()) {
  return out.copy(p0).addScaledVector(v0, t).setY(p0.y + v0.y * t + 0.5 * g * t * t);
}

// how far a straight-aimed shot has fallen below its aim line after travelling `dist` metres at `speed`
export function dropAt(dist, speed, g) { const t = dist / speed; return -0.5 * g * t * t; }

// launch direction from p0 at `speed` under gravity g (< 0) whose arc passes through target: the low (flat) solution.
// Out of reach: the 45 degree throw toward it (the farthest it can go).
export function lobDir(p0, target, speed, g, out = new THREE.Vector3()) {
  const dx = target.x - p0.x, dz = target.z - p0.z, d = Math.hypot(dx, dz), h = target.y - p0.y, G = -g, v2 = speed * speed;
  if (d < 1e-4 || G <= 0) return out.copy(target).sub(p0).normalize();
  const disc = v2 * v2 - G * (G * d * d + 2 * h * v2);
  const th = disc >= 0 ? Math.atan((v2 - Math.sqrt(disc)) / (G * d)) : Math.PI / 4;
  return out.set((dx / d) * Math.cos(th), Math.sin(th), (dz / d) * Math.cos(th));
}

// closest distance between segment p0-p1 and segment q0-q1 (capsule axis), and the parameter s along p (0..1)
export function segSeg(p0, p1, q0, q1) {
  const d1 = _d.subVectors(p1, p0), d2 = _w.subVectors(q1, q0), r = _a.subVectors(p0, q0);
  const a = d1.dot(d1), e = d2.dot(d2), f = d2.dot(r);
  let s = 0, t = 0;
  if (a < 1e-12 && e < 1e-12) return { dist: r.length(), s: 0 };
  if (a < 1e-12) t = THREE.MathUtils.clamp(f / e, 0, 1);
  else {
    const c = d1.dot(r);
    if (e < 1e-12) s = THREE.MathUtils.clamp(-c / a, 0, 1);
    else {
      const b = d1.dot(d2), den = a * e - b * b;
      s = den > 1e-12 ? THREE.MathUtils.clamp((b * f - c * e) / den, 0, 1) : 0;
      t = (b * s + f) / e;
      if (t < 0) { t = 0; s = THREE.MathUtils.clamp(-c / a, 0, 1); }
      else if (t > 1) { t = 1; s = THREE.MathUtils.clamp((b - c) / a, 0, 1); }
    }
  }
  const cp = _b.copy(p0).addScaledVector(d1, s), cq = _a.copy(q0).addScaledVector(d2, t);
  return { dist: cp.distanceTo(cq), s };
}

// a character capsule (feet at body.position) as its axis segment + radius
export function capsuleOf(body, q0 = new THREE.Vector3(), q1 = new THREE.Vector3()) {
  const r = body.radius, h = body.height ?? 1.8;
  q0.set(body.position.x, body.position.y + r, body.position.z);
  q1.set(body.position.x, body.position.y + Math.max(r, h - r), body.position.z);
  return { q0, q1, r };
}

// first thing a segment from p0 to p1 (radius r) touches: world collider or a character capsule (except `ignore`)
// -> {s (0..1 along the segment), point, normal, target (entity id | null)} or null
const _q0 = new THREE.Vector3(), _q1 = new THREE.Vector3(), _dir = new THREE.Vector3();
export function sweep(game, p0, p1, r, ignore) {
  const physics = game.service('physics');
  const len = p0.distanceTo(p1);
  if (len < 1e-9) return null;
  _dir.subVectors(p1, p0).divideScalar(len);
  let best = null;
  const w = physics.raycast(p0, _dir, len + r);
  if (w) {
    const s = Math.max(0, (w.distance - r) / len);
    if (s <= 1) best = { s, point: w.point.clone(), normal: w.normal.clone(), target: null };
  }
  for (const [id, body] of game.world.query('body')) {
    if (id === ignore || !body.isCharacterController || game.world.has(id, 'ragdoll')) continue;   // a ragdoll: its own body is hit
    const { q0, q1, r: cr } = capsuleOf(body, _q0, _q1);
    const { dist, s } = segSeg(p0, p1, q0, q1);
    if (dist > cr + r || (best && s >= best.s)) continue;
    const point = p0.clone().addScaledVector(_dir, s * len);
    const axis = q0.clone().lerp(q1, THREE.MathUtils.clamp((point.y - q0.y) / Math.max(1e-6, q1.y - q0.y), 0, 1));
    best = { s, point, normal: point.clone().sub(axis).normalize(), target: id };
  }
  return best;
}

// where the aim ray (origin O, unit dir D) first hits anything, up to maxDist (the shot flies toward this point)
export function aimPoint(game, O, D, ignore, maxDist = 250) {
  const hit = sweep(game, O, O.clone().addScaledVector(D, maxDist), 0, ignore);
  return hit ? hit.point : O.clone().addScaledVector(D, maxDist);
}
