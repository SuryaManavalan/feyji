// Jump: a buffered request -> anticipation (the take-off clip's crouch, timed from its 'takeoff' event) ->
// impulse at take-off. Presentation follows via jump.start / jump.takeoff events.
// Slide jump (t.slideJump): out of a slide, or just after one ended, the jump is higher and adds speed along the
// slide; jump.takeoff carries slide: true.
export default {
  name: 'jump',
  update(ctx) {
    const { game, id, intent: I, mover: m, body, motion, t, h, grip } = ctx;
    if (I.pressed.has('jump') && !m.sliding) {
      m.jumpQueued = 0;
      if (m.crouched && t.crouchMode === 'toggle') m.crouched = false;   // jump from crouch: stand and jump
    }
    if (m.jumpQueued >= 0) {
      m.jumpQueued += h;
      if (m.takeoffIn < 0 && body.canJump() && !m.crouched) {
        m.takeoffIn = Math.min(t.jumpLead, motion ? motion.jumpTiming(grip).lead : t.jumpLead);
        m.jumpQueued = -1;
        game.events.emit('jump.start', { id, lead: m.takeoffIn });
      } else if (m.jumpQueued > t.jumpBuffer) m.jumpQueued = -1;
    }
    if (m.takeoffIn >= 0) {
      m.takeoffIn -= h;
      if (m.takeoffIn < 0) {
        const J = t.slideJump, E = m.slideEnd, slid = !!(J && (m.sliding || (E && game.time - E.at <= J.window)));
        const vy0 = Math.sqrt(2 * -game.service('physics').gravity * t.jumpHeight * (slid ? J.height : 1));
        if (body.jump(vy0)) {
          if (slid) {
            const v = body.velocity, hv = Math.hypot(v.x, v.z), d = hv > 0.5 ? { x: v.x / hv, z: v.z / hv } : E?.dir ?? { x: 0, z: 0 };
            const sp = Math.min(J.maxSpeed, Math.max(hv, E?.speed ?? 0) + J.boost);
            v.x = d.x * sp; v.z = d.z * sp; body.wishVelocity.set(v.x, 0, v.z);
            m.slideEnd = null;
          }
          game.events.emit('jump.takeoff', { id, vy0, slide: slid });
        }
        else game.events.emit('land', { id, speed: 0 });
      }
    }
  },
};
