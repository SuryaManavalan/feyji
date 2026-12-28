// The people on the hero's ship (data): who (content/characters.js), what they talk about (content/dialogue.js) and
// where they stand. at: [x toward the bow, z to starboard] in the ship's frame, deck: 'main' | 'aft' | 'hold' (world/island/landing.js),
// look: degrees from the bow toward starboard. Read by content/hunts.js (`people`).
import { SHIP } from '../world/island/landing.js';
import { SEA } from '../world/island/terrain.js';

const CREW = {
  longboat: [
    { who: 'ship_master', tree: 'master', at: [1.35, 1.0], deck: 'main', look: 125 },         // by the mast, watching the plank
    { who: 'ship_cook', tree: 'cook', at: [-0.25, 1.0], deck: 'hold', look: 0 },               // at his hearth below deck
    { who: 'oarsman', tree: 'oarsman', at: [1.7, -1.75], deck: 'main', look: 75 },            // back to the port rail, by the oars
    { who: 'helmsman', tree: 'helmsman', at: [-6.27, 1.21], deck: 'aft', look: 8 },           // his hand on the steering oar
  ],
};

// ship frame -> level: {who, tree, position: [x, y, z], facing (rad)}
export function onShip({ at: [lx, lz], deck, look, ...rest }, S = SHIP) {
  const t = S.yaw * Math.PI / 180, c = Math.cos(t), s = Math.sin(t);
  return { ...rest, position: [S.x + lx * c + lz * s, SEA + S[deck], S.z - lx * s + lz * c], facing: t - look * Math.PI / 180 + Math.PI / 2 };
}
// everyone aboard, except those who are ashore: without: [archetypes]
// island: they talk about that one (content/story/talk.js)
export const crew = (S = SHIP, without = [], island = null) => (CREW[S.model.split('/')[0]] ?? []).filter((p) => !without.includes(p.who)).map((p) => onShip(island ? { ...p, tree: `${island}.${p.tree}` } : p, S));
