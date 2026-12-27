// The masonry yard: blocks somebody was salvaging, stacked to useful heights. This is the movement test course, so
// the heights matter: 20 cm step, 48 cm jump, 96 cm ledge, 1 m vault wall, 1.9 m tall mantle, all from flat ground.
import { YARD } from './terrain.js';

export function yard(S) {
  const { put } = S.at(YARD.x, YARD.z, -18, YARD.h);
  const B = 0.48;                                             // height of a 'block' / 'block_long'
  // 20 cm: a paved pad to walk up onto
  put('ruins/paving', -3.0, 0.4, { y: 0.10, yaw: 3 });
  // 48 cm -> 96 cm -> ledge: a stepped stack, laid in bond
  put('ruins/block_long', -0.55, 0.0);
  put('ruins/block_long', -0.55, 0.55, { yaw: 1 });
  for (const [x, z, w] of [[0.95, 0, 0], [0.95, 0.55, 1.5], [2.45, 0.0, -1], [2.45, 0.55, 0.5]]) put('ruins/block_long', x, z, { yaw: w });
  for (const [x, z, w] of [[0.75, 0.27, 91], [1.30, 0.27, 89], [1.85, 0.27, 90], [2.40, 0.27, 92], [2.95, 0.27, 90]]) put('ruins/block_long', x, z, { y: B, yaw: w, scale: 1 });
  // a loose pile on the ledge's far end
  put('ruins/block', 2.75, 0.25, { y: 2 * B, yaw: 24 });
  put('ruins/block_broken', 2.7, 0.3, { y: 3 * B, yaw: -35, scale: 0.85 });
  // vault wall: sprint at it
  put('ruins/wall_low', -2.6, 4.2, { yaw: 12 });
  // tall mantle: cubes three high, the top course set across
  for (const [x, z] of [[-0.35, -3.6], [0.35, -3.6], [-0.35, -4.3], [0.35, -4.3]]) for (let k = 0; k < 2; k++) put('ruins/block_cube', x, z, { y: k * 0.655, yaw: (x + z + k) * 3 % 3 });
  put('ruins/block_long', 0, -3.62, { y: 1.31, yaw: 0.6, scale: 1 });
  put('ruins/block_long', 0, -4.22, { y: 1.31, yaw: 180 });
  // working clutter: rollers, a loaded pallet, ropes of poles
  put('camp/pole_stack', -4.9, -2.2, { yaw: 72, onGround: true });
  put('camp/pallet', 3.4, -2.6, { yaw: 28 });
  put('ruins/block', 3.4, -2.6, { y: 0.155, yaw: 34, scale: 0.92 });
  put('camp/pallet_stack', 4.7, -1.4, { yaw: -12 });
  put('ruins/block', 1.8, -2.4, { yaw: 63 });
  put('ruins/block_broken', -1.9, -2.2, { yaw: 14, y: -0.04, tilt: [0, 7] });
  // the shrine's missing stone, never delivered: dragged to the yoni in the temple it finishes the shrine (content/sites.js)
  put('ruins/lingam', 4.2, -4.4, { onGround: true, y: 0.15, tilt: [90, 52] });
  put('ruins/cairn', 4.6, 2.9, { yaw: 50 });
  put('ruins/rubble', 0.6, 3.3, { yaw: 80, scale: 0.9 });
  put('camp/basket', -3.9, -1.3, { yaw: 10 });
  for (const [id, x, z] of [['grass', -1.3, 2.0], ['grass', 3.7, 1.0], ['fern', 1.2, -5.2], ['reeds', -4.2, 2.7], ['creeper', 2.1, 4.4]]) put(`plants/${id}`, x, z, { onGround: true, yaw: x * 60 });
}
