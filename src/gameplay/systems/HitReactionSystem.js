// Hit reactions (simulation side): turns 'damage' events into a reaction. Light hits flinch (presentation only,
// movement continues); knockback hits stagger: the victim turns to face the attacker and the knockback clip's
// root motion carries them back (abilities/stagger.js). Emits 'hit.react' for animation, VFX, audio, UI.
// Room for: health, death, armour / poise thresholds, directional reactions, i-frames.
import { startStagger } from '../abilities/stagger.js';

export class HitReactionSystem {
  phase = 'sim';
  init(game) {
    game.events.on('damage', (e) => this.react(game, e));
  }
  react(game, { id, source, knockback, dir }) {
    const W = game.world, m = W.get(id, 'mover'), motion = W.get(id, 'motion'), body = W.get(id, 'body');
    if (!m || m.mantling) return;                    // mid-climb: no reaction (keeps the scripted path intact)
    if (knockback && motion?.has('hit_knockback')) {
      const cb = W.get(id, 'combat'); if (cb) cb.attack = null;
      startStagger({ mover: m, motion }, { name: 'hit_knockback', facing: dir ? Math.atan2(-dir.x, -dir.z) : null });
      game.events.emit('hit.react', { id, source, name: 'hit_knockback', lower: 1 });
    } else {
      const still = !body || Math.hypot(body.velocity.x, body.velocity.z) < 0.5;
      game.events.emit('hit.react', { id, source, name: 'hit_chest', lower: still && body?.grounded ? 0.6 : 0 });
    }
  }
}
