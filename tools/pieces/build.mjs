// Measures how every environment model comes apart (npm run pieces, after `npm run env`): reads the kits' GLBs and
// writes public/models/env/pieces.json, the pipeline <-> runtime contract for destruction:
//   'kit/model': {tris, vol (m^3), pieces: [{comps | planes (world/destruction/fracture.js), c, half, vol}], spine?}
// spine (trees): [[x, y, z, r], ...] from the root up, the line a felled trunk is made of. Leaves are not measured.
import fs from 'node:fs';
import { looseParts, cut, measure, cells } from '../../src/world/destruction/fracture.js';
import { destructible } from '../../src/content/destructibles.js';

const DIR = new URL('../../public/models/env/', import.meta.url).pathname;
const MAX = 10;                                                       // pieces per model: each becomes a rigid body
const r4 = (x) => Math.round(x * 1e4) / 1e4;
const SKIN = 0.006;                                                   // open sheets (hides, leaves) count as this thick

function readGLB(file) {
  const b = fs.readFileSync(file), n = b.readUInt32LE(12), g = JSON.parse(b.subarray(20, 20 + n)), bin = b.subarray(28 + n);
  const read = (i) => {
    const a = g.accessors[i], v = g.bufferViews[a.bufferView], T = { 5126: Float32Array, 5125: Uint32Array, 5123: Uint16Array }[a.componentType];
    const k = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 }[a.type];
    if (v.byteStride && v.byteStride !== k * T.BYTES_PER_ELEMENT) throw new Error('interleaved GLB: not supported');
    const o = bin.byteOffset + (v.byteOffset ?? 0) + (a.byteOffset ?? 0);
    return new T(bin.buffer.slice(o, o + a.count * k * T.BYTES_PER_ELEMENT));
  };
  return g.nodes.filter((d) => d.mesh != null).map((d) => {
    const [p] = g.meshes[d.mesh].primitives;
    return { name: d.name, index: read(p.indices), attrs: { position: { array: read(p.attributes.POSITION), size: 3 } } };
  });
}

function random(name) {
  let s = [...name].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7) % 2147483646 + 1;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

const describe = (mesh, shape, parts) => {
  const m = measure(cut(mesh, shape, parts).attrs.position.array);
  if (!Number.isFinite(m.min[0])) return null;
  const box = m.max.reduce((a, x, k) => a * (x - m.min[k]), 1);
  return { ...shape, c: m.min.map((x, k) => r4((x + m.max[k]) / 2)), half: m.min.map((x, k) => r4(Math.max(0.01, (m.max[k] - x) / 2))),
    vol: +Math.min(box, Math.max(m.vol, m.area * SKIN / 2)).toPrecision(3) };
};

// groups loose parts into at most `n` neighbourhoods (k-means on their centres, weighted by volume)
function cluster(list, n) {
  const seeds = [...list].sort((a, b) => b.vol - a.vol).slice(0, 1).map((p) => p.c);
  const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  const near = (p) => seeds.reduce((b, s, i) => (dist(p.c, s) < dist(p.c, seeds[b]) ? i : b), 0);
  while (seeds.length < Math.min(n, list.length)) seeds.push([...list].sort((a, b) => dist(b.c, seeds[near(b)]) * Math.cbrt(b.vol) - dist(a.c, seeds[near(a)]) * Math.cbrt(a.vol))[0].c);
  let groups;
  for (let it = 0; it < 6; it++) {
    groups = seeds.map(() => []);
    for (const p of list) groups[near(p)].push(p);
    groups.forEach((g, i) => { const w = g.reduce((a, p) => a + p.vol, 0); if (w) seeds[i] = [0, 1, 2].map((k) => g.reduce((a, p) => a + p.c[k] * p.vol, 0) / w); });
  }
  return groups.filter((g) => g.length);
}

// seed points for cutting one solid: along it if it is long, else spread through its box
function seedsFor(m, vol, rnd) {
  const size = m.half.map((h) => h * 2), long = size.indexOf(Math.max(...size)), side = Math.max(...size.filter((_, k) => k !== long));
  if (size[long] > side * 2.2) {
    const n = Math.max(3, Math.min(6, Math.round(size[long] / side / 1.1)));
    return Array.from({ length: n }, (_, i) => m.c.map((c, k) => c + (k === long ? ((i + 0.5 + (rnd() - 0.5) * 0.4) / n - 0.5) * size[k] : (rnd() - 0.5) * size[k] * 0.35)));
  }
  const n = Math.max(4, Math.min(MAX - 1, Math.round(4 + Math.cbrt(vol) * 4))), out = [];
  while (out.length < n) {                                            // the farthest of a few random points
    const tries = Array.from({ length: 12 }, () => m.c.map((c, k) => c + (rnd() - 0.5) * size[k] * 0.86));
    const gap = (p) => Math.min(...out.map((q) => Math.hypot(...p.map((x, k) => x - q[k]))));
    out.push(out.length ? tries.sort((a, b) => gap(b) - gap(a))[0] : tries[0]);
  }
  return out;
}

function spine(mesh, height, n = 8) {
  const P = mesh.attrs.position.array, out = [];
  for (let i = 0; i < n; i++) {
    const y0 = height * i / n, y1 = height * (i + 1) / n, V = [];
    for (let j = 0; j < P.length; j += 3) if (P[j + 1] >= y0 - 0.1 && P[j + 1] <= y1 + 0.1) V.push([P[j], P[j + 1], P[j + 2]]);
    if (!V.length) continue;
    const c = [0, 2].map((k) => V.reduce((a, v) => a + v[k], 0) / V.length);
    const d = V.map((v) => Math.hypot(v[0] - c[0], v[2] - c[1])).sort((a, b) => a - b);
    out.push([c[0], (y0 + y1) / 2, c[1], Math.max(0.03, Math.min(0.6, d[d.length >> 2]))].map(r4));
  }
  return out;
}

const out = {};
for (const f of fs.readdirSync(DIR).filter((x) => x.endsWith('.glb')).sort()) {
  const kit = f.slice(0, -4), meta = JSON.parse(fs.readFileSync(`${DIR}${kit}.json`, 'utf8'));
  for (const mesh of readGLB(DIR + f)) {
    if (mesh.name.endsWith('__leaf')) continue;
    const id = `${kit}/${mesh.name}`, parts = looseParts(mesh), rnd = random(id);
    const whole = describe(mesh, {}), top = whole.c[1] + whole.half[1], tree = top > 1 && (kit === 'trees' || destructible(id).how === 'fell');
    const list = parts.count > 3 && !tree ? Array.from({ length: parts.count }, (_, i) => ({ i, ...describe(mesh, { comps: [i] }, parts) })) : [];
    let pieces;
    if (tree) pieces = [];                                            // felled and cut to length instead
    else if (list.length && Math.max(...list.map((p) => p.vol)) < 0.62 * list.reduce((a, p) => a + p.vol, 0)) {      // built of parts
      pieces = cluster(list, MAX).map((g) => describe(mesh, { comps: g.map((p) => p.i).sort((a, b) => a - b) }, parts));
    } else pieces = cells(seedsFor(whole, whole.vol, rnd)).map((planes) => describe(mesh, { planes: planes.map((p) => p.map(r4)) })).filter(Boolean);
    const vol = pieces.length ? pieces.reduce((a, p) => a + p.vol, 0) : whole.vol;
    out[id] = { tris: meta.models[mesh.name].tris, vol: +vol.toPrecision(3), pieces };
    if (tree) out[id].spine = spine(mesh, top);
  }
}
fs.writeFileSync(`${DIR}pieces.json`, `{\n${Object.entries(out).map(([k, v]) => `${JSON.stringify(k)}:${JSON.stringify(v)}`).join(',\n')}\n}\n`);
for (const [k, v] of Object.entries(out)) console.log(k.padEnd(28), `${v.vol} m^3`.padEnd(14), v.pieces.length, 'pieces', v.pieces.length ? `${Math.min(...v.pieces.map((p) => p.vol))} - ${Math.max(...v.pieces.map((p) => p.vol))}` : JSON.stringify(v.spine));
