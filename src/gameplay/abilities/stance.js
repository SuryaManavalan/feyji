// Sprint and crouch: input modes (hold / toggle / auto), the sprint cone, cancels, and the crouch capsule with
// a headroom check before standing up.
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
    if (t.sprintMode === 'toggle' && I.pressed.has('sprint')) m.sprintLatched = !m.sprintLatched;
    const want = t.sprintMode === 'auto' ? !I.held.has('sprint') : t.sprintMode === 'toggle' ? m.sprintLatched : I.held.has('sprint');
    // sprint cancels crouch when pressed (not while sliding: the slide handles its own exits)
    if (m.crouched && !m.sliding && I.pressed.has('sprint') && t.crouchMode === 'toggle') m.crouched = false;
    // sprint starts on the ground and carries through jumps (momentum is kept in the air)
    m.sprinting = want && mag > 0.5 && Math.abs(rel) < THREE.MathUtils.degToRad(t.sprintCone) &&
      !m.aiming && !attacking && !m.crouched && (body.grounded || m.sprinting);
    if (!want) m.sprintLatched = false;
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
