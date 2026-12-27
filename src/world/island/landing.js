// The landing: the hero's ship run onto the sand on the eastern beach, where the player arrives (content/hunts.js start), a boarding plank down to it.
// Local frame: the ship's own (x toward the bow, z to starboard, y = 0 at the waterline); bow to the island.
import { SEA } from './terrain.js';

export const LANDING = { angle: -29, r: 45 };                 // where the ship's middle lies, seen from the island's
// the ships that can lie there (same frame, so the same plank foot on the sand): models, deck heights (m above the
// water; fore null = no foredeck), length and half beam (m), stairs [name, side z, from x (main deck), to x, onto deck],
// stores [deck, kit model, x, z, options] put on deck
export const SHIPS = {
  // level one: a plain patrol boat on a routine run (assets/environment/longboat)
  // hold: the galley below the main deck (floor height), down the hatch's stairs (from its aft end x -3.75, forward to x -1.0)
  longboat: { model: 'longboat/boat', plank: 'longboat/gangplank', main: 1.65, aft: 2.35, fore: null, hold: -0.6, hatch: [-3.75, -0.95, 0.42],
    waterline: { from: -7.5, to: 7.5, half: [0, 0, 0.57, 1.21, 1.68, 1.97, 2.1, 2.15, 2.15, 2.08, 1.92, 1.62, 1.15, 0.51, 0, 0] },   // inside the planking (the sea stays out: atmosphere dry)
    length: 17, beam: 2.75,
    stairs: [['quarterdeck', 1.55, -2.6, -5.1, 'aft'], ['quarterdeck, port', -1.55, -2.6, -5.1, 'aft'], ['hatch, down to the hold', 0, -4.15, -0.3, 'hold']], stores: [] },
  // Murugan's peacock galley: the king's ship, kept for later (assets/environment/ship)
  galley: { model: 'ship/galley', plank: 'ship/gangplank', main: 2.0, aft: 3.3, fore: 2.9, length: 22, beam: 3.1,
    stairs: [['quarterdeck', 1.95, -2.2, -5.6, 'aft'], ['quarterdeck, port', -1.95, -2.2, -4.95, 'aft'], ['foredeck', 1.7, 3.3, 5.5, 'fore'], ['foredeck, port', -1.7, 3.3, 5.5, 'fore']],
    stores: [['main', 'camp/jars', -2.2, -0.2, { yaw: 40, scale: 0.8 }], ['main', 'camp/basket_lid', 0.9, -2.05, { yaw: 30 }], ['main', 'camp/jar', 1.7, -2.15, { yaw: 80 }],
      ['main', 'camp/jar', 2.4, -2.05, { yaw: 10, scale: 0.85 }], ['main', 'camp/basket', 1.3, 2.15, { yaw: 70 }], ['aft', 'camp/basket_lid', -5.4, -1.75, { yaw: 15, scale: 0.8 }]] },
};
export const BOAT = 'longboat';                    // the level-one ship ('galley': the peacock, for later)
const a = LANDING.angle * Math.PI / 180;
export const SHIP = { x: Math.cos(a) * LANDING.r, z: Math.sin(a) * LANDING.r, yaw: 180 - LANDING.angle, ...SHIPS[BOAT] };
// circles kept free by the scatter in jungle.js: the ground the ship and its plank need, and the view of the bow from the path
const circles = (L) => L.map(([lx, lz, r]) => {
  const t = SHIP.yaw * Math.PI / 180, c = Math.cos(t), s = Math.sin(t);
  return { x: SHIP.x + lx * c + lz * s, z: SHIP.z - lx * s + lz * c, r };
});
export const berth = circles([[-6, 0, 4], [0, 0, 4.5], [5, 0, 4.5], [10, 0, 3.5], [13, 0, 3], [2, 5, 1.6], [4.5, 7, 1.6], [7, 9, 1.8], [9.5, 11, 1.6]]);
export const view = circles([[12, 6, 4.5], [15.5, 2, 3], [16, 9, 3]]);

export function landing(S) {
  const { put } = S.at(SHIP.x, SHIP.z, SHIP.yaw, SEA);
  put(SHIP.model, 0, 0);
  put(SHIP.plank, 0, 0);
  // stores on deck, clear of the gate, the stairs and the hatch
  for (const [deck, id, x, z, o = {}] of SHIP.stores) put(id, x, z, { y: SHIP[deck] + (o.up ?? 0), ...o });
}
