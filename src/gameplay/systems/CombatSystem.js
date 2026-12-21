// Attacks as simulation state: timing, the hit moment and root motion come from MotionData (pipeline clip
// facts), so damage / hit detection never depends on the animation runtime. Emits attack.start / attack.hit.
// Hit detection: at the clip's hit moment, every other body within the held item's melee reach and arc (and
// roughly level) gets a 'damage' event. Room for: combos, finishers, specials, hurtboxes, health.
import * as THREE from 'three';
import { sampleRoot } from '../../animation/MotionData.js';

const _d = new THREE.Vector3();

export class CombatSystem {
  phase = 'sim';
  init(game) { this.items = game.registry('item'); }
  melee(game, id) {
    const eq = game.world.get(id, 'equipment'), m = game.world.get(id, 'mover');
    return (eq?.held && this.items.get(eq.held).melee) || m?.tuning.attack.unarmed || { reach: 0.8, arc: 70, damage: 20 };
  }
  // targets in front of the attacker within reach and arc -> damage events
  strike(game, id) {
    const W = game.world, me = W.get(id, 'body'), m = W.get(id, 'mover');
    if (!me || !m) return;
    const spec = this.melee(game, id);
    const fx = Math.sin(m.facing), fz = Math.cos(m.facing);
    for (const [tid, tb] of W.query('body')) {
      if (tid === id) continue;
      _d.subVectors(tb.position, me.position);
      if (Math.abs(_d.y) > 1.2) continue;
      const dist = Math.hypot(_d.x, _d.z);
      if (dist - tb.radius - me.radius > spec.reach) continue;
      const ang = Math.acos(THREE.MathUtils.clamp((_d.x * fx + _d.z * fz) / Math.max(dist, 1e-4), -1, 1));
      if (dist > me.radius + tb.radius && THREE.MathUtils.radToDeg(ang) > spec.arc / 2) continue;
      game.events.emit('damage', { id: tid, source: id, amount: spec.damage, knockback: !!spec.knockback,
        dir: { x: _d.x / (dist || 1), z: _d.z / (dist || 1) } });
    }
  }
  update(game, h) {
    const W = game.world;
    for (const [id, I, cb] of W.query('intent', 'combat')) {
      const m = W.get(id, 'mover'), body = W.get(id, 'body'), motion = W.get(id, 'motion');
      const grip = W.get(id, 'equipment')?.grip ?? null;
      const tune = m?.tuning.attack ?? { chainAfter: 0.7, standStill: 0.4 };
      const speed = body ? Math.hypot(body.velocity.x, body.velocity.z) : 0;
      if (I.pressed.has('fire') && !m?.mantling && motion?.has(motion.clipFor('attack', grip))) {
        const a = cb.attack;
        if (!a || a.t / a.dur >= tune.chainAfter) {
          const lower = speed < tune.standStill ? 1 : 0;
          const track = motion.root('attack', grip);
          cb.attack = { name: 'attack', t: 0, dur: motion.duration('attack', grip), lower, hitAt: motion.eventTime('attack', 'hit', grip),
            hit: false, track, last: sampleRoot(track, 0) };
          game.events.emit('attack.start', { id, name: 'attack', lower });
        }
      }
      const a = cb.attack;
      if (!a) continue;
      a.t += h;
      if (!a.hit && a.hitAt != null && a.t >= a.hitAt) {
        a.hit = true;
        game.events.emit('attack.hit', { id, name: a.name });
        this.strike(game, id);
      }
      if (speed > 0.6) a.lower = Math.max(0, a.lower - h * 5);   // moving: the legs go back to locomotion
      // root motion (the lunge), only the share the attack owns of the legs
      if (a.track && m && a.lower > 0) {
        const r = sampleRoot(a.track, a.t / a.dur);
        m.rootMotion.add(new THREE.Vector3(r.x - a.last.x, 0, r.z - a.last.z).multiplyScalar(a.lower).applyAxisAngle(THREE.Object3D.DEFAULT_UP, m.facing));
        a.last = r;
      }
      if (a.t >= a.dur) cb.attack = null;
    }
  }
}
