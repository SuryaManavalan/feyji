// A stone carried between several people. Pure functions over a RigidBody (physics/RigidBody.js) and a `carry` state; DragSystem runs it for the player,
// companions/carry.js for the helpers. The stone stays a rigid body: each step it is given the velocity that brings it to where the hands are, and the
// solver still stops it at walls, so it never goes through a gate post.
// Where people stand comes from the stone's own shape (its boxes): the far end first, then along the sides. All in the frame
//   a: along it, away from the player   v: whichever side is up   l = a x v: across
import * as THREE from 'three';
import { CARRY } from './tuning.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0);
const _a = V(), _v = V(), _l = V(), _p = V(), _w = V(), _m = new THREE.Matrix4(), _n = new THREE.Matrix4(), _q = new THREE.Quaternion(), _r = new THREE.Quaternion();
const wrap = (x) => Math.atan2(Math.sin(x), Math.cos(x)), clamp = THREE.MathUtils.clamp, lerp = THREE.MathUtils.lerp;

// the box round all of a body's boxes, in its own axes: {mid, half}
export function extents(b) {
  if (b.extents) return b.extents;
  const lo = V(Infinity, Infinity, Infinity), hi = V(-Infinity, -Infinity, -Infinity), p = V();
  for (const x of b.boxes) for (const s of [[1, 1, 1], [1, 1, -1], [1, -1, 1], [-1, 1, 1]]) for (const k of [1, -1]) { p.set(...s).multiplyScalar(k).multiply(x.half).applyQuaternion(x.q).add(x.c); lo.min(p); hi.max(p); }
  return (b.extents = { half: hi.clone().sub(lo).multiplyScalar(0.5), mid: hi.clone().add(lo).multiplyScalar(0.5) });
}
// share of the running speed with so many players and helpers at it
export function pace(mass, players, helpers) {
  const S = CARRY.solo, solo = Math.max(S.least, S.most - S.less * Math.sqrt(Math.min(1, mass / (CARRY.person * players))));
  return Math.min(CARRY.cap, solo * CARRY.help[Math.min(helpers, CARRY.help.length - 1)]);
}

// how it lies between somebody at `from` and the others (along: the axis a, if it is settled already)
export function frameOf(b, from, along = null) {
  const { half, mid } = extents(b), dir = V().subVectors(b.position, from).setY(0);
  if (dir.lengthSq() < 1e-4) dir.set(0, 0, 1);
  dir.normalize();
  const axes = ['x', 'y', 'z'].flatMap((k) => [1, -1].map((s) => { const e = V(); e[k] = s; return e; })), len = (e) => Math.abs(half.dot(_p.set(Math.abs(e.x), Math.abs(e.y), Math.abs(e.z))));
  const long = axes.find((e) => axes.every((o) => o.dot(e) || len(e) > len(o) * 1.7)), world = (e) => e.clone().applyQuaternion(b.quaternion);
  let a = along;
  if (a) { /* settled */ } else if (long) {                                                                 // the end that is farther away
    const at = (e) => mid.clone().addScaledVector(e, len(e)).applyQuaternion(b.quaternion).add(b.position).distanceToSquared(_w.copy(from).setY(from.y + 0.7)), back = long.clone().negate();
    a = at(long) > at(back) ? long : back;
  } else a = axes.reduce((x, e) => (world(e).dot(dir) > world(x).dot(dir) ? e : x));
  const tip = new THREE.Quaternion().setFromUnitVectors(world(a), dir), v = axes.filter((e) => !e.dot(a)).reduce((x, e) => (world(e).applyQuaternion(tip).y > world(x).applyQuaternion(tip).y ? e : x));
  const l = V().crossVectors(a, v), F = { a, v, l, ha: len(a), hv: len(v), hl: len(l), mid };
  F.inv = new THREE.Matrix4().makeBasis(a, v, l).transpose();
  F.near = mid.clone().addScaledVector(a, -F.ha * 0.86); F.far = mid.clone().addScaledVector(a, F.ha * 0.86);
  F.slots = slotsOf(F);
  return F;
}
// places for helpers, in the order they are taken: {kind, foot: where they stand from (body space, on the surface), out: which way, gap: m from there,
// hands: [on the character's left, right]} (hands under the lower edges)
function slotsOf(F) {
  const at = (a, v, l) => F.mid.clone().addScaledVector(F.a, a).addScaledVector(F.v, v).addScaledVector(F.l, l);
  const low = -F.hv * 0.55, wide = Math.min(F.hl * 0.9, 0.26), end = (s) => ({ kind: s > 0 ? 'far' : 'near', foot: at(s * F.ha, 0, 0), out: F.a.clone().multiplyScalar(s), gap: CARRY.off, hands: [at(s * F.ha * 0.97, low, s * wide), at(s * F.ha * 0.97, low, -s * wide)] });
  const out = [end(1)], first = F.ha - CARRY.start, room = clamp(first + F.ha - 0.3, CARRY.room, CARRY.spread);
  for (let x = Math.max(first, -0.05); x > -F.ha + 0.22; x -= room) for (const s of [1, -1]) {
    const h = Math.min(0.17, F.ha * 0.4);
    out.push({ kind: 'side', foot: at(x, 0, s * F.hl), out: F.l.clone().multiplyScalar(s), gap: CARRY.side, hands: [at(x - s * h, low, s * F.hl * 0.92), at(x + s * h, low, s * F.hl * 0.92)] });
  }
  F.own = end(-1);
  return out;
}
const world = (b, p, out) => out.copy(p).applyQuaternion(b.quaternion).add(b.position);
// where the one at a slot stands: out {x, z}, and which way they look
export function standAt(b, slot, out = V()) {
  _w.copy(slot.out).applyQuaternion(b.quaternion).setY(0); const l = _w.length(); if (l > 0.05) _w.divideScalar(l);
  world(b, slot.foot, out).addScaledVector(_w, slot.gap);
  out.facing = Math.atan2(-_w.x, -_w.z);
  return out;
}
// the yaw it points in, away from the player
export function yawOf(b, F) { _a.copy(F.a).applyQuaternion(b.quaternion); return Math.hypot(_a.x, _a.z) > 0.25 ? Math.atan2(_a.x, _a.z) : null; }

// state of a lift just begun
export function lift(b, from, along) { return { F: frameOf(b, from, along), up: 0, over: 0, stuck: 0, lag: 0, near: null, far: null, yaw: null }; }

// one step. C: the state; near {position, velocity} of who leads, yaw: where they look; farY: the ground the far one stands on (null: nobody, that end sinks)
export function carryStep(b, C, h, gravity, near, yaw, farY) {
  const F = C.F, p = near.position, half = F.hv * 0.5, height = CARRY.hands + half;
  C.up = clamp(C.up + (farY == null ? -h * 2 : h * CARRY.lift), 0, 1);
  const s = THREE.MathUtils.smoothstep(C.up, 0, 1), g0 = world(b, F.near, V()), g1 = world(b, F.far, V()), L = 2 * F.ha * 0.86;
  C.from ??= { near: g0.y - p.y, far: g1.y - (farY ?? p.y) };
  const damp = (o, y) => (o == null ? y : THREE.MathUtils.damp(o, y, 9, h));
  C.near = damp(C.near, p.y); C.far = damp(C.far, farY ?? p.y);
  const y0 = C.near + lerp(C.from.near, height, s) + C.over, y1 = C.far + lerp(C.from.far, height, s) + C.over;
  // which way: it swings round after the leader's look, as fast as those at the far end can walk
  const now = yawOf(b, F) ?? yaw, turn = Math.min(CARRY.turn, CARRY.swing / (L + CARRY.off)), T = 0.14, to = now + clamp(wrap(yaw - now), -turn * T, turn * T);
  C.yaw = now;
  const e = Math.asin(clamp((y1 - y0) / L, -0.85, 0.85));
  _a.set(Math.sin(to) * Math.cos(e), Math.sin(e), Math.cos(to) * Math.cos(e)); _v.copy(UP).addScaledVector(_a, -_a.y).normalize(); _l.crossVectors(_a, _v);
  _q.setFromRotationMatrix(_m.makeBasis(_a, _v, _l).multiply(_n.copy(F.inv)));
  _r.copy(b.quaternion).invert().premultiply(_q); if (_r.w < 0) _r.set(-_r.x, -_r.y, -_r.z, -_r.w);
  const sin = Math.hypot(_r.x, _r.y, _r.z), ang = 2 * Math.atan2(sin, _r.w);
  _w.set(_r.x, _r.y, _r.z); if (sin > 1e-6) _w.multiplyScalar(ang / sin / T); b.angular.copy(_w).clampLength(0, CARRY.spin);
  // where: its near end in the leader's hands
  const d = CARRY.off + F.ha * 0.14; _p.set(p.x + Math.sin(now) * d, y0, p.z + Math.cos(now) * d);
  _p.sub(g0); C.lag = Math.hypot(_p.x, _p.z);
  _p.multiplyScalar(9).clampLength(0, 3.2); _p.x += near.velocity.x; _p.z += near.velocity.z;
  b.velocity.crossVectors(b.angular, _w.subVectors(b.position, g0)).add(_p);
  b.velocity.y -= gravity * h * 0.75;                                          // held up
  b.wake(); b.carried = true;
  // caught on something: up and over
  C.stuck = C.lag > 0.35 ? C.stuck + h : Math.max(0, C.stuck - 2 * h);
  C.over = clamp(C.over + (C.stuck > 0.25 ? 0.9 : -0.5) * h, 0, CARRY.over);
}
// setting it down: true while it is on its way
export function lowerStep(b, S, h, gravity) {
  S.t += h;
  const landed = S.t > 0.12 && b.velocity.y > -CARRY.lower * 0.45;
  if (landed || S.t > 1.6 || !b.world) { b.carried = false; return false; }
  b.velocity.x *= 0.8; b.velocity.z *= 0.8; b.velocity.y = -CARRY.lower - gravity * h * 0.75; b.angular.multiplyScalar(0.85); b.wake();
  return true;
}
