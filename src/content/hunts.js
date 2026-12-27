// Hunts: the first game loop. Arrive on the beach, find and kill every islander (gameplay/modes/hunt.js).
// Positions are level coordinates [x, z] (metres); facing in radians (0 = +Z). Content: tune here, no code.
//   start     where the player arrives and respawns
//   player    health, regen {delay s, rate hp/s}
//   quarry    who is hunted: default archetype and health; corpse = s a body lies before it goes; spots =
//             [x, z, facing, archetype?]. An archetype that isn't registered falls back to the default.
//   people    who is there to talk to (content/crew.js: the ship's crew)
//   respawn   s after the player dies before it's back at the start
//   build     then a site to finish (content/sites.js, BuildSystem): {site, objective (HUD text), locked (shown
//             at the site while islanders live)}; the hunt is won when it's complete
//   end       the end screen: title, text
import { crew } from './crew.js';

export const HUNTS = {
  island: {
    title: 'Hunt the islanders',
    intro: 'arrival',                          // the scene it opens with (content/cutscenes.js)
    // the beach where the path from the masonry yard (the temple builders' supplies) comes down to the sea
    // just off the ship's plank (world/island/landing.js), its bow in view
    start: { at: [26, -24], facing: -0.2 },
    player: { health: 100, regen: { delay: 6, rate: 6 } },
    quarry: {
      archetype: 'cannibal_islander', health: 60, corpse: 30,
      spots: [
        [17, -13, 2.4],                          // by the yard, the first one you meet
        [-11, -8, 0.8, 'cannibal_smiler'],       // the camp
        [-17, -13, 1.6],
        [-12, -15, 0.2, 'cannibal_borrowed'],
        [-4, 21, 3.0],                           // the temple
        [5, 26, 3.6, 'cannibal_smiler'],
        [8, 12, 1.0],                            // the jungle between
        [-10, 6, 2.0, 'cannibal_borrowed'],
      ],
    },
    people: crew(),
    respawn: 4,
    build: {
      site: 'shrine',
      objective: 'Raise the shrine: carry the lingam from the masonry yard to the temple',
      locked: 'The islanders still live. Hunt them all first.',
    },
    end: { title: 'The spirit is trapped', text: 'All the cannibals are dead. The shrine is rebuilt, and it holds the spirit under the lingam.' },
  },
};
