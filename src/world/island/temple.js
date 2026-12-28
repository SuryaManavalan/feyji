// The ruined temple: a processional way between columns, a stepped terrace, and a roofless corbelled shrine on it.
// Local frame: +z is deeper into the temple, the approach comes from -z.
import { TEMPLE } from './terrain.js';

const TOP = 1.0;                                   // terrace height (five 20 cm steps)

// at: {x, z, h, yaw (deg)}: anywhere, facing any way
export function temple(S, at = TEMPLE) {
  const T = S.at(at.x, at.z, at.yaw ?? 0, at.h);
  const { put } = T;

  // --- terrace: low laterite walls round an earth core (filled in by the island), paved on top
  for (const s of [-1, 1]) {
    for (const z of [-2.4, 0, 2.4]) put('ruins/wall_low', s * 3.55, z, { yaw: 90 * s });
    put('ruins/wall_low', s * 2.55, -3.55, { yaw: 180 });
    put('ruins/wall_low', s * 2.4, 3.55);
    for (const z of [-3.6, 3.6]) {                                                // corner stones, piled
      put('ruins/block_cube', s * 3.62, z, { y: -0.06, yaw: 4 * s });
      put('ruins/block_cube', s * 3.60, z, { y: 0.58, yaw: -6 * s, scale: 0.92 });
    }
  }
  put('ruins/wall_low', 0, 3.55);
  put('ruins/steps', 0, -4.35, { yaw: 180 });
  for (const x of [-2.42, 0, 2.42]) for (const z of [-2.42, 0, 2.42]) put('ruins/paving', x, z, { y: TOP - 0.10, yaw: 90 * ((x + z * 3) % 4 | 0) });

  // --- shrine: gate in front, walls on three sides, one fallen in
  put('ruins/arch', 0, -1.35, { y: TOP - 0.02 });
  put('ruins/wall', -2.02, 0.65, { y: TOP, yaw: 90 });
  put('ruins/wall_broken', 2.02, 0.65, { y: TOP, yaw: 90 });
  put('ruins/wall_window', 0, 2.35, { y: TOP, yaw: 180 });
  put('ruins/yoni', 0, 1.0, { y: TOP, yaw: 180 });                                 // waits for its lingam (content/sites.js)
  put('ruins/frieze', 0, 2.33, { y: TOP + 2.18, yaw: 180 });
  put('ruins/rubble', 3.0, 1.3, { y: TOP - 0.02, yaw: 40, scale: 0.72 });
  put('camp/jar', -1.1, 1.5, { y: TOP, scale: 0.85 });
  put('mushrooms/red_cluster', 1.35, 1.75, { y: TOP, yaw: 60 });
  put('plants/fern', -1.4, -0.4, { y: TOP, scale: 0.8 });
  put('plants/creeper', 1.0, 0.2, { y: TOP + 0.02, yaw: 30, scale: 0.8 });
  // corner columns on the terrace
  put('ruins/pillar', -3.0, -2.95, { y: TOP, scale: 0.86 });
  put('ruins/pillar_broken', 3.0, -2.95, { y: TOP, scale: 0.86, yaw: 200 });
  put('ruins/pillar_fig', -3.0, 2.95, { y: TOP, scale: 0.86, yaw: 70 });

  // --- processional way: paving sunk into the path, columns in pairs, no pair intact
  for (let i = 0; i < 3; i++) put('ruins/paving', [0.05, -0.12, 0.10][i], -6.6 - i * 2.5, { y: -0.07, yaw: [2, 92, -3][i], onGround: true, tilt: [[0.6, 0], [0, -0.8], [-0.8, 0.8]][i] });
  put('ruins/pillar', -2.35, -6.6, { onGround: true, yaw: 5 });
  put('ruins/pillar_broken', 2.35, -6.6, { onGround: true, yaw: 80 });
  put('ruins/pillar_broken', -2.40, -9.4, { onGround: true, yaw: 160, scale: 0.95 });
  put('ruins/pillar_fig', 2.45, -9.4, { onGround: true, yaw: 210 });
  put('ruins/pillar_fallen', -4.6, -8.3, { onGround: true, yaw: 62 });
  put('ruins/stele', 3.0, -12.2, { onGround: true, yaw: 194, tilt: [3, -4] });
  put('ruins/cairn', -2.7, -12.0, { onGround: true, yaw: 25 });

  // --- precinct: an outer gate lost to the forest, wall stubs, tumbled stones
  put('ruins/arch_broken', -7.6, -2.0, { onGround: true, yaw: 82 });
  put('ruins/wall_broken', -7.7, 2.0, { onGround: true, yaw: 86 });
  put('ruins/wall', -7.4, 5.6, { onGround: true, yaw: 96, tilt: [0, 2] });
  put('ruins/wall_broken', 7.4, 3.6, { onGround: true, yaw: -88 });
  put('ruins/wall_low', 7.5, 0.4, { onGround: true, yaw: 92 });
  put('ruins/rubble', 6.6, 6.2, { onGround: true, yaw: 130, scale: 1.15 });
  put('ruins/rubble', -5.9, -5.0, { onGround: true, yaw: 10 });
  for (const [id, x, z, yaw, tilt, y] of [
    ['block', 4.9, -5.4, 25, [4, 0], -0.05], ['block_long', 5.6, -3.0, 74, [0, 5], -0.08], ['block_broken', 4.6, -7.9, 140, [-6, 4], -0.06],
    ['block', -5.1, 5.2, 60, [0, -8], -0.10], ['block_broken', 5.4, 4.8, 15, [10, 0], -0.08], ['frieze', -5.6, 0.2, 100, [0, 14], -0.02],
    ['block_cube', 4.8, 1.2, 38, [0, 0], -0.10], ['block', -4.7, -10.9, 12, [0, 6], -0.12]]) put(`ruins/${id}`, x, z, { onGround: true, yaw, tilt, y });
  for (const [id, x, z, s] of [['fern_big', -5.4, 2.4, 1], ['taro', 5.6, -0.6, 1], ['nest_fern', 6.3, 5.0, 1.1], ['fern', 3.3, -8.0, 1], ['orchid', -3.2, -5.6, 1], ['fern', -3.4, -9.6, 0.9],
    ['heliconia', 4.4, -10.2, 1], ['bush_fine', -6.2, -8.6, 1], ['creeper', -4.2, -6.4, 1.1], ['grass', 1.7, -8.0, 1], ['grass', -1.6, -10.6, 1.1], ['grass', 1.6, -5.4, 0.8]]) put(`plants/${id}`, x, z, { onGround: true, yaw: x * 77, scale: s });
  put('mushrooms/funnels', -4.1, -9.5, { onGround: true });
  put('mushrooms/blue_troop', 4.0, 2.6, { onGround: true });
  return { core: { half: [3.45, TOP / 2 - 0.02, 3.45], at: [...T.world(0, 0)], yaw: at.yaw ?? 0, y: T.base + TOP / 2 - 0.05 } };
}
