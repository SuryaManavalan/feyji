// The night island: no sun until its five old lamps burn again. A way winds uphill from lamp to lamp to the temple; off it, the stone yard and the dead village.
import { land } from '../island/terrain.js';
import { temple, lamps, LAMPS } from '../temples/night.js';
import { camp } from '../camps/night.js';
import { banners } from '../../content/sides.js';
import { jungle } from '../island/jungle.js';
import { at, approach } from './axis.js';
import { MOODS } from '../sky/moods.js';

const P = (...L) => L.map(([a, b]) => at(a, b));
const site = (id, a, b, r, h, o = {}) => { const [x, z] = at(a, b); return { id, x, z, r, h, ...o }; };
const T = site('temple', 86, -4, 9.5, 1.1), YARD = site('yard', 58, -25, 5.5, 0.6), VILLAGE = site('village', 44, 17, 8, 0.5, { bare: true });

const L = land({
  biome: 'night',
  shore: 56, wobble: [[2.4, 3, 1.1], [1.8, 5, 0.4]], berth: true, hills: 1.9, size: 144, cells: 288, open: [...at(14, 0), 7],
  sites: [T, YARD, VILLAGE, ...LAMPS.slice(0, 4).map(([a, b], i) => site(`lamp${i}`, a, b, 4, 0.5 + i * 0.1, { bare: true }))],
  paths: [P([2, -1], [10, 1], [19, 1], [28, -6], [36, -15]), P([36, -15], [40, -3], [43, 10], [46, 16]), P([46, 16], [57, 21], [66, 17]), P([66, 17], [72, 8], [74, -3], [78, -4]), P([74, -3], [68, -14], [59, -23]), P([36, -15], [47, -22], [57, -25])],
});

export default {
  land: L, spawn: at(8, 0), kits: ['camp_night', 'basalt'],
  ...MOODS.night,                                                   // light and air: world/sky/moods.js
  compose(S) {
    const put = (id, a, b, o = {}) => { const [x, z] = at(a, b); S.place(id, x, z, o); return S.items.get(id)?.list.at(-1); };
    const t = temple(S, { ...T, yaw: approach(at(86, -4), at(74, -4)) });
    put('camp/hearth', 8, 5);
    camp(S);
    // the yard
    put('ruins/lingam', 58, -24, { y: 0.15, tilt: [90, 40] });
    const keep = [[8, 0, 5], [8, 5, 2.5], [76, -4, 4], ...LAMPS.map(([a, b]) => [a, b, 3.2]), [18, 13, 3.5]].map(([a, b, r]) => { const [x, z] = at(a, b); return { x, z, r }; });
    jungle(S, { land: L, seed: 61, density: 0.95, keep: [...keep, ...banners('night')] });
    return { ...t, lamps: lamps(), hearths: [at(8, 5)] };
  },
};
