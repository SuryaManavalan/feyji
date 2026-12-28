// What a hit and a death look like (presentation, animate phase, after AnimationSystem):
//   hit      a burst of blood and a few sparks from the victim's chest, thrown away from the attacker; the victim
//            flashes; the local player's own hits kick the camera (CameraFx), hits it takes shake it
//   death    (without a ragdoll: RagdollSystem) the knockback pose, then the body tips over backwards and lies there; a corpse with a despawn time
//            sinks into the ground in its last seconds; revive stands it up again
// Reads 'health.change' / 'death' / 'revive' / 'ranged.fire'; colours and amounts are the FX table below.
import * as THREE from 'three';
import { Particles } from './Particles.js';

export const FX = {
  blood: { colors: ['#8e1410', '#b8231a', '#5e0b08', '#d0402a'], count: 12, speed: [2, 4.5], spread: 0.55, up: 1.2, life: [0.35, 0.8], size: [0.035, 0.08], gravity: -14 },
  spark: { colors: ['#fff2c8', '#ffd27a'], count: 5, speed: [5, 9], spread: 0.7, up: 0.5, life: [0.08, 0.18], size: [0.02, 0.04], gravity: -4, drag: 6 },
  kill: { colors: ['#8e1410', '#b8231a', '#5e0b08', '#3d0806'], count: 26, speed: [2.5, 6], spread: 0.65, up: 2, life: [0.5, 1.1], size: [0.04, 0.1], gravity: -14 },
  dig: { colors: ['#c9a878', '#b8946a', '#dcc29a', '#8a6d4a'], count: 8, speed: [1, 2.6], spread: 1, up: 1.6, life: [0.3, 0.6], size: [0.04, 0.09], gravity: -9, drag: 2 },
  found: { colors: ['#9a9284', '#c9c2b2', '#6e675b', '#e9ffb0'], count: 12, speed: [1.5, 3], spread: 0.5, up: 4, life: [0.5, 0.9], size: [0.04, 0.08], gravity: -14, drag: 1 },
  gold: { colors: ['#ffe14a', '#ffb000', '#fff6c0', '#ff8a00'], count: 22, speed: [3, 7], spread: 1, up: 3.5, life: [0.45, 0.95], size: [0.04, 0.09], gravity: -9, drag: 1.5 },
  flash: { time: 0.14, color: '#ffffff', strength: 0.85 },
  flashSelf: { time: 0.2, color: '#ff2a12', strength: 0.4 },   // the local player, hurt: a red tint, not a white-out
  windup: { color: '#ff7a1a', strength: 0.6, rise: true },       // an enemy about to strike glows up to the blow (time: its warning)
  open: { color: '#5fb4e8', strength: 0.22 },                    // a big one spent after its swing: now is the time
  kick: { hit: 0.9, head: 1.4, kill: 1.6, fire: 0.7 },   // degrees of view kick on the local player's hits / kills / shots
  shake: { hurt: 0.45, kill: 0.22, head: 0.18 },          // trauma
  fall: { pose: 0.42, start: 0.12, time: 0.55, angle: 1.48, sink: 2.5 },   // knockback phase held, tip over, sink (s before despawn)
};

const _p = new THREE.Vector3(), _d = new THREE.Vector3(), WHITE = new THREE.Color();

export class CombatFeedbackView {
  phase = 'animate';
  init(game) {
    this.particles = new Particles(game.service('renderer').scene);
    this.flashes = new Map();                          // id -> {t, mats: [{mat, base}]}
    this.queue = [];
    game.events.on('health.change', (e) => { if (e.amount > 0) this.queue.push(['hit', e]); });
    game.events.on('npc.windup', ({ id, dur }) => this.flash(game, id, { ...FX.windup, time: dur }));
    game.events.on('npc.open', ({ id, dur }) => { if (dur > 1) this.flash(game, id, { ...FX.open, time: dur }); });
    game.events.on('death', (e) => this.queue.push(['death', e]));
    // digging (ForageSystem): dust on every ground strike, pebbles thrown up on a find
    game.events.on('ground.strike', ({ point }) => this.particles.burst({ point: _p.copy(point).setY(point.y + 0.05), dir: null, ...FX.dig }));
    game.events.on('ammo.found', ({ point }) => this.particles.burst({ point: _p.copy(point).setY(point.y + 0.08), dir: null, ...FX.found }));
    game.events.on('revive', ({ id }) => this.stand(game, id));
    game.events.on('ranged.fire', ({ id }) => { if (id === this.local(game)) this.fx(game)?.kick(FX.kick.fire, (Math.random() - 0.5) * 0.4); });
  }
  local(game) { return game.world.first('localPlayer')?.[0]; }
  fx(game) { return game.settings?.shake === false ? null : game.services.camera?.fx ?? null; }

  hit(game, { id, source, zone }) {
    const W = game.world, tb = W.get(id, 'body'), sb = source != null ? W.get(source, 'body') : null;
    if (!tb) return;
    _d.set(0, 0, 1);
    if (sb) _d.set(tb.position.x - sb.position.x, 0, tb.position.z - sb.position.z).normalize();
    _p.copy(tb.position).setY(tb.position.y + (tb.height ?? 1.8) * (zone === 'head' ? 0.9 : 0.62)).addScaledVector(_d, -(tb.radius ?? 0.3) * 0.8);
    const dead = W.get(id, 'health')?.dead;
    this.particles.burst({ point: _p, dir: _d, ...(dead ? FX.kill : FX.blood) });
    this.particles.burst({ point: _p, dir: _d.clone().negate(), ...FX.spark });
    if (zone === 'head') this.particles.burst({ point: _p, dir: null, ...FX.gold });   // the jackpot
    const me = this.local(game), fx = this.fx(game);
    this.flash(game, id, id === me ? FX.flashSelf : FX.flash);
    if (fx && source === me && id !== me) {
      fx.kick(dead ? FX.kick.kill : zone === 'head' ? FX.kick.head : FX.kick.hit, (Math.random() - 0.5) * 0.6);
      if (dead || zone === 'head') fx.trauma(dead ? FX.shake.kill : FX.shake.head);
    }
    if (fx && id === me) { fx.trauma(FX.shake.hurt); fx.kick(-0.6, (Math.random() - 0.5) * 1.4); }
  }
  flash(game, id, F = FX.flash) {
    const model = game.world.get(id, 'model');
    if (!model) return;
    let f = this.flashes.get(id);
    if (!f) {
      f = { t: 0, mats: [] };
      model.root.traverse((o) => { for (const mat of [].concat(o.material ?? [])) if (mat.emissive) f.mats.push({ mat, base: mat.emissive.clone() }); });
      this.flashes.set(id, f);
    }
    f.t = F.time; f.F = F;
  }
  stand(game, id) {
    const model = game.world.get(id, 'model'), anim = game.world.get(id, 'animator');
    if (model) { model.root.rotation.x = 0; }
    if (anim) anim.frozen = null;
  }

  update(game, dt) {
    for (const [kind, e] of this.queue.splice(0)) if (kind === 'hit') this.hit(game, e);
    this.particles.update(dt);
    // flashes: emissive up to white, easing back
    for (const [id, f] of this.flashes) {
      if (!game.world.has(id, 'model')) { this.flashes.delete(id); continue; }
      if (f.t <= 0) continue;
      f.t = Math.max(0, f.t - dt);
      const u = f.t / f.F.time, k = (f.F.rise ? (f.t > 0 ? (1 - u) ** 2 : 0) : u) * f.F.strength;
      for (const { mat, base } of f.mats) mat.emissive.copy(base).lerp(WHITE.set(f.F.color), k);
    }
    // the dead: hold the knockback pose, tip over, lie there, sink before the corpse goes
    const F = FX.fall;
    for (const [id, H, model] of game.world.query('health', 'model')) {
      if (!H.dead || game.world.has(id, 'ragdoll')) continue;   // a ragdoll is posed by RagdollView
      const e = game.time - H.diedAt, anim = game.world.get(id, 'animator');
      if (anim?.has?.('hit_knockback')) anim.pose('hit_knockback', Math.min(F.pose, 0.05 + e * 0.9));
      const k = THREE.MathUtils.clamp((e - F.start) / F.time, 0, 1);
      model.root.rotation.order = 'YXZ';
      model.root.rotation.x = -F.angle * k * k;          // ease in: it falls, faster as it goes
      if (H.corpse != null) model.root.position.y -= Math.max(0, e - (H.corpse - F.sink)) * 0.45;
    }
  }
}
