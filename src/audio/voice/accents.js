// Accents: how a people's mouth and melody treat the same words. Each is a set of rules over the sounds of text.js.
//   swap      sound -> the one used instead (phones.js)
//   word(L)   further changes to one word's sounds: L = [{p, at, long?, twin?}] -> the same
//   breathy   s of breath after p t k (English aspirates them; most of the world doesn't)
//   vowel     s: [short, long];  twin: how much longer a doubled consonant is held
//   last      stretching at the end of a phrase: [last but one syllable, last]
//   beat      0..1: how even the syllables are (1 = each gets the same time)
//   melody(w) semitones round the voice's pitch: w = {pick 0..1 (this word's own dice), n syllables, first, last (word of the phrase), at 0..1 (through the
//             phrase), end} -> [[syllable, 0..1 through it, semitones], ...]
// They are drawn from descriptions of the languages, for a made-up world: meant to give each people a sound of its own, not
// to mimic or mock how anyone speaks English. Sources and what each rule rests on: docs/wiki/concepts/voices.md
import { CONS, VOWELS } from './phones.js';
const V = (p) => p in VOWELS;

export const ACCENTS = {
  // no particular place: English-like stress and puffs of breath
  plain: {
    swap: { T: 't', r: 'r' }, breathy: 0.045, vowel: [0.080, 0.135], twin: 1, last: [1.05, 1.4], beat: 0.2,
    melody: ({ n, last, at, end }) => {
      const b = 2 - 4 * at, L = [[0, 0.4, b + 2.2]];
      if (n > 1) L.push([n - 1, 0.5, b - 0.5]);
      if (last) L.push([n - 1, 1, end === '?' ? 6 : end === ',' ? 1.5 : -5]);
      return L;
    },
  },

  // Tamil: the tongue curls back for t and d, th is a t on the teeth, p t k carry no puff, r is tapped or rolled, v and w meet
  // half way, long and short vowels and single and doubled consonants are kept apart, e o are pure, and a word that starts
  // with a front or round vowel is entered through y or w. Pitch dips on the first syllable of each word and climbs to its end.
  tamil: {
    swap: { t: 'T', d: 'D', th: 't-', dh: 'd-', r: 'rr', v: 'vv', w: 'vv', z: 's', f: 'p', ei: 'e', ou: 'o', '@': 'a', I: 'i', U: 'u', V: 'a', S: 's.' },
    breathy: 0.008, vowel: [0.072, 0.150], twin: 2.1, last: [1, 1.35], beat: 0.55,
    word(L) {
      const out = [];
      L.forEach((x, k) => {
        const a = L[k - 1], b = L[k + 1], y = { ...x };
        if (x.p === 'e' || x.p === 'o') y.long = true;                                        // from ei, ou: long and pure
        if (!a && (x.p === 'e' || x.p === 'E' || x.p === 'i')) out.push({ p: 'y', at: x.at, brief: true });
        if (!a && (x.p === 'o' || x.p === 'O' || x.p === 'u')) out.push({ p: 'vv', at: x.at, brief: true });
        if (a && b && V(a.p) && V(b.p) && !x.twin) y.p = { k: 'g', T: 'D', 't-': 'd-', p: 'b' }[x.p] ?? x.p;                 // one stop between vowels softens
        if (x.p === 'n' && b && 'TD'.includes(b.p)) y.p = 'n.';
        if (x.p === 'l' && a && !b) y.p = 'l.';
        if (x.p === 'rr' && a && (!b || !V(b.p))) y.p = 'rrr';
        out.push(y);
        if (!b && !V(x.p) && CONS[y.p]?.kind === 'stop') { y.twin = true; out.push({ p: 'u', at: x.at, brief: true }); }          // words don't end in a stop
      });
      return out;
    },
    melody: ({ n, last, at, end }) => {
      const b = 1.5 - 3 * at;
      if (!last) return n === 1 ? [[0, 0.1, b - 1.8], [0, 1, b + 2.6]] : [[0, 0.45, b - 2.2], [n - 1, 0.75, b + 3.4]];
      if (end === '?') return [[0, 0.3, b - 1], [n - 1, 0.35, b + 3], [n - 1, 0.8, 7.5], [n - 1, 1, 5.5]];
      if (end === ',') return [[0, 0.4, b - 2], [n - 1, 0.9, b + 4.5]];
      return n === 1 ? [[0, 0.1, b + 2], [0, 1, -5]] : [[0, 0.35, b + 2.6], [n - 1, 0.2, b - 1], [n - 1, 1, -5.5]];
    },
  },

  // The civilized islanders: an invented people, given the build of the Austronesian languages of the islands of Southeast Asia. Six
  // plain vowels, open syllables, no clusters, f as p, v as b, th as t or d, no puffs; voiced stops ride in on a nasal (mb,
  // nd, ngg); a stop at the end of a word is swallowed. Even beat, level pitch, all the tune at the end of the phrase.
  islander: {
    swap: { th: 't', dh: 'd', T: 't', D: 'd', f: 'p', v: 'b', z: 's', S: 's', 's.': 's', tS: 'tS', dZ: 'dZ', r: 'rr', 'r.': 'rr', ei: 'e', ou: 'o', E: 'e', I: 'i', O: 'o', U: 'u', V: 'a', vv: 'w' },
    breathy: 0.010, vowel: [0.092, 0.100], twin: 1, last: [1.3, 1.6], beat: 0.9,
    word(L) {
      const out = [], NOSE = { b: 'm', d: 'n', g: 'N', dZ: 'J' };
      L.forEach((x, k) => {
        const a = L[k - 1], b = L[k + 1], v = V(x.p);
        if (!v && b && !V(b.p) && !['m', 'n', 'N'].includes(x.p)) return;                                                                // of a cluster only the last is kept
        if (b && NOSE[x.p] && (!a || V(a.p))) out.push({ p: NOSE[x.p], at: x.at, brief: true });
        if (!b && !v && CONS[x.p]?.kind === 'stop') { out.push({ p: '?', at: x.at }); return; }
        if (!b && ['s', 'l', 'rr'].includes(x.p)) { out.push({ ...x }, { p: a ? a.p.length > 1 ? 'a' : a.p : 'a', at: x.at, brief: true }); return; }  // closed syllables open with an echo
        out.push({ ...x, long: false });
      });
      return out;
    },
    melody: ({ n, first, last, at, end }) => {
      const b = 0.6 - 1.2 * at, L = Array.from({ length: n }, (_, k) => [k, 0.5, b + (k % 2 ? 0.5 : -0.3)]);
      if (first) L[0][2] += 1;
      if (last) { L.pop(); if (n > 1 && !'?,'.includes(end)) L.pop(); L.push(...(end === '?' ? [[n - 1, 0.2, 1], [n - 1, 0.95, 7]] : end === ',' ? [[n - 1, 0.2, 0], [n - 1, 0.9, 3.5]] : n > 1 ? [[n - 2, 0.2, 0.5], [n - 2, 0.95, 4.2], [n - 1, 1, -4]] : [[0, 0.1, 1], [0, 0.4, 4.2], [0, 1, -4]])); }
      return L;
    },
  },
};

// The cannibals: the islanders' mouth gone wrong. The same few sounds, but h scrapes in the throat, r always rolls, stops are
// hard, and the melody belongs to nobody: it leaps and swoops from word to word, lands anywhere, and curls up at the end.
ACCENTS.cannibal = {
  ...ACCENTS.islander, breathy: 0.022, vowel: [0.082, 0.120], last: [1.1, 1.9], beat: 0.15,
  swap: { ...ACCENTS.islander.swap, h: 'x', r: 'rrr', rr: 'rrr' },
  word: (L) => ACCENTS.islander.word(L).filter((x) => !(x.brief && ['m', 'n', 'N', 'J'].includes(x.p))),
  melody: ({ n, last, end, pick }) => {
    const hi = 3 + 7 * pick, up = pick * 10 % 1 > 0.5, L = up ? [[0, 0.1, -3], [n - 1, 0.7, hi]] : [[0, 0.15, hi], [n - 1, 0.8, -4]];
    if (n > 2) L.splice(1, 0, [1, 0.5, up ? hi * 0.2 : hi * 0.8]);
    if (!last) return L;
    if (end === '?') return [[0, 0.2, 1], [n - 1, 0.25, -2], [n - 1, 1, 10]];
    if (end === ',') return [...L.slice(0, -1), [n - 1, 0.9, 5]];
    return [[0, 0.15, hi], [n - 1, 0.25, hi * 0.6], [n - 1, 0.75, -6], [n - 1, 1, -4]];                              // down a slide, with a small curl
  },
};
