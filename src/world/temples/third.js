// The drowned temple (kit `candi`): two square terraces rising out of the lagoon, a gate under a guardian face, bells on the corners, and behind them the great
// bell, broken and going down by the stern. Frame: island/temple.js; every front looks to -z at yaw 180.
import { at } from '../levels/axis.js';

const STEP = 1.0;                                   // each terrace (five 20 cm steps)

export function temple(S, T0) {
  const T = S.at(T0.x, T0.z, T0.yaw, T0.h), { put } = T;
  put('candi/terrace_low', 0, 0); put('candi/stair', 0, -6.63, { yaw: 180 });
  put('candi/terrace_high', 0, 0.6, { y: STEP, yaw: 90 }); put('candi/stair', 0, -3.73, { y: STEP, yaw: 180 });
  put('candi/gate', 0, -2.1, { y: STEP * 2 - 0.02, yaw: 180 });
  put('ruins/yoni', 0, 1.2, { y: STEP * 2, yaw: 180 });                              // waits for the broken lingam (content/sites.js)
  put('candi/stupa', 2.4, 3.1, { y: STEP * 2, yaw: 30, scale: 0.86 }); put('candi/stupa_pierced', -2.35, 3.0, { y: STEP * 2, yaw: 10, scale: 0.78 });
  put('candi/stupa_pierced', 4.45, -4.45, { y: STEP, yaw: 40 }); put('candi/stupa_broken', -4.5, -4.45, { y: STEP, yaw: 250 });
  put('candi/stupa_broken', 4.55, 4.5, { y: STEP, yaw: 80, scale: 0.95 }); put('candi/stupa_pierced', -4.5, 4.5, { y: STEP, yaw: 170, scale: 1.04, tilt: [0, -3] });
  put('candi/stupa_great', -0.9, 10.4, { y: -0.45, yaw: 196, tilt: [5, 8] });
  // the street under the water: guards at the foot of the stair, posts, pictures of the ships that came
  put('candi/guardian', 3.0, -8.3, { onGround: true, yaw: 172, y: -0.25, tilt: [0, -7] }); put('candi/guardian', -3.0, -8.2, { onGround: true, yaw: 190, y: -0.55, tilt: [-5, 11], scale: 1.05 });
  for (const [x, z, y, tx, tz] of [[2.7, -11.4, -0.2, 2, -4], [-2.8, -11.8, -0.5, 0, 9], [2.9, -14.8, -0.8, 4, 0], [-2.7, -15.4, -0.15, -3, -2], [2.8, -18.4, -0.3, 0, 12]]) put('candi/post', x, z, { onGround: true, y, yaw: x * 40 + z * 7, tilt: [tx, tz] });
  put('candi/panel_ship', 6.4, -9.3, { onGround: true, yaw: 164, y: -0.15 }); put('candi/panel_dance', -6.6, -9.0, { onGround: true, yaw: 200, y: -0.2, tilt: [0, 3] });
  put('candi/panel_dance', 9.6, -4.6, { onGround: true, yaw: 120, y: -0.35, tilt: [-4, 0] }); put('candi/panel_ship', -9.7, -3.0, { onGround: true, yaw: 246, y: -0.3, tilt: [5, 0] });
  put('candi/rubble', 7.6, 1.6, { onGround: true, yaw: 20, scale: 1.1 }); put('candi/rubble', -7.8, 3.4, { onGround: true, yaw: 140 });
  // bells that slid off into the lagoon
  put('candi/stupa', 13.0, 4.6, { onGround: true, y: -0.75, yaw: 50, scale: 1.5, tilt: [8, -14] }); put('candi/stupa_broken', -12.4, 7.2, { onGround: true, y: -0.35, yaw: 20, scale: 1.25, tilt: [0, 6] });
  put('candi/stupa', -11.8, -8.8, { onGround: true, y: -0.6, yaw: 0, scale: 1.2, tilt: [-10, 6] }); put('candi/stupa_pierced', 14.4, -7.0, { onGround: true, y: -0.5, yaw: 80, scale: 1.15, tilt: [6, 7] });
  // coral where the stone is
  for (const [k, x, z, yaw, s] of [['a', 6.6, -5.0, 0, 1], ['b', -6.7, -6.0, 90, 1.1], ['a', -7.0, 0.4, 200, 0.9], ['b', 7.2, 5.2, 20, 1.2], ['a', 4.7, -9.9, 140, 0.8], ['b', -4.6, -10.6, 250, 0.7], ['a', 11.2, 2.6, 60, 1.1], ['b', -10.6, 5.6, 300, 1], ['a', -5.2, 8.6, 30, 1.2], ['b', 4.4, 9.4, 170, 1.1]])
    put(`candi/coral_${k}`, x, z, { onGround: true, yaw, scale: s });
  // the stone houses on the left (the third camp)
  for (const [id, a, b, o] of [['rubble', 42, -39.4, { yaw: 20 }], ['panel_ship', 37.4, -33.2, { yaw: 60, y: -0.2, tilt: [0, 3] }], ['stupa_broken', 50.6, -40.6, { yaw: 130, y: -0.15 }], ['guardian', 40.4, -41.2, { yaw: 60, y: -0.3, tilt: [6, 4] }]]) S.place(`candi/${id}`, ...at(a, b), o);
  return { core: { half: [5.2, 0.3, 5.2], at: [...T.world(0, 0)], yaw: T0.yaw, y: T.base + 0.4 } };
}
// four walls round a place, no way in but with a maul
export function houses(S, x, z, yaw) {
  const c = Math.cos(yaw), s = Math.sin(yaw);
  for (const [lx, lz, y] of [[0, 2.3, 0], [0, -2.3, 180], [2.3, 0, 90], [-2.3, 0, -90]]) S.place('candi/wall', x + lx * c + lz * s, z - lx * s + lz * c, { yaw: yaw * 180 / Math.PI + y, climb: false });
}
