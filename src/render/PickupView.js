// Coins and collectibles as they lie about (PickupSystem): one instanced model per kind, turning and bobbing, a small glint over what
// is worth finding. Taken things fly up and fade. Reads simulation state only.
import * as THREE from 'three';
import { loadKit } from './envkit.js';

const MAX = 160, HOVER = 0.42, POP = 0.35;
const KINDS_SEEN = ['coin', 'bead', 'bell', 'page', 'pepper', 'honey', 'crab', 'jackfruit'];                      // models of kit 'finds' (assets/environment/finds/spec.py)
const GLINT = { food: '#c8f08a', bead: '#ff9a5c', bell: '#ffd98a', page: '#ffeec2' };

export class PickupView {
  phase = 'animate';
  init(game) {
    this.scene = game.service('renderer').scene; this.t = 0; this.meshes = {}; this.going = []; this.glints = new Map();
    loadKit('finds').then((kit) => {
      for (const k of KINDS_SEEN) this.meshes[k] = kit.get(k).parts.map((part) => {
        const m = new THREE.InstancedMesh(part.geometry, part.material, MAX); m.count = 0; m.frustumCulled = false; m.castShadow = !part.outline; m.name = `pickup/${k}`; this.scene.add(m); return m;
      });
    });
    game.events.on('pickup', (e) => this.going.push({ kind: e.item?.look ?? e.kind, p: e.point.clone(), t: 0, n: e.n }));
  }
  halo(kind) {
    if (!this.tex) { const c = document.createElement('canvas'); c.width = c.height = 32; const x = c.getContext('2d'), r = x.createRadialGradient(16, 16, 0, 16, 16, 16); r.addColorStop(0, 'rgba(255,255,255,.8)'); r.addColorStop(0.4, 'rgba(255,255,255,.18)'); r.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = r; x.fillRect(0, 0, 32, 32); this.tex = new THREE.CanvasTexture(c); }
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.tex, color: GLINT[kind], transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); s.scale.setScalar(0.75); this.scene.add(s); return s;
  }
  update(game, dt) {
    const S = game.services.pickups; if (!S) return;
    this.t += dt; const n = {}, M = (this.M ??= new THREE.Matrix4()), q = (this.q ??= new THREE.Quaternion()), p = new THREE.Vector3(), s = new THREE.Vector3(), Y = THREE.Object3D.DEFAULT_UP;
    const put = (kind, at, yaw, k) => {
      const i = n[kind] ?? 0; if (i >= MAX || k <= 0.01) return; n[kind] = i + 1; q.setFromAxisAngle(Y, yaw);
      M.compose(at, q, s.setScalar(k)); for (const m of this.meshes[kind] ?? []) m.setMatrixAt(i, M);
    };
    for (const t of S.things.values()) {
      const ph = (t.home?.x ?? t.p.x) * 1.7, bob = 0.05 * Math.sin(this.t * 2.1 + ph), up = Math.min(1, t.age / 0.45);
      p.copy(t.p); if (t.from && up < 1) p.lerpVectors(t.from, t.p, up); p.y += HOVER * up + bob + (t.from ? Math.sin(Math.PI * up) * 0.9 : 0);
      const pile = Math.min(6, t.n);                                                    // a heap: a ring of coins
      if (pile > 1) for (let i = 0; i < pile; i++) { const a = i / pile * Math.PI * 2 + this.t * 0.5; put(t.kind, new THREE.Vector3(p.x + Math.cos(a) * 0.24, p.y + 0.04 * Math.sin(this.t * 3 + i), p.z + Math.sin(a) * 0.24), this.t * 2.2 + i, 1); }
      else put(t.item?.look ?? t.kind, p, this.t * (t.kind === 'coin' ? 3 : 1.1) + ph, t.kind === 'coin' ? 1 : 1.35);
      if (GLINT[t.kind]) { let g = this.glints.get(t.id); if (!g) this.glints.set(t.id, (g = this.halo(t.kind))); g.position.copy(p); g.material.opacity = 0.5 + 0.2 * Math.sin(this.t * 2.6 + ph); }
    }
    for (const [id, g] of this.glints) if (!S.things.has(id)) { this.scene.remove(g); g.material.dispose(); this.glints.delete(id); }
    for (const g of this.going) { g.t += dt; const u = g.t / POP; if (u < 1) put(g.kind, p.copy(g.p).setY(g.p.y + u * 1.0), this.t * 14, (1 - u * u) * 1.3); }
    this.going = this.going.filter((g) => g.t < POP);
    for (const [k, L] of Object.entries(this.meshes)) for (const m of L) { m.count = n[k] ?? 0; m.visible = m.count > 0; m.instanceMatrix.needsUpdate = true; }
  }
}
