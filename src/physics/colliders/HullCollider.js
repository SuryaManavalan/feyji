import * as THREE from 'three';

// Collider contract (all static shapes): contact(p, r, out) -> penetration depth of sphere (p, r), writing the
// push-out normal to out; raycast(o, d, maxDist, hit) and raycastDown(x, y, z, maxDist, hit) -> bool.
const _o = new THREE.Vector3(), _down = new THREE.Vector3(0, -1, 0);

export class HullCollider {
  // convex solid from planes [{n: Vector3 (unit, outward), h}] around a centre: inside where (p - centre).n < h (rocks)
  constructor(center, planes) {
    this.center = center.clone(); this.planes = planes;
    this.bound = Math.hypot(...[0, 1, 2].map((i) => Math.max(...planes.filter((p) => Math.abs(p.n.getComponent(i)) > 0.5)
      .map((p) => p.h / Math.abs(p.n.getComponent(i)))))) + 0.01;
  }
  contact(p, r, out) {
    let best = -Infinity, n = null;
    const x = p.x - this.center.x, y = p.y - this.center.y, z = p.z - this.center.z;
    for (const q of this.planes) {
      const d = x * q.n.x + y * q.n.y + z * q.n.z - q.h;
      if (d > r) return r - d;
      if (d > best) { best = d; n = q.n; }
    }
    out.copy(n);
    return r - best;
  }
  raycast(o, d, maxDist, hit) {
    let t0 = 0, t1 = maxDist, n = null;
    const x = o.x - this.center.x, y = o.y - this.center.y, z = o.z - this.center.z;
    for (const q of this.planes) {
      const s = d.x * q.n.x + d.y * q.n.y + d.z * q.n.z, e = q.h - (x * q.n.x + y * q.n.y + z * q.n.z);
      if (Math.abs(s) < 1e-9) { if (e < 0) return false; continue; }
      const t = e / s;
      if (s < 0) { if (t > t0) { t0 = t; n = q.n; } } else t1 = Math.min(t1, t);
      if (t0 > t1) return false;
    }
    if (!n) return false;                               // started inside
    hit.distance = t0; hit.point.copy(o).addScaledVector(d, t0); hit.normal.copy(n);
    return true;
  }
  raycastDown(x, y, z, maxDist, hit) {
    if (!this.raycast(_o.set(x, y + 0.5, z), _down, maxDist + 0.5, hit)) return false;
    hit.distance -= 0.5;
    return true;
  }
}
