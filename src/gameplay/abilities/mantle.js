// Mantle / vault: moving toward a ledge while jumping or airborne climbs it; sprinting at a thin low obstacle
// with ground beyond vaults over it. The capsule turns kinematic and follows the clip's own root path, warped
// so its peak clears the obstacle top and it ends exactly on the target (ledge top, or the far-side ground).
import * as THREE from 'three';
import { sampleRoot } from '../../animation/MotionData.js';

const _o = new THREE.Vector3(), _down = new THREE.Vector3(0, -1, 0), _up = new THREE.Vector3(0, 1, 0);

// obstacle in front: a wall below the lowest climbable top, and its top surface just inside the face.
// -> {h, top (point on the top edge), into, to (standing point on top, or null if too thin / no headroom)}
export function findLedge(physics, body, dir, M) {
  const p = body.position, hv = Math.hypot(body.velocity.x, body.velocity.z);
  const wall = physics.raycast(_o.set(p.x, p.y + M.min * 0.9, p.z), dir, body.radius + M.reach + hv * M.reachPerSpeed);
  if (!wall || Math.abs(wall.normal.y) > 0.5 || wall.collider?.climb === false) return null;   // e.g. a ship's side: board by the plank
  const into = new THREE.Vector3(-wall.normal.x, 0, -wall.normal.z).normalize();
  const probe = (d) => {
    const o = wall.point.clone().addScaledVector(into, d);
    o.y = p.y + M.max + 0.1;
    const hit = physics.raycast(o, _down, M.max + 0.1);
    return hit && hit.normal.y >= 0.7 ? hit : null;
  };
  const top = probe(0.08);
  if (!top || top.collider?.climb === false) return null;
  const h = top.point.y - p.y;
  if (h < M.min || h > M.max) return null;
  // somewhere to stand: the top continues under the capsule's footprint, with headroom
  const stand = probe(body.radius + 0.1);
  let to = stand && Math.abs(stand.point.y - top.point.y) < 0.15 ? stand.point.clone() : null;
  if (to && physics.raycast(to.clone().add(new THREE.Vector3(0, 0.05, 0)), _up, body.height)) to = null;
  return { h, top: top.point.clone(), into, to };
}

// far side of a thin obstacle: ground clearly below its top, a short way past the face
function findVaultLanding(physics, ledge, M) {
  const o = new THREE.Vector3(ledge.top.x + ledge.into.x * M.vaultDepth, ledge.top.y + 0.1, ledge.top.z + ledge.into.z * M.vaultDepth);
  const hit = physics.raycast(o, _down, ledge.h + 1.0);
  return hit && hit.normal.y > 0.7 && hit.point.y < ledge.top.y - 0.3 ? hit.point.clone() : null;
}

function start(ctx, ledge) {
  const { game, id, mover: m, body, motion, t } = ctx;
  let name = ledge.h < 1.4 ? 'mantle_1m' : 'mantle_2m', to = ledge.to;
  if (m.sprinting && body.grounded && ledge.h <= t.mantle.vaultMax) {
    const land = findVaultLanding(game.service('physics'), ledge, t.mantle);
    if (land) { name = 'vault'; to = land; }
  }
  if (!to) return false;                                                     // thin and not vaultable: no climb
  if (!motion?.has(name)) name = null;                                       // no clip: scripted path
  const track = name ? motion.root(name) : null;
  m.facing = Math.atan2(ledge.into.x, ledge.into.z);
  body.kinematic = true; body.velocity.set(0, 0, 0); body.traction = 1;
  m.sliding = null; m.crouched = false; m.jumpQueued = -1; m.takeoffIn = -1;
  m.mantling = { name, t: 0, dur: name ? motion.duration(name) : 0.5, from: body.position.clone(), to: to.clone(), top: ledge.top.y, track,
    riseEnd: track ? Math.max(...track.y) : 1, fwdEnd: track ? track.z[track.z.length - 1] : 1 };
  game.events.emit('mantle.start', { id, name });
  return true;
}

function step(ctx) {
  const { game, id, mover: m, body, h } = ctx, M = m.mantling;
  M.t += h;
  const u = Math.min(1, M.t / M.dur);
  let fy, fz;
  if (M.track) { const r = sampleRoot(M.track, u); fy = r.y / (M.riseEnd || 1); fz = r.z / (M.fwdEnd || 1); }
  else { fy = Math.min(1, u * 1.6); fz = Math.max(0, (u - 0.5) * 2); }
  // height: a baseline from start to end height, lifted toward the obstacle top by the clip's rise curve
  // (mantle: ends at the top; vault: peaks over it and comes back down to the far ground)
  const base = THREE.MathUtils.lerp(M.from.y, M.to.y, THREE.MathUtils.clamp(fz, 0, 1));
  body.position.set(THREE.MathUtils.lerp(M.from.x, M.to.x, fz), base + (M.top - base) * THREE.MathUtils.clamp(fy, 0, 1.05),
    THREE.MathUtils.lerp(M.from.z, M.to.z, fz));
  if (u >= 1) {
    body.position.copy(M.to);
    body.kinematic = false; body.grounded = true; body.velocity.set(0, 0, 0);
    m.mantling = null;
    game.events.emit('mantle.end', { id });
  }
}

export default {
  name: 'mantle',
  update(ctx) {
    const { game, intent: I, mover: m, body, t, dir, mag } = ctx;
    if (m.mantling) { step(ctx); return 'exclusive'; }
    if (m.sliding || mag <= 0.3 || !(I.pressed.has('jump') || !body.grounded)) return;
    const ledge = findLedge(game.service('physics'), body, dir, t.mantle);
    if (!ledge || !start(ctx, ledge)) return;
    step({ ...ctx, h: 0 });
    return 'exclusive';
  },
};
