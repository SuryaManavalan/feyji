import * as THREE from 'three';

// Collider contract (all static shapes): contact(p, r, out) -> penetration depth of sphere (p, r), writing the
// push-out normal to out; raycast(o, d, maxDist, hit) and raycastDown(x, y, z, maxDist, hit) -> bool.
const _v = new THREE.Vector3(), _w = new THREE.Vector3(), _n = new THREE.Vector3();

export class SphereCollider {
  constructor(center, radius) { this.center = center.clone(); this.radius = radius; this.bound = radius + 0.01; }
  contact(p, r, out) {
    out.subVectors(p, this.center);
    const d = out.length();
    if (d < 1e-6) { out.set(0, 1, 0); return r + this.radius; }
    out.divideScalar(d);
    return r + this.radius - d;
  }
  raycast(o, d, maxDist, hit) {
    const oc = _v.subVectors(o, this.center), b = oc.dot(d), c = oc.lengthSq() - this.radius ** 2;
    const disc = b * b - c;
    if (disc < 0) return false;
    const t = -b - Math.sqrt(disc);
    if (t < 0 || t > maxDist) return false;
    hit.distance = t; hit.point.copy(o).addScaledVector(d, t); hit.normal.subVectors(hit.point, this.center).normalize();
    return true;
  }
  raycastDown(x, y, z, maxDist, hit) {
    const dx = x - this.center.x, dz = z - this.center.z, q = this.radius ** 2 - dx * dx - dz * dz;
    if (q < 0) return false;
    const top = this.center.y + Math.sqrt(q);
    if (y < top - 0.5 || y - top > maxDist) return false;
    hit.distance = y - top; hit.point.set(x, top, z);
    hit.normal.subVectors(hit.point, this.center).normalize();
    return true;
  }
}
