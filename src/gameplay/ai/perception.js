// Sight, both ways, with one test: a viewer (eye, look direction, view cone, range) sees a character if sample
// points on its body (head, chest, hips) are inside the cone and the world doesn't block the line to them.
//   NPC eyes: from the head along its facing, a wide peripheral cone (perception.sight)
//   a player's eyes: the camera (intent.aimOrigin / aimDir) with the screen's field of view, so "seen" means
//   "on the player's screen and not behind anything"
// Character capsules don't block sight (only the world does). Pure functions: PerceptionSystem runs them.
import * as THREE from 'three';

const UP = new THREE.Vector3(0, 1, 0);
const _d = new THREE.Vector3(), _p = new THREE.Vector3(), _r = new THREE.Vector3(), _u = new THREE.Vector3(), _n = new THREE.Vector3();
export const BODY_SAMPLES = [0.92, 0.6, 0.3];          // heights on the target, as fractions of its capsule

// view of an entity: { eye, dir (unit), hfov, vfov (deg, full angles), range (m) }
//   camera: use the aim ray when there is one (players); cone: { hfov, vfov, range }
export function viewOf(game, id, cone, { camera = false } = {}) {
  const W = game.world, body = W.get(id, 'body'), I = W.get(id, 'intent'), m = W.get(id, 'mover');
  if (camera && I?.aimOrigin && I?.aimDir) return { eye: I.aimOrigin.clone(), dir: I.aimDir.clone().normalize(), ...cone };
  const yaw = m?.facing ?? I?.aimYaw ?? 0, pitch = THREE.MathUtils.degToRad(I?.aimPitch ?? 0);
  const dir = new THREE.Vector3(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch));
  return { eye: body.position.clone().addScaledVector(UP, body.height * 0.92), dir, ...cone };
}

// is a point in the view cone? -> 0 (outside) .. 1 (dead centre), from the larger of the two angle ratios
export function inCone(view, point) {
  _d.subVectors(point, view.eye);
  const dist = _d.length();
  if (dist > view.range || dist < 1e-6) return dist < 1e-6 ? 1 : 0;
  _r.crossVectors(view.dir, UP);
  if (_r.lengthSq() < 1e-8) _r.set(1, 0, 0);
  _r.normalize(); _u.crossVectors(_r, view.dir);
  const z = _d.dot(view.dir);
  if (z <= 0) return 0;
  const ax = Math.abs(Math.atan2(_d.dot(_r), z)) / THREE.MathUtils.degToRad(view.hfov / 2);
  const ay = Math.abs(Math.atan2(_d.dot(_u), z)) / THREE.MathUtils.degToRad(view.vfov / 2);
  const a = Math.max(ax, ay);
  return a <= 1 ? 1 - a : 0;
}

// clear line from a to b through the world (stops just short of b)
export function lineOfSight(physics, a, b) {
  _n.subVectors(b, a);
  const dist = _n.length();
  if (dist < 0.05) return true;
  return !physics.raycast(a, _n.divideScalar(dist), dist - 0.05);
}

// how much of a character the view sees: { vis (0..1, share of body samples seen), central (0..1, how close
// to the view's centre the best-seen sample is), dist (m) }
export function sight(game, view, targetId) {
  const body = game.world.get(targetId, 'body'), physics = game.service('physics');
  let seen = 0, central = 0;
  for (const f of BODY_SAMPLES) {
    _p.copy(body.position).addScaledVector(UP, body.height * f);
    const c = inCone(view, _p);
    if (c <= 0 || !lineOfSight(physics, view.eye, _p)) continue;
    seen++; central = Math.max(central, c);
  }
  return { vis: seen / BODY_SAMPLES.length, central, dist: view.eye.distanceTo(body.position) };
}

// is a world point hidden from a view? (outside its cone, or behind something)
export function hiddenFrom(game, view, point) {
  return inCone(view, point) <= 0 || !lineOfSight(game.service('physics'), view.eye, point);
}
