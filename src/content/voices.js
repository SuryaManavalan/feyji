// Who sounds like what (data; src/audio/voice). A new character's voice is one line here.
//   accent  accents.js.  pitch Hz.  tract: size of the throat and mouth (1 = a man's; woman ~1.17, child ~1.35, giant 0.88)
//   rate    speed.  range: how far the melody moves.  breath, rough 0..1.  wobble: semitones, slow (old age)
//   mouth   0 mutters .. 1 speaks out.  clear: 0 mumbles .. 1 says every sound.  tilt: 0 bright .. 1 dark.  gain
export const VOICES = {
  // the Chola side
  warrior: { accent: 'tamil', pitch: 112, tract: 0.97, rate: 1.0, range: 1, breath: 0.08, rough: 0.10, mouth: 0.8, seed: 3 },
  captain: { accent: 'tamil', pitch: 196, tract: 1.16, rate: 1.05, range: 1.1, breath: 0.14, rough: 0.03, mouth: 0.9, seed: 5 },
  elder: { accent: 'tamil', pitch: 128, tract: 1.0, rate: 0.82, range: 0.9, breath: 0.26, rough: 0.22, wobble: 0.55, mouth: 0.6, seed: 9 },
  // the ship's crew
  ship_master: { accent: 'tamil', pitch: 94, tract: 0.93, rate: 0.94, range: 0.9, breath: 0.08, rough: 0.20, mouth: 0.85, clear: 0.95, seed: 61 },
  ship_cook: { accent: 'tamil', pitch: 142, tract: 0.95, rate: 1.10, range: 1.45, breath: 0.17, rough: 0.12, mouth: 1, tilt: 0.3, seed: 65 },   // wheezes, sings his words
  oarsman: { accent: 'tamil', pitch: 124, tract: 0.99, rate: 1.06, range: 1.2, breath: 0.07, rough: 0.03, mouth: 0.9, seed: 69 },
  helmsman: { accent: 'tamil', pitch: 121, tract: 1.0, rate: 0.78, range: 0.85, breath: 0.30, rough: 0.26, wobble: 0.6, mouth: 0.6, seed: 73 },
  child: { accent: 'tamil', pitch: 285, tract: 1.36, rate: 1.12, range: 1.25, breath: 0.16, rough: 0, mouth: 1, seed: 12 },
  // the civilized islanders, for later
  islander_man: { accent: 'islander', pitch: 118, tract: 0.98, rate: 1.05, range: 1, breath: 0.10, rough: 0.05, mouth: 0.8, seed: 41 },
  islander_woman: { accent: 'islander', pitch: 205, tract: 1.17, rate: 1.08, range: 1.05, breath: 0.15, rough: 0.02, mouth: 0.85, seed: 43 },
  islander_elder: { accent: 'islander', pitch: 105, tract: 1.0, rate: 0.85, range: 0.85, breath: 0.26, rough: 0.20, wobble: 0.5, mouth: 0.6, seed: 47 },
  // the cannibals: a torn throat and a melody that won't sit still. Each mask its own. rasp 0..1; lurch: rushes and drags words
  cannibal_islander: { accent: 'cannibal', pitch: 124, tract: 1.02, rate: 1.0, range: 1.0, breath: 0.24, rough: 0.35, rasp: 0.80, lurch: 0.8, mouth: 1, clear: 0.8, tilt: 0.35, seed: 21 },
  cannibal_smiler: { accent: 'cannibal', pitch: 172, tract: 1.12, rate: 1.12, range: 1.35, breath: 0.28, rough: 0.20, rasp: 0.75, lurch: 1, mouth: 1, clear: 0.8, tilt: 0.25, seed: 25 },   // having a lovely time
  cannibal_infant: { accent: 'cannibal', pitch: 236, tract: 0.98, rate: 0.86, range: 0.8, breath: 0.45, rough: 0.25, rasp: 0.92, lurch: 0.9, mouth: 0.7, seed: 29 },          // a small pitch out of a big throat
  cannibal_king: { accent: 'tamil', pitch: 82, tract: 0.90, rate: 0.84, range: 0.75, breath: 0.34, rough: 0.40, rasp: 0.45, mouth: 0.8, clear: 0.95, tilt: 0.3, seed: 77 },   // a captain once: whole sentences
  cannibal_borrowed: { accent: 'cannibal', pitch: 78, tract: 0.90, rate: 0.82, range: 0.8, breath: 0.40, rough: 0.50, rasp: 1.00, lurch: 0.6, mouth: 0.5, tilt: 0.45, seed: 33 },      // through somebody else's face
};

// What cannibals call out, in their own invented tongue (not a real language; keep it so). By what just happened to them.
// `chance` that one speaks up at all; `every` s before the same one may again, and `quiet` s between any two of them.
// `cry`: how often it is a cry (CRIES row of the same name) instead of words; `laugh`: how often a laugh follows the words
export const CALLS = {
  every: 6, quiet: 0.9, ref: 9, range: 45, gain: 0.85,
  notice: { chance: 1, cry: 0.15, laugh: 0.4, lines: ['Oro! Tamaku wendo lu!', 'Sogu! Mbeno, mbeno tako!', 'Ha? Kedapo wiru?', 'Ngaru! Ta lomeko!', 'Ohh... tamaku, tamaku!', 'Heh! Rako wendo?'] },
  attack: { chance: 0.8, cry: 0.6, lines: ['Mbako!', 'Tawu! Tawu!', 'Ngeda ta!', 'HA! Lumeko!', 'Rako! RAKO!'] },
  lost: { chance: 0.7, laugh: 0.5, lines: ['Mbe... kedapo ta?', 'Lo wiru, sa wiru...', 'Tamaku? Oro?', 'Hoo... wendo, wendo...'] },
};

// Cries without words: mood -> how often each kind (audio/voice/cries.js) comes. Every one is made up afresh.
export const CRIES = {
  light: { yelp: 3, grunt: 2, snarl: 2.5, bark: 2, giggle: 1 },
  heavy: { scream: 3, shriek: 2, howl: 2, roar: 2, stutter: 1.5, cackle: 1 },
  death: { fall: 3, gurgle: 2, scream: 1.5, lastlaugh: 2 },
  laugh: { cackle: 3, giggle: 2, wheeze: 2 },
  attack: { roar: 2, shriek: 2, snarl: 2, cackle: 1.5, bark: 1 },
  notice: { howl: 2, cackle: 2, bark: 1 },
};
// heavy: damage from which a hit is a big one (the head always is); every: s between cries of one; laugh: it hurt, and it's funny
export const PAIN = { heavy: 30, every: 0.22, ref: 11, range: 55, laugh: { chance: 0.25, after: 1.1 },
  gain: { light: 0.9, heavy: 1.1, death: 1.1, laugh: 0.8, attack: 1, notice: 0.9 } };

// What the player's character says when something happens: event -> lines (one at random). `after` s.
export const REMARKS = {
  'hunt.build': { after: 1.5, lines: ['It is done. Now, the shrine. The stone must stand again.'] },
  'binding.end': { after: 0.6, lines: ['There. After so many years, it stands!'] },
};
