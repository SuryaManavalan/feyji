// The lightless (kit camp_night): pits, nests, hands in chalk, bones that tell them who comes. No fire of theirs anywhere; in the middle of the village, by the
// one lamp nobody could carry off, lies the heap of all the others. Strings lead from place to place, as they lead them.
import { placer, hung } from './place.js';

const K = 'camp_night/', LAMP = [44, 15];

export function camp(S) {
  const put = placer(S), p = (id, a, b, o) => put(K + id, a, b, o), h = (id, a, b, o) => hung(put, K + id, a, b, o);
  // --- the village: every mouth turned away from the lamp
  p('pit_a', 37.6, 17.6, { to: LAMP, turn: 200 }); p('pit_a', 50.6, 24.6, { to: LAMP, turn: 150, scale: 1.06 });
  p('pit_b', 41.8, 24.4, { to: LAMP, turn: 115 }); p('pit_b', 51.4, 14.4, { to: [58, 19], scale: 0.92 });
  p('nest_a', 40.0, 12.8, { yaw: 40 }); p('nest_b', 36.4, 22.0, { yaw: 100 }); p('nest_b', 47.6, 21.0, { yaw: 10, scale: 0.9 });
  p('lamp_heap', 48.0, 13.0, { to: LAMP });
  h('skins_a', 40.0, 8.0, { to: [42, 0] }); h('skins_a', 46.8, 7.6, { to: [42, 0], turn: -14 }); h('skins_b', 36.4, 13.4, { to: LAMP }); h('skins_b', 54.6, 17.2, { to: [46, 16] });
  p('listener', 42.0, 18.4, { to: LAMP }); p('chimes_a', 47.0, 18.4, { yaw: 50 }); p('stone_b', 39.4, 26.6, { to: LAMP, scale: 1.1 });
  // --- along the way: strings to walk by, bones to hear by, somebody listening
  p('guide_a', 42.4, 0.4, { to: [36, 2] }); p('guide_a', 43.8, 4.8, { to: [36, 6] }); p('guide_b', 41.7, -2.6); p('guide_a', 37.3, -5.6, { to: [44, -8] });
  p('guide_a', 60.6, 21.9, { to: [58, 16] }); p('guide_b', 57.9, 22.9); p('guide_b', 74.7, 5.4, { yaw: 60 });
  p('stone_a', 12.2, 10.6, { to: [10, 1] }); p('chimes_b', 22.4, 5.4, { to: [10, 1] }); p('listener', 29.4, -11.8, { to: [24, -3] });
  p('chimes_a', 32.0, -17.8, { yaw: 200 }); p('nest_a', 40.6, -11.2, { yaw: 160 }); h('skins_b', 39.9, -16.4, { to: [36, -17] });
  p('listener', 36.6, 4.8, { to: [40, 0] }); p('stone_a', 62.4, 15.4, { to: [57, 21], scale: 1.15 }); p('stone_b', 71.4, 20.0, { to: [66, 19] });
  h('skins_a', 63.6, 27.4, { to: [58, 20] }); p('chimes_b', 66.0, 12.6, { to: [72, 8] }); p('listener', 69.4, 4.6, { to: [73, 2] });
}
