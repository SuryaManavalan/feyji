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
  hush: {},                                                                // nothing: the binding has its own
  // the dread (tools/audio/dread.py): no raga, no beat. Diminished chords, slack strings, the game's tunes gone wrong
  dread: { under: [['under1', 'under2'], 1, 1], chord: [['chord1', 'chord2', 'chord3', 'chord4'], 0.85, 0.95], twang: [['twang1', 'twang2', 'twang3'], 0.8, 0.9], sour: [['sour1', 'sour2', 'sour3'], 0.5, 0.9], drone: [DRONE, 1, 0.3] },
};
// The later islands play the same tunes in a raga of their own (tools/audio/music.py RAGAS), over the same drums; what is not named is as above.
//   second  the thick forest: earthy, more clay pot and hand drum      third  the drowned temple: grief, slow, hardly a drum      king  low, bare, and hard when it comes
const TUNED = ['veena1', 'veena2', 'calm1', 'flute1', 'flute4', 'bowls1', 'pipe1', 'pipe3'];
function retuned(isle, { calm, travel, hands = HAND, beat = 0.8, still = 0.3, kuthu, rest = 1 }) {
  const n = (...k) => k.map((x) => `${x}_${isle}`), D = [['drone1'], 1, 1], glint = n('bowls1');
  return { ...MOODS,
    calm: { drone: D, lead: [n(...calm), 0.65, 1], glint: [glint, 0.2, 0.6], hand: [['hand4'], still, 0.8], rest },
    travel: { drone: D, lead: [n(...travel), 0.65, 0.95], hand: [hands, beat, 0.85], pulse: [['pulse1'], beat / 2, 0.8], rest },
    shrine: { drone: D, lead: [n('veena1', 'veena2', 'flute4'), 0.9, 1], glint: [glint, 0.6, 0.9], hand: [hands, beat, 0.8], rest: 0 },
    action: { drone: [['drone1'], 1, 0.7], kuthu: [kuthu, 1, 1], low: [['low1', 'low3'], 1, 1], pipe: [n('pipe1', 'pipe3'), 0.75, 1], lead: [n('veena1', 'veena2'), 0.3, 0.8] },
    outro: { drone: [['drone1'], 1, 0.9], kuthu: [['kuthu4'], 1, 0.75], low: [['low4'], 1, 0.9], lead: [n('veena1', 'flute1'), 1, 1] },
    dead: { drone: [['drone1'], 1, 0.8] }, dread: { ...MOODS.dread, drone: [['drone1'], 1, 0.3] } };
}
const ISLES = {
  second: retuned('second', { calm: ['calm1', 'flute1', 'flute4', 'bowls1'], travel: ['veena1', 'veena2', 'flute1', 'calm1'], hands: ['hand2', 'hand3'], beat: 0.95, still: 0.5, kuthu: ['kuthu1', 'kuthu2', 'kuthu3'] }),
  third: retuned('third', { calm: ['calm1', 'flute1', 'flute4', 'bowls1'], travel: ['veena1', 'veena2', 'flute1', 'flute4', 'bowls1'], hands: ['hand4', 'hand1'], beat: 0.4, still: 0.1, kuthu: ['kuthu1', 'kuthu2', 'kuthu4'] }),
  king: retuned('king', { calm: ['calm1', 'flute1', 'bowls1'], travel: ['veena1', 'flute1', 'flute4', 'calm1'], hands: ['hand4', 'hand3'], beat: 0.55, still: 0.15, kuthu: ['kuthu2', 'kuthu3'], rest: 2 }),
};
export const moodsFor = (island) => ISLES[island] ?? MOODS;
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
  sandstone: ['stone', 1, 'stone'], brick: ['stone', 1.1, 'stone'], basalt: ['stone', 0.9, 'stone'], andesite: ['stone', 0.95, 'stone'], crystal: ['stone', 1.35, 'stone'], boulder: ['stone', 0.82, 'stone'], clay: ['clay', 1, 'stone'], hardwood: ['wood', 0.85, 'wood'], softwood: ['wood', 1.05, 'wood'],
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
  shore: { full: 2, gone: 30 }, fire: { ref: 3.5, range: 18, models: /^(camp\/hearth|cannibal_camp\/cook_pit|camp_second\/hearth|camp_king\/brazier)/ },
  still: { jungle: 0.94, waves: 0.35, fire: 0.2, drips: 0.7, wind: 0.5 },                                     // how much of each the dread takes away
  duck: 0.55,                                                                          // the beds under the action music
  calls: { koel: [2, 1], bulbul: [3, 3], barbet: [2, 1.5], hornbill: [2, 0.8], gecko: [2, 0.8], frog: [2, 1], rustle: [2, 2] },     // [takes, how often]
  every: [5, 14], gain: [0.3, 0.75],                                                   // s between calls; level
};
// what is different to hear on the later islands
const AIR = {
  second: { beds: { ...AMBIENCE.beds, jungle: 1.1 }, calls: { barbet: [2, 2], hornbill: [2, 2], gecko: [2, 1.2], frog: [2, 1.4], rustle: [2, 3] }, every: [4, 11] },
  night: { beds: { ...AMBIENCE.beds, jungle: 0.7, fire: 1.2 }, calls: { frog: [2, 3], gecko: [2, 2], rustle: [2, 2.5] }, every: [5, 13] },
  third: { beds: { drips: 1, jungle: 0.35, waves: 1, fire: 0.9 }, calls: { frog: [2, 3], gecko: [2, 0.6], rustle: [2, 0.6] }, every: [8, 20] },
  king: { beds: { wind: 1, jungle: 0.18, waves: 0.9, fire: 1 }, calls: { rustle: [2, 1], hornbill: [2, 0.4] }, every: [16, 40] },
};
export const airFor = (island) => (AIR[island] ? { ...AMBIENCE, ...AIR[island] } : AMBIENCE);
const takes = (names, n) => names.flatMap((s) => Array.from({ length: n }, (_, i) => s + i));
const sets = [...new Set(Object.values(MATERIAL_SOUNDS).map((m) => m[0]))];
export const WORLD_FX = [...takes(GROUNDS.map((g) => `step_${g}`), TAKES.step), ...takes(sets.map((s) => `hit_${s}`), TAKES.hit), ...takes(sets.map((s) => `break_${s}`), TAKES.break),
  ...Object.entries(AMBIENCE.calls).flatMap(([c, [n]]) => takes([c], n)), 'slide', 'dig', 'found',
  ...takes(['flap'], 3), ...takes(['temple'], 5), ...takes(['wardrum'], 2), ...takes(['shells'], 2), 'ignite', 'douse'];                  // side goals and fires (tools/audio/goals.py)
