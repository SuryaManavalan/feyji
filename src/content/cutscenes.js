// Cutscenes (data): shots cut one after the other, played by gameplay/systems/CutsceneSystem.js.
//   cast    archetypes who must be there before it starts
//   shots   { dur (s), from, to?: {at, look, fov}, ease?: 'linear' (a drift) | 'smooth', cues: [...] }. fov: vertical degrees.
//           A point (at, look) is one of
//             {ship: [x to the bow, y above the sea, z to starboard]}
//             {who, off: [ahead, up, to their right]}   from someone's feet, along the way they face when the shot starts
//             {level: [x, y, z]}, or {mark, off}: a place the level names (its `marks`: {at, look}), off: how far out from `look`
//   cues    { t: s into the shot, and one of
//             say: {who, text}                 spoken and subtitled; the speaker gestures ('talk') unless hands: false
//             act: {who, clip, loop?, legs?}   a clip of theirs (specs: assets/characters/<who>/spec.py)
//             face: {who, look}                they turn: degrees from the bow toward starboard
//             cry: {mood, voice, at}           a scream or a laugh from somewhere (content/voices.js CRIES) }
//   place   [{who, at: [x, z], deck, look, pitch (deg the head is held up)}]: set down there (in the ship's frame, as in content/crew.js) before it starts, and staying there; back: n: until the cut to shot n (from 0)
//   title   words on the black before the first shot
//   dark    false: it starts without the black
//   blend   s from the last shot into the player's own camera
// All words here are (proposed): docs/lore/README.md.
import { BINDING_SCENE } from './binding.js';
import { STORY_SCENES } from './story/scenes.js';
export const CUTSCENES = {
  arrival: {
    cast: ['ship_master', 'helmsman', 'oarsman'],
    place: [{ who: 'helmsman', at: [-5.3, 1.2], deck: 'aft', look: 8, back: 6 }],       // a step before his oar: beside it, its shaft goes through his head as he sways
    blend: 1.6,
    shots: [
      // the ship on the sand, the island over it; Ilango speaks over it
      { dur: 9, ease: 'smooth', from: { at: { ship: [-31, 1.3, -15] }, look: { ship: [3, 4.5, 0] }, fov: 34 }, to: { at: { ship: [-21, 3.2, -12] }, look: { ship: [6, 4.2, 0] }, fov: 34 },
        cues: [{ t: 1, say: { who: 'ship_master', text: 'The king sent us to clear this island. The people who live here are cannibals. They kill sailors and eat them.' } }] },
      // Sattan: why they are what they are
      { dur: 7, from: { at: { who: 'helmsman', off: [1.9, 1.35, 0.9] }, look: { who: 'helmsman', off: [0, 1.28, 0] }, fov: 30 }, to: { at: { who: 'helmsman', off: [1.65, 1.35, 0.75] }, look: { who: 'helmsman', off: [0, 1.3, 0] }, fov: 30 },
        cues: [{ t: 0, act: { who: 'helmsman', clip: 'look_nervous', legs: 1 } }, { t: 0.5, say: { who: 'helmsman', text: 'An evil spirit lives here. It turns people into cannibals.', hands: false } }] },
      // the trees
      { dur: 3.2, from: { at: { ship: [8.5, 3.4, 2.5] }, look: { ship: [26, 3.4, 7] }, fov: 38 }, to: { at: { ship: [10, 3.3, 3] }, look: { ship: [26, 3.4, 7] }, fov: 32 },
        cues: [{ t: 0.6, cry: { mood: 'laugh', voice: 'cannibal_islander', at: { ship: [30, 2, 9] } } }] },
      { dur: 3.6, from: { at: { who: 'oarsman', off: [1.9, 1.5, -0.7] }, look: { who: 'oarsman', off: [0, 1.52, 0] }, fov: 30 }, to: { at: { who: 'oarsman', off: [1.8, 1.5, -0.6] }, look: { who: 'oarsman', off: [0, 1.55, 0] }, fov: 29 },
        cues: [{ t: 0, face: { who: 'oarsman', look: 40 } }, { t: 0.4, say: { who: 'oarsman', text: 'That is them! How many are there?', hands: false } }] },
      // Ilango: the orders
      { dur: 16, from: { at: { ship: [4.2, 3.0, 0.1] }, look: { who: 'ship_master', off: [0, 1.32, 0] }, fov: 36 }, to: { at: { ship: [3.6, 3.1, 0.2] }, look: { who: 'ship_master', off: [0, 1.42, 0] }, fov: 33 },
        cues: [{ t: 0, face: { who: 'ship_master', look: 0 } }, { t: 0.3, act: { who: 'ship_master', clip: 'point_forward', legs: 1 } },
          { t: 0.5, say: { who: 'ship_master', text: 'Eight. Find them and kill all eight.', hands: false } },
          { t: 4.6, say: { who: 'ship_master', text: 'Then drag the Shiva lingam to the temple and set it in its base.' } },
          { t: 10, say: { who: 'ship_master', text: 'That rebuilds the shrine, and the shrine traps the spirit.' } }] },
      // Sattan prays
      { dur: 9.5, from: { at: { who: 'helmsman', off: [1.6, 1.28, 0.1] }, look: { who: 'helmsman', off: [0, 1.32, 0] }, fov: 30 }, to: { at: { who: 'helmsman', off: [1.4, 1.3, 0.02] }, look: { who: 'helmsman', off: [0, 1.36, 0] }, fov: 27 },
        cues: [{ t: 0, act: { who: 'helmsman', clip: 'pray_stand', loop: true, legs: 1 } }, { t: 0.8, say: { who: 'helmsman', text: 'Whoever kills the last one is cursed. So do not wait. Go straight to the shrine.', hands: false } }] },
      // the hero, the ship behind
      { dur: 3.5, from: { at: { who: 'player', off: [2.0, 0.8, 2.5] }, look: { who: 'player', off: [0, 1.35, 0] }, fov: 36 }, to: { at: { who: 'player', off: [1.6, 1.1, 2.1] }, look: { who: 'player', off: [0, 1.5, 0] }, fov: 34 }, cues: [] },
    ],
  },
  ...STORY_SCENES,
  binding: BINDING_SCENE,                                   // the stone goes in (content/binding.js)
};
