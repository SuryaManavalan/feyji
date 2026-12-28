// The painted ground: six pixel-textured layers (grass, trodden earth, litter, sand, rock, mud), drawn here once per island from its palette
// (biomes.js) and blended on the terrain by per-vertex weights. Each texel carries its height in alpha and the highest wins, so where two
// layers meet blades stand in the sand and stones in the earth instead of a blurred seam. Six fetches from one array texture.
import * as THREE from 'three';

export const LAYERS = ['grass', 'path', 'litter', 'sand', 'rock', 'bed'];
const N = 128, SPAN = 3.4;                       // texels, and metres they cover: about the texel size of the props

const C = (h) => { const n = parseInt(h.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
const mul = (c, k) => c.map((v) => v * k), mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);

// a canvas that wraps round its edges: px[(x, y)] = colour, height
function sheet(seed) {
  let s = seed * 7919 + 13;
  const data = new Uint8Array(N * N * 4), rand = (a = 1, b) => { s = (s * 16807) % 2147483647; const t = s / 2147483647; return b === undefined ? t * a : a + t * (b - a); };
  const put = (x, y, c, h) => { const i = (((Math.floor(y) % N + N) % N) * N + (Math.floor(x) % N + N) % N) * 4; for (let k = 0; k < 3; k++) data[i + k] = Math.max(0, Math.min(255, c[k])); data[i + 3] = Math.max(0, Math.min(255, h * 255)); };
  // smooth noise that tiles: n lattice cells across
  const field = (n) => { const g = Array.from({ length: n * n }, () => rand()); return (x, y) => { const u = x / N * n, v = y / N * n, i = Math.floor(u), j = Math.floor(v), f = u - i, e = v - j, q = (a, b) => g[((b % n + n) % n) * n + (a % n + n) % n], S = (t) => t * t * (3 - 2 * t); return (q(i, j) * (1 - S(f)) + q(i + 1, j) * S(f)) * (1 - S(e)) + (q(i, j + 1) * (1 - S(f)) + q(i + 1, j + 1) * S(f)) * S(e); }; };
  const fill = (cols, n, h = 0.2) => { const a = field(n), b = field(n * 4); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const t = a(x, y) * 0.6 + b(x, y) * 0.3 + rand(0.1); put(x, y, cols[Math.min(cols.length - 1, Math.floor(t * cols.length))], h * (0.5 + t)); } };
  // a leaf or petal lying flat: two halves, one lit
  const leaf = (x, y, a, L, w, c, h) => { const ca = Math.cos(a), sa = Math.sin(a); for (let v = -L; v <= L; v++) for (let u = -L; u <= L; u++) { const p = u * ca + v * sa, q = -u * sa + v * ca, e = w * (1 - (p / L) ** 2); if (Math.abs(p) < L && Math.abs(q) < e) put(x + u, y + v, Math.abs(q) < 0.5 ? mul(c, 0.72) : mul(c, q < 0 ? 1.14 : 0.9), h); else if (Math.abs(p) < L && q >= e && q < e + 1.1) put(x + u, y + v, mul(c, 0.38), h * 0.6); } };
  const stone = (x, y, r, c, h) => { const k = rand(0.65, 1); for (let v = -r - 1; v <= r + 1; v++) for (let u = -r; u <= r; u++) { const d = Math.hypot(u, v / k) / r; if (d < 1) put(x + u, y + v, mul(c, v < -r * 0.25 ? 1.22 : v > r * 0.35 ? 0.72 : 1), h); else if (d < 1.4 && v > 0) put(x + u, y + v, mul(c, 0.42), h * 0.5); } };
  return { data, rand, put, field, fill, leaf, stone };
}

const PAINT = {
  // blades over dark roots
  blades(P, { base, dark, lit, n = 1500, long = 7 }) {
    P.fill([mul(dark, 0.62), mul(dark, 0.78), dark, mix(dark, base, 0.4)], 5, 0.25);
    for (let i = 0; i < n; i++) {
      const t = i / n, c = mix(mix(dark, base, Math.min(1, t * 1.7)), lit, Math.max(0, t - 0.55) * 1.7 * P.rand()), x = P.rand(N), y = P.rand(N), L = P.rand(long * 0.5, long), a = P.rand(-0.75, 0.75);
      for (let k = 0; k < L; k++) P.put(x + a * k * (0.4 + k / L), y - k, mul(c, 0.72 + 0.45 * k / L), 0.3 + 0.5 * t * (0.5 + k / L / 2));
    }
  },
  // earth: clods, stones, cracks
  earth(P, { base, dark, lit, stones = 46, stone = '#8a7d68', cracks = 7 }) {
    P.fill([mul(dark, 0.85), dark, mix(dark, base, 0.6), base, base, mix(base, lit, 0.45)], 6, 0.35);
    for (let i = 0; i < 420; i++) { const x = P.rand(N), y = P.rand(N), k = P.rand() < 0.5; P.put(x, y, mul(base, k ? 1.16 : 0.74), 0.4); P.put(x + 1, y, mul(base, k ? 1.08 : 0.7), 0.4); }
    for (let i = 0; i < cracks; i++) { let x = P.rand(N), y = P.rand(N), a = P.rand(6.28); for (let k = 0; k < 34; k++) { a += P.rand(-0.5, 0.5); x += Math.cos(a); y += Math.sin(a); P.put(x, y, mul(dark, 0.55), 0.1); P.put(x, y + 1, mul(base, 1.12), 0.4); } }
    for (let i = 0; i < stones; i++) P.stone(P.rand(N), P.rand(N), P.rand(1.4, i % 9 ? 2.6 : 4.6), mul(C(stone), P.rand(0.8, 1.15)), 0.85);
  },
  leaves(P, { base, dark, cols = [base], n = 210, size = [5, 8], slim = 0.42 }) {
    P.fill([mul(dark, 0.6), mul(dark, 0.8), dark, mix(dark, base, 0.35)], 5, 0.2);
    for (let i = 0; i < n; i++) { const L = Math.round(P.rand(...size)); P.leaf(P.rand(N), P.rand(N), P.rand(6.28), L, L * slim, mul(cols[i % cols.length], P.rand(0.72, 0.92) + 0.25 * i / n), 0.35 + 0.6 * i / n); }
  },
  // wind ripples, wet grains, bits of shell
  sand(P, { base, dark, lit, shells = 16, shell = '#efe6d2' }) {
    const f = P.field(4), g = P.field(9);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const w = Math.sin((y / N * 9 + f(x, y) * 1.7) * Math.PI * 2) * 0.5 + 0.5, t = w * 0.62 + g(x, y) * 0.3 + P.rand(0.14); P.put(x, y, t < 0.26 ? mix(dark, base, 0.45) : t < 0.72 ? base : t < 0.9 ? mix(base, lit, 0.55) : lit, 0.25 + 0.35 * t); }
    for (let i = 0; i < 260; i++) P.put(P.rand(N), P.rand(N), mul(base, P.rand() < 0.5 ? 0.76 : 1.13), 0.4);
    for (let i = 0; i < shells; i++) P.stone(P.rand(N), P.rand(N), P.rand(1, 2), C(shell), 0.8);
  },
  // bedding planes with ledges and joints; read across the slope (see the shader)
  strata(P, { base, dark, lit }) {
    const f = P.field(4), g = P.field(16), k = P.field(7), TONE = [0.94, 1.06, 0.86, 1.0, 1.12, 0.9, 1.03, 0.97], BEDS = [0, 0.09, 0.27, 0.34, 0.52, 0.60, 0.79, 0.88, 1];
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const w = y / N + (f(x, y) - 0.5) * 0.10 + (g(x, y) - 0.5) * 0.022, v = w - Math.floor(w), i = BEDS.findIndex((b) => b > v) - 1, e = (v - BEDS[i]) * N, r = (BEDS[i + 1] - v) * N, worn = k(x, y);      // e, r: texels from the ledge below and above
      let c = mul(mix(dark, base, 0.35 + 0.8 * g(x, y) * worn + P.rand(0.18)), TONE[i]);
      if (e < 1.6 && worn > 0.42) c = mul(mix(dark, c, 0.35), 0.86); else if (r < 1.4 && worn > 0.36) c = mix(c, lit, 0.55);
      P.put(x, y, c, 0.3 + 0.4 * g(x, y));
    }
    for (let i = 0; i < 16; i++) { let x = P.rand(N), y = P.rand(N); for (let n = 0; n < P.rand(5, 13); n++) { P.put(x, y + n, mul(mix(dark, base, 0.25), 0.82), 0.2); P.put(x + 1, y + n, mix(base, lit, 0.4), 0.6); x += P.rand(-0.7, 0.7); } }
  },
  mud(P, { base, dark, lit }) {
    P.fill([mul(dark, 0.8), dark, mix(dark, base, 0.5), base], 5, 0.25);
    for (let i = 0; i < 60; i++) { const x = P.rand(N), y = P.rand(N), L = P.rand(3, 9); for (let k = 0; k < L; k++) P.put(x + k, y, lit, 0.3); }
    for (let i = 0; i < 22; i++) P.stone(P.rand(N), P.rand(N), P.rand(1.4, 3), mul(base, 0.8), 0.7);
  },
};
const KIND = { grass: 'blades', path: 'earth', litter: 'leaves', sand: 'sand', rock: 'strata', bed: 'mud' };

// ground: {layer: {base, dark, lit: '#hex' (dark and lit follow from base when left out), kind: another painter, ...its options}}
export function groundTexture(ground) {
  const all = new Uint8Array(N * N * 4 * LAYERS.length);
  LAYERS.forEach((id, i) => {
    const o = ground[id], base = C(o.base), P = sheet(i + 1);
    PAINT[o.kind ?? KIND[id]](P, { ...o, base, dark: o.dark ? C(o.dark) : mul(base, 0.68), lit: o.lit ? C(o.lit) : mix(mul(base, 1.18), [255, 240, 200], 0.10), ...(o.cols ? { cols: o.cols.map(C) } : {}) });
    all.set(P.data, i * N * N * 4);
  });
  const t = new THREE.DataArrayTexture(all, N, N, LAYERS.length);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestMipmapLinearFilter; t.generateMipmaps = true;
  t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true;
  return t;
}

// for geometry in world coordinates with attributes _ga (weights of grass, path, litter, sand) and _gb (rock, bed, steepness); vertex colours shade it
export function groundMaterial(ground) {
  const map = groundTexture(ground), m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.97 });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uGround = { value: map };
    sh.vertexShader = 'attribute vec4 _ga;\nattribute vec3 _gb;\nvarying vec4 vGa;\nvarying vec3 vGb;\nvarying vec3 vGp;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  vGa = _ga; vGb = _gb; vGp = position;');
    sh.fragmentShader = 'uniform mediump sampler2DArray uGround;\nvarying vec4 vGa;\nvarying vec3 vGb;\nvarying vec3 vGp;\n' + sh.fragmentShader.replace('#include <map_fragment>', `{
    vec2 g = vGp.xz / ${SPAN.toFixed(1)}, cliff = mix(g, vec2(vGp.x + vGp.z, vGp.y * 1.4) / ${SPAN.toFixed(1)}, step(0.5, vGb.z));
    vec4 a = texture(uGround, vec3(g, 0.0)), b = texture(uGround, vec3(g * 1.07 + 0.31, 1.0)), c = texture(uGround, vec3(g * 0.93 + 0.17, 2.0)), d = texture(uGround, vec3(g, 3.0)), e = textureGrad(uGround, vec3(cliff, 4.0), dFdx(g), dFdy(g)), f = texture(uGround, vec3(g, 5.0));
    vec4 h1 = vGa * (0.45 + vec4(a.a, b.a, c.a, d.a)); vec2 h2 = vGb.xy * (0.45 + vec2(e.a, f.a));
    float top = max(max(max(h1.x, h1.y), max(h1.z, h1.w)), max(h2.x, h2.y)) - 0.10;
    h1 = max(h1 - top, 0.0); h2 = max(h2 - top, 0.0);
    diffuseColor.rgb *= (a.rgb * h1.x + b.rgb * h1.y + c.rgb * h1.z + d.rgb * h1.w + e.rgb * h2.x + f.rgb * h2.y) / (h1.x + h1.y + h1.z + h1.w + h2.x + h2.y);
  }`);
  };
  return m;
}
