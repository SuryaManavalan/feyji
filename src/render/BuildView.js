// Shows building sites (BuildSystem): once a site is open, a beam of gold light stands over the piece it needs, seen from anywhere and
// through anything (renderer.beacon {p, k}, drawn by dread/world.glsl.js), and over the slot once somebody drags the piece; a small gold glint floats over each piece it still needs, seen only
// from close by; while someone drags a piece, its outline waits in the slot; a finished site gives
// off a slow rise of golden motes for a while. Reads simulation state only.
import * as THREE from 'three';

const GLINT = { size: 0.045, over: 0.38, from: 7, full: 4.5 };        // m; fades in between `from` and `full` from the player
const MOTES = 70, GLOW = 9;                                          // s the finished site shimmers

export class BuildViewSystem {
  phase = 'animate';
  init(game) {
    this.R = game.service('renderer'); this.scene = this.R.scene;
    this.glints = new Map();
    this.ghosts = new Map(); this.shine = []; this.time = 0;
    this.mat = new THREE.MeshBasicMaterial({ color: '#ffd98a', transparent: true, opacity: 0.3, depthWrite: false });
    game.events.on('binding.turn', ({ site }) => this.finish(game.service('build').sites.get(site)));
  }
  ghost(game, slot) {
    if (!this.ghosts.has(slot)) {
      const g = new THREE.Group();
      for (const part of game.service('scenery').model(slot.spec.accepts)?.parts ?? []) if (!part.outline && !part.leaf) g.add(new THREE.Mesh(part.geometry, this.mat));
      g.position.copy(slot.p); g.quaternion.copy(slot.q);
      this.scene.add(g); this.ghosts.set(slot, g);
    }
    return this.ghosts.get(slot);
  }
  glint(slot) {
    if (!this.glints.has(slot)) {
      const c = document.createElement('canvas'); c.width = c.height = 32;
      const x = c.getContext('2d'), r = x.createRadialGradient(16, 16, 0, 16, 16, 16);
      r.addColorStop(0, 'rgba(255,150,30,.75)'); r.addColorStop(0.35, 'rgba(255,130,20,.22)'); r.addColorStop(1, 'rgba(255,120,10,0)');
      x.fillStyle = r; x.fillRect(0, 0, 32, 32);
      const g = new THREE.Group(), gem = new THREE.Mesh(new THREE.OctahedronGeometry(GLINT.size), new THREE.MeshBasicMaterial({ color: '#ffa51f', transparent: true }));
      gem.scale.y = 1.6;
      const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
      halo.scale.setScalar(GLINT.size * 8);
      g.add(gem, halo); this.scene.add(g); this.glints.set(slot, g);
    }
    return this.glints.get(slot);
  }
  // over the pieces that open sites are waiting for, unless somebody has hold of them
  showGlints(game) {
    const me = game.world.first('localPlayer', 'body')?.[2]?.position, S = game.services.scenery;
    for (const site of game.services.build?.sites.values() ?? []) for (const slot of site.slots) {
      let w = 0, t = null;
      if (me && !site.locked && !slot.piece && !game.services.quest?.step) {                    // in a story the ring marks it (render/GuideView.js)
        const p = (slot.source ??= S.placements().find((x) => x.id === slot.spec.accepts));
        t = p?.becomes ?? p;
        if (t && !t.gone && !t.body?.holders?.size) w = 1 - THREE.MathUtils.smoothstep(me.distanceTo(t.body?.position ?? t.p), GLINT.full, GLINT.from);
      }
      const g = w > 0 ? this.glint(slot) : this.glints.get(slot);
      if (!g) continue;
      g.visible = w > 0;
      if (!g.visible) continue;
      const Q = t.body?.quaternion ?? t.q, foot = t.body ? t.com.clone().multiplyScalar(-t.scale).applyQuaternion(Q).add(t.body.position) : t.p;
      const head = new THREE.Vector3(0, t.model.max[1] * t.scale, 0).applyQuaternion(Q).add(foot);
      g.position.copy(foot).add(head).multiplyScalar(0.5);
      g.position.y = Math.max(foot.y, head.y) + GLINT.over + 0.04 * Math.sin(this.time * 2.2);
      g.children[0].rotation.y = this.time * 1.4;
      g.children[0].material.opacity = w; g.children[1].material.opacity = w * (0.75 + 0.25 * Math.sin(this.time * 3.1));
    }
  }
  // the nearest missing piece, or, once it is held, where it goes
  beacon(game, dt) {
    const me = game.world.first('localPlayer', 'body')?.[2]?.position, B = (this.R.beacon ??= { p: new THREE.Vector3(), k: 0 }), want = game.services.quest?.places[0]?.slot; let to = null, best = Infinity;               // the piece the story is about, not a later one that lies nearer
    for (const site of game.services.build?.sites.values() ?? []) for (const slot of site.slots) {
      if (!me || site.locked || slot.piece || (want && want !== slot.spec.name)) continue;
      const src = (slot.source ??= game.services.scenery.placements().find((x) => x.id === slot.spec.accepts)), t = src?.becomes ?? src;
      if (!t || t.gone) continue;
      const p = t.body?.holders?.size ? slot.p : t.body?.position ?? t.p, d = me.distanceTo(p);
      if (d < best) { best = d; to = p; }
    }
    // it fades out where it was before it comes up somewhere else
    const moved = to && B.k > 0 && B.p.distanceTo(to) > 3;
    B.k = THREE.MathUtils.clamp(B.k + (to && !moved ? dt : -dt) * 1.6, 0, 1);
    if (to && !moved) B.p.copy(to);
  }
  finish(site) {
    const g = new THREE.BufferGeometry(), at = new Float32Array(MOTES * 3), seed = Array.from({ length: MOTES }, () => [Math.random() * 6.28, 0.25 + Math.random() * 0.75, Math.random(), 0.5 + Math.random()]);
    g.setAttribute('position', new THREE.BufferAttribute(at, 3));
    const p = new THREE.Points(g, new THREE.PointsMaterial({ color: '#ffdf9a', size: 0.045, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
    p.position.copy(site.base.p); p.frustumCulled = false;
    this.scene.add(p); this.shine.push({ p, at, seed, t: 0 });
  }
  update(game, dt) {
    this.time += dt;
    this.showGlints(game); this.beacon(game, dt);
    const want = new Set();
    for (const [, d] of game.world.query('dragging')) {
      if (!d.thing) continue;
      for (const site of game.services.build?.sites.values() ?? []) if (!site.locked) for (const s of site.slots) if (!s.piece && s.spec.accepts === d.thing.id) want.add(s);
    }
    for (const s of want) this.ghost(game, s).visible = true;
    for (const [s, g] of this.ghosts) if (!want.has(s)) g.visible = false;
    this.mat.opacity = 0.28 + 0.12 * Math.sin(this.time * 3.2);
    this.shine = this.shine.filter((s) => {
      s.t += dt;
      if (s.t > GLOW) { this.scene.remove(s.p); s.p.geometry.dispose(); s.p.material.dispose(); return false; }
      s.seed.forEach(([a, r, o, v], i) => {
        const k = (o + s.t * 0.16 * v) % 1, w = a + s.t * 0.5 * v;
        s.at.set([Math.cos(w) * r * (1 - 0.4 * k), 0.2 + k * 2.4, Math.sin(w) * r * (1 - 0.4 * k)], i * 3);
      });
      s.p.geometry.attributes.position.needsUpdate = true;
      s.p.material.opacity = 0.9 * Math.min(1, s.t, (GLOW - s.t) / 3);
      return true;
    });
  }
}
