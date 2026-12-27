import * as THREE from 'three';

// Collider contract (all static shapes): contact(p, r, out) -> penetration depth of sphere (p, r), writing the
// push-out normal to out; raycast(o, d, maxDist, hit) and raycastDown(x, y, z, maxDist, hit) -> bool.
const _v = new THREE.Vector3(), _w = new THREE.Vector3(), _n = new THREE.Vector3();
const _o = new THREE.Vector3(), _down = new THREE.Vector3(0, -1, 0);

export class BoxCollider {
  // oriented box: centre, half extents, rotation (quaternion)
  constructor(center, half, quaternion = new THREE.Quaternion()) {
    this.center = center.clone(); this.half = half.clone(); this.q = quaternion.clone();
    this.qi = this.q.clone().invert();
    this.bound = this.half.length() + 0.01;   // broadphase radius
  }
  _local(p, out) { return out.subVectors(p, this.center).applyQuaternion(this.qi); }
  contact(p, r, out) {
    const l = this._local(p, _w);
    const h = this.half;
    const c = _v.set(THREE.MathUtils.clamp(l.x, -h.x, h.x), THREE.MathUtils.clamp(l.y, -h.y, h.y),
      THREE.MathUtils.clamp(l.z, -h.z, h.z));
    out.subVectors(l, c);
    let d = out.length();
    if (d > 1e-6) { out.divideScalar(d).applyQuaternion(this.q); return r - d; }
    // centre inside: push out through the nearest face
    const fx = h.x - Math.abs(l.x), fy = h.y - Math.abs(l.y), fz = h.z - Math.abs(l.z);
    if (fx < fy && fx < fz) { out.set(Math.sign(l.x) || 1, 0, 0); d = fx; }
    else if (fy < fz) { out.set(0, Math.sign(l.y) || 1, 0); d = fy; }
    else { out.set(0, 0, Math.sign(l.z) || 1); d = fz; }
    out.applyQuaternion(this.q);
    return r + d;
  }
  raycast(o, d, maxDist, hit) {
    // slab test in box space
    const lo = this._local(o, _w), ld = _n.copy(d).applyQuaternion(this.qi);
    let t0 = 0, t1 = maxDist, axis = -1, sign = 1;
    for (const [k, i] of [['x', 0], ['y', 1], ['z', 2]]) {
      const h = this.half[k];
      if (Math.abs(ld[k]) < 1e-9) { if (Math.abs(lo[k]) > h) return false; continue; }
      let a = (-h - lo[k]) / ld[k], b = (h - lo[k]) / ld[k], s = -1;
      if (a > b) { [a, b] = [b, a]; s = 1; }
      if (a > t0) { t0 = a; axis = i; sign = s; }
      t1 = Math.min(t1, b);
      if (t0 > t1) return false;
    }
    if (axis < 0) return false;          // started inside
    hit.distance = t0; hit.point.copy(o).addScaledVector(d, t0);
    hit.normal.set(axis === 0 ? sign : 0, axis === 1 ? sign : 0, axis === 2 ? sign : 0).applyQuaternion(this.q);
    return true;
  }
  raycastDown(x, y, z, maxDist, hit) {
    // exact: the slab ray from a little above (a ray starting inside reports nothing). It used to march down in 2 cm
    // steps, reading tops up to 2 cm low; the controller only lands within 2 cm, so on some boxes it never landed
    if (!this.raycast(_o.set(x, y + 0.5, z), _down, maxDist + 0.5, hit)) return false;
    hit.distance -= 0.5;
    return true;
  }
}
