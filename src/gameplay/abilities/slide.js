// Slide: crouch while sprinting fast enough. Holds speed on the flat for a while, gains it downhill, steers
// gently toward the stick, follows walls it glances off; ends on jump / sprint / crouch again / losing speed.
// Crouch pressed in the air while fast queues a slide for the landing; sliding off a ledge resumes on landing.
import * as THREE from 'three';

export default {
  name: 'slide',
  update(ctx) {
    const { game, id, intent: I, mover: m, body, t, h, dir, mag } = ctx;
    const T = t.slide;
    const hv = Math.hypot(body.velocity.x, body.velocity.z);
    const fast = hv > T.minSpeed * 0.8;
    // airborne: crouch pressed while fast queues a slide for the landing (pressing crouch again cancels it)
    if (!body.grounded && !m.sliding) {
      if (I.pressed.has('crouch')) m.slideQueued = m.slideQueued ? null : fast && m.sprintAgo < T.sprintGrace ? { resume: false } : null;
      return;
    }
    const queued = m.slideQueued && m.crouched && fast;
    m.slideQueued = null;
    if (!m.sliding && body.grounded && fast && (queued || (I.pressed.has('crouch') && m.sprintAgo < T.sprintGrace && hv > T.minSpeed))) {
      m.sliding = { t: 0, dir: new THREE.Vector3(body.velocity.x, 0, body.velocity.z).normalize(), speed: Math.max(hv, queued ? hv : t.run) };
      m.crouched = true; m.sprinting = false;
      game.events.emit('slide.start', { id, resume: !!queued?.resume });
    }
    if (!m.sliding) return;
    const S = m.sliding, n = body.groundNormal;
    S.t += h;
    // blocked or deflected by a wall last step: carry on along it at what is left of the speed
    if (S.t > h * 1.5) {
      if (hv < S.speed - 0.5) S.speed = hv;
      if (hv > 0.5) S.dir.set(body.velocity.x, 0, body.velocity.z).normalize();
    }
    const downhill = n.x * S.dir.x + n.z * S.dir.z;              // >0 when the ground falls away ahead
    S.speed += (Math.max(-1, downhill) * 9.8 * T.slopeAccel - T.flatDecel) * h;
    if (mag > 0) {
      const cross = S.dir.x * dir.z - S.dir.z * dir.x, ang = Math.atan2(-cross, S.dir.dot(dir));
      S.dir.applyAxisAngle(THREE.Object3D.DEFAULT_UP, THREE.MathUtils.clamp(ang, -1, 1) * T.steerRate * h);
    }
    body.traction = T.traction;
    body.wishVelocity.copy(S.dir).multiplyScalar(S.speed);
    body.velocity.x = S.dir.x * S.speed; body.velocity.z = S.dir.z * S.speed;
    const jump = I.pressed.has('jump'), sprint = I.pressed.has('sprint'), airborne = !body.grounded && body.airTime > 0.08;
    const end = S.speed < T.endSpeed || (S.t > T.maxTime && downhill <= 0.02) || airborne ||
      jump || sprint || (S.t > 0.2 && I.pressed.has('crouch'));
    if (end) {
      m.sliding = null; body.traction = 1;
      m.slideEnd = { at: game.time, speed: S.speed, dir: S.dir.clone() };   // jump.js: a slide jump
      if (airborne) m.slideQueued = { resume: true };          // slid off a ledge: keep sliding on landing
      game.events.emit('slide.end', { id, recover: body.grounded && !jump, airborne });
      // getting up: jump / sprint press, or the slide ran out while sprint is held -> straight back to a sprint
      if (sprint || jump || (!airborne && !I.pressed.has('crouch') && m.wantSprint)) m.crouched = false;
    } else m.crouched = true;
  },
};
