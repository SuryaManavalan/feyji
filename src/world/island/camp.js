// The cannibal islanders' camp between the beach and the clearing: tents round a roasting pit, stores on a raised deck, a
// palisade against the forest side, and bones, stick watchers and drying faces that all look at the path.
// Local frame: the fire is (about) the origin.
import { CAMP } from './terrain.js';

export function camp(S, at = CAMP) {
  const { put } = S.at(at.x, at.z, at.yaw ?? 0, at.h);
  const g = (id, x, z, yaw = 0, o = {}) => put(id, x, z, { yaw, onGround: true, ...o });
  // --- the roasting pit, long side to the path; a cage waits at its end
  g('cannibal_camp/cook_pit', -0.6, 0.2, -60);
  g('cannibal_camp/cage', 0.3, 4.1, 8);
  g('camp/bench', -2.35, 1.2, -60);
  g('camp/jars', 1.75, 0.75, 130); g('camp/basket', -1.9, 2.9, 10);
  g('cannibal_camp/smoke_rack', 3.1, -6.3, 28);
  g('cannibal_camp/bone_heap', 4.4, -1.6, 0);
  // --- tents, doors toward the fire (their doors face local +z in three.js)
  g('camp/tent_ridge', -4.6, -3.0, 58);
  g('camp/tent_cone', -1.8, -5.5, 14);
  g('camp/lean_to', -4.4, 3.0, 298, {});
  g('camp/tent_ridge', 4.9, -3.6, -52, { scale: 0.92 });
  // --- hides being worked
  g('camp/hide_rack', 2.5, 3.1, -62); g('camp/hide_rack', 6.7, 0.7, -50, { scale: 0.92 });
  g('camp/hide_pile', 2.9, 4.3, 25);
  g('cannibal_camp/face_frame', 4.1, 4.3, 119); g('cannibal_camp/face_frame', 5.6, -0.4, -66, { scale: 0.94 });   // facing the path
  // --- stores: raised deck, pallets, wares on top
  g('camp/platform', -1.6, 5.9, 176);
  put('camp/jar', -2.3, 5.6, { y: 1.0 }); put('camp/basket_lid', -1.5, 5.5, { y: 1.0, yaw: 40 }); put('camp/basket_lid', -0.9, 6.0, { y: 1.0, yaw: 110, scale: 0.85 });
  put('camp/hide_pile', -2.1, 6.3, { y: 1.0, yaw: 12, scale: 0.8 });
  g('camp/pallet_stack', 1.3, 6.2, 14); put('camp/basket', 1.2, 6.2, { y: 0.62 });
  g('camp/pallet', 1.9, 4.9, -24); put('camp/jars', 1.85, 4.95, { y: 0.15, yaw: 200, scale: 0.8 });
  g('camp/pole_stack', -6.6, 0.3, 84); g('camp/jar', -3.0, -1.2, 0, { scale: 0.9 }); g('camp/basket_lid', 2.6, -4.3, 0);
  // --- palisade: an arc on the west side, with a gap where a fence closes it off
  for (const a of [150, 168, 186, 204, 222, 240, 258]) {
    const r = 8.3, t = a * Math.PI / 180;
    g('camp/palisade', Math.cos(t) * r, Math.sin(t) * r, 90 - a);
  }
  g('camp/fence', -5.4, 6.7, 38); g('camp/fence', -3.3, 8.2, 24);
  // --- markers and lights at the ways in: things that look at whoever comes
  g('camp/totem', 6.6, 3.0, -118);
  g('cannibal_camp/watcher', 4.2, 6.5, 48); g('cannibal_camp/watcher', -3.4, -9.0, 100, { scale: 0.95 }); g('cannibal_camp/watcher', -6.7, 5.2, 118, { scale: 1.06 });
  g('cannibal_camp/bone_chimes', 8.0, 4.4, -127); g('cannibal_camp/bone_chimes', -2.4, -9.9, 0, { scale: 0.96 });
  g('cannibal_camp/skull_stakes', 5.5, 7.6, 53); g('cannibal_camp/skull_stakes', 1.7, -9.4, 180);
  for (const [x, z] of [[6.0, 2.5], [2.6, 7.2], [-3.5, -0.3], [0.4, -2.9]]) g('camp/torch', x, z, x * 50);
  g('camp/pole', 7.3, -1.7, 0); g('camp/pole', 7.8, -0.7, 70, { tilt: [0, 6] });
  for (const [id, x, z, s] of [['grass', 5.8, -5.6, 1], ['grass', -6.3, 5.2, 1], ['taro', -6.8, -4.6, 1], ['litter', 3.0, 0.2, 1], ['litter', -3.2, 5.0, 0.9], ['bush', 7.2, -4.4, 1], ['heliconia', -3.9, -5.9, 1]]) g(`plants/${id}`, x, z, x * 91, { scale: s });
}
