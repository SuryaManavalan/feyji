// Sprint and crouch: input modes (hold / toggle / auto), the sprint cone, cancels, stamina, and the crouch
// capsule with a headroom check before standing up.
// Toggle sprint (default, Fortnite-style): Shift latches sprint on; it pauses for aim / attack / crouch / slide /
// air and resumes, and turns off when you stop moving, press Shift again, or the stamina bar runs out (it
// can't be restarted until the bar has refilled a little).
import * as THREE from 'three';

const _o = new THREE.Vector3(), _up = new THREE.Vector3(0, 1, 0);

export default {
  name: 'stance',
  update(ctx) {
    const { intent: I, mover: m, body, t, mag, rel, attacking } = ctx;
    m.aiming = I.held.has('aim');
    if (t.crouchMode === 'toggle' ? I.pressed.has('crouch') : true) {
      m.crouched = t.crouchMode === 'toggle' ? !m.crouched : I.held.has('crouch');
    }
    const st = ctx.stamina, S = t.stamina;
    const canStart = !st || st.value >= S.minStart;
    const press = I.pressed.has('sprint');
    if (t.sprintMode === 'toggle' && press) {
      // during a slide Shift means "get up and sprint", never "sprint off"
      m.sprintLatched = m.sliding || (m.crouched && t.crouchMode === 'toggle') ? canStart : !m.sprintLatched && canStart;
    }
    if (!I.held.has('sprint')) m.sprintSpent = false;          // hold mode: release to re-arm after running dry
    const want = t.sprintMode === 'auto' ? !I.held.has('sprint') && canStart
      : t.sprintMode === 'toggle' ? m.sprintLatched : I.held.has('sprint') && !m.sprintSpent && (m.sprinting || canStart);
    m.wantSprint = want;
    // sprint cancels crouch when pressed (not while sliding: the slide handles its own exits)
    if (m.crouched && !m.sliding && press && t.crouchMode === 'toggle') m.crouched = false;
    // sprint starts on the ground and carries through jumps (momentum is kept in the air)
    m.sprinting = want && mag > 0.5 && Math.abs(rel) < THREE.MathUtils.degToRad(t.sprintCone) &&
      !m.aiming && !attacking && !m.crouched && (body.grounded || m.sprinting) && (!st || st.value > 0);
    // a toggled sprint ends when you stop moving for a moment
    m.stillFor = mag < 0.1 ? (m.stillFor ?? 0) + ctx.h : 0;
    if (!want || m.stillFor > S.stopGrace) m.sprintLatched = false;
    // stamina: sprinting drains it; regeneration is StaminaSystem's job
    if (st && m.sprinting) {
      st.value = Math.max(0, st.value - ctx.h / S.duration);
      st.regenIn = S.regenDelay;
      if (st.value <= 0) {
        m.sprinting = false; m.sprintLatched = false; m.sprintSpent = true;
        ctx.game.events.emit('stamina.empty', { id: ctx.id });
      }
    }
    m.sprintAgo = m.sprinting || m.sliding ? 0 : (m.sprintAgo ?? 99) + ctx.h;   // slides need a sprint or slide just now
  },
  // after the other abilities settled `crouched`: resize the capsule (stand only if there is room)
  capsule(ctx) {
    const { mover: m, body, t, game } = ctx;
    const wantH = m.crouched ? t.capsule.crouchHeight : t.capsule.height;
    if (wantH > body.height) {
      const p = body.position;
      const hit = game.service('physics').raycast(_o.set(p.x, p.y + body.height - 0.05, p.z), _up, wantH - body.height + 0.05);
      if (hit) m.crouched = true; else body.height = wantH;
    } else body.height = wantH;
  },
};
