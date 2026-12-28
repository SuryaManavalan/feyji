// The fires of a dark island (presentation): its lamps, the flame in the hero's left hand, and the sunrise. Reads the service 'fires' and its events. Models: a placed model with a socket
// `wick` right at the lamp (the carved pillars of that island's temple kit), else `goals/lamp`; the torch is `goals/hand_torch`. The flames: Flame.js (lit; going out: low and red, then smoke; dark).
import * as THREE from 'three';
import { loadKit } from './envkit.js';
import { flames, flicker } from './Flame.js';
import { plume } from './GoalFx.js';
import { stand } from './SideView.js';
import { POST } from '../gameplay/systems/FireSystem.js';

const DAWN = 12, OUT = 2.2;                                           // s: the sunrise; a lamp going out
export class FireView {
  phase = 'animate';
  init(game) {
    this.t = 0; this.from = null; const sfx = (n, f, o) => game.services.sfx?.playAt(n, f.p, { ref: 14, range: 60, ...o });
    game.events.on('fire.lit', ({ fire, n }) => { game.services.sfx?.play(`pop${Math.min(12, n * 2)}`, { gain: 0.8 }); sfx('ignite', fire, { gain: 1.1 }); });
    game.events.on('fire.out', ({ fire }) => sfx('douse', fire, { gain: 0.9 }));
    game.events.on('fire.torch', () => game.services.sfx?.play('ignite', { gain: 0.35, rate: 1.3 }));
    game.events.on('fire.torchOut', () => game.services.sfx?.play('douse', { gain: 0.5, rate: 1.2 }));
    game.events.on('fire.dawn', () => game.services.sfx?.play('cascade', { gain: 0.9 }));
  }
  build(game, F) {
    const scene = game.service('renderer').scene, wicks = [];
    for (const it of game.service('scenery').placements()) { const w = it.model.sockets?.wick; if (w && !it.gone) wicks.push({ it, p: new THREE.Vector3(...w.p).applyMatrix4(it.m) }); }
    this.lamps = F.list.filter((f) => f.lamp).map((f) => {
      const flat = (w) => Math.hypot(w.p.x - f.p.x, w.p.z - f.p.z), own = wicks.filter((w) => flat(w) < 1.5).sort((a, b) => flat(a) - flat(b))[0], p = own?.p.clone() ?? new THREE.Vector3();
      if (!own) { const g = stand(this.kit, 'lamp'); g.position.set(f.p.x, f.p.y - POST.h, f.p.z); g.rotation.y = f.p.x; scene.add(g); p.set(...(this.kit.get('lamp')?.sockets?.wick?.p ?? [0, POST.h, 0])).add(g.position); }
      const light = new THREE.PointLight('#ffab5e', 0, f.r * 2, 1.1), smoke = plume('#6d7488', { h: 5, w: 0.9, near: [0.5, 2] }); light.position.copy(p).y += 0.75; smoke.position.copy(p); smoke.visible = false; scene.add(light, smoke);
      return { f, light, smoke, fl: flames(scene).add({ p, size: 1.0, glow: 1.15, sparks: 0.9, k: 0 }), k: 0, gone: 99 };
    });
    this.hand = stand(this.kit, 'hand_torch'); this.wick = new THREE.Vector3(...(this.kit.get('hand_torch')?.sockets?.wick?.p ?? [0, 0.5, 0]));
    this.light = new THREE.PointLight('#ffb066', 0, F.spec.light * 3, 1.2); scene.add(this.hand, this.light); this.fl = flames(scene).add({ size: 0.33, glow: 0.8, sparks: 0.7, k: 0 });
  }
  sunrise(game, k) {
    const D = game.services.daylight; if (!D?.dawn) return; if (D.set) return D.set(k);                 // world/island.js: lights, sky, sea and air together
    const { hemi, sun, rim, fog, shared, dawn } = D, col = (c, to, a) => c.lerpColors(a, new THREE.Color(to), k), num = (a, b) => a + (b - a) * k, L = dawn.light, W = dawn.look;
    const A = (this.from ??= { sky: hemi.color.clone(), low: hemi.groundColor.clone(), sun: sun.color.clone(), rim: rim.color.clone(), fog: fog.color.clone(), i: [hemi.intensity, sun.intensity, rim.intensity], f: [fog.near, fog.far], z: shared.uZenith.value.clone(), h: shared.uHorizon.value.clone(), s: shared.uSunColor.value.clone() });
    col(hemi.color, L.sky[0], A.sky); col(hemi.groundColor, L.sky[1], A.low); hemi.intensity = num(A.i[0], L.sky[2]); col(sun.color, L.sun[0], A.sun); sun.intensity = num(A.i[1], L.sun[1]); col(rim.color, L.rim[0], A.rim); rim.intensity = num(A.i[2], L.rim[1]);
    col(fog.color, W.haze, A.fog); fog.near = num(A.f[0], W.fog[0]); fog.far = num(A.f[1], W.fog[1]); col(shared.uZenith.value, W.zenith, A.z); col(shared.uHorizon.value, W.horizon, A.h); col(shared.uSunColor.value, W.sunColor, A.s);
  }
  update(game, dt) {
    const F = game.services.fires; if (!F) return; if (!this.asked) { this.asked = true; loadKit('goals').catch((e) => { console.warn(`environment kit "goals" left out: ${e.message}`); return new Map(); }).then((k) => { this.kit = k; }); }
    if (!this.kit) return; if (!this.lamps) this.build(game, F); this.t += dt; const t = this.t;
    if (F.dawn && (this.up ?? 0) < 1) { this.up = Math.min(1, (this.up ?? 0) + dt / DAWN); this.sunrise(game, THREE.MathUtils.smoothstep(this.up, 0, 1)); }
    const day = this.up ?? 0;
    this.lamps.forEach((L, i) => {
      if (L.f.lit) { L.k = THREE.MathUtils.damp(L.k, 1, 5, dt); L.gone = 0; } else { L.k = Math.max(0, L.k - dt / OUT); L.gone += dt; }                    // lit: it leaps up; out: it sinks, sputters and dies
      const f = flicker(t, i * 7), dying = !L.f.lit && L.k > 0 ? 0.55 + 0.45 * Math.sin(t * 23) * Math.sin(t * 9) : 1;
      L.fl.k = L.k * dying; L.light.intensity = 11 * L.k * f * dying * (1 - day * 0.8); L.light.color.set(L.f.lit ? '#ffab5e' : '#ff6a2a');
      L.smoke.visible = L.k < 0.5 && L.gone < 14 && L.gone > 0.6; });
    const P = game.world.first('localPlayer', 'model', 'mover'), on = P && !F.dawn && !game.services.cutscene?.active && !game.world.get(P[0], 'health')?.dead;
    this.hand.visible = !!on; this.light.intensity = 0; this.fl.k = 0; if (!on) return;
    const [, , model, m] = P, b = (this.bone ??= model.root.getObjectByName('LeftHand') ?? model.root.getObjectByName('mixamorigLeftHand')); if (b) b.getWorldPosition(this.hand.position); else this.hand.position.copy(model.root.position).setY(model.root.position.y + 1.1);
    this.hand.rotation.set(Math.cos(m.facing) * 0.25, 0, -Math.sin(m.facing) * 0.25);
    const k = F.torch > 0 ? 0.35 + 0.65 * Math.min(1, F.torch / (F.max * 0.5)) : 0, f = flicker(t, 3);
    this.fl.k = k; this.fl.p.copy(this.wick).applyEuler(this.hand.rotation).add(this.hand.position); this.light.position.copy(this.fl.p); this.light.position.y += 0.15; this.light.intensity = 7 * k * f;
  }
}
