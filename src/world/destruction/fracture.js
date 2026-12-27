// Splits a triangle mesh into pieces: whole loose parts (the stones of a wall, the poles of a rack) and / or convex
// cells cut out by planes, with the cut faces closed. Pure functions on typed arrays: tools/pieces/build.mjs uses them
// to measure every model's pieces (what the simulation needs), the view uses the same ones to draw a piece.
//   mesh:  {index, attrs: {position: {array, size}, normal, uv, ...}}
//   shape: {comps: [loose part ids] | null, planes: [[nx, ny, nz, h], ...]}, inside where p.n <= h; both optional

// loose parts: vertices welded by position -> {of: part id per triangle, count}
export function looseParts({ index, attrs }) {
  const P = attrs.position.array, seen = new Map(), at = new Int32Array(P.length / 3);
  for (let i = 0; i < at.length; i++) {
    const k = `${Math.round(P[i * 3] * 2000)},${Math.round(P[i * 3 + 1] * 2000)},${Math.round(P[i * 3 + 2] * 2000)}`;
    if (!seen.has(k)) seen.set(k, seen.size);
    at[i] = seen.get(k);
  }
  const up = Int32Array.from({ length: seen.size }, (_, i) => i);
  const root = (i) => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; };
  for (let t = 0; t < index.length; t += 3) for (const j of [1, 2]) up[root(at[index[t]])] = root(at[index[t + j]]);
  const ids = new Map(), of = new Int32Array(index.length / 3);
  for (let t = 0; t < of.length; t++) { const r = root(at[index[t * 3]]); if (!ids.has(r)) ids.set(r, ids.size); of[t] = ids.get(r); }
  return { of, count: ids.size };
}

// the triangles of a shape as a soup: {attrs, outer: number of vertices with the model's own surface; the rest are cuts}
export function cut(mesh, { comps = null, planes = [] } = {}, parts = comps && looseParts(mesh)) {
  const names = Object.keys(mesh.attrs), sizes = names.map((n) => mesh.attrs[n].size), stride = sizes.reduce((a, b) => a + b, 0);
  const px = offset('position'), nx = offset('normal');
  function offset(name) { const i = names.indexOf(name); return i < 0 ? -1 : sizes.slice(0, i).reduce((a, b) => a + b, 0); }
  const vert = (i) => { const v = new Float64Array(stride); let o = 0; names.forEach((n, k) => { const { array, size } = mesh.attrs[n]; for (let j = 0; j < size; j++) v[o++] = array[i * size + j]; }); return v; };
  const keep = comps && new Set(comps);
  let polys = [];                                                    // convex polygons {v: [vertex], inner}
  for (let t = 0; t < mesh.index.length / 3; t++) {
    if (keep && !keep.has(parts.of[t])) continue;
    polys.push({ v: [0, 1, 2].map((j) => vert(mesh.index[t * 3 + j])), inner: false });
  }
  for (const [a, b, c, h] of planes) {
    const next = [], rim = [];
    for (const poly of polys) {
      const d = poly.v.map((v) => v[px] * a + v[px + 1] * b + v[px + 2] * c - h);
      if (d.every((x) => x <= 0)) { next.push(poly); continue; }
      if (d.every((x) => x > 0)) continue;
      const out = []; let from = null, to = null;                    // where the plane leaves and re-enters the polygon
      poly.v.forEach((v, i) => {
        const j = (i + 1) % poly.v.length, w = poly.v[j];
        if (d[i] <= 0) out.push(v);
        if (d[i] <= 0 !== d[j] <= 0) {
          const s = d[i] / (d[i] - d[j]), m = v.map((x, k) => x + (w[k] - x) * s);
          out.push(m);
          if (d[i] <= 0) from = m; else to = m;
        }
      });
      next.push({ v: out, inner: poly.inner });
      if (from && to) rim.push([to, from]);
    }
    if (rim.length) {                                                 // close the cut: every bit of the section inside the solid
      const mid = new Float64Array(stride);
      for (const [p, q] of rim) for (let k = 0; k < stride; k++) mid[k] += (p[k] + q[k]) / (2 * rim.length);
      if (nx >= 0) { mid[nx] = a; mid[nx + 1] = b; mid[nx + 2] = c; }
      const at = (p) => { const o = mid.slice(); o[px] = p[0]; o[px + 1] = p[1]; o[px + 2] = p[2]; return o; };
      for (const v of section(rim.map((e) => e.map((v) => [v[px], v[px + 1], v[px + 2]])), [a, b, c], h)) next.push({ v: v.map(at), inner: true });
    }
    polys = next;
  }
  const soup = [];
  let outer = 0;
  for (const inner of [false, true]) {
    for (const p of polys) if (p.inner === inner) for (let i = 1; i + 1 < p.v.length; i++) soup.push(p.v[0], p.v[i], p.v[i + 1]);
    if (!inner) outer = soup.length;
  }
  const attrs = {};
  let o = 0;
  names.forEach((n, k) => {
    const size = sizes[k], array = new Float32Array(soup.length * size);
    soup.forEach((v, i) => { for (let j = 0; j < size; j++) array[i * size + j] = v[o + j]; });
    attrs[n] = { array, size }; o += size;
  });
  return { attrs, outer };
}

// fills a cross-section given by its directed outline segments (hollow things have several loops, parts overlap): sweeps
// it in strips and keeps the spans whose winding isn't zero. Returns convex polygons facing along n
function section(rim, n, h) {
  const k = Math.abs(n[0]) < 0.6 ? [1, 0, 0] : [0, 1, 0], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const u0 = cross(k, n), l = Math.hypot(...u0), u = u0.map((x) => x / l), v = cross(n, u), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const S = rim.map(([p, q]) => [dot(p, u), dot(p, v), dot(q, u), dot(q, v)]).filter((s) => Math.abs(s[1] - s[3]) > 1e-7);
  const ys = [...new Set(S.flatMap((s) => [s[1], s[3]]))].sort((a, b) => a - b), out = [];
  const world = (x, y) => [0, 1, 2].map((i) => u[i] * x + v[i] * y + n[i] * h);
  for (let i = 1; i < ys.length; i++) {
    const y0 = ys[i - 1], y1 = ys[i], y = (y0 + y1) / 2;
    if (y1 - y0 < 1e-5) continue;
    const x = (s, t) => s[0] + (s[2] - s[0]) * (t - s[1]) / (s[3] - s[1]);
    const L = S.filter((s) => (s[1] < y) !== (s[3] < y)).sort((a, b) => x(a, y) - x(b, y));
    let w = 0;
    for (let j = 0; j + 1 < L.length; j++) {
      w += L[j][3] > L[j][1] ? 1 : -1;
      if (w) out.push([world(x(L[j], y0), y0), world(x(L[j + 1], y0), y0), world(x(L[j + 1], y1), y1), world(x(L[j], y1), y1)]);
    }
  }
  return out;
}

// bounds, volume and surface of a soup's positions
export function measure(array) {
  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  let vol = 0, area = 0;
  for (let i = 0; i < array.length; i += 9) {
    const [ax, ay, az, bx, by, bz, cx, cy, cz] = array.subarray(i, i + 9);
    vol += (ax * (by * cz - bz * cy) + ay * (bz * cx - bx * cz) + az * (bx * cy - by * cx)) / 6;
    area += Math.hypot((by - ay) * (cz - az) - (bz - az) * (cy - ay), (bz - az) * (cx - ax) - (bx - ax) * (cz - az), (bx - ax) * (cy - ay) - (by - ay) * (cx - ax)) / 2;
  }
  for (let i = 0; i < array.length; i++) { const k = i % 3; min[k] = Math.min(min[k], array[i]); max[k] = Math.max(max[k], array[i]); }
  return { min, max, vol, area };
}

// planes of each seed's Voronoi cell (seeds: [[x, y, z], ...])
export function cells(seeds) {
  return seeds.map((s, i) => seeds.flatMap((t, j) => {
    if (i === j) return [];
    const n = [0, 1, 2].map((k) => t[k] - s[k]), l = Math.hypot(...n);
    if (l < 1e-6) return [];
    const u = n.map((x) => x / l);
    return [[...u, u.reduce((a, x, k) => a + x * (s[k] + t[k]) / 2, 0)]];
  }));
}
