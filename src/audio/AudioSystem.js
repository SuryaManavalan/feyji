// Tells the music (Music.js) what is going on, and plays the rewards for breaking things and finishing the shrine (hits on people: ui/CombatHud; materials and steps: WorldSounds).
// Reads simulation state and events only; the sounds themselves: sfx.js; what plays when: content/audio.js.
import { HEAR } from '../content/audio.js';
import { felt } from '../content/dread.js';

// what the music needs to know about the local player's surroundings
export function surroundings(game) {
  const W = game.world, H = game.services.hunt, me = W.first('localPlayer', 'body');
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
    on('scenery.burst', () => { if (game.time - (this.brokeAt ?? -9) < 0.1) { sfx()?.hit(); this.brokeAt = -9; } });
    // the shrine: the rise plays while the stone is lifted, and its payoff (1.52 s in) falls as it lands (BuildSystem: 1.75 s)
    on('build.start', ({ site }) => { const S = game.services.build?.sites.get(site); if (S?.slots.every((s) => s.piece)) sfx()?.play('jackpot', { at: 0.23, dip: 0.8 }); });
  }
  update(game, dt) {
    const sfx = game.services.sfx;
    if (!sfx) return;
    if (game.services.camera) sfx.listen(game.services.camera.camera);
    sfx.hush(!!game.loop.paused);
    if (!sfx.music) { this.blows = 0; return; }
    sfx.music.update(game.loop.paused ? 0 : dt, { ...surroundings(game), blows: this.blows, dread: felt(game.services.dread?.value ?? 0) });
    this.blows = 0;
  }
}
