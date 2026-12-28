// Island terrain from a description: land(spec) -> the height function (shared by the mesh, the physics heightfield and everything
// placed on it), zones and the painted ground mesh. The islands: world/levels/. The constants below are the first island's.
//   spec: {shore (m, mean radius), wobble: [[amp, freq, phase]], berth (true: shifted so its beach is where the ship lies),
//     paths: [polylines], sites: [{id, x, z, r, h, bare (trodden)}] levelled ground, open: [x, z, r] a flat clearing,
//     gorges: [{line: [[x, z], ..], half (m), floor (height)}] cut through everything, ramps: [{from: [x, z] (its top), to: [x, z], floor, half}] a way down into one, bluff(x, z) -> 0..1: the shore there is a
//     steep edge instead of a beach, lift: m the land behind the beach stands higher (sites too), hills: x the wooded rises, biome: what grows and what the ground is made of (biomes.js), size, cells (the mesh)}
//   land: {spec, center, SEA, groundHeight, pathDistance, shoreRadius, inland, surfaceAt, terrainMesh, site(id)}
import * as THREE from 'three';
import { groundMaterial } from './ground.js';
import { BIOMES } from './biomes.js';

export const SEA = -1.2;
export const SHORE = 40;                         // mean radius where the land starts falling to the sea

// footpaths, as polylines: beach -> camp -> clearing -> temple, and a branch to the masonry yard
export const PATHS = [
  [[-19, -31], [-15, -22], [-12.5, -14], [-8, -6], [0, 0], [1.2, 6], [-0.6, 11], [0, 16.5]],
  [[0, 0], [6, 0.3], [7.9, -2.4], [10.5, -5.0], [13.1, -6.3]],
  [[13.1, -6.3], [16.1, -7.4], [21, -13], [26, -24]],
];
export const TEMPLE = { x: 0, z: 23.5, r: 9.5, h: 0.55 };
export const CAMP = { x: -14, z: -11, r: 8.0, h: 0.15 };
export const YARD = { x: 13.5, z: -4.5, r: 6.0, h: 0.1 };

const hypot = (a, b) => Math.sqrt(a * a + b * b);           // Math.hypot takes several times as long, and this runs a million times
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const roll = (i, j) => { const s = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return s - Math.floor(s); };
const HN = 512, rolled = new Float64Array(HN * HN).fill(NaN);            // remembered: a ground asks for the same few thousand corners a million times
const hash = (i, j) => { const a = i + HN / 2, b = j + HN / 2; if (!(a >= 0 && b >= 0 && a < HN && b < HN)) return roll(i, j); const k = b * HN + a, h = rolled[k]; return h === h ? h : (rolled[k] = roll(i, j)); };
export function noise(x, z) {
  const i = Math.floor(x), j = Math.floor(z), u = smooth(0, 1, x - i), v = smooth(0, 1, z - j);
  return (hash(i, j) * (1 - u) + hash(i + 1, j) * u) * (1 - v) + (hash(i, j + 1) * (1 - u) + hash(i + 1, j + 1) * u) * v;
}

const lineDistance = (P, x, z) => {
  let best = Infinity;
  for (let i = 1; i < P.length; i++) {
    const [ax, az] = P[i - 1], [bx, bz] = P[i], dx = bx - ax, dz = bz - az;
    const t = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
    const ex = x - ax - dx * t, ez = z - az - dz * t, d = ex * ex + ez * ez; if (d < best) best = d;
  }
  return Math.sqrt(best);
};

// where every ship lies, seen from the first island's middle: the way ashore is the same on all of them
export const BERTH = { angle: -29 * Math.PI / 180 };

export function land(spec) {
  const { shore, wobble, paths, sites, gorges = [], ramps = [], hills = 1, lift = 0, bluff = null } = spec;
  const wave = (a) => wobble.reduce((s, [k, f, p]) => s + k * Math.sin(a * f + p), shore);
  let [cx, cz] = spec.center ?? [0, 0];
  if (spec.berth) { const a = BERTH.angle, d = FIRST.wobble.reduce((s, [k, f, p]) => s + k * Math.sin(a * f + p), FIRST.shore) - wave(a); cx = Math.cos(a) * d; cz = Math.sin(a) * d; }
  const [ox, oz, or] = spec.open ?? [cx, cz, 9], biome = BIOMES[spec.biome ?? 'island'];

  const pathDistance = (x, z) => { let best = Infinity; for (const P of paths) best = Math.min(best, lineDistance(P, x, z)); return best; };
  const shoreRadius = (x, z) => wave(Math.atan2(z - cz, x - cx));
  // how far inside the beach a point is, metres (negative: on the beach or in the sea)
  const inland = (x, z) => shoreRadius(x, z) - 7 - hypot(x - cx, z - cz);
  const cut = (x, z) => { let w = 0, floor = 0; for (const g of gorges) { const k = smooth(g.half + 0.55, g.half - 0.35, lineDistance(g.line, x, z) + 0.5 * (noise(x * 0.5, z * 0.5) - 0.5)); if (k > w) { w = k; floor = g.floor; } } return [w, floor]; };

  function exactHeight(x, z) {
    const r = hypot(x - cx, z - cz), rim = shoreRadius(x, z), open = hypot(x - ox, z - oz);
    let h = 0.9 * (noise(x * 0.075 + 9, z * 0.075 + 4) - 0.42) + 0.22 * (noise(x * 0.31, z * 0.31) - 0.5);
    h += 1.5 * hills * smooth(shore * 0.5, shore * 0.775, r) * noise(x * 0.10 + 40, z * 0.10) * smooth(0, 8, rim - r);   // wooded rises near the rim
    h *= smooth(or / 3, or, open) * 0.95 + 0.05;                                                // the clearing is flat
    h -= 0.10 * smooth(1.6, 0.4, pathDistance(x, z)) * smooth(2, 5, open);                      // trodden paths
    for (const s of sites) {                                                                    // levelled sites
      const w = smooth(s.r + 4, s.r - 1, hypot(x - s.x, z - s.z));
      if (w > 0) h = h * (1 - w) + (s.h + 0.04 * (noise(x * 0.8, z * 0.8) - 0.5)) * w;
    }
    if (lift) h += lift * Math.max(smooth(0, 15, rim - 7 - r), bluff ? bluff(x, z) : 0);
    const out = r - (rim - 7), b = bluff && out > -8 ? bluff(x, z) : 0;                         // beach, then sea bed
    const beach = h * (1 - smooth(0, 6, out)) - Math.max(0, out) * 0.135 - Math.max(0, out - 14) * 0.25;
    if (b > 0) {                                                                                // or an edge that can't be climbed
      const top = h + 1.6 * smooth(-8, 0, out), edge = top + (-3.4 - top) * smooth(1.2, 3.4, out + 1.2 * (noise(x * 0.4, z * 0.4) - 0.5));
      h = beach * (1 - b) + Math.min(edge, out > 3.4 ? beach - 2 : edge) * b;
    } else h = beach;
    const [w, floor] = gorges.length ? cut(x, z) : [0, 0];
    if (w > 0) h = Math.min(h, h * (1 - w) + floor * w);
    for (const R of ramps) {
      const [ax, az] = R.from, dx = R.to[0] - ax, dz = R.to[1] - az, t = ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz); if (t < 0 || t > 1.12) continue;
      const u = Math.min(1, t), k = smooth(R.half + 0.7, R.half - 0.2, hypot(x - ax - dx * u, z - az - dz * u)); if (k > 0) h = h * (1 - k) + (h * (1 - smooth(0, 0.12, u)) + (R.top + (R.floor - R.top) * u) * smooth(0, 0.12, u)) * k;
    }
    return h;
  }
  // the same, from a grid filled as it is asked for (the physics asks about a thousand times a step), straight between its points
  const CELL = 0.25, NG = 800, grid = new Float32Array((NG + 1) ** 2).fill(NaN), g0 = -NG * CELL / 2;
  const knot = (i, j) => { const k = j * (NG + 1) + i, h = grid[k]; return h === h ? h : (grid[k] = exactHeight(cx + g0 + i * CELL, cz + g0 + j * CELL)); };
  function groundHeight(x, z) {
    const u = (x - cx - g0) / CELL, v = (z - cz - g0) / CELL; if (!(u >= 0 && v >= 0 && u < NG && v < NG)) return exactHeight(x, z);
    const i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j;
    return (knot(i, j) * (1 - a) + knot(i + 1, j) * a) * (1 - b) + (knot(i, j + 1) * (1 - a) + knot(i + 1, j + 1) * a) * b;
  }

  // what the ground is made of here: weights of ground.js LAYERS in W, how steep it is, and a slow change of tone over metres in `tone`
  const W = new Float32Array(6), tone = new THREE.Color(), LIT = new THREE.Color(1.10, 1.06, 0.96), DIM = new THREE.Color(0.66, 0.72, 0.76), WET = new THREE.Color(0.62, 0.62, 0.62), over = (i, k) => { for (let j = 0; j < 6; j++) W[j] *= 1 - k; W[i] += k; };
  const fallen = biome.litter ?? 0.25;                                                          // how much of the forest floor is litter
  function groundAt(x, z) {
    const n = noise(x * 0.35 + 3, z * 0.35 + 8), n2 = noise(x * 1.1, z * 1.1), d = inland(x, z), y = groundHeight(x, z);
    W.fill(0); W[0] = 1;
    over(2, 0.9 * smooth(0.80 - fallen, 1.05 - fallen, noise(x * 0.22 + 60, z * 0.22) + 0.25 * (n2 - 0.5)));
    over(1, 0.8 * smooth(0.72, 0.9, n2));
    over(1, smooth(1.55, 0.7, pathDistance(x, z) + 0.7 * (n2 - 0.5)));
    for (const s of sites) if (s.bare) over(1, 0.9 * smooth(s.r - 0.5, s.r - 3, hypot(x - s.x, z - s.z) + 2.5 * (n - 0.5)));
    over(3, smooth(1.5, -1.5, d + 3 * (n - 0.5)) * (bluff ? 1 - bluff(x, z) : 1));
    const e = 0.6, steep = hypot(groundHeight(x + e, z) - groundHeight(x - e, z), groundHeight(x, z + e) - groundHeight(x, z - e)) / (2 * e);
    over(4, smooth(0.62, 1.1, steep));                                                          // bare rock where it is steep
    over(5, smooth(SEA + 0.05, SEA - 0.5, y));
    tone.copy(LIT).lerp(DIM, smooth(0.25, 0.8, noise(x * 0.09 + 21, z * 0.09 + 77) * 0.6 + n * 0.4)).lerp(WET, 0.75 * smooth(SEA + 0.6, SEA + 0.15, y));
    return steep;
  }

  // what a foot lands on (content/audio.js GROUNDS), after the painted colours
  function surfaceAt(x, z) {
    const n = noise(x * 0.35 + 3, z * 0.35 + 8), n2 = noise(x * 1.1, z * 1.1);
    if (inland(x, z) + 3 * (n - 0.5) < 0) return 'sand';
    if (pathDistance(x, z) + 0.7 * (n2 - 0.5) < 1.1 || sites.some((s) => s.bare && hypot(x - s.x, z - s.z) + 2.5 * (n - 0.5) < s.r - 1.7) || n2 > 0.83) return 'dirt';
    return noise(x * 0.22 + 60, z * 0.22) > 0.6 ? 'leaves' : 'grass';
  }

  function terrainMesh(size = spec.size ?? 128, cells = spec.cells ?? 256) {
    const g = new THREE.PlaneGeometry(size, size, cells, cells).rotateX(-Math.PI / 2).translate(cx, 0, cz);
    const p = g.attributes.position, col = new Float32Array(p.count * 3), ga = new Float32Array(p.count * 4), gb = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), z = p.getZ(i), steep = groundAt(x, z);
      p.setY(i, groundHeight(x, z));
      tone.toArray(col, i * 3); ga.set(W.subarray(0, 4), i * 4); gb.set([W[4], W[5], steep > 0.6 ? 1 : 0], i * 3);
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3)).setAttribute('_ga', new THREE.BufferAttribute(ga, 4)).setAttribute('_gb', new THREE.BufferAttribute(gb, 3)).deleteAttribute('uv');
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, groundMaterial(biome.ground));
    m.receiveShadow = true;
    m.name = 'terrain';
    return m;
  }
  return { spec, center: [cx, cz], SEA, groundHeight, exactHeight, pathDistance, shoreRadius, inland, surfaceAt, terrainMesh, site: (id) => sites.find((s) => s.id === id) };
}

// --- the first island
const FIRST = { shore: SHORE, wobble: [[3.2, 3, 0.6], [1.8, 5, 2.1]], paths: PATHS, sites: [{ id: 'temple', ...TEMPLE }, { id: 'camp', ...CAMP, bare: true }, { id: 'yard', ...YARD }] };
export const first = land(FIRST);
export const { pathDistance, shoreRadius, inland, groundHeight, surfaceAt, terrainMesh } = first;
