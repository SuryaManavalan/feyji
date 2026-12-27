// The sounds of speech as numbers: where each one puts the resonances of the mouth (Hz, a grown man's; the voice's
// tract scales them). Vowels, loci and hiss spectra after Klatt 1980, tables II and III; retroflexes by their low third
// formant. A consonant is mostly how it bends its neighbours: `pull` is how much of the vowel is left at the moment it
// lets go (locus equations), so "da" and "du" start from different places, as in a mouth.
export const VOWELS = {                                      // [f1, f2, f3], a second set for a glide
  i: [300, 2150, 2900], I: [400, 1850, 2570], e: [430, 2020, 2600], E: [550, 1720, 2500], a: [730, 1240, 2550], V: [600, 1230, 2500],
  '@': [490, 1420, 2500], o: [450, 880, 2400], O: [590, 960, 2500], u: [330, 850, 2250], U: [430, 1040, 2300],
  ai: [700, 1250, 2550, 370, 1980, 2600], au: [700, 1230, 2500, 400, 920, 2350], oi: [540, 940, 2400, 370, 1900, 2500],
  ei: [480, 1800, 2520, 340, 2080, 2650], ou: [540, 1080, 2350, 400, 880, 2300],
};
// kind: stop | nasal | hiss | glide | tap | h | catch (glottal stop).  v: voiced.  s: seconds.
// hiss: [h2, h3, h4, h5, h6, hb]: what the noise rings
const LIPS = [0.25, 0.12, 0.05, 0, 0, 0.8], DENT = [0.1, 0.25, 0.3, 0.3, 0.35, 0.5], GUM = [0, 0.4, 0.8, 0.6, 0.25, 0], CURL = [0.3, 0.95, 0.5, 0.05, 0, 0], BACK = [1, 0.35, 0.1, 0.1, 0, 0];
const C = (kind, f1, f2, f3, pull, s, o = {}) => ({ kind, f: [f1, f2, f3], pull, s, v: false, ...o });
export const CONS = {
  p: C('stop', 300, 850, 2150, 0.75, 0.070, { hiss: LIPS, burst: 0.22 }), b: C('stop', 220, 850, 2150, 0.75, 0.060, { hiss: LIPS, burst: 0.16, v: true }),
  t: C('stop', 300, 1700, 2650, 0.42, 0.065, { hiss: GUM, burst: 0.27 }), d: C('stop', 220, 1700, 2650, 0.42, 0.055, { hiss: GUM, burst: 0.15, v: true }),
  't-': C('stop', 300, 1450, 2600, 0.5, 0.070, { hiss: DENT, burst: 0.26 }), 'd-': C('stop', 220, 1450, 2600, 0.5, 0.055, { hiss: DENT, burst: 0.15, v: true }),      // tongue on the teeth
  T: C('stop', 300, 1600, 1850, 0.38, 0.062, { hiss: CURL, burst: 0.27 }), D: C('stop', 230, 1600, 1850, 0.38, 0.045, { hiss: CURL, burst: 0.15, v: true }),           // curled back: retroflex
  k: C('stop', 290, 1800, 2300, 0.80, 0.066, { hiss: BACK, burst: 0.27 }), g: C('stop', 220, 1800, 2300, 0.80, 0.055, { hiss: BACK, burst: 0.15, v: true }),
  tS: C('stop', 300, 1850, 2750, 0.40, 0.055, { hiss: [0, 0.6, 0.9, 0.6, 0.4, 0], burst: 0.28, tail: 0.050 }), dZ: C('stop', 230, 1850, 2750, 0.40, 0.045, { hiss: [0, 0.6, 0.9, 0.6, 0.4, 0], burst: 0.22, tail: 0.035, v: true }),
  m: C('nasal', 280, 950, 2150, 0.72, 0.070, { v: true }), n: C('nasal', 280, 1500, 2550, 0.45, 0.062, { v: true }), N: C('nasal', 280, 1950, 2400, 0.75, 0.072, { v: true }),
  'n.': C('nasal', 290, 1550, 1900, 0.38, 0.060, { v: true }), J: C('nasal', 270, 2050, 2750, 0.4, 0.072, { v: true }),
  s: C('hiss', 320, 1450, 2550, 0.42, 0.085, { hiss: [0, 0, 0.08, 0.35, 1, 0], level: 0.21 }), z: C('hiss', 250, 1450, 2550, 0.42, 0.065, { hiss: [0, 0, 0.08, 0.35, 1, 0], level: 0.10, v: true }),
  S: C('hiss', 300, 1840, 2750, 0.42, 0.085, { hiss: [0, 0.65, 0.95, 0.6, 0.35, 0], level: 0.26 }), 's.': C('hiss', 310, 1700, 2100, 0.38, 0.080, { hiss: [0.1, 0.9, 0.9, 0.35, 0.1, 0], level: 0.24 }),
  f: C('hiss', 330, 1000, 2100, 0.75, 0.075, { hiss: LIPS, level: 0.30 }), th: C('hiss', 320, 1400, 2560, 0.5, 0.070, { hiss: DENT, level: 0.13 }),
  v: C('hiss', 250, 1000, 2100, 0.75, 0.055, { hiss: LIPS, level: 0.08, v: true }), dh: C('hiss', 270, 1400, 2560, 0.5, 0.045, { hiss: DENT, level: 0.05, v: true }),
  w: C('glide', 300, 680, 2150, 0.12, 0.065, { v: true }), y: C('glide', 280, 2150, 2950, 0.12, 0.060, { v: true }), l: C('glide', 340, 1250, 2750, 0.30, 0.058, { v: true, level: 0.62 }),
  vv: C('glide', 310, 1050, 2150, 0.42, 0.055, { v: true, level: 0.62 }),                                                                                            // between v and w
  r: C('glide', 330, 1150, 1500, 0.15, 0.062, { v: true }), 'r.': C('glide', 350, 1450, 1700, 0.15, 0.070, { v: true }), 'l.': C('glide', 350, 1350, 2000, 0.25, 0.060, { v: true, level: 0.62 }),
  rr: C('tap', 400, 1500, 2350, 0.45, 0.028, { v: true }), rrr: C('tap', 400, 1450, 2350, 0.40, 0.080, { v: true, beats: 2 }),
  x: C('hiss', 420, 1300, 2300, 0.85, 0.080, { hiss: [1, 0.5, 0.2, 0.1, 0, 0.1], level: 0.30 }),                                                                        // h scraped in the throat
  h: C('h', 0, 0, 0, 1, 0.055), '?': C('catch', 0, 0, 0, 1, 0.055),
};
