// Forest, shore and rocks: seeded scatter with spacing rules, in the order things claim ground. Big trees come first
// and bring their own undergrowth, so the forest grows in groups with open lanes instead of an even sprinkle.
import { TEMPLE, CAMP, YARD, SEA, pathDistance, inland, shoreRadius, groundHeight, noise } from './terrain.js';
import { berth, view } from './landing.js';

export function jungle(S, seed = 11) {
  let s = seed;
  const rand = (a = 1, b) => { s = (s * 16807) % 2147483647; const t = s / 2147483647; return b === undefined ? t * a : a + t * (b - a); };
  const pick = (L) => L[Math.floor(rand(L.length))];
  const taken = [];                                         // {x, z, r}: trunks and rocks that need their own room
  const clear = (x, z, r) => taken.every((t) => (t.x - x) ** 2 + (t.z - z) ** 2 > (t.r + r) ** 2);
  const site = (x, z, pad) => Math.hypot(x, z) < 6 + pad || Math.hypot(x - TEMPLE.x, z - TEMPLE.z) < TEMPLE.r - 0.5 + pad || Math.hypot(x - TEMPLE.x, z - 13) < 4.5 + pad
    || Math.hypot(x - CAMP.x, z - CAMP.z) < CAMP.r + 0.7 + pad || Math.hypot(x - YARD.x, z - YARD.z) < YARD.r + pad;
  const free = (x, z, r, pad = 0) => !site(x, z, pad) && pathDistance(x, z) > 1.3 + r && clear(x, z, r);
  const add = (id, x, z, r, o = {}) => { S.place(id, x, z, { yaw: rand(360), ...o }); if (r) taken.push({ x, z, r }); };
  // up to n placements inside the ring r0..r1 where ok(x, z) holds
  const scatter = (n, r0, r1, ok, put, tries = n * 30) => {
    for (let i = 0; i < tries && n > 0; i++) {
      const a = rand(Math.PI * 2), r = Math.sqrt(rand(r0 * r0, r1 * r1)), x = Math.cos(a) * r, z = Math.sin(a) * r;
      if (ok(x, z)) { put(x, z); n--; }
    }
  };
  const around = (x, z, n, r0, r1, ids, o = {}) => {
    for (let i = 0; i < n; i++) {
      const a = rand(Math.PI * 2), r = rand(r0, r1), px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r;
      if (pathDistance(px, pz) > 1.1 && !site(px, pz, -0.5) && inland(px, pz) > 0 && taken.every((t) => (t.x - px) ** 2 + (t.z - pz) ** 2 > (t.r * 0.7) ** 2)) {
        const id = pick(ids);
        S.place(id, px, pz, { yaw: rand(360), scale: rand(0.75, 1.2), ...o });
      }
    }
  };
  const FLOOR = ['plants/fern', 'plants/fern', 'plants/fern_big', 'plants/taro', 'plants/bush', 'plants/bush_fine', 'plants/nest_fern', 'plants/creeper', 'plants/grass'];
  const FUNGI = ['mushrooms/red_cluster', 'mushrooms/parasol', 'mushrooms/funnels', 'mushrooms/blue_troop'];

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

  // --- canopy: giants, then the middle storey in groves
  const wood = (r, pad = 0) => (x, z) => inland(x, z) > 2 && free(x, z, r, pad);
  scatter(5, 17, 32, wood(2.4, 1.5), (x, z) => { add('trees/giant', x, z, 1.9, { scale: rand(0.85, 1.12) }); around(x, z, 11, 1.9, 4.2, FLOOR); around(x, z, 2, 1.6, 2.6, FUNGI); });
  scatter(46, 8, 34, (x, z) => noise(x * 0.12 + 20, z * 0.12 + 5) > 0.36 && wood(1.0, 0.6)(x, z), (x, z) => {
    add(pick(['trees/tree_a', 'trees/tree_a', 'trees/tree_b']), x, z, 0.95, { scale: rand(0.8, 1.35) });
    around(x, z, 5, 0.7, 2.4, FLOOR);
    if (rand() < 0.3) around(x, z, 1, 0.45, 0.8, FUNGI);
  });
  scatter(7, 10, 32, wood(1.1, 0.8), (x, z) => { add('trees/bamboo', x, z, 1.0, { scale: rand(0.85, 1.15) }); if (free(x + 1.6, z + 0.7, 0.5, 0.5)) add('trees/bamboo', x + 1.6, z + 0.7, 0.7, { scale: rand(0.65, 0.85) }); });
  scatter(13, 7, 33, wood(0.8, 0.3), (x, z) => { add('trees/banana', x, z, 0.7, { scale: rand(0.85, 1.2) }); around(x, z, 3, 0.8, 1.8, ['plants/taro', 'plants/heliconia', 'plants/taro_giant']); });
  scatter(12, 7, 34, wood(0.6), (x, z) => add('trees/fan_palm', x, z, 0.6, { scale: rand(0.8, 1.2) }));
  scatter(18, 7, 34, wood(0.4), (x, z) => add('trees/sapling', x, z, 0.4, { scale: rand(0.7, 1.3) }));
  scatter(4, 12, 32, wood(1.6, 0.5), (x, z) => { add('trees/log', x, z, 1.5, { scale: rand(0.85, 1.15) }); around(x, z, 4, 0.9, 1.9, ['plants/fern', ...FUNGI]); });
  scatter(4, 9, 32, wood(0.6), (x, z) => add(pick(['trees/stump', 'mushrooms/shelf_snag']), x, z, 0.5));

  // --- rocks in families: one big stone, smaller ones leaning on it, pebbles
  scatter(9, 8, 34, wood(1.5, 0.3), (x, z) => {
    add(pick(['rocks/boulder_big', 'rocks/boulder_a', 'rocks/boulder_b', 'rocks/slab']), x, z, 1.4, { y: -0.12, scale: rand(0.75, 1.1) });
    around(x, z, 3, 1.5, 2.3, ['rocks/boulder_c', 'rocks/pebbles', 'rocks/boulder_c'], { y: -0.06 });
    around(x, z, 3, 1.3, 2.4, ['plants/fern', 'plants/grass', 'plants/orchid']);
  });

  // --- forest floor between the trees, and flowers along the paths
  scatter(120, 6, 34, (x, z) => inland(x, z) > 1 && free(x, z, 0.2, -0.3), (x, z) => S.place(pick([...FLOOR, 'plants/fan_bush', 'plants/litter', 'plants/taro_giant']), x, z, { yaw: rand(360), scale: rand(0.75, 1.25) }));
  scatter(26, 5, 32, (x, z) => { const d = pathDistance(x, z); return d > 1.2 && d < 2.6 && !site(x, z, -1) && inland(x, z) > 1 && clear(x, z, 0.2); },
    (x, z) => S.place(pick(['plants/orchid', 'plants/heliconia', 'plants/grass', 'plants/fern', 'rocks/pebbles', 'plants/fan_bush']), x, z, { yaw: rand(360), scale: rand(0.7, 1.05) }));
  scatter(150, 3, 35, (x, z) => pathDistance(x, z) > 1.0 && inland(x, z) > -1 && clear(x, z, 0) && Math.hypot(x - CAMP.x, z - CAMP.z) > CAMP.r - 1 && Math.hypot(x - TEMPLE.x, z - TEMPLE.z) > 5.5 && Math.hypot(x - YARD.x, z - YARD.z) > 4.5,
    (x, z) => S.place('plants/grass', x, z, { yaw: rand(360), scale: rand(0.7, 1.4) }));

  // --- shore: palms leaning out to sea, driftwood, boats, reeds; room left for the ship
  taken.push(...berth, ...view);
  for (let i = 0; i < 34; i++) {
    const a = (i + rand(-0.4, 0.4)) / 34 * Math.PI * 2, r = shoreRadius(Math.cos(a), Math.sin(a)) - rand(3.5, 9), x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (pathDistance(x, z) < 2 || !clear(x, z, 0.8) || site(x, z, 0)) continue;
    const id = pick(['trees/palm_tall', 'trees/palm_lean', 'trees/palm_lean', 'trees/palm_young']);
    add(id, x, z, 0.7, { yaw: -a * 180 / Math.PI + rand(-35, 35), scale: rand(0.85, 1.2) });       // models lean along +x
    if (rand() < 0.6) S.place(pick(['plants/reeds', 'plants/grass', 'plants/fan_bush']), x + rand(-1, 1), z + rand(-1, 1), { yaw: rand(360) });
  }
  add('camp/dugout', -21.5, -30.5, 2, { yaw: 38, tilt: [0, 0] });
  add('camp/dugout', -16.2, -33.6, 2, { yaw: 72, scale: 0.92 });
  S.place('camp/pallet', -19.8, -27.6, { yaw: 20 }).place('camp/basket_lid', -19.6, -27.6, { y: 0.155, yaw: 5 }).place('camp/jar', -20.2, -27.5, { y: 0.155, scale: 0.8 });
  S.place('camp/torch', -17.4, -27.0).place('camp/totem', -14.6, -26.0, { yaw: 160 });
  add('trees/log', 17.5, -29.5, 1.4, { yaw: 70 });
  scatter(13, 32, 42, (x, z) => { const d = inland(x, z); return d < -1 && d > -8 && clear(x, z, 1); }, (x, z) => add(pick(['rocks/boulder_a', 'rocks/boulder_c', 'rocks/slab', 'rocks/boulder_b', 'rocks/pebbles']), x, z, 0.9, { y: -0.12, scale: rand(0.6, 1.1) }));
  return groundHeight;
}
