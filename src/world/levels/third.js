// The third island: a drowned temple in the middle of a shallow lagoon, and round it three camps, each with a piece of the broken lingam:
// one behind a wooden wall, one under raised platforms, one shut inside walls that need the maul. They can be taken in any order.
import { land } from '../island/terrain.js';
import { temple, houses } from '../temples/third.js';
import { hall, rafts, shells, DECKS as LOOKOUTS } from '../camps/third.js';
import { banners } from '../../content/sides.js';
import { jungle } from '../island/jungle.js';
import { at, approach } from './axis.js';
import { MOODS } from '../sky/moods.js';

const P = (...L) => L.map(([a, b]) => at(a, b));
const site = (id, a, b, r, h, o = {}) => { const [x, z] = at(a, b); return { id, x, z, r, h, ...o }; };
const LAGOON = site('lagoon', 58, 0, 24, -1.36), T = site('temple', 58, 0, 12.5, -1.36);
const WOOD = site('wood', 36, 36, 7.5, 0.5, { bare: true }), DECKS = site('decks', 94, 8, 8, 0.6, { bare: true }), WALLS = site('walls', 44, -36, 7, 0.45, { bare: true });

const L = land({
  biome: 'third',
  shore: 58, wobble: [[2.2, 3, 0.6], [2.4, 4, 1.3]], berth: true, hills: 1.3, size: 150, cells: 300, open: [...at(14, 0), 8],
  sites: [LAGOON, T, WOOD, DECKS, WALLS],
  paths: [P([2, -1], [10, 1], [20, 0], [31, 0]), P([20, 0], [27, 14], [36, 28]), P([20, 0], [28, -16], [40, -28]), P([36, 28], [56, 32], [78, 24], [90, 12]), P([40, -28], [62, -30], [82, -18], [92, -2])],
});

export default {
  land: L, spawn: at(8, 0), kits: ['sacred', 'candi', 'camp_third'],
  ...MOODS.third,                                                   // light and air: world/sky/moods.js
  compose(S) {
    const put = (id, a, b, o = {}) => { const [x, z] = at(a, b); S.place(id, x, z, o); return S.items.get(id)?.list.at(-1); };
    const t = temple(S, { ...T, yaw: approach(at(58, 0), at(34, 0)) });
    hall(S); rafts(S); shells(S);
    // 3: shut in on four sides
    houses(S, ...at(46, -37), -BASE);
    const stone = (k, a, b, tilt) => put(S.kits.get('sacred')?.has(`lingam_${k}`) ? `sacred/lingam_${k}` : 'ruins/block', a, b, { y: 0.15, tilt });
    stone('base', 36, 38.5, [0, 0]); stone('middle', 93, 5, [90, 30]); stone('top', 46, -37, [90, 70]);
    const keep = [[8, 0, 5], [33, 0, 4]].map(([a, b, r]) => { const [x, z] = at(a, b); return { x, z, r }; });
    jungle(S, { land: L, seed: 47, density: 0.8, keep: [...keep, ...banners('third')], wild: (x, z) => L.groundHeight(x, z) > -0.9 || Math.hypot(x - LAGOON.x, z - LAGOON.z) > 30 });
    return { ...t, site: 'broken', decks: LOOKOUTS.map(([a, b]) => at(a, b)) };
  },
};
const BASE = 29 * Math.PI / 180;
