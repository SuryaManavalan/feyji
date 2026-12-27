// Island terrain: height function (shared by the mesh, the physics heightfield and everything placed on it), zones
// (footpaths, camp ground, temple terrace) and the painted ground mesh.
import * as THREE from 'three';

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

const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const hash = (i, j) => { const s = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return s - Math.floor(s); };
export function noise(x, z) {
  const i = Math.floor(x), j = Math.floor(z), u = smooth(0, 1, x - i), v = smooth(0, 1, z - j);
  return (hash(i, j) * (1 - u) + hash(i + 1, j) * u) * (1 - v) + (hash(i, j + 1) * (1 - u) + hash(i + 1, j + 1) * u) * v;
}

export function pathDistance(x, z) {
  let best = Infinity;
  for (const P of PATHS) for (let i = 1; i < P.length; i++) {
    const [ax, az] = P[i - 1], [bx, bz] = P[i], dx = bx - ax, dz = bz - az;
    const t = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
    best = Math.min(best, Math.hypot(x - ax - dx * t, z - az - dz * t));
  }
  return best;
}

export function shoreRadius(x, z) {
  const a = Math.atan2(z, x);
  return SHORE + 3.2 * Math.sin(a * 3 + 0.6) + 1.8 * Math.sin(a * 5 + 2.1);
}

// how far inside the beach a point is, metres (negative: on the beach or in the sea)
export const inland = (x, z) => shoreRadius(x, z) - 7 - Math.hypot(x, z);

export function groundHeight(x, z) {
  const r = Math.hypot(x, z), shore = shoreRadius(x, z);
  let h = 0.9 * (noise(x * 0.075 + 9, z * 0.075 + 4) - 0.42) + 0.22 * (noise(x * 0.31, z * 0.31) - 0.5);
  h += 1.5 * smooth(20, 31, r) * noise(x * 0.10 + 40, z * 0.10) * smooth(0, 8, shore - r);     // wooded rises near the rim
  h *= smooth(3, 9, r) * 0.95 + 0.05;                                                           // the clearing is flat
  h -= 0.10 * smooth(1.6, 0.4, pathDistance(x, z)) * smooth(2, 5, r);                           // trodden paths
  for (const s of [TEMPLE, CAMP, YARD]) {                                                       // levelled sites
    const w = smooth(s.r + 4, s.r - 1, Math.hypot(x - s.x, z - s.z));
    h = h * (1 - w) + (s.h + 0.04 * (noise(x * 0.8, z * 0.8) - 0.5)) * w;
  }
  const out = r - (shore - 7);                                                                  // beach, then sea bed
  return h * (1 - smooth(0, 6, out)) - Math.max(0, out) * 0.135 - Math.max(0, out - 14) * 0.25;
}

// a small tiling texture of chunky grain; the colour comes from vertex colours
function grainTexture() {
  const N = 64, data = new Uint8Array(N * N * 4);
  for (let i = 0; i < N * N; i++) {
    const x = i % N, y = (i / N) | 0;
    const v = 208 + 34 * (hash(x, y) - 0.5) + 40 * (hash((x >> 2) + 90, (y >> 2) + 17) - 0.5) + (hash(x + 7, y + 3) > 0.94 ? -34 : 0);
    data.set([v, v, v, 255], i * 4);
  }
  const t = new THREE.DataTexture(data, N, N, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestMipmapLinearFilter; t.generateMipmaps = true;
  t.colorSpace = THREE.SRGBColorSpace;
  t.needsUpdate = true;
  return t;
}

const C = Object.fromEntries(Object.entries({
  sand: '#d2b384', wet: '#93795a', soil: '#6d5138', path: '#96744f', grass: '#66803a', grassDark: '#465f2c', litter: '#6b5a35', bed: '#4e6a5e',
}).map(([k, v]) => [k, new THREE.Color(v)]));

function groundColor(x, z, out) {
  const n = noise(x * 0.35 + 3, z * 0.35 + 8), n2 = noise(x * 1.1, z * 1.1), d = inland(x, z), y = groundHeight(x, z);
  out.copy(C.grass).lerp(C.grassDark, smooth(0.35, 0.75, n)).lerp(C.litter, 0.75 * smooth(0.55, 0.85, noise(x * 0.22 + 60, z * 0.22)));
  out.lerp(C.soil, 0.8 * smooth(0.72, 0.9, n2));
  out.lerp(C.path, smooth(1.55, 0.7, pathDistance(x, z) + 0.7 * (n2 - 0.5)));
  const camp = Math.hypot(x - CAMP.x, z - CAMP.z) + 2.5 * (n - 0.5);
  out.lerp(C.path, 0.85 * smooth(CAMP.r - 0.5, CAMP.r - 3, camp));
  out.lerp(C.sand, smooth(1.5, -1.5, d + 3 * (n - 0.5)));
  out.lerp(C.wet, smooth(SEA + 0.75, SEA + 0.25, y)).lerp(C.bed, smooth(SEA - 0.1, SEA - 1.6, y));
  return out;
}

// what a foot lands on (content/audio.js GROUNDS), after the painted colours
export function surfaceAt(x, z) {
  const n = noise(x * 0.35 + 3, z * 0.35 + 8), n2 = noise(x * 1.1, z * 1.1);
  if (inland(x, z) + 3 * (n - 0.5) < 0) return 'sand';
  if (pathDistance(x, z) + 0.7 * (n2 - 0.5) < 1.1 || Math.hypot(x - CAMP.x, z - CAMP.z) + 2.5 * (n - 0.5) < CAMP.r - 1.7 || n2 > 0.83) return 'dirt';
  return noise(x * 0.22 + 60, z * 0.22) > 0.6 ? 'leaves' : 'grass';
}

export function terrainMesh(size = 128, cells = 256) {
  const g = new THREE.PlaneGeometry(size, size, cells, cells).rotateX(-Math.PI / 2);
  const p = g.attributes.position, uv = g.attributes.uv, col = new Float32Array(p.count * 3), c = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i);
    p.setY(i, groundHeight(x, z));
    uv.setXY(i, x / 2.2, z / 2.2);                       // 64 texels over 2.2 m: the same chunkiness as the props
    groundColor(x, z, c).toArray(col, i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: grainTexture(), vertexColors: true, roughness: 0.97 }));
  m.receiveShadow = true;
  m.name = 'terrain';
  return m;
}
