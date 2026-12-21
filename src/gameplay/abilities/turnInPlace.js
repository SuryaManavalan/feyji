// Turn in place: standing still, the feet stay planted until the aim is more than `turnInPlace` degrees off;
// then a turn clip plays and the body turns with the clip's own yaw track (pipeline root_yaw), warped to the
// angle actually needed. Without clips: a plain rotation toward the aim. Moving, aiming or attacking cancels it
// (MovementSystem's regular facing takes over).
import * as THREE from 'three';
import { sampleRoot } from '../../animation/MotionData.js';

const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

export function startTurn(ctx, d) {
  const { game, id, mover: m, motion, t } = ctx;
  const name = d > 0 ? 'turn_l' : 'turn_r';
  const track = motion?.has(name) ? motion.root(name) : null;
  if (!track?.yaw) return false;
  const total = track.yaw[track.yaw.length - 1];
  // the clip's turn is done well before it ends: play that part, faster (feet settle in the overlay's fade)
  const settle = track.yaw.findIndex((y) => Math.abs(y) >= Math.abs(total) * 0.98) / (track.yaw.length - 1);
  const T = t.turn, end = Math.max(settle, 0.3);
  const reached = Math.abs(sampleRoot(track, end).yaw) || Math.abs(total);     // the clip's yaw where playback stops
  m.turnAnim = { name, t: 0, dur: (motion.duration(name) * end) / T.rate, end,
    from: m.facing, scale: THREE.MathUtils.clamp(Math.abs(d) / reached, T.minScale, T.maxScale), track };
  game.events.emit('turn.start', { id, name, rate: T.rate, end: m.turnAnim.end });
  return true;
}

// returns true while a clip-driven turn owns the facing
export function updateTurn(ctx) {
  const { game, id, mover: m, h } = ctx, A = m.turnAnim;
  if (!A) return false;
  A.t += h;
  const u = Math.min(1, A.t / A.dur);
  m.facing = wrap(A.from + sampleRoot(A.track, u * A.end).yaw * A.scale);
  if (u >= 1) { m.turnAnim = null; game.events.emit('turn.end', { id }); }
  return true;
}

export function cancelTurn(ctx) {
  const { game, id, mover: m } = ctx;
  if (!m.turnAnim) return;
  m.turnAnim = null;
  game.events.emit('turn.end', { id, cancelled: true });
}

// idle facing: called by MovementSystem when not moving / aiming / attacking. d = aim yaw - facing (rad)
export function idleFacing(ctx, d) {
  const { mover: m, t, h } = ctx;
  if (updateTurn(ctx)) return;
  if (Math.abs(d) > THREE.MathUtils.degToRad(t.turnInPlace)) {
    if (startTurn(ctx, d)) { updateTurn({ ...ctx, h: 0 }); return; }
    m.turning = true;                                   // no clip: rotate toward the aim
  }
  if (m.turning) {
    m.facing += d * Math.min(1, h * t.turnInPlaceRate);
    if (Math.abs(d) < 0.05) m.turning = false;
  }
}
