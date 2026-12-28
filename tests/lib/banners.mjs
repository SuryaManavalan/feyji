// Can the banners of the side goals be seen? From points along an island's paths, 9-45 m away, at eye height: is the line to the cloth free of solid things and leaves.
import * as THREE from 'three';
import { Foliage } from '../../src/world/foliage.js';
import { FOLIAGE } from '../../src/content/foliage.js';
import { spotOf } from '../../src/content/sides.js';

export function watch(L) {
  const { S, physics } = L, leaves = Foliage.fromScenery(S, FOLIAGE), land = L.L.land.spec, eyes = [];
  // crowns of trees that content/foliage.js doesn't list (they matter only from below): a rough ball
  const crowns = S.placements().filter((t) => /^(trees|flora)/.test(t.id) && !FOLIAGE[t.id] && (t.model.max?.[1] ?? 0) * t.scale > 5).map((t) => ({ c: new THREE.Vector3(t.p.x, t.p.y + t.model.max[1] * t.scale * 0.76, t.p.z), r: t.model.max[1] * t.scale * 0.24 }));
  for (const P of land.paths ?? []) for (let i = 1; i < P.length; i++) { const [a, b] = [P[i - 1], P[i]], n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 2); for (let k = 0; k < n; k++) { const x = a[0] + (b[0] - a[0]) * k / n, z = a[1] + (b[1] - a[1]) * k / n; eyes.push(new THREE.Vector3(x, S.ground(x, z) + 1.9, z)); } }
  const line = new THREE.Line3(), q = new THREE.Vector3();
  return (spec, [x, z] = spotOf(spec, 'flag')) => {
    const y = S.ground(x, z); let near = 0, seen = 0, far = 0;
    for (const e of eyes) {
      const d = Math.hypot(e.x - x, e.z - z); if (d < 9 || d > 45) continue; near++;
      const ok = [3.0, 4.2, 5.2].some((h) => { const to = new THREE.Vector3(x, y + h, z), dir = to.clone().sub(e), len = dir.length(); line.set(e, to);
        return !physics.raycast(e, dir.normalize(), len - 0.4) && leaves.transmittance(e, to) > 0.45 && !crowns.some((c) => line.closestPointToPoint(c.c, true, q).distanceTo(c.c) < c.r); });
      if (ok) { seen++; far = Math.max(far, d); }
    }
    return { near, seen, far };
  };
}
