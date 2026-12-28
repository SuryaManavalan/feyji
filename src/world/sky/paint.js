// Pictures the sky is painted from, made once on the CPU:
//   noiseMap()       a 256 px tile. r: soft clouds, g: puffs (cauliflower), b: long wisps, a: fine grain
//   skyline(far)     the outline of the lands on the horizon, all the way round: up to three layers (r, g, b = height as sin of the elevation)
import * as THREE from 'three';

const frac = (x) => x - Math.floor(x), hash = (i, j, s) => frac(Math.sin(i * 127.1 + j * 311.7 + s * 74.7) * 43758.5453), smooth = (t) => t * t * (3 - 2 * t), clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const mod = (a, n) => ((a % n) + n) % n;

// value noise that repeats after px, py cells
function value(x, y, px, py, s) {
  const i = Math.floor(x), j = Math.floor(y), u = smooth(x - i), v = smooth(y - j), h = (a, b) => hash(mod(a, px), mod(b, py), s);
  return (h(i, j) * (1 - u) + h(i + 1, j) * u) * (1 - v) + (h(i, j + 1) * (1 - u) + h(i + 1, j + 1) * u) * v;
}
const fbm = (u, v, px, py, oct, s) => { let r = 0, a = 0.5, t = 0; for (let k = 0; k < oct; k++) { r += a * value(u * px, v * py, px, py, s + k); t += a; a *= 0.5; px *= 2; py *= 2; } return r / t; };
function cells(u, v, p, s) {
  const x = u * p, y = v * p, i = Math.floor(x), j = Math.floor(y); let best = 9;
  for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const ci = mod(i + a, p), cj = mod(j + b, p), dx = i + a + hash(ci, cj, s) - x, dy = j + b + hash(ci, cj, s + 9) - y; best = Math.min(best, dx * dx + dy * dy); }
  return Math.sqrt(best);
}
let noise = null;
export function noiseMap() {
  if (noise) return noise;
  const N = 256, d = new Uint8Array(N * N * 4);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const u = i / N, v = j / N, o = (j * N + i) * 4;
    d[o] = 255 * clamp((fbm(u, v, 4, 4, 5, 1) - 0.5) * 1.7 + 0.5);
    d[o + 1] = 255 * clamp(1.08 - (cells(u, v, 5, 20) * 0.62 + cells(u, v, 11, 40) * 0.3 + cells(u, v, 23, 60) * 0.16) * 1.05);
    d[o + 2] = 255 * clamp((fbm(u, v, 3, 14, 4, 80) - 0.5) * 1.9 + 0.5);
    d[o + 3] = 255 * hash(i, j, 5);
  }
  noise = new THREE.DataTexture(d, N, N); noise.wrapS = noise.wrapT = THREE.RepeatWrapping; noise.magFilter = THREE.LinearFilter; noise.minFilter = THREE.LinearMipmapLinearFilter; noise.generateMipmaps = true; noise.needsUpdate = true;
  return noise;
}

// kinds of land: (angle 0..1 round the horizon, seed) -> 0..1
const wrap = (d) => d - Math.round(d);
const LANDS = {
  hills: (a, s) => clamp((fbm(a, 0.5, 7, 1, 2, s) - 0.38) * 2.0) * (0.75 + 0.35 * fbm(a, 0.5, 40, 1, 3, s + 5)),
  // limestone towers: steep sides, rounded wooded heads, in groups with open sea between
  karst: (a, s) => {
    let h = 0;
    for (let k = 0; k < 74; k++) {
      const at = hash(k, 1, s), group = clamp((value(at * 6, 0.5, 6, 1, s + 3) - 0.34) * 2.6), w = 0.0028 + 0.0075 * hash(k, 2, s) ** 1.6, e = wrap(a - at) / w, d = Math.abs(e); if (d > 1.25) continue;
      const tall = group * (0.18 + 0.82 * hash(k, 3, s) ** 1.4), lean = 1 - 0.55 * e * (hash(k, 4, s) - 0.5);
      h = Math.max(h, tall * lean * Math.pow(clamp(1 - Math.pow(d / 1.25, 1.8 + 2.6 * hash(k, 5, s))), 0.62));
    }
    return h * (0.80 + 0.32 * fbm(a, 0.5, 340, 1, 3, s + 7)) + 0.10 * clamp((fbm(a, 0.5, 9, 1, 2, s) - 0.42) * 3);
  },
  // a burnt-out mountain and its feet
  volcano: (a, s) => {
    let h = 0;
    for (let k = 0; k < 3; k++) { const at = hash(k, 1, s), w = 0.05 + 0.05 * hash(k, 2, s), d = Math.abs(wrap(a - at)) / w; if (d < 1) { const t = Math.pow(1 - d, 1.7) * (0.6 + 0.6 * hash(k, 3, s)); h = Math.max(h, Math.min(t, 0.80 * (0.6 + 0.6 * hash(k, 3, s)) + 0.10 * (fbm(a, 0.5, 150, 1, 2, s + 6) - 0.5))); } }
    return Math.max(h, 0.35 * LANDS.hills(a, s + 2)) * (0.95 + 0.08 * fbm(a, 0.5, 160, 1, 2, s));
  },
  // broken teeth
  shards: (a, s) => {
    let h = 0;
    for (let k = 0; k < 90; k++) { const at = hash(k, 1, s), w = 0.0016 + 0.0065 * hash(k, 2, s) ** 2, d = wrap(a - at) / w, tip = (hash(k, 4, s) - 0.5) * 1.7, e = Math.pow(clamp(d < tip ? (d + 1) / (tip + 1) : (1 - d) / (1 - tip)), 0.75) * (0.86 + 0.28 * fbm(a, 0.5, 700, 1, 2, s + 4)); if (e > 0) h = Math.max(h, e * clamp((value(at * 7, 0.5, 7, 1, s + 3) - 0.3) * 2) * (0.3 + 0.7 * hash(k, 3, s))); }
    return h + 0.08 * fbm(a, 0.5, 90, 1, 2, s);
  },
};
export function skyline(far = []) {
  const N = far.length ? 4096 : 1, d = new Uint16Array(N * 4), H = THREE.DataUtils.toHalfFloat;
  for (let i = 0; i < N; i++) for (let k = 0; k < 3; k++) { const F = far[k]; d[i * 4 + k] = H(F ? LANDS[F.kind](i / N, F.seed ?? k + 1) * F.height : -1); }
  const t = new THREE.DataTexture(d, N, 1, THREE.RGBAFormat, THREE.HalfFloatType); t.wrapS = THREE.RepeatWrapping; t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true;
  return t;
}
