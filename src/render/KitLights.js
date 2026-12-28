// Fires of what the scenery placed (content/lights.js): a flame (Flame.js) at every kit socket that names one, and a light at the few nearest the camera, flickering together.
// The lights are a fixed handful, made once and handed from fire to fire while dark (a light count that changes would recompile every material, and each costs on every pixel).
// Presentation only (animate phase).
import * as THREE from 'three';
import { KIT_LIGHTS, MODEL_FIRES, LIGHTS_AT_ONCE } from '../content/lights.js';
import { flames, flicker } from './Flame.js';

const kind = (name) => Object.keys(KIT_LIGHTS).find((k) => name === k || name.startsWith(`${k}_`)) ?? null;

export class KitLights {
  phase = 'animate';
  init() { this.fires = null; this.t = 0; }
  // every fire of what the scenery placed: [{def, p (world), it (the placement)}]
  static spots(scenery) {
    const out = [], add = (it, k, p) => out.push({ it, def: KIT_LIGHTS[k], p: new THREE.Vector3(...p).applyMatrix4(it.m) });
    for (const it of scenery.placements()) {
      let own = false; for (const [name, s] of Object.entries(it.model.sockets ?? {})) { const k = kind(name); if (k) { add(it, k, s.p); own = true; } }
      const m = MODEL_FIRES[it.id]; if (m && !own) add(it, m.light, m.p);
    }
    return out;
  }
  make(game, scene) {
    this.fires = KitLights.spots(game.service('scenery')).map((f, i) => ({ ...f, seed: i * 7.31, light: null, flame: f.def.flame ? flames(scene).add({ p: f.p, ...f.def.flame }) : null }));
    this.lights = Array.from({ length: Math.min(LIGHTS_AT_ONCE, this.fires.length) }, () => { const l = new THREE.PointLight('#ffb47a', 0, 8, 1); l.userData.k = 0; scene.add(l); return l; });
  }
  update(game, dt) {
    const scene = game.services.renderer?.scene, cam = game.services.renderer?.camera;
    if (!scene || !game.services.scenery) return;
    if (!this.fires) this.make(game, scene);
    if (!this.fires.length) return; this.t += dt;
    for (const f of this.fires) { f.d = cam ? cam.position.distanceTo(f.p) : 10; if (f.it.gone && f.flame) f.flame.k = 0; }                                    // broken: it is out
    const want = new Set(this.fires.filter((f) => f.d < f.def.near && !f.it.gone).sort((a, b) => a.d - b.d).slice(0, this.lights.length));
    for (const L of this.lights) {
      let f = L.userData.f; if (!f || (!want.has(f) && L.userData.k < 0.02)) { f = L.userData.f = [...want].find((x) => !this.lights.some((o) => o.userData.f === x)) ?? null; if (f) { L.position.copy(f.p).y += 0.35; L.color.set(f.def.color); L.distance = f.def.distance; L.decay = f.def.decay ?? 2; } }
      L.userData.k = THREE.MathUtils.damp(L.userData.k, f && want.has(f) ? 1 : 0, 5, dt); L.intensity = f ? f.def.intensity * L.userData.k * (1 - f.def.flicker * 4 * (1 - flicker(this.t, f.seed))) : 0;
    }
  }
}
