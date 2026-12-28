// The second island: dense forest cut in two by a gorge. The near half is open; the only way over is a dead giant that leans at the
// edge and has to be felled (gameplay/systems/QuestSystem.js `bridge`). Beyond it: the camp where Maran is held, the stone yard, the temple.
import { land } from '../island/terrain.js';
import { temple } from '../temples/second.js';
import { camp, hollow } from '../camps/second.js';
import { banners } from '../../content/sides.js';
import { jungle } from '../island/jungle.js';
import { at, approach, inlandOf } from './axis.js';
import { MOODS } from '../sky/moods.js';

const P = (...L) => L.map(([a, b]) => at(a, b));
const site = (id, a, b, r, h, o = {}) => { const [x, z] = at(a, b); return { id, x, z, r, h, ...o }; };
const LIFT = 2.6;
export const GORGE = { at: 45, half: 3.3, floor: -1.42 };
// the ways up out of it, on the landing's side only
export const RAMPS = [[[31.5, -13], [43, -20]], [[33, 24], [44.5, 18]]];
const T = site('temple', 88, -9, 9.5, 0.75), CAMP = site('camp', 73, 24, 8.5, 0.5, { bare: true }), YARD = site('yard', 66, -25, 5.5, 0.4), HOLLOW = site('hollow', 27, 13, 6.5, 0.2, { bare: true });
const EDGE = site('edge', 39.5, -1, 4.0, 1.25), FAR = site('far', 50.8, -1, 4.0, 1.2);

const L = land({
  biome: 'second',
  shore: 54, wobble: [[2.6, 3, 0.6], [1.6, 5, 2.1]], berth: true, hills: 1.5, lift: LIFT, size: 144, cells: 288, open: [...at(58, 0), 7],
  sites: [T, CAMP, YARD, HOLLOW, EDGE, FAR],
  paths: [P([2, -1], [10, 2], [18, 1], [26, -5], [33, -4], [40, -1]), P([18, 1], [22, 7], [27, 13]),
    P([50, -1], [58, 0], [66, 8], [71, 18]), P([58, 0], [64, -9], [74, -10], [80, -9]), P([64, -9], [66, -25])],
  gorges: [{ line: P([44, -75], [46, -40], [43.5, -18], [45, -1], [46.5, 16], [43, 38], [46, 75]), half: GORGE.half, floor: GORGE.floor }],
  ramps: RAMPS.map(([f, t]) => ({ from: at(...f), to: at(...t), top: LIFT, floor: GORGE.floor, half: 1.5 })),
  bluff: (x, z) => Math.min(1, Math.max(0, (inlandOf(x, z) - 40) / 5)),          // past the gorge no beach leads round it
});

export default {
  land: L, spawn: at(8, 0), kits: ['camp_second', 'finds', 'cham'],
  ...MOODS.second,                                                   // light and air: world/sky/moods.js
  compose(S) {
    const t = temple(S, { ...T, h: T.h + LIFT, yaw: approach(at(88, -9), at(74, -10)) });
    const cage = camp(S, CAMP.h + LIFT);                            // Maran's cage, at the far end of the camp
    { const [x, z] = at(77.7, 28.5), [fx, fz] = at(71, 20); if (S.kits.get('finds')) S.place('finds/hand_stone', x, z, { yaw: Math.atan2(fx - x, fz - z) * 180 / Math.PI }); }      // the prisoners' red hands (content/story/talk.js), facing whoever comes to the cage
    hollow(S);
    const put = (id, a, b, o = {}) => { const [x, z] = at(a, b); S.place(id, x, z, o); return S.items.get(id)?.list.at(-1); };   // the placement
    // stumps round the edge show what the axe is for; the leaning giant is the way over
    for (const [a, b, s] of [[35, -6, 1], [37, 4.2, 1.2], [33.5, 2.5, 0.9]]) put('trees/stump', a, b, { scale: s, yaw: a * 40 });
    const tree = put('trees/tree_b', 40.4, -1.2, { scale: 1.7, yaw: 75 }), over = at(60, -1.2);
    // the yard and its stone
    put('camp/pole_stack', 67, -29, { yaw: 80 });                                  // (its worked stones: temples/second.js)
    put('ruins/lingam', 66, -24, { y: 0.15, tilt: [90, 30] });
    const keep = [...RAMPS.flatMap(([f, t]) => [0, 0.2, 0.4, 0.6, 0.8, 1].map((k) => [f[0] + (t[0] - f[0]) * k, f[1] + (t[1] - f[1]) * k, 2.4])), [8, 0, 5], [40, -1, 4.5], [51, -1, 5], [80, 27, 3], [78, -9.5, 4], [70, -10, 2.5]].map(([a, b, r]) => { const [x, z] = at(a, b); return { x, z, r }; });
    jungle(S, { land: L, seed: 29, density: 1.05, keep: [...keep, ...banners('second')] });
    return { ...t, pit: -0.6, bridge: { tree, over, deck: 0.8 }, cage };
  },
};
