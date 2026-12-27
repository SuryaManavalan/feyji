// Sight, both ways, with one test: a viewer (eye, look direction, view cone, range) sees a character if sample
// points on its body (head, chest, hips) are inside the cone and the world doesn't block the line to them.
//   NPC eyes: from the head along its facing, a wide peripheral cone (perception.sight)
//   a player's eyes: the camera (intent.aimOrigin / aimDir) with the screen's field of view, so "seen" means
//   "on the player's screen and not behind anything"
// Solid scenery blocks sight; foliage (the 'foliage' service, world/foliage.js) dims it, so sight is a scalar:
// 0 (hidden) .. 1 (in plain view). Character capsules don't block it. Pure functions: PerceptionSystem runs them.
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

// how clearly a point shows from a point: 0 behind something solid, else what the foliage between lets through
export function clarity(game, a, b) {
  if (!lineOfSight(game.service('physics'), a, b)) return 0;
  return game.services.foliage?.transmittance(a, b) ?? 1;
}

// how much of a character the view sees: { vis (0..1: mean clarity of its body samples inside the cone),
// central (0..1: how near the view's centre its best-seen sample is), dist (m) }
export function sight(game, view, targetId) {
  const body = game.world.get(targetId, 'body');
  let vis = 0, central = 0;
  for (const f of BODY_SAMPLES) {
    _p.copy(body.position).addScaledVector(UP, body.height * f);
    const c = inCone(view, _p);
    if (c <= 0) continue;
    const k = clarity(game, view.eye, _p);
    vis += k;
    if (k > 0.3) central = Math.max(central, c);
  }
  return { vis: vis / BODY_SAMPLES.length, central, dist: view.eye.distanceTo(body.position) };
}

// how much of a character shows to an eye whichever way it looks (0 hidden .. 1 plain view): no cone, just lines
export function bodyExposure(game, eye, id) {
  const body = game.world.get(id, 'body');
  let s = 0;
  for (const f of BODY_SAMPLES) s += clarity(game, eye, _p.copy(body.position).addScaledVector(UP, body.height * f));
  return s / BODY_SAMPLES.length;
}

// how exposed a world point is to a view (0 hidden .. 1 in plain view); hiddenFrom: barely visible
export function exposure(game, view, point) {
  return inCone(view, point) <= 0 ? 0 : clarity(game, view.eye, point);
}
export function hiddenFrom(game, view, point, under = 0.25) { return exposure(game, view, point) < under; }

// how hidden a character is, whoever looks (0 in the open .. 1 buried in cover): the share of its body that
// can't be seen by someone standing `dist` m away, averaged round the compass. Crouching lowers the samples.
const _e = new THREE.Vector3();
export function concealment(game, id, { dist = 8, dirs = 8, eye = 1.6 } = {}) {
  const body = game.world.get(id, 'body'), p = body.position;
  let seen = 0, n = 0;
  for (let k = 0; k < dirs; k++) {
    const a = (k / dirs) * Math.PI * 2;
    _e.set(p.x + Math.sin(a) * dist, p.y + eye, p.z + Math.cos(a) * dist);
    for (const f of BODY_SAMPLES) { seen += clarity(game, _e, _p.copy(p).addScaledVector(UP, body.height * f)); n++; }
  }
  return 1 - seen / n;
}
