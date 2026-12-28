// Side goals (data): things to do on an island besides its story. gameplay/systems/SideSystem.js runs them, render/SideView.js shows them, ui/SideHud.js tells.
//   {id (unique for ever: a finished one is kept under it), kind, title, act (what the prompt at the flag says; default: the title), who (sets it), text (what to do), at: [x, z] (its flag), story: true (part of the island's story: hunts.js waits for the flag of its id; there on every visit), coins, fast: s (done within it: half as much again), won: a line}
//   race    points: [[x, z]...], laps, time: s     through all rings in order
//   bells   bells: [[x, z, height]...], time: s     hit them all with the slingshot; the clock starts at the first
//   carry   n, r: m, what: 'stones'                 so many loose stone blocks dragged into the circle
//   waves   waves: [[archetype...]...]              one after the other, till nobody stands
//   what stands there: flag: [dx, dz] (m from `at` to its banner; default FLAG), drum: [dx, dz] (waves), fire: 'beacon' | 'brazier' | 'lamp' (guard): models of the kit `goals`
//   guard   r: m, time: s, waves: [[s, [archetype...]]...]    stay in the circle that long; out of it for `leave` s and it is lost
// Something new at a time: running, shooting and dragging first; fighting for its own sake from the second island on; holding ground later.
import { at } from '../world/levels/axis.js';
const P = (...L) => L.map(([a, b, h]) => (h == null ? at(a, b) : [...at(a, b), h]));
const W = 'cannibal_swarmer', B = 'cannibal_brute', S = 'cannibal_shield', D = 'cannibal_darter';

export const SIDES = {
  island: [
    { id: 'side.island.race', kind: 'race', who: 'Maran', title: 'Maran\'s race', at: [21, -9], text: 'Maran says nobody runs this path faster than he does. Run through all the rings.', laps: 2, time: 62, fast: 44, coins: 15,
      points: [[10, -4], [-2, -6], [-10, -2], [-10, 8], [0, 12], [8, 8], [12, 0], [21, -9]], won: 'Maran wants to race you again. He says his foot hurt.' },
    { id: 'side.island.bells', kind: 'bells', who: 'Nambi', title: 'Nambi\'s bells', at: [6, 14], text: 'Nambi hung up his old bells to keep the birds away. Hit all five with the slingshot (5).', time: 60, fast: 30, coins: 15,
      bells: [[12, 18, 2.4], [2, 19, 3], [-3, 12, 2.2], [3, 6, 3.4], [13, 9, 2.8]], won: 'The birds are gone. Nambi says you can shoot for the kitchen.' },
    { id: 'side.island.cairn', kind: 'carry', who: 'Sattan', title: 'Ten graves', at: [14, -21], text: 'Sattan lost ten friends on these islands. Drag four stone blocks into the circle, for a grave they never had.', n: 4, r: 3, coins: 20, fast: 0,
      won: 'Sattan stood at the stones for a long time. Then he thanked you.' },
  ],
  second: [
    { id: 'side.second.waves', kind: 'waves', who: 'The drum', title: 'The war drum', at: at(14.8, 5.9), text: 'Beat the cannibals\' drum and they come for you. Kill everybody who comes.', coins: 30, fast: 80,
      waves: [[W, W], [W, W, W], [B, W], [W, W, W, W]], won: 'The drum is quiet now.' },
    { id: 'side.second.race', kind: 'race', who: 'Maran', title: 'Footprints', at: at(12, -6), text: 'Maran ran this way in the night. Follow his footprints before the rain washes them away.', laps: 2, time: 48, fast: 33, coins: 20,
      points: P([18, 1], [22, 7], [27, 10], [31, 4], [33, -4], [27, -12], [18, -14], [10, -10]), won: 'He ran round in circles. He was more frightened than he says.' },
    { id: 'side.second.bells', kind: 'bells', who: 'The cannibals', title: 'Stolen bells', at: at(60, -10), text: 'The cannibals stole these bells from the temple and warn each other with them. Hit all six with the slingshot (5).', time: 60, fast: 30, coins: 20,
      bells: P([66, -4, 3], [56, -16, 2.6], [70, -15, 3.6], [55, -4, 2.4], [62, -20, 3], [72, -6, 2.6]), won: 'Now they cannot hear you coming.' },
    { id: 'side.second.guard', kind: 'guard', who: 'Ilango', title: 'A light for the ship', act: 'Light the fire', story: true, at: at(61, 5), text: 'Light a fire so that the ship can see you. The cannibals will see it too. Stay by it until Ilango has answered.', r: 6, fire: 'beacon', time: 75, coins: 30,
      waves: [[3, [W, W]], [22, [W, W]], [42, [B]], [56, [W, W]]], won: 'Ilango waved a torch from the ship. He knows where you are.' },
  ],
  night: [
    { id: 'side.night.race', kind: 'race', who: 'Maran', title: 'Not afraid of the dark', at: at(16.2, -5.9), text: 'Maran says he is not afraid of the dark. Run through the glowing rings before he does.', laps: 3, time: 50, fast: 36, coins: 25,
      points: P([20, -8], [28, -5], [30, 3], [24, 9], [15, 8], [11, 1], [14, -6]), won: 'Maran ran behind you the whole way. He was holding your belt.' },
    { id: 'side.night.cairn', kind: 'carry', who: 'Nambi', title: 'For the ferry', at: at(18, 13), text: 'Nambi wants a pile of stones for the people of the ferry. Drag three stone blocks into the circle.', n: 3, r: 3, coins: 30, fast: 0,
      won: 'Nambi put rice on the stones. He did not make a joke.' },
    { id: 'side.night.waves', kind: 'waves', who: 'The drum', title: 'The night drum', at: at(57.1, 30.3), text: 'This drum wakes the ones who sleep. Kill everybody who comes.', coins: 35, fast: 95,
      waves: [[W, W], [W, W, W], [B], [W, B]], won: 'Now it is only dark, and not dangerous.' },
    { id: 'side.night.bells', kind: 'bells', who: 'The temple', title: 'Bells in the dark', at: at(68.3, -20.7), text: 'You can hardly see these bells, but they shine a little. Ring all five with the slingshot (5).', time: 65, fast: 32, coins: 25,
      bells: P([74, -18, 3], [62, -17, 2.8], [66, -7, 3.2], [73, -10, 3.6], [60, -11, 2.6]), won: 'Everybody on this island is awake now.' },
  ],
  third: [
    { id: 'side.third.guard', kind: 'guard', who: 'Maran', title: 'The drowned prayer', act: 'Let Maran pray here', story: true, at: at(20, 12), text: 'Maran wants to say the prayer for the dead sailors here. Keep the cannibals away from him until he is done.', r: 6.5, fire: 'brazier', time: 90, coins: 35,
      waves: [[3, [W, W]], [22, [S]], [42, [W, W]], [60, [S]], [76, [W, W]]], won: 'Maran finished the prayer. He knew every name that Sattan had told him.' },
    { id: 'side.third.waves', kind: 'waves', who: 'The drum', title: 'The shield bearers\' drum', at: at(28, -14), text: 'This drum calls the ones with shields. Kill everybody who comes.', coins: 40, fast: 110,
      waves: [[S], [W, W, S], [S, D], [B, S], [S, S, W, W]], won: 'Nobody is left to answer it.' },
    { id: 'side.third.race', kind: 'race', who: 'Maran', title: 'Through the water', at: at(34, 8), text: 'Maran wants to race again, through the shallow water this time. Run through all the rings.', laps: 2, time: 85, fast: 62, coins: 25,
      points: P([38, 16], [48, 20], [58, 22], [70, 20], [78, 10], [78, -8], [70, -20], [56, -22], [44, -16], [34, 8]), won: 'You won again. Maran says that the sea was on your side.' },
    { id: 'side.third.bells', kind: 'bells', who: 'Nambi', title: 'Bells over the water', at: at(60.3, 30.7), text: 'The temple\'s bells still hang over the water. Ring all seven with the slingshot (5).', time: 65, fast: 35, coins: 25,
      bells: P([64, 30, 3.2], [48, 30, 3], [66, 20, 4], [50, 18, 3.4], [57, 15, 4.6], [70, 27, 3], [44, 24, 4]), won: 'Everybody heard them, as far as the ship.' },
  ],
  king: [
    { id: 'side.king.guard', kind: 'guard', who: 'Sattan', title: 'Sattan\'s lamp', at: at(14.2, 13.1), text: 'Sattan lit a lamp for his captain here. It has to burn down by itself. Do not let the cannibals put it out.', r: 6.5, fire: 'lamp', time: 100, coins: 40,
      waves: [[3, [W, W]], [24, [S, W]], [46, [B]], [64, [W, W]], [82, [S, W]]], won: 'The lamp burned down. Sattan says that this was the first quiet night for Kadamban in fifty years.' },
    { id: 'side.king.waves', kind: 'waves', who: 'The drum', title: 'The king\'s own drum', act: 'Beat the drum', story: true, at: at(56, -10), text: 'The king\'s guards come when this drum is beaten. When they are all dead, he comes himself.', coins: 60, fast: 110,
      waves: [[S], [B], [W, W, W], [S, D], [B, W]], won: 'The king has no guards left.' },
    { id: 'side.king.race', kind: 'race', who: 'Maran', title: 'One more race', at: at(13.2, -9.7), text: 'Maran wants one last race before the end. Run through all the rings.', laps: 2, time: 48, fast: 34, coins: 30,
      points: P([14, -14], [17, -6], [15, 4], [17, 14], [10, 17], [8, 6], [10, -8]), won: 'He let you win this time. That is what he tells everybody.' },
    { id: 'side.king.bells', kind: 'bells', who: 'The temple', title: 'The great bells', at: at(64.1, 12.5), text: 'Nobody has rung the bells of the great temple for fifty years. Ring all eight with the slingshot (5).', time: 75, fast: 40, coins: 40,
      bells: P([72, 14, 4], [58, 14, 3], [74, 4, 4.6], [54, 6, 3.4], [60, 18, 4.4], [70, -6, 4], [56, -4, 3], [78, 16, 3.6]), won: 'The whole island heard it.' },
  ],
};
// how many enemies one calls in all
export const foesOf = (s) => (s.waves ?? []).flat(s.kind === 'guard' ? 2 : 1).filter((x) => typeof x === 'string').length;
export const SIDE = { reach: 2, notice: 14, ring: 2.2, bell: 0.45, leave: 8, spawn: [8, 12], all: 40, breath: 35 };       // m to its flag; m it is told from; m of a ring, of a bell; s; m the enemies come from; coins for all of an island; health back when everybody who was called is dead
// the kinds: the colour of their light and smoke, what the banner shows (assets/environment/goals)
export const KINDS = { race: { color: '#4ab0e8' }, bells: { color: '#f0b429' }, carry: { color: '#e6d6b0' }, waves: { color: '#d8452a' }, guard: { color: '#ff8a3a' } };
const FLAG = { race: [0, 0], bells: [0, 0], carry: [0, 0], waves: [1.5, 0.2], guard: [1.9, -0.6] }, DRUM = [-1.0, -1.5];
export const spotOf = (s, what) => { const o = what === 'drum' ? s.drum ?? DRUM : s.flag ?? FLAG[s.kind]; return [s.at[0] + o[0], s.at[1] + o[1]]; };
export const DRUM_BOX = [0.98, 1.0, 0.62];                                                  // half, m: it is solid (SideSystem)
// ground that has to stay free of trees and bushes round an island's banners, drums and circles: [{x, z, r}] for a level's `keep`
export const banners = (id) => (SIDES[id] ?? []).flatMap((s) => [['flag', 3], ...(s.kind === 'waves' ? [['drum', 1.9]] : [])].map(([w, r]) => { const [x, z] = spotOf(s, w); return { x, z, r }; }).concat(s.r ? [{ x: s.at[0], z: s.at[1], r: Math.min(s.r, 4) }] : []));
