// Lights from kit sockets (content/lights.js): a point light and a flame billboard for each placed socket that names
// a light, flickering like a fire. The lights are made once, when the scenery is there, and only dimmed after that
// (a light count that changes would recompile every material); out of `near` of the camera one is dark.
// Presentation only (animate phase).
import * as THREE from 'three';
import { KIT_LIGHTS } from '../content/lights.js';

const kind = (name) => Object.keys(KIT_LIGHTS).find((k) => name === k || name.startsWith(`${k}_`)) ?? null;

export class KitLights {
  phase = 'animate';
  init() { this.lights = null; this.t = 0; }
  // every light socket of what the scenery placed: [{def, p (world)}]
  static spots(scenery) {
    const out = [];
    for (const it of scenery.placements()) {
      for (const [name, s] of Object.entries(it.model.sockets ?? {})) {
        const k = kind(name);
        if (k) out.push({ def: KIT_LIGHTS[k], p: new THREE.Vector3(...s.p).applyMatrix4(it.m) });
      }
    }
    return out;
  }
  make(game, scene) {
    this.lights = KitLights.spots(game.service('scenery')).map(({ def, p }, i) => {
      const light = new THREE.PointLight(def.color, 0, def.distance, def.decay ?? 2);
      light.position.copy(p);
      scene.add(light);
      let flame = null;
      if (def.flame) {
        flame = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow(), color: def.flame.color, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
        flame.position.copy(p); flame.scale.setScalar(def.flame.size);
        scene.add(flame);
      }
      return { def, light, flame, seed: i * 7.31 };
    });
  }
  update(game, dt) {
    const scene = game.services.renderer?.scene, cam = game.services.renderer?.camera;
    if (!scene || !game.services.scenery) return;
    if (!this.lights) this.make(game, scene);
    this.t += dt;
    for (const L of this.lights) {
      const { def } = L, d = cam ? cam.position.distanceTo(L.light.position) : 10, on = d < def.near;
      const f = 1 - def.flicker * (0.5 + 0.5 * Math.sin(this.t * 11 + L.seed) * Math.sin(this.t * 7.3 + L.seed * 2) + 0.3 * Math.sin(this.t * 23 + L.seed));
      L.light.intensity = on ? def.intensity * f : 0;
      if (L.flame) {
        const k = THREE.MathUtils.smoothstep(d, 0.6, 2.0);                // close to the camera: it fades rather than fill the view
        L.flame.visible = on && k > 0.01; L.flame.material.opacity = k;
        L.flame.scale.setScalar(def.flame.size * (0.85 + 0.25 * f));
      }
    }
  }
}

let tex = null;
function glow() {                                              // a soft round spot, made once
  if (tex) return tex;
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.35, 'rgba(255,255,255,0.55)'); r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r; g.fillRect(0, 0, 64, 64);
  return (tex = new THREE.CanvasTexture(c));
}
