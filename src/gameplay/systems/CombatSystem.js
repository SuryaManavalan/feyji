// Attacks as simulation state: timing, the hit moment and root motion come from MotionData (pipeline clip
// facts), so damage / hit detection never depends on the animation runtime. Emits attack.start / attack.hit.
// Room for: combos (tap / hold chains), finishers, specials on aim, hit detection against hurtboxes, damage.
import * as THREE from 'three';
import { sampleRoot } from '../../animation/MotionData.js';

export class CombatSystem {
  phase = 'sim';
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
      if (!a.hit && a.hitAt != null && a.t >= a.hitAt) { a.hit = true; game.events.emit('attack.hit', { id, name: a.name }); }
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
