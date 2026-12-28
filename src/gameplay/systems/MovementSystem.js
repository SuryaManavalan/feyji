// Shooter locomotion for every entity with Intent + Mover + Body (players, NPCs, replicas alike):
// aim-relative wish direction with forward / side / back speeds, movement abilities (gameplay/abilities),
// and facing (locked to the aim while moving / aiming / attacking; turn-in-place past a threshold when idle).
import * as THREE from 'three';
import { ABILITIES, stance } from '../abilities/index.js';
import { idleFacing, cancelTurn } from '../abilities/turnInPlace.js';
import { wrapAngle as wrap } from '../../animation/locomotion.js';

const _dir = new THREE.Vector3();

export class MovementSystem {
  phase = 'sim';
  update(game, h) {
    const W = game.world;
    for (const [id, I, m, body] of W.query('intent', 'mover', 'body')) {
      const t = m.tuning;
      const combat = W.get(id, 'combat'), equip = W.get(id, 'equipment');
      const mag = Math.min(1, I.move.length());
      // aim-relative wish: move.y forward, move.x right; three.js yaw 0 = +Z, right = -X rotated
      const s = Math.sin(I.aimYaw), c = Math.cos(I.aimYaw);
      _dir.set(s * I.move.y - c * I.move.x, 0, c * I.move.y + s * I.move.x);
      if (mag > 0) _dir.normalize();
      const rel = mag > 0 ? wrap(Math.atan2(_dir.x, _dir.z) - I.aimYaw) : 0;   // 0 fwd, ±π/2 strafe, π back
      const ctx = { game, id, intent: I, mover: m, body, motion: W.get(id, 'motion'), stamina: W.get(id, 'stamina'), t, h, dir: _dir, mag, rel,
        aimYaw: I.aimYaw, attacking: !!combat?.attack || !!combat?.draw, grip: equip?.grip ?? null };

      // speed: run by default, scaled by direction, stance and actions (abilities may override the wish)
      if (!m.stagger) stance.update(ctx);
      const a = Math.abs(rel) / Math.PI;
      const dirMul = a <= 0.5 ? THREE.MathUtils.lerp(1, t.sideMul, a * 2) : THREE.MathUtils.lerp(t.sideMul, t.backMul, (a - 0.5) * 2);
      let speed = (m.sprinting ? t.sprint : mag < 0.5 ? t.walk : t.run) * dirMul;
      if (m.crouched) speed *= t.crouchMul;
      if (m.guard) speed *= t.guardMul ?? 0.5;      // behind the shield (GuardSystem)
      if (m.slowFor > 0) {                          // hurt (HitReactionSystem): slow, easing back over the last `recover` s
        const S = m.slow ?? t.hurtSlow, k = S ? THREE.MathUtils.clamp(m.slowFor / Math.max(1e-3, S.recover), 0, 1) : 0;
        speed *= S ? THREE.MathUtils.lerp(1, S.mul, k) : 1;
        m.slowFor = Math.max(0, m.slowFor - h); if (!m.slowFor) m.slow = null;
      }
      if (m.load) speed *= m.load;                  // dragging something (DragSystem)
      if (m.aiming) speed *= t.aimMul;
      if (combat?.draw) speed *= ctx.game.registry('item').get(equip.held)?.ranged?.moveMul ?? 1;
      else if (ctx.attacking) speed *= t.attackMul;
      body.wishVelocity.copy(_dir).multiplyScalar(speed * Math.min(1, mag * 1.5));

      if (m.tow) { body.wishVelocity.set(m.tow.x, 0, m.tow.z); body.velocity.x = m.tow.x; body.velocity.z = m.tow.z; }      // hands on a stone that others move too (companions/carry.js)

      let exclusive = false;
      for (const ab of ABILITIES) {
        if (ab === stance) continue;
        if (ab.update(ctx) === 'exclusive') { exclusive = true; break; }
      }
      if (exclusive) { m.moveAngle = 0; continue; }

      // facing
      let d = wrap((m.faceYaw ?? I.aimYaw) - m.facing);
      if (m.sliding) {
        d = wrap(Math.atan2(m.sliding.dir.x, m.sliding.dir.z) - m.facing);
        m.facing += d * Math.min(1, h * 12);
      } else if (ctx.attacking && combat.strikeAim) {
        // strikes face whatever puts their contact point on the crosshair (CombatSystem), and get there fast
        cancelTurn(ctx);
        m.facing += wrap(combat.strikeAim.yaw - m.facing) * Math.min(1, h * t.strikeFaceRate);
        m.turning = false;
      } else if (mag > 0 || m.aiming || m.load || ctx.attacking || !body.grounded) {
        cancelTurn(ctx);
        m.facing += d * Math.min(1, h * t.faceRate);
        m.turning = false;
      } else idleFacing(ctx, d);
      m.facing = wrap(m.facing);
      stance.capsule(ctx);
      if (m.crouched !== m.wasCrouched) {
        game.events.emit('crouch', { id, crouched: m.crouched, sliding: !!m.sliding, grounded: body.grounded });
        m.wasCrouched = m.crouched;
      }

      // travel direction relative to the body (directional clips / leg warping)
      const hv = Math.hypot(body.velocity.x, body.velocity.z);
      const velYaw = hv > 0.2 ? Math.atan2(body.velocity.x, body.velocity.z) : Math.atan2(_dir.x, _dir.z);
      m.moveAngle = hv > 0.2 || mag > 0 ? wrap(velYaw - m.facing) : 0;
    }
  }
}
