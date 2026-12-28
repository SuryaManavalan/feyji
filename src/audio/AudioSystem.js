// Tells the music (Music.js) what is going on, and plays the rewards for breaking things and finishing the shrine (hits on people: ui/CombatHud; materials and steps: WorldSounds).
// Reads simulation state and events only; the sounds themselves: sfx.js; what plays when: content/audio.js.
import { HEAR } from '../content/audio.js';
import { BINDING } from '../content/binding.js';
import { felt } from '../content/dread.js';

// what the music needs to know about the local player's surroundings
export function surroundings(game) {
  const W = game.world, H = game.services.hunt, me = W.first('localPlayer', 'body');
  if (game.services.binding?.t < (game.services.binding?.spec ?? BINDING).end - 2.5 && game.services.binding.t != null) return { place: 'hush' };      // fx/binding is its music
  if (!me || H?.phase === 'dead' || W.get(me[0], 'health')?.dead) return { place: 'dead' };
  let near = Infinity, charge = false;
  for (const [id, B, b] of W.query('brain', 'body')) {
    if (W.get(id, 'health')?.dead) continue;
    const d = b.position.distanceTo(me[2].position);
    near = Math.min(near, d);
    if (B.state === 'attack' && d < HEAR.charge) charge = true;
  }
  const m = W.get(me[0], 'mover');
  return { place: H?.phase === 'build' || H?.phase === 'won' ? 'shrine' : 'calm', near: near < HEAR.near, charge, sprinting: !!(m?.sprinting || m?.sliding) };
}

export class AudioSystem {
  phase = 'ui';
  init(game) {
    this.blows = 0;
    const on = (e, f) => game.events.on(e, f), sfx = () => game.services.sfx, me = () => game.world.first('localPlayer')?.[0];
    on('health.change', (e) => { if (e.amount > 0 && (e.id === me() || e.source === me())) this.blows++; });
    on('scenery.hit', (e) => { if (e.source === me() && !e.blocked) { sfx()?.tap(); this.brokeAt = game.time; } });         // the reward; the material itself: WorldSounds
    // a blow on a shield: wood with a hard ring over it; a parry rings higher, with the reward on top
    const one = (n) => n + (Math.random() * 3 | 0);
    on('guard.block', ({ point }) => { sfx()?.playAt(one('hit_wood'), point, { gain: 1, rate: 0.9 }); sfx()?.playAt(one('hit_stone'), point, { gain: 0.6, rate: 1.7 }); });
    on('guard.parry', ({ id, point }) => { sfx()?.playAt(one('hit_stone'), point, { gain: 1.1, rate: 2.3 }); if (id === me()) sfx()?.play('crit6', { gain: 0.9 }); });
    on('guard.break', ({ id, gone }) => { const b = game.world.get(id, 'body'); if (b) sfx()?.playAt('break_wood0', b.position, { gain: gone ? 1.3 : 0.7 }); });
    on('scenery.burst', () => { if (game.time - (this.brokeAt ?? -9) < 0.1) { sfx()?.hit(); this.brokeAt = -9; } });
    // the shrine: one piece of music from the lift to the last light
    on('binding.start', () => { this.bound = sfx()?.play((game.services.binding.spec ?? BINDING).sound, { gain: 1.1 }); });
    on('binding.end', ({ skipped }) => { if (skipped) this.bound?.fade(0.8); });
  }
  update(game, dt) {
    const sfx = game.services.sfx;
    if (!sfx) return;
    if (game.services.camera) sfx.listen(game.services.camera.camera);
    sfx.hush(!!game.loop.paused);
    if (!sfx.music) { this.blows = 0; return; }
    sfx.music.update(game.loop.paused ? 0 : dt, { ...surroundings(game), island: game.services.hunt?.spec?.id, blows: this.blows, dread: felt(game.services.dread?.value ?? 0) });
    this.blows = 0;
  }
}
