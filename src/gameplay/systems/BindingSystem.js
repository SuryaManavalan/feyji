// The binding's clock (content/binding.js): starts as the last piece of a site is lifted, plays its cutscene, and tells the views when.
// State is the 'binding' service: t (s from the moment the stone is seated; null: nothing going on), p (the stone's foot), site, yaw (rad: which way it is approached from; 0: from -z).
// Events: binding.start {site}, binding.blow {i}, binding.turn {site}, binding.end {site, skipped}; on the last island also spirit.gone {site}. Skipping the scene ends it at once.
import { Euler } from 'three';
import { bindingFor, place, FACING, PLACES } from '../../content/binding.js';

export class BindingSystem {
  phase = 'sim';
  init(game) {
    const S = this.S = game.provide('binding', { t: null, p: null, site: null, yaw: 0, spec: bindingFor() }), on = (e, f) => game.events.on(e, f);
    on('build.start', ({ site }) => {
      const X = game.services.build?.sites.get(site); if (!X || S.t != null || !X.slots.every((s) => s.piece)) return;
      const B = bindingFor(game.services.hunt?.spec?.id);
      Object.assign(S, { spec: B, t: -B.lead, p: X.slots[0].p.clone(), site, yaw: X.base ? new Euler().setFromQuaternion(X.base.q, 'YXZ').y - FACING : 0 }); this.blow = 0; this.turned = this.seated = this.gone = this.kneel = false; this.here = null;
      game.events.emit('binding.start', { site }); game.services.cutscene?.play(B.scene, place(S.p, S.yaw, B));
    });
    on('build.complete', ({ site }) => { if (S.t != null && site === S.site) { S.t = 0; this.seated = true; } });
    on('cutscene.cue', ({ cue }) => { if (S.t == null || !cue.bind) return; if (cue.bind === 'gather') this.gather(game); else this.kneel = true; });
    on('cutscene.end', ({ name, skipped }) => { if (skipped && name === S.spec.scene) this.end(game, true); });
  }
  // the hero and whoever helped, each to their place beside the stone, hands empty. Nobody stands before it. Whoever is far off stays there
  gather(game) {
    const S = this.S, W = game.world, me = W.first('localPlayer', 'body')?.[0], all = [me, ...[...W.query('companion', 'body')].map(([id]) => id)].filter((id) => id != null && W.get(id, 'body').position.distanceTo(S.p) < 14), c = Math.cos(S.yaw), s = Math.sin(S.yaw);
    this.here = all.slice(0, 4); const P = PLACES[S.site] ?? PLACES.shrine;
    this.here.forEach((id, i) => {
      const [x, z] = P[i], b = W.get(id, 'body'), m = W.get(id, 'mover'), I = W.get(id, 'intent'), X = S.p.x + x * c + z * s, Z = S.p.z - x * s + z * c, g = game.services.physics?.raycastDown(X, S.p.y + 1.2, Z, 4), yaw = Math.atan2(S.p.x - X, S.p.z - Z);
      if (g) { b.position.set(X, g.point.y + 0.03, Z); b.prev?.copy(b.position); b.velocity?.set(0, 0, 0); }
      if (m) { m.facing = yaw; m.load = m.faceYaw = null; } if (I) { I.aimYaw = yaw; I.aimPitch = 0; if (W.get(id, 'equipment')?.held) I.equip = null; }
    });
  }
  // down on their haunches before it until the scene is over
  bow(game, down = true) {
    for (const id of this.here ?? []) { const m = game.world.get(id, 'mover'), I = game.world.get(id, 'intent'); if (!m || !I) continue; if (m.tuning?.crouchMode === 'hold') { if (down) I.held.add('crouch'); else I.held.delete('crouch'); } else m.crouched = down; }
    if (!down) this.here = null;
  }
  end(game, skipped = false) {
    const S = this.S; if (S.t == null) return;
    if (!this.seated) { this.over = true; return; }                                   // skipped while the stone is still in the air
    if (this.kneel) this.bow(game, false); this.kneel = false; this.here = null; S.t = null; this.over = false; if (S.spec.gone && !this.gone) { this.gone = true; game.events.emit('spirit.gone', { site: S.site }); } game.events.emit('binding.end', { site: S.site, skipped });
  }
  update(game, h) {
    const S = this.S; if (S.t == null) return; const B = S.spec;
    S.t = this.seated ? S.t + h : Math.min(-1e-3, S.t + h);                              // no blow before it is seated
    if (this.over && this.seated) { this.end(game, true); return; }
    if (this.kneel) this.bow(game);
    while (this.seated && this.blow < B.blows.length && S.t >= B.blows[this.blow]) game.events.emit('binding.blow', { i: this.blow++ });
    if (!this.turned && S.t >= B.turn) { this.turned = true; game.events.emit('binding.turn', { site: S.site }); }
    if (B.gone && !this.gone && S.t >= B.gone) { this.gone = true; game.events.emit('spirit.gone', { site: S.site }); }
    if (S.t >= B.end) this.end(game);
  }
}
