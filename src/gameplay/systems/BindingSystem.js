// The binding's clock (content/binding.js): starts as the last piece of a site is lifted, plays its cutscene, and tells the views when.
// State is the 'binding' service: t (s from the moment the stone is seated; null: nothing going on), p (the stone's foot), site, yaw (rad: which way it is approached from; 0: from -z).
// Events: binding.start {site}, binding.blow {i}, binding.turn {site}, binding.end {site, skipped}; on the last island also spirit.gone {site}. Skipping the scene ends it at once.
import { Euler } from 'three';
import { bindingFor, place, FACING } from '../../content/binding.js';

export class BindingSystem {
  phase = 'sim';
  init(game) {
    const S = this.S = game.provide('binding', { t: null, p: null, site: null, yaw: 0, spec: bindingFor() }), on = (e, f) => game.events.on(e, f);
    on('build.start', ({ site }) => {
      const X = game.services.build?.sites.get(site); if (!X || S.t != null || !X.slots.every((s) => s.piece)) return;
      const B = bindingFor(game.services.hunt?.spec?.id);
      Object.assign(S, { spec: B, t: -B.lead, p: X.slots[0].p.clone(), site, yaw: X.base ? new Euler().setFromQuaternion(X.base.q, 'YXZ').y - FACING : 0 }); this.blow = 0; this.turned = this.seated = this.gone = false;
      game.events.emit('binding.start', { site }); game.services.cutscene?.play(B.scene, place(S.p, S.yaw, B));
    });
    on('build.complete', ({ site }) => { if (S.t != null && site === S.site) { S.t = 0; this.seated = true; } });
    on('cutscene.end', ({ name, skipped }) => { if (skipped && name === S.spec.scene) this.end(game, true); });
  }
  end(game, skipped = false) {
    const S = this.S; if (S.t == null) return;
    if (!this.seated) { this.over = true; return; }                                   // skipped while the stone is still in the air
    S.t = null; this.over = false; if (S.spec.gone && !this.gone) { this.gone = true; game.events.emit('spirit.gone', { site: S.site }); } game.events.emit('binding.end', { site: S.site, skipped });
  }
  update(game, h) {
    const S = this.S; if (S.t == null) return; const B = S.spec;
    S.t = this.seated ? S.t + h : Math.min(-1e-3, S.t + h);                              // no blow before it is seated
    if (this.over && this.seated) { this.end(game, true); return; }
    while (this.seated && this.blow < B.blows.length && S.t >= B.blows[this.blow]) game.events.emit('binding.blow', { i: this.blow++ });
    if (!this.turned && S.t >= B.turn) { this.turned = true; game.events.emit('binding.turn', { site: S.site }); }
    if (B.gone && !this.gone && S.t >= B.gone) { this.gone = true; game.events.emit('spirit.gone', { site: S.site }); }
    if (S.t >= B.end) this.end(game);
  }
}
