// Stagger: a heavy hit (knockback) takes the body over for the reaction clip: no input movement, the clip's
// root motion pushes the character away from the attacker. Light hits never stagger (flinch only, presentation).
import * as THREE from 'three';
import { sampleRoot } from '../../animation/MotionData.js';

export function startStagger(ctx, { name, facing }) {
  const { mover: m, motion } = ctx;
  const track = motion?.root(name) ?? null;
  m.stagger = { name, t: 0, dur: motion?.duration(name) || 0.6, track, last: sampleRoot(track, 0) };
  if (facing != null) m.facing = facing;              // face the attacker: the clip falls backward, away from them
  m.sliding = null; m.sprinting = false; m.jumpQueued = -1; m.takeoffIn = -1; m.turnAnim = null;
}

export default {
  name: 'stagger',
  update(ctx) {
    const { mover: m, body, h } = ctx, S = m.stagger;
    if (!S) return;
    S.t += h;
    body.wishVelocity.set(0, 0, 0);
    body.traction = 1;
    const r = sampleRoot(S.track, Math.min(1, S.t / S.dur));
    m.rootMotion.add(new THREE.Vector3(r.x - S.last.x, 0, r.z - S.last.z).applyAxisAngle(THREE.Object3D.DEFAULT_UP, m.facing));
    S.last = r;
    if (S.t >= S.dur * (m.tuning.hit.recover ?? 0.85)) m.stagger = null;   // control returns as the clip settles
    return 'exclusive';
  },
};
