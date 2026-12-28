// Health and death (simulation). 'damage' events take hp off a character's `health`; at 0 it dies:
//   - emits 'health.change' {id, hp, max, amount, source, zone ('head' | 'body')} on every hit, and 'death' {id, source, kind} once
//   - a dead character's intent is cleared every step (it stops acting); an NPC loses its brain and perception
//   - the killing blow knocks it back (HitReactionSystem); later blows are ignored
//   - corpses with health.corpse (s) despawn that long after death ('despawn' {id}); without, they stay
//   - a `friend` takes no harm: 'friend.hit' {id, source} instead
//   - regen {delay (s since the last hit), rate (hp/s)} heals the living (players)
// Revive with revive(game, id) (respawns: game modes). Runs first in the sim phase so the dead don't act this step;
// add it before HitReactionSystem so its 'damage' listener runs first (the killing blow's knockback).
import { despawn } from '../spawn.js';

export class HealthSystem {
  phase = 'sim';
  init(game) {
    game.events.on('damage', (e) => this.hit(game, e));
  }
  hit(game, e) {
    const W = game.world, H = W.get(e.id, 'health');
    if (W.has(e.id, 'friend')) { if (e.source != null) game.events.emit('friend.hit', { id: e.id, source: e.source }); return; }   // friends.js
    if (!H || H.dead || !(e.amount > 0)) return;
    // toughness {mul: {weapon: x, other}, open: x while it stands open after an attack (ai/behaviors/fighter.js)}
    const T = W.get(e.id, 'toughness'), B = T && W.get(e.id, 'brain');
    if (T?.dark != null && game.services.fires?.at(W.get(e.id, 'body').position) === false) e.amount *= T.dark;       // in the dark hardly anything hurts it (FireSystem)
    if (T) e.amount *= (T.mul?.[e.weapon ?? 'fists'] ?? T.mul?.other ?? 1) * (B?.openUntil > B?.time ? T.open ?? 1 : 1);
    H.hp = Math.max(0, H.hp - e.amount);
    H.hitAt = game.time; H.lastSource = e.source;
    game.events.emit('health.change', { id: e.id, hp: H.hp, max: H.max, amount: e.amount, source: e.source, zone: e.zone ?? 'body' });
    if (H.hp > 0) return;
    H.dead = true; H.diedAt = game.time;
    e.knockback = true;                                // the killing blow knocks it down (HitReactionSystem reads it next)
    W.remove(e.id, 'brain'); W.remove(e.id, 'perception');
    game.events.emit('death', { id: e.id, source: e.source, kind: e.kind ?? null });
  }
  update(game, h) {
    const W = game.world;
    for (const [id, H] of W.query('health')) {
      if (H.dead) {
        const I = W.get(id, 'intent');
        if (I) { I.move.set(0, 0); I.held.clear(); I.pressed.clear(); }
        const cb = W.get(id, 'combat'); if (cb) { cb.attack = null; cb.draw = null; }
        if (H.corpse != null && game.time - H.diedAt > H.corpse) { game.events.emit('despawn', { id }); despawn(game, id); }
        continue;
      }
      if (H.regen && H.hp < H.max && game.time - (H.hitAt ?? -1e9) > H.regen.delay) {
        H.hp = Math.min(H.max, H.hp + H.regen.rate * h);
      }
    }
  }
}

// back to life with full health (a respawn): the caller places the body
export function revive(game, id) {
  const H = game.world.get(id, 'health');
  if (!H) return;
  Object.assign(H, { hp: H.max, dead: false, diedAt: null, hitAt: null });
  game.events.emit('health.change', { id, hp: H.hp, max: H.max, amount: 0, source: null });
  game.events.emit('revive', { id });
}

export const isDead = (game, id) => !!game.world.get(id, 'health')?.dead;
