// Melee aim: where a strike connects, and how to pose the body so it connects on the crosshair.
// The pipeline exports each attack clip's contact at its hit frame (meta.contacts, character space: x left,
// y up, z forward): the striking fist, or the weapon socket + business-end direction (contact = socket + dir x
// the item's contact distance). The body is then yawed and its spine pitched (about `pivot` height) so that,
// at the hit, the contact lies on the aim ray (the crosshair: from the camera along the view direction).
import * as THREE from 'three';

const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

// contact point in character space for an attack clip variant; null when the clip has no contact data.
// legs: how much of the legs the strike owns (1 standing: the clip's own stance; 0 moving: the upper body rides
// the locomotion's hips, c.upper)
// The point carries .spine: the joints the presentation bends (Spine, Spine1, Spine2 at the hit), so pitching it
// here rotates through the same chain the animation does.
export function contactLocal(motion, clip, grip, reachAlong, legs = 1) {
  const c = motion.contact(clip, grip);
  if (!c) return null;
  const k = c.kind === 'weapon' ? reachAlong : 0;
  const mix = (a, b) => (a && b ? a.map((u, i) => u + (b[i] - u) * legs) : b);
  const p = mix(c.upper, c.pos);
  const out = new THREE.Vector3(p[0] + c.dir[0] * k, p[1] + c.dir[1] * k, p[2] + c.dir[2] * k);
  if (c.spine) out.spine = c.spine.map((j, i) => mix(c.spine_upper?.[i], j));
  return out;
}

// rotate (y, z) about (py, pz) by a (+ raises a point in front)
function rot(y, z, py, pz, a) {
  const h = y - py, d = z - pz, cs = Math.cos(a), sn = Math.sin(a);
  return [py + d * sn + h * cs, pz + d * cs - h * sn];
}
// pitch (rad, + raises) a character-space point about the left axis: through its spine chain (split evenly, as
// procedural.js bends it) when it has one, else about the single height `pivot`
export function pitchLocal(c, pitch, pivot) {
  if (!c.spine) { const [y, z] = rot(c.y, c.z, pivot, 0, pitch); return new THREE.Vector3(c.x, y, z); }
  const J = c.spine.map((j) => [j[1], j[2]]), n = J.length, a = pitch / n;
  let [y, z] = [c.y, c.z];
  // rotating at joint i moves every joint above it (and the point) about it
  for (let i = 0; i < n; i++) {
    const [py, pz] = J[i];
    [y, z] = rot(y, z, py, pz, a);
    for (let k = i + 1; k < n; k++) J[k] = rot(J[k][0], J[k][1], py, pz, a);
  }
  const out = new THREE.Vector3(c.x, y, z);
  out.spine = c.spine;
  return out;
}

// local -> world for a character at feet position P facing yaw
export function toWorld(c, P, yaw) {
  const s = Math.sin(yaw), co = Math.cos(yaw);
  // three.js: local +Z forward = (sin yaw, cos yaw), local +X (left) = (cos yaw, -sin yaw)
  return new THREE.Vector3(P.x + c.z * s + c.x * co, P.y + c.y, P.z + c.z * co - c.x * s);
}

// aim ray direction from yaw (rad, 0 = +Z) and pitch (deg, + up)
export function aimDir(yaw, pitchDeg) {
  const p = THREE.MathUtils.degToRad(pitchDeg);
  return new THREE.Vector3(Math.sin(yaw) * Math.cos(p), Math.sin(p), Math.cos(yaw) * Math.cos(p));
}

// point on the ray O + sD (s >= 0) at horizontal distance d from the vertical axis through P (farther root);
// if the ray never comes that close, its closest point
function rayAtRadius(O, D, P, d) {
  const ox = O.x - P.x, oz = O.z - P.z, a = D.x * D.x + D.z * D.z;
  if (a < 1e-6) return O.clone();
  const b = 2 * (ox * D.x + oz * D.z), c = ox * ox + oz * oz - d * d;
  const disc = b * b - 4 * a * c;
  const s = disc >= 0 ? (-b + Math.sqrt(disc)) / (2 * a) : Math.max(0, -b / (2 * a));
  return O.clone().addScaledVector(D, Math.max(0, s));
}

// solve {yaw, pitch} so contact c (character space, unpitched) lands on the ray O + sD with the feet at P.
// pitch is clamped to +-maxPitch (rad).
export function solveStrike(c, P, O, D, { pivot = 1.0, maxPitch = 1.0 } = {}) {
  // height error of the pitched contact against the ray at its own radius; rises with pitch: bisect it
  let T = null;
  const err = (p) => { const cp = pitchLocal(c, p, pivot); T = rayAtRadius(O, D, P, Math.hypot(cp.x, cp.z)); return P.y + cp.y - T.y; };
  let lo = -maxPitch, hi = maxPitch, pitch;
  if (err(lo) >= 0) pitch = lo;
  else if (err(hi) <= 0) pitch = hi;
  else {
    for (let i = 0; i < 24; i++) { const m = (lo + hi) / 2; if (err(m) < 0) lo = m; else hi = m; }
    pitch = (lo + hi) / 2;
  }
  const cp = pitchLocal(c, pitch, pivot);
  T = rayAtRadius(O, D, P, Math.hypot(cp.x, cp.z));
  const yaw = wrap(Math.atan2(T.x - P.x, T.z - P.z) - Math.atan2(cp.x, cp.z));
  return { yaw, pitch, target: T };
}
