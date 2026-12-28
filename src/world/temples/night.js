// The temple of the dark island (kit `basalt`): nothing here was built, all of it is cut out of living rock. A colossus lies in the hill: the shrine stands
// under its face, and its hand, far out in front, holds the fifth lamp. Frame: island/temple.js; every front looks to -z at yaw 180.
import { at } from '../levels/axis.js';

const TOP = 1.0;
// The five lamps, in the order the story lights them: [inland, right, model, yaw]. The flame burns in the stone bowl, whose rim is 1.35 m over the ground
// (gameplay/systems/FireSystem.js, POST.h; the kit's RIM). Yaw: the bowl looks at the path; the stone rises behind it.
export const LAMPS = [[19, 3, 'lamp_columns', 72], [36, -17, 'lamp_pillar', 138], [44, 15, 'lamp_pillar_broken', 62], [66, 19, 'lamp_columns', 40], [71.4, -3.6, 'lamp_hand', 119]];
export const lamps = () => LAMPS.map(([a, b, m]) => ({ at: at(a, b), stone: `basalt/${m}` }));

export function temple(S, T0) {
  const T = S.at(T0.x, T0.z, T0.yaw, T0.h), { put } = T;
  const put3 = (x, y, z) => { const [wx, wz] = T.world(x, z); return [wx, T.base + y, wz]; };
  put('basalt/shelf', 0, 0.2, { yaw: 180 }); put('basalt/steps', 0, -4.37, { yaw: 180 });
  put('basalt/great_face', 0, 5.6, { y: 0.6, yaw: 180 });
  put('ruins/yoni', 0, 1.1, { y: TOP, yaw: 180 });                                   // waits for its lingam (content/sites.js)
  // on both sides the hill breaks into columns; one door goes down into it
  put('basalt/doorway', 7.4, 1.4, { onGround: true, yaw: 118, y: -0.1 });
  put('basalt/columns', -6.6, 4.4, { onGround: true, yaw: 20, y: -0.1 }); put('basalt/columns', 5.9, 7.4, { onGround: true, yaw: 200, y: -0.3, scale: 1.2 });
  put('basalt/columns_wall', -6.6, 0.5, { onGround: true, yaw: 98, y: -0.1 }); put('basalt/columns_low', -5.4, -2.6, { onGround: true, yaw: 40 });
  put('basalt/slab_eye', 4.0, -6.0, { onGround: true, yaw: 166, y: -0.1 }); put('basalt/slab_spiral', -4.2, -6.4, { onGround: true, yaw: 198, y: -0.1 });
  put('basalt/slab_spiral', 5.3, -9.6, { onGround: true, yaw: 150, y: -0.25, scale: 0.85, tilt: [0, 6] }); put('basalt/slab_eye', -4.9, -10.2, { onGround: true, yaw: 205, y: -0.3, scale: 0.8, tilt: [-4, -5] });
  put('basalt/shards', 5.0, -3.6, { onGround: true, yaw: 60 }); put('basalt/columns_low', 7.0, -4.4, { onGround: true, yaw: 10, scale: 0.8 });
  for (const [a, b, m, yaw] of LAMPS) S.place(`basalt/${m}`, ...at(a, b), { yaw });
  for (const [id, a, b, o] of [['columns', 32, -19.4, { yaw: 20, scale: 0.8 }], ['slab_spiral', 40.5, -20, { yaw: 150 }], ['slab_eye', 62, 22.4, { yaw: 30 }], ['columns', 71, 22, { yaw: 100, scale: 0.9 }], ['doorway', 56, 13.4, { yaw: 215, y: -0.2, scale: 0.9 }], ['shards', 63, -9, { yaw: 40 }],
    ['columns_low', 33.5, 6.4, { yaw: 60 }], ['slab_eye', 27, -9.4, { yaw: 70, scale: 0.9 }], ['columns_low', 49, -19, { yaw: 0 }],
    // the stone yard, and the loose blocks for the grave (content/sides.js)
    ['block', 55, -27, { yaw: 20 }], ['block', 55.3, -26.8, { yaw: 44, y: 0.46 }], ['shards', 61, -28, { yaw: 70 }], ['slab_spiral', 62.4, -23, { yaw: 100, y: 0.3, tilt: [0, 74], scale: 0.8 }], ['columns_low', 54, -22, { yaw: 0, scale: 0.8 }],
    ['block', 26, 14, { yaw: 0 }], ['block', 30, 17, { yaw: 40 }], ['block', 24, 19, { yaw: 80 }], ['block', 33, 12, { yaw: 20 }], ['block', 29, 22, { yaw: 60 }]]) S.place(`basalt/${id}`, ...at(a, b), o);
  return { core: { half: [2.9, 0.3, 2.9], at: [...T.world(0, 0.2)], yaw: T0.yaw, y: T.base + 0.4 },
    // where the sunrise scene stands and looks (content/story/scenes.js); the face looks down the approach, out to sea
    marks: { face: { at: put3(-1.6, 2.5, -9.2), look: put3(0, 4.7, 3.4) } } };
}
