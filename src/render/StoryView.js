// What a scene puts into the world while a shot asks for it (content/story/scenes.js). `lights: true`: lotus leaves with a small flame on the water round the
// ship, one for everybody who lived on the island. They stay once they are there, drifting, until the scene is over.
import * as THREE from 'three';
import { loadKit } from './envkit.js';
import { flame } from './WornView.js';
import { shipPoint } from '../gameplay/systems/CutsceneSystem.js';

const N = 34, SIZE = 1.5;
export class StoryView {
  phase = 'animate';
  init(game) { this.t = 0; this.scene = game.service('renderer').scene; loadKit('finds').then((k) => { this.leaf = k.get('leaf_lamp'); }); }
  update(game, dt) {
    const A = game.services.cutscene?.active; this.t += dt; this.gold(game, !!A?.shot?.gold, dt);
    if (this.group && !A) { this.scene.remove(this.group); this.group.traverse((o) => { if (o.isInstancedMesh) o.dispose(); }); this.group = null; }
    if (!A?.shot?.lights && !this.group) return;
    if (!this.group) { if (!this.leaf) return; this.make(game); }
    const M = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3();
    this.at.forEach((o, i) => {
      const y = o.p.y + 0.02 * Math.sin(this.t * 1.1 + o.ph), x = o.p.x + 0.35 * Math.sin(this.t * 0.11 + o.ph) + o.dx * this.t * 0.03, z = o.p.z + 0.35 * Math.cos(this.t * 0.09 + o.ph * 2);
      M.compose(new THREE.Vector3(x, y, z), q.setFromEuler(new THREE.Euler(0.05 * Math.sin(this.t + o.ph), o.ph + this.t * 0.08, 0.05 * Math.cos(this.t * 0.9 + o.ph))), s.setScalar(o.k));
      for (const m of this.leaves) m.setMatrixAt(i, M); o.flame.position.set(x, y + 0.055 * o.k, z); o.glow.position.set(x, y + 0.03, z);
    });
    for (const m of this.leaves) m.instanceMatrix.needsUpdate = true;
  }
  // `gold: true`: the first sun falls on what the shot looks at. The fill light is swung round to the camera's side and given back afterwards (one lamp more would rebuild
  // every shader). The sunrise (FireView, which runs before this) may still be changing that light: whatever it wrote last is what comes back
  gold(game, on, dt) {
    const L = game.services.daylight?.rim, G = this.lent; if (!L || (!on && !G)) return;
    if (!on) { if (L.intensity === G.wrote) { L.color.copy(G.color); L.intensity = G.i; } L.position.copy(G.p); this.lent = null; return; }
    const o = (this.lent ??= { color: new THREE.Color(), i: 0, p: L.position.clone(), t: 0, wrote: null });
    if (L.intensity !== o.wrote) { o.color.copy(L.color); o.i = L.intensity; }
    o.t += dt; const c = game.service('camera').camera, d = c.getWorldDirection(new THREE.Vector3()).negate(), side = new THREE.Vector3(-d.z, 0, d.x), k = THREE.MathUtils.smoothstep(o.t, 0.6, 3.4);
    L.position.copy(L.target.position).addScaledVector(d, 20).addScaledVector(side, -13 + 6 * k); L.position.y = L.target.position.y + 5 + 5 * k; L.color.set('#ffa64a'); L.intensity = o.wrote = 7 * k + 1e-4;
  }
  make(game) {
    const g = (this.group = new THREE.Group()); this.t = 0;
    this.leaves = this.leaf.parts.map((p) => { const m = new THREE.InstancedMesh(p.geometry, p.material, N); m.count = 0; m.frustumCulled = false; g.add(m); return m; });
    const c = document.createElement('canvas'); c.width = c.height = 32; const x = c.getContext('2d'), r = x.createRadialGradient(16, 16, 0, 16, 16, 16); r.addColorStop(0, 'rgba(255,176,84,.75)'); r.addColorStop(0.45, 'rgba(255,130,40,.22)'); r.addColorStop(1, 'rgba(255,110,20,0)'); x.fillStyle = r; x.fillRect(0, 0, 32, 32);
    const map = new THREE.CanvasTexture(c), mat = new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }), disc = new THREE.PlaneGeometry(1.7, 1.7).rotateX(-Math.PI / 2);
    // along the port side, where the shot looks
    const wet = [], G = game.services.scenery?.ground;
    for (let i = 0; i < 160 && wet.length < N; i++) {
      const a = i * 2.4, d = 1.2 + 6.5 * Math.sqrt((i + 0.5) / N), z = -8.2 + Math.sin(a) * d * 0.75, p = new THREE.Vector3(...shipPoint([1.5 + Math.cos(a) * d * 1.3, 0.03, z]));
      if (z < -3.4 && (!G || G(p.x, p.z) < p.y - 0.12)) wet.push(p);        // not in the hull, not on the beach
    }
    this.at = wet.map((p, i) => {
      const k = SIZE * (0.8 + 0.35 * ((i * 0.618) % 1));
      const o = { p, k, ph: i * 1.7, dx: ((i * 0.382) % 1) - 0.5, flame: flame(new THREE.Vector3(), 0.15 * k), glow: new THREE.Mesh(disc, mat) }; g.add(o.flame, o.glow); return o;
    });
    for (const m of this.leaves) m.count = wet.length;
    this.scene.add(g);
  }
}
