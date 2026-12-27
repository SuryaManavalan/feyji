import * as THREE from 'three';

// Collider contract (all static shapes): contact(p, r, out) -> penetration depth of sphere (p, r), writing the
// push-out normal to out; raycast(o, d, maxDist, hit) and raycastDown(x, y, z, maxDist, hit) -> bool.

export class CylinderCollider {
  // upright cylinder: centre, radius, half height (tree trunks, columns, jars)
  constructor(center, radius, halfHeight) {
    this.center = center.clone(); this.radius = radius; this.half = halfHeight;
    this.bound = Math.hypot(radius, halfHeight) + 0.01;
  }
  contact(p, r, out) {
    const x = p.x - this.center.x, y = p.y - this.center.y, z = p.z - this.center.z;
    const l = Math.hypot(x, z), dr = l - this.radius, dy = Math.abs(y) - this.half;
    const ux = l > 1e-6 ? x / l : 1, uz = l > 1e-6 ? z / l : 0, sy = Math.sign(y) || 1;
    if (dr <= 0 && dy <= 0) {                          // centre inside: nearest face
      if (dr > dy) { out.set(ux, 0, uz); return r - dr; }
      out.set(0, sy, 0); return r - dy;
    }
    const a = Math.max(dr, 0), b = Math.max(dy, 0), d = Math.hypot(a, b);
    out.set(ux * a / d, sy * b / d, uz * a / d);
    return r - d;
  }
  raycast(o, d, maxDist, hit) {
    const x = o.x - this.center.x, y = o.y - this.center.y, z = o.z - this.center.z;
    let t0 = 0, t1 = maxDist, nx = 0, ny = 0, nz = 0;
    const a = d.x * d.x + d.z * d.z, b = x * d.x + z * d.z, c = x * x + z * z - this.radius ** 2;
    if (a < 1e-12) { if (c > 0) return false; } else {
      const q = b * b - a * c;
      if (q < 0) return false;
      const s = Math.sqrt(q), ta = (-b - s) / a;
      if (ta > t0) { t0 = ta; nx = (x + d.x * ta) / this.radius; nz = (z + d.z * ta) / this.radius; }
      t1 = Math.min(t1, (-b + s) / a);
    }
    if (Math.abs(d.y) < 1e-12) { if (Math.abs(y) > this.half) return false; } else {
      const ta = (-Math.sign(d.y) * this.half - y) / d.y, tb = (Math.sign(d.y) * this.half - y) / d.y;
      if (ta > t0) { t0 = ta; nx = nz = 0; ny = -Math.sign(d.y); }
      t1 = Math.min(t1, tb);
    }
    if (t0 > t1 || (!nx && !ny && !nz)) return false;   // missed, or started inside
    hit.distance = t0; hit.point.copy(o).addScaledVector(d, t0); hit.normal.set(nx, ny, nz);
    return true;
  }
  raycastDown(x, y, z, maxDist, hit) {
    if (Math.hypot(x - this.center.x, z - this.center.z) > this.radius) return false;
    const top = this.center.y + this.half;
    if (y < top - 0.5 || y - top > maxDist) return false;
    hit.distance = y - top; hit.point.set(x, top, z); hit.normal.set(0, 1, 0);
    return true;
  }
}
