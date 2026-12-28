// The ochre people (kit camp_second): they live over the ground. Two huts and a store on stilts at the back, a rope walk between them, the paint place and
// the fire under them, and at the far end, where everybody can see it, the cage. Nothing stands within 4 m of the fire on the way in.
import { at, toward } from '../levels/axis.js';
import { placer } from './place.js';

const K = 'camp_second/', FIRE = [73.4, 23.6];

// h: the height of the levelled ground; returns the cage (levels/second.js: story)
export function camp(S, h) {
  const put = placer(S), p = (id, a, b, o) => put(K + id, a, b, o);
  // --- the huts in the air: long hut, rope walk and store hang together, so they stand in one frame, its +x along the row
  const from = at(75.2, 30.8), F = S.at(...from, toward(from, at(68.4, 29.6)) * 180 / Math.PI - 90, h);
  F.put(`${K}hut_a`, 0, 0); F.put(`${K}walk`, 3.95, 0); F.put(`${K}hut_b`, 7.15, 0);
  p('hut_a', 65.2, 23.6, { to: FIRE, scale: 0.92 });
  p('watch', 66.0, 16.4, { to: [58, 8] });
  // --- the ground: fire, paint, skins
  p('hearth', ...FIRE, { yaw: 25 });
  p('ochre_bench', 70.4, 26.2, { to: FIRE });
  p('skin_rack_a', 79.8, 21.8, { to: FIRE }); p('skin_rack_b', 78.4, 18.6, { to: [71, 18] });
  // --- the cage, the big screens round it: a stage
  const cage = p('cage', 80, 27, { yaw: 30 });
  p('screen_a', 82.3, 29.4, { to: [80, 27] }); p('screen_b', 79.0, 30.4, { to: [80, 27], turn: 8 });
  p('post_a', 82.4, 25.2, { to: FIRE });
  // --- the way in
  p('standard_a', 72.3, 14.2, { to: [66, 8] }); p('standard_b', 67.2, 12.6, { to: [66, 6], turn: 70 });
  p('post_a', 74.8, 16.6, { to: [66, 8] }); p('post_b', 68.0, 19.2, { to: [66, 8] });
  for (const [id, a, b, o] of [['jars', 71.6, 28.6], ['basket_lid', 66.9, 27.4], ['basket', 77.2, 30.0], ['jar', 67.9, 21.0]]) put(`camp/${id}`, a, b, { yaw: a * 57, ...o });
  return cage;
}

// the hollow on the near side: where the ones who watch the path sleep
export function hollow(S) {
  const put = placer(S), p = (id, a, b, o) => put(K + id, a, b, o), fire = [27, 13];
  p('hearth', ...fire, { yaw: 70 });
  p('hut_b', 32.0, 15.6, { to: fire, scale: 0.94 });
  p('screen_a', 24.8, 18.6, { to: fire }); p('screen_b', 21.8, 14.6, { to: fire });
  p('skin_rack_b', 31.4, 9.6, { to: fire, turn: 20 }); p('post_b', 28.2, 17.4, { to: fire }); p('standard_b', 20.2, 9.8, { to: [18, 1], turn: 60, scale: 0.9 });
  put('camp/basket', 29.6, 17.0); put('camp/jar', 23.0, 16.9);
}
