// Forest, shore and rocks: seeded scatter with spacing rules, in the order things claim ground. Big trees come first and bring their own
// undergrowth, so the forest grows in groups with open lanes instead of an even sprinkle. What grows, and where, is data: biomes.js.
import { SEA, first, noise } from './terrain.js';
import { BIOMES } from './biomes.js';
import { berth, view } from './landing.js';
import { COLLECTIBLES } from '../../content/collectibles.js';

// jungle(S): the first island, with its hand-placed landmarks. jungle(S, {land, seed, density, keep}): any other: density scales how much
// grows, keep: [{x, z, r}] ground to leave free, wild: (x, z) -> false where nothing may grow.
export function jungle(S, { land = first, seed = 11, density = 1, keep = [], wild = () => true } = {}) {
  const { pathDistance, inland, shoreRadius, groundHeight, center: [cx, cz], spec } = land, own = land === first, K = spec.shore / 40, more = density * K * K;
  const TEMPLE = land.site('temple'), CAMP = land.site('camp'), YARD = land.site('yard'), steep = (x, z) => !own && Math.abs(groundHeight(x + 0.8, z) - groundHeight(x - 0.8, z)) + Math.abs(groundHeight(x, z + 0.8) - groundHeight(x, z - 0.8)) > 1.1;
  let s = seed;
  const rand = (a = 1, b) => { s = (s * 16807) % 2147483647; const t = s / 2147483647; return b === undefined ? t * a : a + t * (b - a); };
  const pick = (L) => L[Math.floor(rand(L.length))];
  const taken = [];                                         // {x, z, r}: trunks and rocks that need their own room
  const clear = (x, z, r) => taken.every((t) => (t.x - x) ** 2 + (t.z - z) ** 2 > (t.r + r) ** 2);
  const site = own ? (x, z, pad) => Math.hypot(x, z) < 6 + pad || Math.hypot(x - TEMPLE.x, z - TEMPLE.z) < TEMPLE.r - 0.5 + pad || Math.hypot(x - TEMPLE.x, z - 13) < 4.5 + pad
    || Math.hypot(x - CAMP.x, z - CAMP.z) < CAMP.r + 0.7 + pad || Math.hypot(x - YARD.x, z - YARD.z) < YARD.r + pad || keep.some((k) => Math.hypot(x - k.x, z - k.z) < k.r + pad)
    : (x, z, pad) => spec.sites.some((s) => Math.hypot(x - s.x, z - s.z) < s.r + pad) || keep.some((k) => Math.hypot(x - k.x, z - k.z) < k.r + pad) || steep(x, z) || !wild(x, z);
  const free = (x, z, r, pad = 0) => !site(x, z, pad) && pathDistance(x, z) > 1.3 + r && clear(x, z, r);
  const add = (id, x, z, r, o = {}) => { S.place(id, x, z, { yaw: rand(360), ...o }); if (r) taken.push({ x, z, r }); };
  // up to n placements inside the ring r0..r1 where ok(x, z) holds
  const scatter = (n, r1, ok, put, eager = 30) => {
    n = Math.round(n * more); r1 *= K;
    const tries = n * eager, r0 = own ? 6 : 0;
    for (let i = 0; i < tries && n > 0; i++) {
      const a = rand(Math.PI * 2), r = Math.sqrt(rand(r0 * r0, r1 * r1)), x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r;
      if (ok(x, z)) { put(x, z); n--; }
    }
  };
  const around = (x, z, n, r0, r1, ids, o = {}) => {
    for (let i = 0; i < n; i++) {
      const a = rand(Math.PI * 2), r = rand(r0, r1), px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r;
      if (pathDistance(px, pz) > 1.1 && !site(px, pz, -0.5) && inland(px, pz) > 0 && (groundHeight(px, pz) > SEA + 0.05 || groundHeight(x, z) < SEA + 0.15) && taken.every((t) => (t.x - px) ** 2 + (t.z - pz) ** 2 > (t.r * 0.7) ** 2)) {
        const id = pick(ids);
        S.place(id, px, pz, { yaw: rand(360), scale: rand(0.75, 1.2), ...o });
      }
    }
  };
  const biome = BIOMES[spec.biome ?? 'island'], full = (id) => (id[0] === '~' ? `${biome.kits[0]}/${id.slice(1)}` : id);
  // a list of ids with weights, 'floor' and 'fungi' standing for the island's own lists -> one entry per share
  const spread = (ids) => (typeof ids === 'string' ? [ids] : ids).flatMap((e) => { const [id, k] = Array.isArray(e) ? e : [e, 1]; return biome[id] ? spread(biome[id]) : Array(k).fill(full(id)); });
  const FLOOR = spread('floor'), FUNGI = biome.fungi ? spread('fungi') : [];

  if (own) {
  // --- landmarks, placed by hand
  add('trees/giant', -9.5, 9.0, 1.9, { yaw: 40 });
  add('trees/giant', 12.5, 11.5, 1.9, { yaw: 200, scale: 1.08 });
  add('trees/giant', 24, 3, 1.9, { yaw: 110 });
  add('trees/fig', 7.2, 6.8, 1.6, { yaw: 25 });
  add('trees/fig', -22, 2.5, 1.7, { yaw: 140, scale: 1.1 });
  add('mushrooms/giant', -7.2, 5.9, 1.0, { yaw: 30 });
  add('mushrooms/giant', 16.0, 13.8, 0.9, { yaw: 160, scale: 0.8 });
  add('trees/log', 5.2, -5.6, 0.9, { yaw: 28 });
  add('mushrooms/shelf_snag', 6.9, -7.6, 0.4);
  add('trees/stump', -5.6, 1.9, 0.6);
  add('rocks/boulder_a', 5.4, 3.0, 1.1, { yaw: 60 });
  add('rocks/boulder_c', 6.6, 2.2, 0.5);
  add('rocks/stack', -5.4, -4.6, 1.0, { yaw: 15 });
  for (const [x, z] of [[-9.5, 9], [12.5, 11.5], [24, 3], [7.2, 6.8], [-22, 2.5]]) { around(x, z, 13, 2.0, 4.6, FLOOR); around(x, z, 3, 1.7, 2.8, FUNGI); }
  around(5.2, -5.6, 5, 0.9, 1.8, ['plants/fern', ...FUNGI]);

  // --- rock outcrops: cliffs along the back rim, pinnacles behind them and out in the shallows
  for (const [x, z, yaw, k] of [[-13, 31, 160, 1.15], [-9, 33.5, 172, 1.3], [11, 33, 192, 1.2], [15, 30.5, 215, 1.05], [30, 13, 262, 1.15], [-29.5, 14, 112, 1.2]]) {
    add('rocks/cliff', x, z, 2.2, { yaw, scale: k, y: -0.25 });
    around(x, z, 5, 2.0, 3.6, ['plants/fern_big', 'plants/bush', 'plants/creeper']);
  }
  for (const [x, z, k] of [[-5, 34.5, 1.35], [5.5, 35, 1.1], [33, 17, 1.2]]) add('rocks/karst', x, z, 1.8, { scale: k, y: -0.3 });
  for (const [x, z, k] of [[52, -10, 1.6], [56, -4, 1.1], [-50, 25, 1.7], [-55, 19, 1.2], [20, -56, 1.5], [-6, -58, 1.0], [40, 42, 1.8]]) S.place('rocks/karst', x, z, { y: SEA - 1.2, abs: true, scale: k, yaw: rand(360) });

  }
  if (own) {                                                 // boats drawn up by the landing
  add('camp/dugout', -21.5, -30.5, 2, { yaw: 38, tilt: [0, 0] });
  add('camp/dugout', -16.2, -33.6, 2, { yaw: 72, scale: 0.92 });
  S.place('camp/pallet', -19.8, -27.6, { yaw: 20 }).place('camp/basket_lid', -19.6, -27.6, { y: 0.155, yaw: 5 }).place('camp/jar', -20.2, -27.5, { y: 0.155, scale: 0.8 });
  S.place('camp/torch', -17.4, -27.0).place('camp/totem', -14.6, -26.0, { yaw: 160 });
  add('trees/log', 17.5, -29.5, 1.4, { yaw: 70 });
  }
  taken.push(...berth, ...view);                             // room for the ship, and for seeing the island from it
  for (const { at: [x, z] } of COLLECTIBLES[spec.biome ?? 'island'] ?? []) taken.push({ x, z, r: 0.5 });      // and round what is there to be found
  // --- zones: where a stand may grow, for something of radius r
  const near = (P, x, z) => (P ? Math.hypot(x - P.x, z - P.z) - P.r : Infinity), dry = (x, z) => inland(x, z) > 2 && groundHeight(x, z) > SEA + 0.15;
  const wet = (x, z, r) => pathDistance(x, z) > 1.6 + r && clear(x, z, r) && !keep.some((k) => Math.hypot(x - k.x, z - k.z) < k.r) && !(spec.sites ?? []).some((s) => s.id !== 'lagoon' && Math.hypot(x - s.x, z - s.z) < s.r + 0.5);
  const away = (x, z) => { let to = null, most = 1.7; for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6, drop = groundHeight(x, z) - groundHeight(x + Math.cos(a) * 1.5, z + Math.sin(a) * 1.5); if (drop > most) { most = drop; to = a; } } return to; };
  const ZONES = {
    forest: (x, z, r, pad) => dry(x, z) && free(x, z, r, pad),
    temple: (x, z, r, pad) => { const d = near(TEMPLE, x, z); return d > 0 && d < 11 && dry(x, z) && free(x, z, r, pad); },
    path: (x, z, r) => { const d = pathDistance(x, z); return d > 1.2 + r && d < 2.6 + r && inland(x, z) > 1 && !site(x, z, -1) && clear(x, z, Math.max(r, 0.2)); },
    open: (x, z) => pathDistance(x, z) > 1.0 && inland(x, z) > -1 && groundHeight(x, z) > SEA + 0.1 && clear(x, z, 0) && (own || !site(x, z, -1)) && near(CAMP, x, z) > -1 && near(TEMPLE, x, z) > (own ? -4 : -1) && near(YARD, x, z) > -1.5,
    shore: (x, z, r) => { const d = inland(x, z); return d > -3.5 && d < 2 && !(spec.bluff?.(x, z) > 0.2) && pathDistance(x, z) > 2 && clear(x, z, r) && !site(x, z, 0); },
    beach: (x, z, r) => { const d = inland(x, z); return d > -8 && d < -1 && clear(x, z, r) && pathDistance(x, z) > 2 + r && !keep.some((k) => Math.hypot(x - k.x, z - k.z) < k.r); },
    shallows: (x, z, r) => { const d = inland(x, z); if (d < -14 || !wet(x, z, r)) return false; const y = groundHeight(x, z); return y > SEA - 0.65 && y < SEA + 0.15; },
    water: (x, z, r) => { if (inland(x, z) < 1 || !wet(x, z, r * 0.6)) return false; const y = groundHeight(x, z); return y > SEA - 1.3 && y < SEA - 0.08; },
    rim: (x, z, r) => inland(x, z) > 0 && clear(x, z, r) && !keep.some((k) => Math.hypot(x - k.x, z - k.z) < k.r + 1) && groundHeight(x, z) > SEA + 1.5 && away(x, z) !== null,
  };
  // spec.sight [from, to, half width]: a view no crown may stand in (the king's temple from his court)
  const inSight = (x, z) => { if (!spec.sight) return false; const [[ax, az], [bx, bz], w] = spec.sight, L = Math.hypot(bx - ax, bz - az), dx = (bx - ax) / L, dz = (bz - az) / L, t = (x - ax) * dx + (z - az) * dz; return t > 0 && t < L && Math.abs((x - ax) * dz - (z - az) * dx) < w; };
  const REACH = { shore: 40, beach: 45, shallows: 52, water: 42 }, EAGER = { rim: 500, water: 200, shallows: 120, temple: 200, shore: 60 };
  for (const [k, T] of biome.stands.entries()) {
    const ids = spread(T.ids), r = T.room ?? 0, pad = T.pad ?? 0, [s0, s1] = T.scale ?? [1, 1], patch = T.grove;
    const plant = (x, z, small = 1) => {
      const yaw = T.zone === 'rim' ? 90 - away(x, z) * 180 / Math.PI + 180 : T.lean ? -Math.atan2(z - cz, x - cx) * 180 / Math.PI + rand(-35, 35) : rand(360);       // leaning models lean along +x
      add(pick(ids), x, z, r * small, { yaw, scale: rand(s0, s1) * small, ...(T.float ? { y: SEA + 0.02, abs: true } : { y: T.y ?? 0 }) });
      for (const [under, n, r0, r1] of T.ring ?? []) if (n >= 1 || rand() < n) around(x, z, Math.max(1, Math.round(n)), r0, r1, spread(under));
    };
    const ok = (x, z) => !(r >= 0.8 && inSight(x, z)) && (!patch || noise(x / patch[0] + 20 + k * 7, z / patch[0] + 5 + k * 3) > 0.72 - patch[1] * 0.56) && ZONES[T.zone](x, z, r, pad);
    if (T.row) {                                             // in pairs along the ways, as somebody once planted them
      for (const P of spec.paths) for (let i = 1, left = T.row.step; i < P.length; i++) {
        const [ax, az] = P[i - 1], L = Math.hypot(P[i][0] - ax, P[i][1] - az), dx = (P[i][0] - ax) / L, dz = (P[i][1] - az) / L; let t = left;
        for (; t < L; t += T.row.step) for (const s of [-1, 1]) { const o = s * (T.row.off + rand(-0.3, 0.3)), x = ax + dx * t - dz * o, z = az + dz * t + dx * o; if (rand() < 0.88 && !inSight(x, z) && inland(x, z) > 1 && pathDistance(x, z) > T.row.off - 1 && !site(x, z, pad) && clear(x, z, r)) plant(x, z); }
        left = t - L;
      }
      continue;
    }
    scatter(T.n, REACH[T.zone] ?? 35, ok, (x, z) => {
      plant(x, z);
      const [m, g0, g1] = T.group ?? [0]; for (let i = 0; i < m; i++) { const a = rand(Math.PI * 2), d = rand(g0, g1), gx = x + Math.cos(a) * d, gz = z + Math.sin(a) * d; if (!(r >= 0.8 && inSight(gx, gz)) && ZONES[T.zone](gx, gz, r * 0.6, pad)) plant(gx, gz, 0.72); }
    }, EAGER[T.zone]);
  }
  return groundHeight;
}
