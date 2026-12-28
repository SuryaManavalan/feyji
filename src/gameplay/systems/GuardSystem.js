// Guarding (simulation): a character with a `guard` (archetype content/characters.js) and Intent 'block' held turns blows from the front.
//   guard {arc (deg), mul (share of a stopped blow that still hurts), parry (s: a guard raised this short before the blow parries), lull (s between raises, or
//          no parry: no hammering the key), cost (stamina, 0..1 a blow; heavy ones twice), hp (how much chopping the shield bears; none: it never breaks),
//          chop {weapon: what a blow takes off hp}, aside {weapon: s the guard is knocked open}}
//   state guard: {up, since, down (until: knocked open), broken, hp}
// It sits in front of the health: init before HealthSystem, so its 'damage' listener runs first and changes the event (amount, knockback, guarded: 'block' | 'parry').
// A parry: no harm, and who struck stands open (npc.open), light ones on their back. A guard without stamina breaks: thrown back.
// Events: guard.block / guard.parry {id, source, point, weapon}, guard.break {id, source, gone (the shield is in pieces)}.
// Not with a ranged weapon out, while striking, climbing or down. Behind a guard you walk slower (mover.guard: MovementSystem).
import * as THREE from 'three';
import { startStagger } from '../abilities/stagger.js';

const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const HEAVY = new Set(['mace', 'maul', 'axe', 'stone_club', 'rock']);

export class GuardSystem {
  phase = 'sim';
  init(game) { this.items = game.registry('item'); game.events.on('damage', (e) => this.meet(game, e)); }
  update(game) {
    const W = game.world;
    for (const [id, G, I, m] of W.query('guard', 'intent', 'mover')) {
      const cb = W.get(id, 'combat'), eq = W.get(id, 'equipment'), ranged = eq?.held && this.items.get(eq.held)?.ranged;
      const up = !!I.held?.has('block') && !G.broken && game.time >= G.down && !ranged && !cb?.attack && !m.stagger && !m.mantling && !m.sliding && !W.get(id, 'health')?.dead && !W.get(id, 'dragging')?.body;
      if (up && !G.up) { G.fresh = game.time - G.since > G.lull; G.since = game.time; }
      G.up = up; m.guard = up;
      if (up) { m.sprinting = false; m.sprintLatched = false; I.pressed.delete('fire'); I.held.delete('fire'); }           // one or the other
    }
  }
  meet(game, e) {
    const W = game.world, G = W.get(e.id, 'guard'), m = W.get(e.id, 'mover'), body = W.get(e.id, 'body'), H = W.get(e.id, 'health');
    if (!G?.up || !m || !body || !e.dir || H?.dead || e.source == null || !(e.amount > 0)) return;
    if (Math.abs(wrap(Math.atan2(-e.dir.x, -e.dir.z) - m.facing)) > THREE.MathUtils.degToRad(G.arc / 2)) return;          // from behind
    const point = body.position.clone().setY(body.position.y + 1.2).add(new THREE.Vector3(Math.sin(m.facing) * 0.45, 0, Math.cos(m.facing) * 0.45));
    const heavy = e.knockback || HEAVY.has(e.weapon), told = { id: e.id, source: e.source, point, weapon: e.weapon };
    if (G.parry && G.fresh && game.time - G.since <= G.parry) {
      Object.assign(e, { amount: 0, knockback: false, slow: null, guarded: 'parry' }); G.fresh = false; G.since = -9;                      // the next may be parried too
      if (e.kind == null) this.reel(game, e.source, e.dir);
      game.events.emit('guard.parry', told); return;
    }
    const st = W.get(e.id, 'stamina'), cost = (G.cost ?? 0) * (heavy ? 2 : 1);
    if (st && cost) { const had = st.value; st.value = Math.max(0, had - cost); st.regenIn = m.tuning.stamina?.regenDelay ?? 1; if (had < cost) { G.up = false; G.down = game.time + 1; game.events.emit('guard.break', { id: e.id, source: e.source, gone: false }); return; } }
    if (G.hp != null) {
      G.hp -= G.chop?.[e.weapon] ?? 0;
      if (G.hp <= 0) { G.broken = true; G.up = false; e.amount *= G.mul; e.guarded = 'block'; game.events.emit('guard.break', { id: e.id, source: e.source, gone: true, point }); return; }
    }
    const aside = G.aside?.[e.weapon]; if (aside) { G.up = false; G.down = game.time + aside; const B = W.get(e.id, 'brain'); if (B) { B.openUntil = B.time + aside; game.events.emit('npc.open', { id: e.id, dur: aside }); } }
    if (heavy && !aside) m.push = { x: e.dir.x * 3, z: e.dir.z * 3, left: 0.18 };
    Object.assign(e, { amount: e.amount * G.mul, knockback: false, slow: null, guarded: 'block' });
    game.events.emit('guard.block', told);
  }
  // who was parried: big ones reel, the others are thrown
  reel(game, id, dir) {
    const W = game.world, cb = W.get(id, 'combat'), B = W.get(id, 'brain'), m = W.get(id, 'mover'), motion = W.get(id, 'motion'); if (!m) return;
    if (cb) cb.attack = null;
    if (B) { B.mem.reel = 2; if (B.state === 'recover') B.since = B.time; else if (B.kind === 'fighter') { B.state = 'recover'; B.since = B.time; } }
    if (!W.get(id, 'toughness')?.heavy && motion?.has('hit_knockback') && !m.stagger) { startStagger({ mover: m, motion }, { name: 'hit_knockback', facing: Math.atan2(dir.x, dir.z) }); game.events.emit('hit.react', { id, name: 'hit_knockback', lower: 1 }); }
    else game.events.emit('hit.react', { id, name: 'hit_chest', lower: 0.6 });
  }
}
export const Guard = (def) => ({ arc: 150, mul: 0, parry: 0, lull: 0.45, cost: 0, hp: null, ...def, up: false, since: -9, down: -9, fresh: false, broken: false });
