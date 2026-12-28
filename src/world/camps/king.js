// The king's war camp (kit camp_king): one way up. Between the gates his guards' tents and table; behind the second the archers'
// stands; round the court fires, banners and what is left of those who came before, and the throne of bones, from which he watches the drum.
// The middle of the court and the approach to the temple (b = 0) stay free.
import { placer, hung } from './place.js';

const K = 'camp_king/';

export function camp(S) {
  const put = placer(S), p = (id, a, b, o) => put(K + id, a, b, o), h = (id, a, b, o) => hung(put, K + id, a, b, o), sea = (a, b) => ({ to: [a - 10, b] });
  // --- before the gates; the palisades that shut them are placed with them (temples/king.js)
  p('gate_post_a', 19.6, -2.9, { ...sea(19.6, -2.9), scale: 1.1 }); p('gate_post_a', 19.6, 2.9, { ...sea(19.6, 2.9), scale: 1.1, turn: 12 });
  p('gate_post_b', 31.8, -7.6, { ...sea(31.8, -7.6), scale: 1.2 }); p('gate_post_b', 31.8, -0.2, { ...sea(31.8, -0.2), scale: 1.2, turn: 180 });
  h('banner_a', 18.0, -4.0, { ...sea(18, -4), turn: 8 }); h('banner_a', 18.0, 4.0, { ...sea(18, 4), turn: -8 }); h('banner_b', 32.8, 1.4, sea(32.8, 1.4)); h('banner_b', 32.6, -9.2, { ...sea(32.6, -9.2), turn: 30 });
  p('trophy_a', 14.0, -3.8, { to: [6, 0] }); p('trophy_b', 17.8, 6.6, { to: [8, 0] });
  // --- between them: where the guards live
  p('war_tent', 31.6, 9.0, { to: [30, 0] }); p('feast', 28.4, -9.2, { to: [29, 0], turn: 10 }); p('rack_a', 25.4, -6.6, { to: [28, 0] }); p('rack_b', 33.4, 5.2, { to: [28, 2] });
  p('brazier_a', 28.0, 5.2, { yaw: 20 }); h('banner_b', 27.6, 8.6, { to: [22, 0], scale: 0.9 });
  // --- behind the second: the archers
  p('archer_stand', 45, 5, { to: [36, 0], scale: 1.1 }); p('archer_stand', 45, -13, { to: [36, -6], scale: 1.1 });
  p('rack_a', 47.2, 11.0, { to: [45, 0] }); p('trophy_b', 48.6, -9.4, { to: [40, -4] });
  // --- the court
  p('throne', 72.0, -8.5, { to: [62, 0], scale: 1.3 }); p('brazier_a', 69.4, -10.8, { yaw: 60 }); p('brazier_a', 74.4, -5.8, { yaw: 100 });
  h('banner_a', 72.6, -12.6, { to: [62, 0] }); h('banner_a', 76.6, -9.2, { to: [62, 0] });
  p('brazier_b', 52.4, -6.8); p('brazier_b', 52.4, 6.8); p('brazier_b', 70.6, 12.6);
  h('banner_b', 51.4, -8.8, sea(51.4, -8.8)); h('banner_b', 51.4, 8.8, sea(51.4, 8.8));
  p('trophy_a', 60.0, -14.0, { to: [62, 0] }); p('trophy_b', 65.4, -14.4, { to: [62, 0] }); p('trophy_a', 57.4, 13.4, { to: [62, 0], scale: 1.05 }); p('rack_b', 53.6, 11.4, { to: [62, 0] });
  for (const [id, a, b] of [['jars', 28.6, 10.8], ['jar', 33.6, 7.0], ['basket_lid', 30.8, -9.6], ['jars', 50.6, 3.8], ['jar', 68.6, 14.2]]) put(`camp/${id}`, a, b, { yaw: a * 40 });
}
