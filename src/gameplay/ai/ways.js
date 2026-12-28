// Ways over a whole island (simulation; plain functions of the physics world): which ground can be walked, and how far every place is from one goal.
// The islanders steer by what is in front of them (steer.js); this is for whoever has to know the whole way: the guide light (systems/GuideSystem.js), tests.
//   const G = new Ground(physics, {sea, paths: [[[x, z]...]...]})   what one can stand on, looked at when first asked and remembered; forget(p, r) after something broke or fell
//   const F = new Field(G, {p, reach})                             spreads outward from the goal; grow(n) looks at n more places; ready(p) once it has come past p;
//                                                                  from(p) -> {dist (m along the way), path: [Vector3...] from p to the goal} or null (no way, or not yet)
// Ground is a grid of CELL m with as many floors as there are (the tree over the gorge and the gorge under it).
import * as THREE from 'three';

export const CELL = 0.8;
const STEP = { up: 0.78, down: 1.0, over: 1.0, look: 2.6 }, BODY = { r: 0.4, mid: 0.86, wide: 0.85 }, COST = { path: 0.55, tight: 1.6, wet: 1.5 }, WADE = 0.5;
const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
const TILE = 4, FAR = 10, NONE = [], _p = new THREE.Vector3(), _n = new THREE.Vector3(), _hit = { point: new THREE.Vector3(), normal: new THREE.Vector3() }, key = (x, z) => (x + 2048) * 4096 + z + 2048, snap = (v) => Math.round(v / CELL);

export class Ground {
  constructor(physics, { sea = -Infinity, paths = [] } = {}) {
    this.physics = physics; this.sea = sea; this.cells = new Map(); this.trodden = new Set();
    for (const P of paths) for (let i = 1; i < P.length; i++) {
      const [a, b] = [P[i - 1], P[i]], n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.4);
      for (let k = 0; k <= n; k++) for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) this.trodden.add(key(snap(a[0] + (b[0] - a[0]) * k / n) + dx, snap(a[1] + (b[1] - a[1]) * k / n) + dz));
    }
  }
  // what stands within a tile, so that not every collider of the level is asked: loose things (rigid bodies) don't count
  tile(x, z) {
    const C = this.physics.colliders; if (this.count !== C.length) { this.count = C.length; this.tiles = new Map(); this.wide = [];
      for (const c of C) { if (c.body) continue; if (c.bound === undefined) { this.wide.push(c); continue; }
        const r = c.bound + BODY.wide; for (let i = Math.floor((c.center.x - r) / TILE); i <= Math.floor((c.center.x + r) / TILE); i++) for (let j = Math.floor((c.center.z - r) / TILE); j <= Math.floor((c.center.z + r) / TILE); j++) { const k = key(i, j), L = this.tiles.get(k); if (L) L.push(c); else this.tiles.set(k, [c]); } } }
    return this.tiles.get(key(Math.floor(x / TILE), Math.floor(z / TILE))) ?? NONE;
  }
  down(x, y, z, far) {
    const near = this.tile(x, z); let best = null; for (const c of this.wide) if (c.height) { const h = c.height(x, z); if (h <= y && h >= y - far && (best === null || h > best)) best = h; }
    for (const c of near) if (c.raycastDown?.(x, y, z, far, _hit) && (best === null || _hit.point.y > best)) best = _hit.point.y; return best;
  }
  forget(p, r = 4) { if (!p) { this.cells.clear(); return; } for (let x = snap(p.x - r); x <= snap(p.x + r); x++) for (let z = snap(p.z - r); z <= snap(p.z + r); z++) this.cells.delete(key(x, z)); }
  // is there something solid beside the body (the ground itself, and what one stands on, not counted)
  touches(y, x, z, r) { _p.set(x, y + BODY.mid, z); for (const c of this.tile(x, z)) if (c.contact(_p, r, _n) > 1e-5 && _n.y < 0.75) return true; return false; }
  // the floor under (or up to STEP.over above) height y in a cell: {x, y, z, k (cost of a metre)} or null
  at(ix, iz, y) {
    const K = key(ix, iz), o = y + STEP.over; let L = this.cells.get(K); if (!L) this.cells.set(K, (L = []));
    for (const n of L) if (n.floor <= o && o <= n.top) return n.k ? n : null;
    const x = ix * CELL, z = iz * CELL, g = this.down(x, o, z, STEP.look), floor = g ?? o - STEP.look;
    const same = g !== null && L.find((n) => n.k !== undefined && Math.abs(n.floor - floor) < 0.02); if (same) { same.top = Math.max(same.top, o); return same.k ? same : null; }
    const n = { ix, iz, x, y: floor, z, floor, top: o, k: 0 }; L.push(n);
    if (g === null || floor < this.sea - WADE || this.touches(floor, x, z, BODY.r)) return null;
    n.k = (this.trodden.has(K) ? COST.path : 1) * (this.touches(floor, x, z, BODY.wide) ? COST.tight : 1) * (floor < this.sea ? COST.wet : 1); return n;
  }
  // the nearest place to stand round a point
  near(p, r = 2.4) {
    let best = null, d = Infinity; const X = snap(p.x), Z = snap(p.z), n = Math.ceil(r / CELL);
    for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) { const e = Math.hypot((X + i) * CELL - p.x, (Z + j) * CELL - p.z); if (e > r || e >= d) continue; const c = this.at(X + i, Z + j, p.y); if (c && Math.abs(c.y - p.y) < 1.4) { best = c; d = e; } }
    return best;
  }
}

export class Field {
  constructor(ground, { p, reach = 2.6 }) {
    this.G = ground; this.p = p.clone(); this.reach = reach; this.seen = new Map(); this.heap = []; this.edge = 0; this.size = 0;
    this.seed(-1);
  }
  // the thing itself is mostly solid: the way ends beside it; where it is shut in (four walls to break), beside those
  seed(inner) {
    const { p, reach, G: ground } = this, n = Math.ceil(reach / CELL), X = snap(p.x), Z = snap(p.z);
    for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) {
      const e = Math.hypot((X + i) * CELL - p.x, (Z + j) * CELL - p.z); if (e > reach || e <= inner) continue;
      const c = ground.at(X + i, Z + j, p.y); if (c && Math.abs(c.y - p.y) < 1.6 && !this.seen.has(c)) this.push({ c, d: e, len: e, to: null });
    }
  }
  get done() { return !this.heap.length; }
  push(n) {
    const old = this.seen.get(n.c); if (old && old.d <= n.d) return; this.seen.set(n.c, n);
    const H = this.heap; let i = H.push(n) - 1; while (i) { const u = (i - 1) >> 1; if (H[u].d <= n.d) break; H[i] = H[u]; i = u; } H[i] = n;
  }
  pop() {
    const H = this.heap, top = H[0], n = H.pop(); if (!H.length) return top; let i = 0;
    for (;;) { let k = i * 2 + 1; if (k >= H.length) break; if (k + 1 < H.length && H[k + 1].d < H[k].d) k++; if (H[k].d >= n.d) break; H[i] = H[k]; i = k; } H[i] = n; return top;
  }
  grow(count = 200) {
    while (count-- > 0 && this.heap.length) {
      const n = this.pop(); if (n.set || this.seen.get(n.c) !== n) { count++; continue; } n.set = true; this.edge = n.d; this.size++; const a = n.c;
      const open = DIRS.map(([dx, dz], i) => { if (i > 3) return null; const b = this.G.at(a.ix + dx, a.iz + dz, a.y); return b && a.y - b.y <= STEP.up && b.y - a.y <= STEP.down ? b : null; });      // one walks from b to a
      DIRS.forEach(([dx, dz], i) => {
        let b = open[i];
        if (i > 3) { if (!open[dx > 0 ? 0 : 1] || !open[dz > 0 ? 2 : 3]) return; b = this.G.at(a.ix + dx, a.iz + dz, a.y); if (!b || a.y - b.y > STEP.up || b.y - a.y > STEP.down) return; }
        if (!b) return; const m = i > 3 ? CELL * 1.414 : CELL, steep = 1 + 1.2 * Math.abs(a.y - b.y);
        this.push({ c: b, d: n.d + m * steep * (a.k + b.k) / 2, len: n.len + m, to: n });
      });
    }
    return this.done;
  }
  node(p) { const c = this.G.near(p); let n = c && this.seen.get(c); if (n?.set) return n; if (!c) return null; for (const [dx, dz] of DIRS) { const b = this.G.at(c.ix + dx, c.iz + dz, c.y); n = b && this.seen.get(b); if (n?.set) return n; } return null; }
  ready(p) { if (this.node(p)) return true; if (!this.done) return false; if (this.reach >= FAR) return true; const r = this.reach; this.reach += 2; this.seed(r); return false; }
  from(p, far = Infinity) {
    let n = this.node(p); if (!n) return null; const dist = n.len, path = [new THREE.Vector3(p.x, p.y, p.z)];
    for (n = n.to ?? n; n && path.length * CELL < far; n = n.to) path.push(new THREE.Vector3(n.c.x, n.c.y, n.c.z));
    return { dist, path };
  }
}
// corners taken softly: each point the mean of its neighbours (the ends stay)
export const soften = (P, times = 2) => { for (; times > 0; times--) P = P.map((p, i) => (i && i < P.length - 1 ? new THREE.Vector3().addVectors(P[i - 1], P[i + 1]).multiplyScalar(0.25).addScaledVector(p, 0.5) : p)); return P; };
