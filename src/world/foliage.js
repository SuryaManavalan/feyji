// Foliage as soft cover: leafy scenery (bushes, ferns, reeds, bamboo) becomes ellipsoid volumes that dim a line
// of sight instead of blocking it. A volume of opacity o lets through (1 - o) of a line across its middle; any
// chord of length L lets through exp(-sigma L), sigma = -ln(1 - o) / its mean diameter. Lines through several
// volumes multiply. Walk-through plants have no colliders, so this is the only way they hide anything.
//   transmittance(a, b)  0 (fully hidden) .. 1 (clear), foliage only (solid things are the physics' job)
//   densityAt(p)         sigma summed over the volumes containing p (standing inside a bush)
// Built from the level's scenery with a per-model table (content/foliage.js); destroyed placements drop out.
import * as THREE from 'three';

const CELL = 4;
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _d = new THREE.Vector3();

export class Foliage {
  // volumes: [{ m (Matrix4: unit sphere -> world ellipsoid), sigma, centre (Vector3), reach (m), thing? }]
  constructor(volumes = []) {
    this.grid = new Map();
    this.volumes = [];
    for (const v of volumes) this.add(v);
  }
  add(v) {
    v.inv = v.m.clone().invert();
    this.volumes.push(v);
    const r = v.reach, x0 = Math.floor((v.centre.x - r) / CELL), x1 = Math.floor((v.centre.x + r) / CELL);
    const z0 = Math.floor((v.centre.z - r) / CELL), z1 = Math.floor((v.centre.z + r) / CELL);
    for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) {
      const k = `${x},${z}`;
      if (!this.grid.has(k)) this.grid.set(k, []);
      this.grid.get(k).push(v);
    }
    return v;
  }
  // a volume from a centre, radii (x, y, z, m), yaw (deg) and opacity across its middle
  static ellipsoid(centre, radii, opacity, yaw = 0, thing = null) {
    const m = new THREE.Matrix4().compose(centre, new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), THREE.MathUtils.degToRad(yaw)),
      new THREE.Vector3(...radii));
    const mean = (radii[0] + radii[1] + radii[2]) * 2 / 3;
    return { m, sigma: -Math.log(Math.max(1e-3, 1 - opacity)) / mean, centre: centre.clone(), reach: Math.max(...radii), thing };
  }
  near(a, b) {
    const out = new Set(), len = a.distanceTo(b), n = Math.max(1, Math.ceil(len / (CELL / 2)));
    for (let i = 0; i <= n; i++) {
      const t = i / n, x = Math.floor((a.x + (b.x - a.x) * t) / CELL), z = Math.floor((a.z + (b.z - a.z) * t) / CELL);
      for (const v of this.grid.get(`${x},${z}`) ?? []) out.add(v);
    }
    return out;
  }
  transmittance(a, b) {
    let tau = 0;
    const len = a.distanceTo(b);
    if (len < 1e-4) return 1;
    for (const v of this.near(a, b)) {
      if (v.thing?.gone) continue;
      // in the volume's unit-sphere space the chord is where |a' + t (b' - a')| <= 1
      _a.copy(a).applyMatrix4(v.inv); _b.copy(b).applyMatrix4(v.inv); _d.subVectors(_b, _a);
      const A = _d.dot(_d), B = 2 * _a.dot(_d), C = _a.dot(_a) - 1, disc = B * B - 4 * A * C;
      if (disc <= 0) continue;
      const s = Math.sqrt(disc), t0 = Math.max(0, (-B - s) / (2 * A)), t1 = Math.min(1, (-B + s) / (2 * A));
      if (t1 > t0) tau += v.sigma * (t1 - t0) * len;
    }
    return Math.exp(-tau);
  }
  densityAt(p) {
    let s = 0;
    for (const v of this.grid.get(`${Math.floor(p.x / CELL)},${Math.floor(p.z / CELL)}`) ?? []) {
      if (!v.thing?.gone && _a.copy(p).applyMatrix4(v.inv).lengthSq() <= 1) s += v.sigma;
    }
    return s;
  }
  // nearby volumes (hiding spots): within r of p
  around(p, r) {
    const out = new Set();
    for (let x = Math.floor((p.x - r) / CELL); x <= Math.floor((p.x + r) / CELL); x++)
      for (let z = Math.floor((p.z - r) / CELL); z <= Math.floor((p.z + r) / CELL); z++)
        for (const v of this.grid.get(`${x},${z}`) ?? []) if (!v.thing?.gone && Math.hypot(v.centre.x - p.x, v.centre.z - p.z) <= r) out.add(v);
    return [...out];
  }

  // from scenery placements (world/Scenery.js) and a table { 'kit/model': { opacity, shrink?, from?, to? } }:
  // the model's bounds (from..to: the leafy height band, fractions of its height), shrunk a little (bounds reach
  // the sparse leaf tips), as an ellipsoid at each placement
  static fromScenery(scenery, table) {
    const f = new Foliage();
    for (const it of scenery.placements()) {
      const spec = table[it.id];
      if (!spec || !it.model.min) continue;
      const [a, b] = [it.model.min, it.model.max], k = spec.shrink ?? 0.8;
      const y0 = Math.max(0, a[1]), h = b[1] - y0, lo = y0 + h * (spec.from ?? 0), hi = y0 + h * (spec.to ?? 1);
      const c = new THREE.Vector3((a[0] + b[0]) / 2, (lo + hi) / 2, (a[2] + b[2]) / 2);
      const r = [(b[0] - a[0]) / 2 * k, (hi - lo) / 2 * Math.max(k, 0.9), (b[2] - a[2]) / 2 * k];
      const m = new THREE.Matrix4().compose(it.p, it.q, new THREE.Vector3(it.scale, it.scale, it.scale))
        .multiply(new THREE.Matrix4().compose(c, new THREE.Quaternion(), new THREE.Vector3(...r)));
      const mean = (r[0] + r[1] + r[2]) * 2 / 3 * it.scale;
      f.add({ m, sigma: -Math.log(Math.max(1e-3, 1 - spec.opacity)) / mean, centre: new THREE.Vector3().setFromMatrixPosition(m),
        reach: Math.max(...r) * it.scale, thing: it, id: it.id });
    }
    return f;
  }
}
