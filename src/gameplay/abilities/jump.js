// Jump: a buffered request -> anticipation (the take-off clip's crouch, timed from its 'takeoff' event) ->
// impulse at take-off. Presentation follows via jump.start / jump.takeoff events.
export default {
  name: 'jump',
  update(ctx) {
    const { game, id, intent: I, mover: m, body, motion, t, h, grip } = ctx;
    if (I.pressed.has('jump') && !m.sliding) m.jumpQueued = 0;
    if (m.jumpQueued >= 0) {
      m.jumpQueued += h;
      if (m.takeoffIn < 0 && body.canJump() && !m.crouched) {
        m.takeoffIn = motion ? motion.jumpTiming(grip).lead : 0.05;
        m.jumpQueued = -1;
        game.events.emit('jump.start', { id });
      } else if (m.jumpQueued > t.jumpBuffer) m.jumpQueued = -1;
    }
    if (m.takeoffIn >= 0) {
      m.takeoffIn -= h;
      if (m.takeoffIn < 0) {
        const vy0 = Math.sqrt(2 * -game.service('physics').gravity * t.jumpHeight);
        if (body.jump(vy0)) game.events.emit('jump.takeoff', { id, vy0 });
        else game.events.emit('land', { id, speed: 0 });
      }
    }
  },
};
