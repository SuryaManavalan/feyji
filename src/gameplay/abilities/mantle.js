// Mantle / vault: moving toward a ledge while jumping or airborne climbs it. The capsule turns kinematic and
// follows the climb clip's own root path, warped so it lands exactly on the detected ledge.
import * as THREE from 'three';
import { sampleRoot } from '../../animation/MotionData.js';

const _o = new THREE.Vector3(), _down = new THREE.Vector3(0, -1, 0), _up = new THREE.Vector3(0, 1, 0);

// ledge in front: wall at chest height, a walkable top within reach, and room to stand on it
export function findLedge(physics, body, dir, M) {
  const p = body.position;
  const wall = physics.raycast(_o.set(p.x, p.y + 0.9, p.z), dir, body.radius + M.reach);
  if (!wall || Math.abs(wall.normal.y) > 0.5) return null;
  const into = new THREE.Vector3(-wall.normal.x, 0, -wall.normal.z).normalize();
  const top0 = wall.point.clone().addScaledVector(into, body.radius + 0.1);
  top0.y = p.y + M.max + 0.1;
  const top = physics.raycast(top0, _down, M.max + 0.1);
  if (!top || top.normal.y < 0.7) return null;
  const h = top.point.y - p.y;
  if (h < M.min || h > M.max) return null;
  if (physics.raycast(top.point.clone().add(new THREE.Vector3(0, 0.05, 0)), _up, body.height)) return null;
  return { h, to: top.point.clone(), into };
}

function start(ctx, ledge) {
  const { game, id, mover: m, body, motion, t } = ctx;
  const want = ledge.h <= t.mantle.vaultMax && m.sprinting && motion?.has('vault') ? 'vault' : ledge.h < 1.4 ? 'mantle_1m' : 'mantle_2m';
  const name = motion?.has(want) ? want : motion?.has('mantle_1m') ? 'mantle_1m'
    : ledge.h <= t.mantle.vaultMax && motion?.has('vault') ? 'vault' : null;     // no climb clip: vault low ledges
  const track = name ? motion.root(name) : null;
  m.facing = Math.atan2(ledge.into.x, ledge.into.z);
  body.kinematic = true; body.velocity.set(0, 0, 0); body.traction = 1;
  m.sliding = null; m.crouched = false; m.jumpQueued = -1; m.takeoffIn = -1;
  m.mantling = { name, t: 0, dur: name ? motion.duration(name) : 0.5, from: body.position.clone(), to: ledge.to.clone(), track,
    riseEnd: track ? Math.max(...track.y) : 1, fwdEnd: track ? track.z[track.z.length - 1] : 1 };
  game.events.emit('mantle.start', { id, name });
}

function step(ctx) {
  const { game, id, mover: m, body, h } = ctx, M = m.mantling;
  M.t += h;
  const u = Math.min(1, M.t / M.dur);
  let fy, fz;
  if (M.track) { const r = sampleRoot(M.track, u); fy = r.y / (M.riseEnd || 1); fz = r.z / (M.fwdEnd || 1); }
  else { fy = Math.min(1, u * 1.6); fz = Math.max(0, (u - 0.5) * 2); }
  body.position.set(THREE.MathUtils.lerp(M.from.x, M.to.x, fz), M.from.y + (M.to.y - M.from.y) * THREE.MathUtils.clamp(fy, 0, 1.05),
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
    if (!ledge) return;
    start(ctx, ledge);
    step({ ...ctx, h: 0 });
    return 'exclusive';
  },
};
