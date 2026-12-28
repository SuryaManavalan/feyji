// The voyage (data): the title screen, the sea chart and its islands. Plain words: docs/wiki/concepts/dialogue.md.
// ISLANDS  id (progress is saved under it), name, about, at [x, y] on the chart (CHART units), size,
//          done: about, once it is cleared
//          hunt: its hunt (content/hunts.js); without one it is on the chart but can't be sailed to yet (`later` says so)
// SHOTS    the title camera, in the ship's frame (x to the bow, y above the sea, z to starboard): {at, look, fov}
// Island names and texts are (proposed): docs/lore/README.md.
import { LOOK } from '../world/atmosphere.js';

export const TITLE = 'Feyji';
export const CHART = { width: 1000, height: 600, ship: [190, 420] };      // ship: where it lies before any island is cleared
export const ISLANDS = [
  { id: 'island', name: 'The first island', hunt: 'island', at: [430, 330], size: 62,
    about: 'Eight cannibals live here. Kill all eight, then drag the Shiva lingam to the temple to rebuild the shrine.',
    done: 'All eight cannibals are dead and the shrine is rebuilt. You can play the island again from the start.' },
  { id: 'second', name: 'The second island', hunt: 'second', at: [625, 190], size: 74,
    about: 'These cannibals fight back. Maran went ashore alone and did not return. Find him, kill the cannibals and rebuild the shrine.',
    done: 'Maran is safe, the cannibals are dead and the shrine is rebuilt. You can play the island again from the start.' },
  { id: 'night', name: 'The dark island', hunt: 'night', at: [812, 262], size: 58,
    about: 'The sun does not rise here until five old lamps burn again. Take a flame, stay in the light and look after Nambi, who comes along.',
    done: 'The five lamps are burning, the sun is up and the shrine is rebuilt. You can play the island again from the start.' },
  { id: 'third', name: 'The drowned island', hunt: 'third', at: [800, 425], size: 80,
    about: 'The lingam of this island is broken into three pieces, and three camps have one piece each. Bring all three to the temple in the lagoon.',
    done: 'The broken lingam stands again. You can play the island again from the start.' },
  { id: 'king', name: 'The island of the king', hunt: 'king', at: [560, 505], size: 80,
    about: 'The cannibal king lives here. Kill him, then drag the crystal lingam to the great temple with the whole crew.',
    done: 'The king is dead and the spirit is gone. You can play the island again from the start.' },
  { id: 'harbour', name: 'The harbour', at: [165, 165], size: 44, harbour: true, later: 'Not in the game yet. Online co-op may start from here.' },
];

// what the crew remember from one island to the next (flags set by the talks and the story), kept with the progress
export const KEPT = ['heard_who', 'knows_brother', 'knows_eleven', 'asked_sattan', 'maran_kind', 'maran_learn', 'knows_ponnan', 'knows_lamp', 'found_page'];

export const MENU = [
  { id: 'play', label: 'Play' },
  { id: 'coop', label: 'Online co-op', off: 'Not in the game yet' },
  { id: 'settings', label: 'Settings' },
  { id: 'controls', label: 'Controls' },
];

export const SEA_LOOK = {
  ...LOOK, zenith: '#2a4f8c', horizon: '#ffb878', haze: '#e8a277', sunColor: '#ffbe72', fog: [40, 230], hazeSun: 0.7, hazeLow: 7,
  disc: { ...LOOK.disc, size: 0.042, halo: 0.30, glow: [0.35, 0.55], rays: 0.45 },
  clouds: { ...LOOK.clouds, cover: 0.58, soft: 0.16, speed: 0.01, scale: 0.42, lit: '#ffd6a4', shade: '#96607c', bank: 0.17, mid: 0.06 },
  far: [{ kind: 'hills', height: 0.035, haze: 0.35, color: '#4a5a78', seed: 6 }, { kind: 'karst', height: 0.10, haze: 0.60, color: '#7a6a88', seed: 12 }, { kind: 'volcano', height: 0.13, haze: 0.80, color: '#9a7a90', seed: 5 }],
  grade: { shadows: '#7c808a', lights: '#fff8ec', sat: 1.08, contrast: 1.08, vignette: 0.22 }, air: [],
  sea: { ...LOOK.sea, deep: '#0d4a66', shallow: '#0d4a66', swell: 0.3, ripple: 0.34, glitter: 3.6, path: 0.5, mirror: 0.45 },
  sun: [0.72, 0.2, -0.62],                                       // direction to it
};
export const SAIL = { speed: 2.2, voyage: 5.5 };                   // m/s; s from "Set sail" to black
export const ABOARD = { hero: { at: [4.6, 0.1], deck: 'main', look: 10 } };      // the crew stand where they always do (content/crew.js)
export const SHOTS = {
  press: { at: [16, 2.4, 17], look: [1.5, 4.6, 6.2], fov: 42 },
  menu: { at: [12.5, 3.4, 13.5], look: [1.5, 4.0, 5.2], fov: 42 },     // the ship to the right, the menu to the left
  chart: { at: [4, 19, 22], look: [2, 1, 0], fov: 46 },
  voyage: { at: [-17, 6.5, 5.5], look: [14, 4.5, -1.5], fov: 48 },     // from astern, the island ahead
};
