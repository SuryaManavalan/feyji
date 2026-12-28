// The king's island: one way up, through two walled gates, to a round court before the great temple, where the king is. The crystal lingam
// lies where it was thrown down, at the edge of the court.
import { land } from '../island/terrain.js';
import { camp } from '../camps/king.js';
import { banners } from '../../content/sides.js';
import { jungle } from '../island/jungle.js';
import { at, approach, inlandOf } from './axis.js';
import { MOODS } from '../sky/moods.js';
import { SITES, MOATS, BANKS, WAY, KEEP, TOP, gates, court, greatTemple } from '../temples/king.js';

const P = (...L) => L.map(([a, b]) => at(a, b));
const site = (id, a, b, r, h, o = {}) => { const [x, z] = at(a, b); return { id, x, z, r, h, ...o }; };
const LIFT = 1.6, COURT = site('court', 62, 0, 17, 0.5, { bare: true }), T = site('temple', 88, 0, 10, 0.7);
export { TOP };
const L = land({
  biome: 'king', sight: [at(42, 0), at(98, 0), 13],              // nothing tall between the court and the temple (island/jungle.js)
  shore: 66, wobble: [[2.0, 3, 0.6], [1.8, 5, 2.1]], berth: true, hills: 2.2, lift: LIFT, size: 172, cells: 322, open: [...at(12, 0), 7],
  sites: [...SITES, COURT, T],
  paths: [P(...WAY)],
  ramps: BANKS, gorges: MOATS,                                                  // beside the first gate and all round the second, down to the sea: the only way on is through
  bluff: (x, z) => Math.min(1, Math.max(0, (inlandOf(x, z) - 26) / 6)),
});

export default {
  land: L, spawn: at(8, 0), kits: ['angkor', 'angkor_high', 'sacred', 'camp_king'],
  ...MOODS.king,                                                   // light and air: world/sky/moods.js
  compose(S) {
    const yaw = approach(at(88, 0), at(62, 0)), F = S.at(T.x, T.z, yaw, T.h + LIFT), { put } = F, at2 = (id, a, b, o = {}) => { const [x, z] = at(a, b); S.place(id, x, z, o); return S.items.get(id)?.list.at(-1); };
    gates(S, L.groundHeight);
    court(S, COURT, T);
    camp(S);
    greatTemple(S, { frame: F });
    // old paving, half under the soil, all the way up the middle of the court
    for (let i = 0; i < 9; i++) for (const s of [-1, 1]) if ((i * 3 + s) % 7) put('angkor/floor', s * 1.5 + ((i * 5) % 3 - 1) * 0.12, -8.9 - i * 2.95, { y: 0.02 - ((i * 3 + s) % 4) * 0.012, yaw: 90 * ((i + s) & 3) + ((i * 7 + s) % 5) - 2, onGround: true, tilt: [((i * 3) % 5 - 2) * 0.4, ((i + s * 2) % 3) * 0.4] });
    if (S.kits.get('sacred')?.has('crystal_seat')) put('sacred/crystal_seat', 0, 0.6, { y: TOP, yaw: 180 }); else put('ruins/yoni', 0, 0.6, { y: TOP, yaw: 180, scale: 2.2 });   // 2.5 m clear on every side, 25 m along the approach (the finale's camera)
    const crystal = S.kits.get('sacred')?.has('crystal_lingam') ? at2('sacred/crystal_lingam', 64, 10.5, { y: 0.34, tilt: [90, 60] }) : at2('ruins/lingam', 64, 10.5, { y: 0.35, tilt: [90, 60], scale: 2.2 });
    const keep = [[8, 0, 5], [30, 0, 9], [45, -4, 9], [50, 0, 6], [77, 0, 6], ...KEEP].map(([a, b, r]) => { const [x, z] = at(a, b); return { x, z, r }; });
    jungle(S, { land: L, seed: 83, density: 0.45, keep: [...keep, ...banners('king')] });
    return { site: 'crystal', core: { half: [7.15, TOP / 2 - 0.02, 5.2], at: [...F.world(0, 0)], yaw, y: F.base + TOP / 2 - 0.05 }, crystal };
  },
};
