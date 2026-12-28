// The shield on the arm (presentation, animate phase, after the pose): everybody with a `guard` that has a shield (guard.prop) carries it in front when the guard is
// up; down, it hangs at the side (guard.carried) or goes back to where it is worn. The arm follows the shield: AnimationSystem reads guard.grip.
// Sparks and a flash on a block, more on a parry; a shield that breaks flies apart. Reads simulation state and events only.
import * as THREE from 'three';
import { loadProp } from './props.js';
import { Particles } from './Particles.js';

const UP = { at: [0.10, 0.68, 0.46], yaw: 0.1, tilt: 0.12 }, DOWN = { at: [0.40, 0.50, 0.10], yaw: 1.25, tilt: 0.1 };        // x left, y (share of the height), z ahead (m); yaw: turned out to the left
const FX = {
  block: { colors: ['#ffe9b0', '#ffc35a', '#fff'], count: 12, speed: [2, 6], spread: 0.9, up: 0.8, life: [0.1, 0.28], size: [0.02, 0.045], gravity: -9, drag: 4 },
  parry: { colors: ['#ffffff', '#bfeaff', '#ffe98a'], count: 34, speed: [4, 10], spread: 1, up: 1.4, life: [0.18, 0.5], size: [0.03, 0.06], gravity: -7, drag: 4 },
  gone: { colors: ['#c98a3a', '#8a5a26', '#5e3a18', '#d8a860'], count: 30, speed: [2, 6], spread: 1, up: 2.5, life: [0.5, 1.1], size: [0.05, 0.13], gravity: -14 },
};
const _y = new THREE.Vector3(0, 1, 0), _q = new THREE.Quaternion(), _e = new THREE.Euler();

export class GuardView {
  phase = 'animate';
  init(game) {
    this.fx = new Particles(game.service('renderer').scene); this.worn = new Map();
    const burst = (e, F) => { if (e.point) this.fx.burst({ point: e.point, dir: null, ...F }); };
    const cam = (id, t, k) => { const c = game.services.camera?.fx; if (c && game.settings?.shake !== false && id === game.world.first('localPlayer')?.[0]) { c.trauma(t); c.kick(k, 0); } };
    game.events.on('guard.block', (e) => { burst(e, FX.block); cam(e.id, 0.16, -0.4); }); game.events.on('guard.parry', (e) => { burst(e, FX.parry); cam(e.id, 0.3, 0.9); });
    game.events.on('guard.break', (e) => { if (e.gone) burst(e, FX.gone); cam(e.id, 0.5, -1.4); });
  }
  update(game, dt) {
    this.fx.update(dt);
    const W = game.world;
    for (const [id, S] of this.worn) if (!W.has(id, 'model')) this.worn.delete(id);
    for (const [id, G, model, m] of W.query('guard', 'model', 'mover')) {
      if (!G.prop) continue;
      let S = this.worn.get(id);
      if (!S) { this.worn.set(id, (S = { k: 0, o: null })); loadProp(G.prop).then((p) => { S.o = p.object; S.o.visible = false; game.service('renderer').scene.add(S.o); }); }
      if (!S.o) continue;
      const dead = W.get(id, 'health')?.dead;
      if (dead && S.o.parent) { S.k = 0; }
      S.k = THREE.MathUtils.damp(S.k, G.up ? 1 : 0, G.up ? 26 : 12, dt);
      const show = !G.broken && !dead && (G.carried || S.k > 0.06), back = Object.values(model.attached).find((a) => a.name === G.prop && a.object);
      S.o.visible = show; if (back) back.object.visible = !show;
      G.grip = null; if (!show) continue;
      const h = (W.get(id, 'body')?.height ?? 1.75) * 1, k = S.k, mix = (a, b) => a + (b - a) * k, from = G.carried ? DOWN : { ...DOWN, at: [0.3, 0.6, 0.2] }, s = Math.sin(m.facing), c = Math.cos(m.facing);
      const [x, y, z] = from.at.map((v, i) => mix(v, UP.at[i])), yaw = m.facing + mix(from.yaw, UP.yaw), p = model.root.position;
      S.o.position.set(p.x + x * c + z * s, p.y + y * h, p.z - x * s + z * c);
      S.o.quaternion.setFromEuler(_e.set(Math.PI / 2 - mix(from.tilt, UP.tilt), 0, 0)).premultiply(_q.setFromAxisAngle(_y, yaw));                         // its face (+y) ahead
      S.o.scale.setScalar(G.size ?? 1);
      G.grip = { at: S.o.position.clone().add(new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw)).multiplyScalar(-0.05)), w: G.carried ? 1 : Math.min(1, k * 1.2) };
    }
  }
}
