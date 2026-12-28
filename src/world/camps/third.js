// The tide people (kit camp_third) in three places, a piece of the broken lingam in each:
//   hall    the bone hall: a ring of driftwood round the ribs of a whale; the foot of the lingam lies under the ribs, the skull watches the gate
//   rafts   the raft village: look-outs, huts and canoes on stilts; the middle piece is on the ground between them, in everybody's sight
//   shells  the shell grounds: nets hung like curtains round stone houses that aren't theirs, shell heaps, the table of finds; the head is walled in there
import { at } from '../levels/axis.js';
import { placer } from './place.js';

const K = 'camp_third/';
export const DECKS = [[96, 3], [98, 11], [90, 14]];

export function hall(S) {
  const put = placer(S), p = (id, a, b, o) => put(K + id, a, b, o), C = [36, 36], gate = [36, 27];
  const [cx, cz] = at(...C), [gx, gz] = at(...gate), back = Math.atan2(gz - cz, gx - cx), N = 14;
  for (let i = 0; i < N; i++) {
    const a = back + (30 + i * 300 / (N - 1)) * Math.PI / 180, r = 7.3 + 0.25 * Math.sin(i * 2.3);
    S.place(`${K}drift_wall_${i % 4 === 2 ? 'b' : 'a'}`, cx + Math.cos(a) * r, cz + Math.sin(a) * r, { yaw: 90 - a * 180 / Math.PI + 4 * Math.sin(i * 5), scale: 1.03 + 0.05 * Math.sin(i * 3.7) });
  }
  for (const [k, a, b, s, t] of [['a', 36.0, 35.2, 1.06, 0], ['a', 36.1, 37.2, 0.98, 183], ['b', 36.2, 39.9, 1.0, 0], ['a', 36.0, 41.6, 0.84, 176]]) p(`rib_arch_${k}`, a, b, { to: [a, 20], turn: t, scale: s });
  p('whale_skull', 41.2, 36.0, { to: [40.6, 28] });
  p('fish_rack', 31.4, 34.6, { to: C }); p('pearl_table', 32.0, 40.4, { yaw: 30 });
  p('post_a', 32.3, 27.8, { to: [28, 18] }); p('post_a', 39.9, 27.6, { to: [30, 18], scale: 0.9 }); p('fish_trap_b', 40.4, 30.8, { yaw: 60 });
  put('camp/jars', 39.9, 39.8, { yaw: 60 }); put('camp/basket', 31.0, 37.6);
}

export function rafts(S) {
  const put = placer(S), p = (id, a, b, o) => put(K + id, a, b, o), looks = [[84, 0], [88, 14], [82, 20]];
  DECKS.forEach(([a, b], i) => p('deck', a, b, { to: looks[i], scale: 1.08 }));
  p('raft_hut_a', 101.0, 6.2, { to: [94, 8], turn: 90 }); p('raft_hut_b', 89.4, 1.8, { to: [93, 6] });
  p('canoe_rack', 95.4, 15.4, { to: [94, 8] }); p('net_poles_b', 92.6, 0.2, { yaw: 20 });
  p('fish_trap_a', 97.4, 7.0, { yaw: 35 }); p('fish_trap_b', 99.4, 2.8, { yaw: 140 }); p('fish_trap_a', 87.6, 6.6, { yaw: 110, scale: 0.9 }); p('post_b', 86.6, 9.6, { to: [80, 18] });
  put('camp/basket', 94.6, 1.4); put('camp/basket_lid', 87.0, 3.8); put('camp/jar', 99.0, 13.8);
}

export function shells(S) {
  const put = placer(S), p = (id, a, b, o) => put(K + id, a, b, o), C = [46, -37];
  p('shell_heap_a', 41.4, -44.0, { to: [40, -30], scale: 1.5 }); p('shell_heap_a', 52.2, -38.6, { to: C, scale: 1.2 }); p('shell_heap_b', 37.4, -35.8, { to: [40, -30], scale: 1.35 });
  p('shell_heap_b', 43.4, -40.4, { yaw: 40 }); p('shell_heap_b', 49.8, -42.6, { yaw: 160 }); p('shell_heap_b', 49.6, -28.4, { yaw: 250, scale: 1.2 });
  p('net_poles_a', 47.6, -42.6, { to: C }); p('net_poles_a', 51.6, -33.2, { to: C, scale: 0.95 }); p('net_poles_b', 37.6, -41.0, { yaw: 50, scale: 0.92 });
  p('fish_rack', 36.4, -31.4, { to: C, scale: 0.95 }); p('pearl_table', 44.2, -30.8, { yaw: 70 }); p('post_b', 36.9, -28.0, { to: [30, -18] }); p('fish_trap_b', 39.6, -45.2, { yaw: 200 });
  put('camp/basket', 49.4, -30.4); put('camp/jars', 38.6, -43.4, { yaw: 100 });
}

export function camp(S) { hall(S); rafts(S); shells(S); return DECKS.map(([a, b]) => at(a, b)); }
