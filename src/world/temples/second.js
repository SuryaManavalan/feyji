// The brick temple beyond the gorge (kit `cham`): one great tower, split open from floor to crown, with the shrine inside it; two slender ones beside it,
// one of them sinking; a stump. Another leans out over the gorge, where it is seen from the landing's side.
// Local frame as in island/temple.js: +z is deeper in, the approach comes from -z; every front looks to -z at yaw 180.
import { at, toward } from '../levels/axis.js';

const TOP = 1.0;                                   // the platform (five 20 cm steps)

export function temple(S, T0) {
  const T = S.at(T0.x, T0.z, T0.yaw, T0.h), { put } = T;
  put('cham/plinth', 0, 0.7); put('cham/stair', 0, -4.45, { yaw: 180 });
  put('cham/tower_split', 0, 0.9, { y: TOP - 0.02, yaw: 180 });
  put('ruins/yoni', 0, 1.0, { y: TOP, yaw: 180 });                                   // waits for its lingam (content/sites.js)
  put('cham/altar', -1.52, 2.42, { y: TOP, yaw: 180, scale: 0.72 }); put('cham/altar', 1.55, 2.38, { y: TOP, yaw: 96, scale: 0.68, tilt: [2, -3] });
  put('plants/fern', 1.7, -0.7, { y: TOP, scale: 0.7 }); put('plants/creeper', -1.5, -0.6, { y: TOP + 0.02, yaw: 60, scale: 0.8 });
  // the door frame of a hall that is gone, and what is left of its walls
  put('cham/gate', 0, -9.4, { onGround: true, yaw: 180, y: -0.05, tilt: [1.5, -1] });
  put('cham/wall_broken', -3.9, -9.2, { onGround: true, yaw: 184, y: -0.08 }); put('cham/wall', 4.0, -9.6, { onGround: true, yaw: 175, y: -0.12, tilt: [0, 2] });
  put('cham/rubble', -4.6, -7.4, { onGround: true, yaw: 40, scale: 0.8 });
  // the others
  put('cham/tower', -7.3, 3.8, { onGround: true, yaw: 176, y: -0.1, scale: 1.06, tilt: [-1.5, 2] });
  put('cham/tower_lean', 7.3, 3.0, { onGround: true, yaw: 118, y: -0.1 });
  put('cham/tower_stump', -7.4, -2.2, { onGround: true, yaw: 100, y: -0.05 });
  put('cham/finial', 3.7, -5.6, { onGround: true, yaw: 30 });
  put('cham/chunk', 5.4, -3.4, { onGround: true, yaw: 70, y: -0.06, scale: 1.25 }); put('cham/chunk', 3.2, -6.9, { onGround: true, yaw: 200, y: -0.08, scale: 0.8 });
  put('cham/rubble', 5.2, -0.9, { onGround: true, yaw: 130, scale: 1.1 });
  put('cham/wall', 2.6, 7.9, { onGround: true, yaw: 6, y: -0.1 }); put('cham/wall_broken', -1.4, 8.1, { onGround: true, yaw: 182, y: -0.1 }); put('cham/chunk', -4.1, 7.4, { onGround: true, yaw: 20, scale: 1.05 });
  // the edge of the gorge
  const [gx, gz] = at(51.4, 8.4);
  S.place('cham/tower_lean', gx, gz, { yaw: toward([gx, gz], at(45, 7.4)) * 180 / Math.PI, y: -0.15, scale: 1.12 });
  for (const [id, a, b, o] of [['cham/tower', 54.5, -11.5, { yaw: 50, y: -0.1, scale: 0.86, tilt: [3, 2] }], ['cham/wall_broken', 52.6, 4.2, { yaw: 100, y: -0.06 }], ['cham/rubble', 52.4, -5.6, { yaw: 40, scale: 0.9 }], ['cham/chunk', 54.6, 5.6, { yaw: 160 }],
    // the stone yard
    ['cham/altar', 63.6, -27.2, { yaw: 20, tilt: [0, 9], y: -0.08 }], ['cham/finial', 69, -27.4, { yaw: 100, scale: 0.8 }], ['cham/chunk', 69.4, -23, { yaw: 10, scale: 0.9 }], ['cham/rubble', 62, -23, { yaw: 0, scale: 0.65 }], ['ruins/block_long', 64.6, -29.2, { yaw: 24 }]]) S.place(id, ...at(a, b), o);
  return { core: { half: [3.4, 0.3, 3.4], at: [...T.world(0, 0.7)], yaw: T0.yaw, y: T.base + 0.45 } };
}
