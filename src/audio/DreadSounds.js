// What a vision sounds like (dread.vision), and one step too many: while the dread is up (services.dread), a player who has walked a while and stops hears one more footstep
// close behind, on the same ground. At most once a swell. The birds and the drone: AmbienceSystem, Music.sag.
import * as THREE from 'three';
import { DREAD, felt } from '../content/dread.js';
import { WORLD, TAKES, DREAD_MUSIC } from '../content/audio.js';
import { groundAt } from './WorldSounds.js';

const _p = new THREE.Vector3();

export class DreadSounds {
  phase = 'ui';
  constructor({ random = Math.random } = {}) { this.random = random; this.walked = 0; this.due = null; this.done = 0; }
  init(game) {
    game.events.on('dread.vision', ({ power, seed }) => {
      if (game.settings?.visions === 'off') return;
      game.services.sfx?.play(`vision${Math.min(DREAD_MUSIC.visions - 1, Math.floor(seed * DREAD_MUSIC.visions))}`, { gain: 0.35 + 0.65 * power, dip: 0.3 * power });
    });
  }
  update(game, dt) {
    const S = game.services.dread, sfx = game.services.sfx, P = game.world.first('localPlayer', 'body', 'mover'), D = DREAD.step;
    if (!S || !P || !sfx?.ok() || game.loop.paused) return;
    const [, , body, m] = P, speed = Math.hypot(body.velocity.x, body.velocity.z), on = body.grounded && !m.sliding;
    if (this.due != null) {
      if (speed > D.speed || !on) this.due = null;                              // moving again: nobody was there
      else if ((this.due -= dt) <= 0) {
        this.due = null; this.done = S.n;
        _p.copy(body.position); _p.x -= Math.sin(m.facing) * D.behind; _p.z -= Math.cos(m.facing) * D.behind;
        const W = WORLD.step;
        sfx.playAt(`step_${groundAt(game, _p)}${Math.floor(this.random() * TAKES.step)}`, _p, { gain: D.gain * W.gain, rate: 0.92, ref: W.ref, range: W.range });
      }
      return;
    }
    if (speed > D.speed && on) { this.walked += dt; return; }
    if (speed > 0.4) return;                                                    // slowing down
    if (this.walked > D.walked && on && S.swell && S.n !== this.done && felt(S.value) > D.from) this.due = D.after[0] + this.random() * (D.after[1] - D.after[0]);
    this.walked = 0;
  }
}
