// What the game sounds like (data). The clips are built by tools/audio (the score: music.py); src/audio/Music.js plays them.
// hits in a chain climb a rung each (pop0.. juicy0.. crit0..); `gap` s without one starts over, the top pays out
export const LADDER = { rungs: 13, gap: 2.2 };

// every clip is 8 bars and fits over every other one
export const TEMPO = { bpm: 132, bars: 8 };
const VEENA = ['veena1', 'veena2', 'veena3', 'veena4'], CALM = ['calm1', 'calm2', 'calm3', 'calm4'], FLUTE = ['flute1', 'flute2', 'flute3', 'flute4'];
const BOWLS = ['bowls1', 'bowls2', 'bowls3'], HAND = ['hand1', 'hand2', 'hand3'], DRONE = ['drone1', 'drone2'];
// moods: per part, the clips it may draw from, the chance it plays in any 8 bars, its level. A part never repeats its last two
// clips while it has others. `lead`: one melody at a time; `rest`: never more than this many 8-bar stretches without one.
export const MOODS = {
  calm: { drone: [DRONE, 1, 1], lead: [[...CALM, ...FLUTE, ...BOWLS], 0.7, 1], glint: [BOWLS, 0.15, 0.6], hand: [['hand4'], 0.3, 0.8], rest: 1 },
  travel: { drone: [DRONE, 1, 1], lead: [[...VEENA, ...FLUTE, ...CALM], 0.65, 0.95], hand: [HAND, 0.8, 0.85], pulse: [['pulse1'], 0.5, 0.8], rest: 1 },
  shrine: { drone: [DRONE, 1, 1], lead: [[...VEENA, 'flute4', 'flute1'], 0.9, 1], glint: [BOWLS, 0.6, 0.9], hand: [HAND, 0.85, 0.8], rest: 0 },
  action: { drone: [DRONE, 1, 0.7], kuthu: [['kuthu1', 'kuthu2', 'kuthu3', 'kuthu4'], 1, 1], low: [['low1', 'low2', 'low3'], 1, 1], pipe: [['pipe1', 'pipe2', 'pipe3', 'pipe4', 'pipe5'], 0.75, 1], lead: [VEENA, 0.3, 0.8] },
  outro: { drone: [DRONE, 1, 0.9], kuthu: [['kuthu4'], 1, 0.75], low: [['low4'], 1, 0.9], lead: [['veena1', 'flute1', 'flute3'], 1, 1] },     // the way down
  dead: { drone: [DRONE, 1, 0.8] },
  // the dread (tools/audio/dread.py): no raga, no beat. Diminished chords, slack strings, the game's tunes gone wrong
  dread: { under: [['under1', 'under2'], 1, 1], chord: [['chord1', 'chord2', 'chord3', 'chord4'], 0.85, 0.95], twang: [['twang1', 'twang2', 'twang3'], 0.8, 0.9], sour: [['sour1', 'sour2', 'sour3'], 0.5, 0.9], drone: [DRONE, 1, 0.3] },
};
// Energy 0..1 decides when the action music plays. It builds from running about as much as from fighting, so the change never
// marks a single blow; once in, the song rides for at least `ride` s and leaves at the end of a phrase.
export const ENERGY = {
  sprint: 0.085, blow: 0.16, charge: 0.16, near: 0.03, nearMax: 0.4,      // per s, except blow (each)
  fade: 0.022,                                                                 // lost per s, always
  enter: 0.62, leave: 0.25, travel: 0.22, ride: 44,
};
// the dread (content/dread.js, 0..1 felt): the drone sags by up to `sag` cents; past `leave` the mood is `dread`, whatever was playing,
// and below `back` the game's own music returns
export const DREAD_MUSIC = { sag: 38, ease: 1.2, leave: 0.4, back: 0.2, visions: 3 };                              // visions: takes of fx/vision
export const HEAR = { near: 24, charge: 14 };                                  // m: an islander is about / coming at you

// --- the world. A sound set is `name` + a take number (tools/audio/world.py); takes = how many there are.
export const TAKES = { step: 5, hit: 3, break: 2 };
export const GROUNDS = ['dirt', 'grass', 'leaves', 'sand', 'stone', 'wood', 'water'];
// materials.js material -> [sound set, pitch, what it is like underfoot]
export const MATERIAL_SOUNDS = {
  sandstone: ['stone', 1, 'stone'], boulder: ['stone', 0.82, 'stone'], clay: ['clay', 1, 'stone'], hardwood: ['wood', 0.85, 'wood'], softwood: ['wood', 1.05, 'wood'],
  timber: ['wood', 1.15, 'wood'], bamboo: ['bamboo', 1, 'wood'], hide: ['hide', 1, 'dirt'], wicker: ['wicker', 1, 'wood'], bone: ['bone', 1, 'wood'], plant: ['plant', 1, 'leaves'], fungus: ['fungus', 1, 'dirt'],
};
// gains; ref: metres at which a sound has lost half its level; range: not heard beyond; every: s between sounds of a kind at least
export const WORLD = {
  step: { gain: 0.55, others: 0.75, ref: 5, range: 24, crouch: 0.3, walk: 0.6, run: 3.2, sprint: 7 },     // walk: level at `run` / 2 m/s and slower; full at `sprint` m/s
  land: { min: 2.5, hard: 10, gain: 0.9 }, slide: 0.6, dig: 0.7, found: 0.55,
  hit: { gain: 0.8, blocked: 0.55, ref: 9, range: 45 }, burst: { gain: 0.95, ref: 14, range: 70 }, thud: { gain: 0.7, energy: 900, ref: 9, range: 40, every: 0.05 },
};
// beds loop all the time, each as loud as its place says (AmbienceSystem: level()); calls come singly from somewhere in the trees
export const AMBIENCE = {
  beds: { jungle: 0.9, waves: 1.1, fire: 0.9 },
  shore: { full: 2, gone: 30 }, fire: { ref: 3.5, range: 18, models: /^(camp\/hearth|cannibal_camp\/cook_pit)/ },
  still: { jungle: 0.94, waves: 0.35, fire: 0.2 },                                     // how much of each the dread takes away
  duck: 0.55,                                                                          // the beds under the action music
  calls: { koel: [2, 1], bulbul: [3, 3], barbet: [2, 1.5], hornbill: [2, 0.8], gecko: [2, 0.8], frog: [2, 1], rustle: [2, 2] },     // [takes, how often]
  every: [5, 14], gain: [0.3, 0.75],                                                   // s between calls; level
};
const takes = (names, n) => names.flatMap((s) => Array.from({ length: n }, (_, i) => s + i));
const sets = [...new Set(Object.values(MATERIAL_SOUNDS).map((m) => m[0]))];
export const WORLD_FX = [...takes(GROUNDS.map((g) => `step_${g}`), TAKES.step), ...takes(sets.map((s) => `hit_${s}`), TAKES.hit), ...takes(sets.map((s) => `break_${s}`), TAKES.break),
  ...Object.entries(AMBIENCE.calls).flatMap(([c, [n]]) => takes([c], n)), 'slide', 'dig', 'found'];
