// Knee slide: crouch while sprinting fast enough. Holds speed on the flat for a while, gains it downhill, steers
// gently toward the stick; ends on jump / sprint / crouch again / losing speed or ground.
import * as THREE from 'three';

export default {
  name: 'slide',
  update(ctx) {
    const { game, id, intent: I, mover: m, body, t, h, dir, mag } = ctx;
    const T = t.slide;
    const hv = Math.hypot(body.velocity.x, body.velocity.z);
    if (!m.sliding && I.pressed.has('crouch') && (m.sprinting || hv > T.minSpeed) && body.grounded && hv > T.minSpeed * 0.8) {
      m.sliding = { t: 0, dir: new THREE.Vector3(body.velocity.x, 0, body.velocity.z).normalize(), speed: Math.max(hv, t.run) };
      m.crouched = true; m.sprinting = false;
      game.events.emit('slide.start', { id });
    }
    if (!m.sliding) return;
    const S = m.sliding, n = body.groundNormal;
    S.t += h;
    const downhill = n.x * S.dir.x + n.z * S.dir.z;              // >0 when the ground falls away ahead
    S.speed += (Math.max(-1, downhill) * 9.8 * T.slopeAccel - T.flatDecel) * h;
    if (mag > 0) {
      const cross = S.dir.x * dir.z - S.dir.z * dir.x, ang = Math.atan2(-cross, S.dir.dot(dir));
      S.dir.applyAxisAngle(THREE.Object3D.DEFAULT_UP, THREE.MathUtils.clamp(ang, -1, 1) * T.steerRate * h);
    }
    body.traction = T.traction;
    body.wishVelocity.copy(S.dir).multiplyScalar(S.speed);
    body.velocity.x = S.dir.x * S.speed; body.velocity.z = S.dir.z * S.speed;
    const jump = I.pressed.has('jump'), sprint = I.pressed.has('sprint');
    const end = S.speed < T.endSpeed || (S.t > T.maxTime && downhill <= 0.02) || !body.grounded ||
      jump || sprint || (S.t > 0.2 && I.pressed.has('crouch'));
    if (end) {
      m.sliding = null; body.traction = 1;
      game.events.emit('slide.end', { id, recover: body.grounded && !jump });
      if (sprint || jump) m.crouched = false;
    } else m.crouched = true;
  },
};
