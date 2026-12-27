import * as THREE from 'three';

// Collider contract (all static shapes): contact(p, r, out) -> penetration depth of sphere (p, r), writing the
// push-out normal to out; raycast(o, d, maxDist, hit) and raycastDown(x, y, z, maxDist, hit) -> bool.
const _v = new THREE.Vector3(), _w = new THREE.Vector3(), _n = new THREE.Vector3();

const CELL = 0.25;

export class HeightfieldCollider {
  // height(x, z) -> y. Normal by central differences.
  constructor(height, { eps = 0.05 } = {}) { this.height = height; this.eps = eps; this.grid = new Map(); }
  normalAt(x, z, out) {
    const e = this.eps, h = this.height;
    return out.set(h(x - e, z) - h(x + e, z), 2 * e, h(x, z - e) - h(x, z + e)).normalize();
  }
  // height and slope from a cached 25 cm grid, filled in as it is asked for: near enough for rubble, which asks a lot
  _corner(i, j) {
    const k = i * 65536 + j;
    let y = this.grid.get(k);
    if (y === undefined) this.grid.set(k, y = this.height(i * CELL, j * CELL));
    return y;
  }
  contactBody(p, r, out) {
    const u = p.x / CELL, v = p.z / CELL, i = Math.floor(u), j = Math.floor(v), f = u - i, g = v - j;
    const a = this._corner(i, j), b = this._corner(i + 1, j), c = this._corner(i, j + 1), d = this._corner(i + 1, j + 1);
    const y = (a * (1 - f) + b * f) * (1 - g) + (c * (1 - f) + d * f) * g;
    if (p.y - y > r * 4) return -1;
    out.set(((a - b) * (1 - g) + (c - d) * g) / CELL, 1, ((a - c) * (1 - f) + (b - d) * f) / CELL).normalize();
    return r - (p.y - y) * out.y;
  }
  contact(p, r, out) {
    const y = this.height(p.x, p.z);
    if (p.y - y > r * 4 + 0.1) return -1;            // well clear: no need for the normal
    this.normalAt(p.x, p.z, out);
    // walkable terrain pushes straight up (no sideways creep on slopes); steep terrain along its normal
    if (out.y >= 0.6) { out.set(0, 1, 0); return r - (p.y - y); }
    return r - (p.y - y) * out.y;
  }
  raycast(o, d, maxDist, hit) {
    const step = 0.25;
    let prev = 0, prevAbove = o.y - this.height(o.x, o.z) > 0;
    if (!prevAbove) return false;
    for (let t = step; t <= maxDist + step; t += step) {
      const tt = Math.min(t, maxDist);
      const y = o.y + d.y * tt, above = y - this.height(o.x + d.x * tt, o.z + d.z * tt) > 0;
      if (!above) {
        let a = prev, b = tt;
        for (let i = 0; i < 12; i++) {
          const m = (a + b) / 2;
          if (o.y + d.y * m - this.height(o.x + d.x * m, o.z + d.z * m) > 0) a = m; else b = m;
        }
        hit.distance = a; hit.point.copy(o).addScaledVector(d, a); this.normalAt(hit.point.x, hit.point.z, hit.normal);
        return true;
      }
      prev = tt;
      if (tt >= maxDist) break;
    }
    return false;
  }
  raycastDown(x, y, z, maxDist, hit) {
    const g = this.height(x, z);
    if (y - g > maxDist || y < g - 0.5) return false;
    hit.distance = y - g; hit.point.set(x, g, z); this.normalAt(x, z, hit.normal);
    return true;
  }
}
