// Cries without words: screams, yelps, snarls, laughs. A kind (CRY) gives ranges; the seed picks inside them, so no two are alike.
//   cry(kind, voice, seed) -> the same as speak()
// CRY: s seconds [least, most]; st: the pitch, [where 0..1, least, most] in semitones over the voice's own; v: vowel paths, one is
//   picked; grit 0..1 how torn; air breath; hit s of attack; shake: semitones of tremor at [Hz]; tail: how much of it dies away
//   beats: a laugh: [least, most] of them, `gap` the share of each that is only breath; gasp: an indrawn breath after it
//   breaks: how many times the voice may crack
import { VOWELS } from './phones.js';
import { Line } from './speak.js';
import { render, noise, RATE, FRAME } from './synth.js';

export const CRY = {
  // hurt
  yelp: { s: [0.16, 0.32], st: [[0, 6, 12], [0.35, 15, 24], [1, 4, 12]], v: ['a I', 'a', 'E i', 'au'], grit: 0.45, air: 0.1, hit: 0.012, tail: 0.4 },
  grunt: { s: [0.16, 0.34], st: [[0, 2, 7], [0.3, 1, 5], [1, -7, -2]], v: ['V', 'O', '@ V', 'U'], grit: 0.7, air: 0.3, hit: 0.008, tail: 0.6 },
  snarl: { s: [0.32, 0.68], st: [[0, -3, 3], [0.5, 2, 8], [1, -5, 2]], v: ['E a', 'I E', '@ E', 'a O'], grit: 1, air: 0.35, hit: 0.03, shake: [1.5, 26], tail: 0.4 },
  bark: { s: [0.30, 0.55], st: [[0, 4, 9], [0.4, 10, 16], [1, 1, 6]], v: ['a', 'O', 'E'], grit: 0.85, air: 0.25, hit: 0.01, beats: [2, 3], gap: 0.3 },
  // badly hurt
  scream: { s: [0.65, 1.25], st: [[0, 9, 15], [0.18, 20, 27], [0.7, 18, 26], [1, 6, 16]], v: ['a', 'a E', 'E a', 'V a'], grit: 0.85, air: 0.2, hit: 0.025, shake: [0.9, 7], tail: 0.3, breaks: 2 },
  shriek: { s: [0.40, 0.90], st: [[0, 16, 22], [0.25, 26, 32], [1, 18, 28]], v: ['i', 'E i', 'I', 'i a'], grit: 0.6, air: 0.25, hit: 0.015, shake: [1.2, 9], tail: 0.3, breaks: 2 },
  howl: { s: [0.80, 1.50], st: [[0, 3, 8], [0.35, 13, 20], [0.7, 11, 18], [1, -1, 6]], v: ['u O a', 'O a O', 'u a u', 'au'], grit: 0.55, air: 0.2, hit: 0.05, shake: [0.7, 5.5], tail: 0.4, breaks: 1 },
  roar: { s: [0.55, 1.10], st: [[0, -2, 4], [0.3, 6, 13], [1, -6, 1]], v: ['O a', 'a O', 'V a @', 'E a'], grit: 1, air: 0.4, hit: 0.03, shake: [1.2, 17], tail: 0.4 },
  stutter: { s: [0.60, 1.00], st: [[0, 10, 18], [0.5, 14, 24], [1, 6, 16]], v: ['a', 'E', 'I a'], grit: 0.8, air: 0.3, hit: 0.01, beats: [3, 6], gap: 0.25 },
  // the last one
  fall: { s: [1.10, 1.90], st: [[0, 12, 18], [0.12, 18, 26], [0.5, 9, 16], [1, -12, -5]], v: ['a O U', 'E a V', 'a @ U'], grit: 0.8, air: 0.35, hit: 0.02, shake: [0.8, 6], tail: 0.6, breaks: 2 },
  gurgle: { s: [0.80, 1.50], st: [[0, 6, 14], [0.2, 0, 6], [1, -14, -8]], v: ['a U @', 'E U', 'V U u'], grit: 1, air: 0.5, hit: 0.015, shake: [3, 14], tail: 0.7 },
  lastlaugh: { s: [1.20, 2.00], st: [[0, 9, 15], [0.4, 4, 9], [1, -11, -5]], v: ['a V @', 'E @ U', 'i E @'], grit: 0.85, air: 0.5, hit: 0.015, beats: [4, 7], gap: 0.45, slow: 1.9, tail: 0.8 },
  // it's funny
  cackle: { s: [0.80, 1.70], st: [[0, 8, 14], [0.25, 13, 20], [1, 1, 9]], v: ['a', 'E a', 'a E', 'i a'], grit: 0.7, air: 0.35, hit: 0.01, beats: [5, 10], gap: 0.36, slow: 1.25, tail: 0.3, gasp: 0.5 },
  giggle: { s: [0.50, 1.10], st: [[0, 10, 17], [0.5, 14, 21], [1, 9, 18]], v: ['i', 'I i', 'E i'], grit: 0.35, air: 0.4, hit: 0.01, beats: [4, 9], gap: 0.42, tail: 0.4, gasp: 0.3 },
  wheeze: { s: [0.90, 1.60], st: [[0, 2, 8], [0.5, 4, 10], [1, -4, 3]], v: ['@ E', 'I @', 'V'], grit: 1, air: 0.9, hit: 0.02, beats: [4, 7], gap: 0.55, slow: 1.4, tail: 0.6, gasp: 0.9 },
};
const TOP = 1050;                                                              // Hz, no throat goes higher

export function cry(kind, voice = {}, seed = 1) {
  const K = CRY[kind], raw = noise(seed * 2654435 + 97); for (let i = 0; i < 6; i++) raw();
  const rnd = (a = 0, b = 1) => a + (raw() + 1) / 2 * (b - a), whole = (a, b) => Math.min(b, Math.floor(rnd(a, b + 1)));
  const s = rnd(...K.s), gasps = rnd() < (K.gasp ?? 0), end = 0.012 + s, duration = end + (gasps ? rnd(0.28, 0.45) : 0.06), n = Math.ceil(duration / FRAME) + 2;
  const { pitch = 120, wobble = 0 } = voice;
  const st = new Line(0), av = new Line(0), ah = new Line(0), af = new Line(0), grit = new Line(0), F = [new Line(500), new Line(1450), new Line(2500)];
  for (const [u, a, b] of K.st) st.to(0.012 + u * s, rnd(a, b));
  const path = K.v[whole(0, K.v.length - 1)].split(' ').flatMap((v) => { const f = VOWELS[v]; return f.length > 3 ? [f.slice(0, 3), f.slice(3)] : [f]; });
  path.forEach((f, i) => { const t = 0.012 + s * (path.length > 1 ? 0.12 + 0.76 * i / (path.length - 1) : 0); F.forEach((l, k) => l.to(t, f[k] * rnd(0.94, 1.06))); });
  // --- loudness: one push, or a beat at a time
  if (K.beats) {
    const m = whole(...K.beats), slow = K.slow ?? 1, w = Array.from({ length: m }, (_, i) => slow ** (i / Math.max(1, m - 1)) * rnd(0.88, 1.12)), sum = w.reduce((a, b) => a + b, 0); let t = 0.012;
    w.forEach((x, i) => {
      const d = s * x / sum, g = d * K.gap, l = (1 - (K.tail ?? 0.2) * 0.8 * i / m) * rnd(0.75, 1);
      ah.to(t, 0).to(t + g * 0.6, K.air * 0.5 + 0.08).to(t + g, K.air * 0.5).to(t + d, 0); av.to(t + g * 0.6, 0).to(t + g + K.hit, l).to(t + g + (d - g) * 0.6, l * 0.75).to(t + d, 0); t += d;
    });
    ah.to(end, 0);
  } else {
    const hold = 0.012 + s * (1 - K.tail);
    av.to(0.004, 0).to(0.012 + K.hit, 1).to(hold, rnd(0.8, 1)).to(end, 0.02).to(end + 0.02, 0); ah.to(0.004, 0).to(0.012 + K.hit, K.air * 0.6).to(hold, K.air).to(end, K.air * 0.5).to(end + 0.04, 0);
  }
  grit.to(0.012, K.grit * rnd(0.55, 1)).to(0.012 + s * rnd(0.3, 0.7), K.grit).to(end, K.grit * rnd(0.6, 1));
  if (gasps) { const a = end + 0.05, z = duration - 0.03; af.to(a, 0).to((a + z) / 2, 0.16).to(z, 0); }               // the breath back in
  // --- cracks: the voice jumps for a moment
  const cracks = Array.from({ length: K.breaks ? whole(0, K.breaks) : 0 }, () => [0.012 + s * rnd(0.25, 0.85), rnd(0.03, 0.09), rnd(4, 9) * (rnd() < 0.6 ? -1 : 1)]);
  const T = { n, av: av.fill(n), ah: ah.fill(n), af: af.fill(n), grit: grit.fill(n), f1: F[0].fill(n), f2: F[1].fill(n), f3: F[2].fill(n), f0: st.fill(n), shut: new Float32Array(n), nose: new Float32Array(n) };
  [0.9, 0.6, 0.3, 0.1, 0, 0.1].forEach((v, k) => { T[k < 5 ? `h${k + 2}` : 'hb'] = new Float32Array(n).fill(v); });
  const [deep, fast] = K.shake ?? [0.2, 5], ph = rnd(0, 6.3), hz = fast * rnd(0.8, 1.2), tract = voice.tract ?? 1;
  for (let i = 0; i < n; i++) {
    const t = i * FRAME; let x = T.f0[i] + (deep + wobble) * Math.sin(2 * Math.PI * hz * t + ph) * Math.min(1, t / 0.1);
    for (const [c, d, j] of cracks) if (t >= c && t < c + d) x += j;
    const f = pitch * 2 ** (x / 12); T.f0[i] = f > TOP * 0.7 ? TOP * 0.7 + TOP * 0.3 * Math.tanh((f - TOP * 0.7) / (TOP * 0.3)) : f;
    T.f1[i] = Math.max(T.f1[i], T.f0[i] * 1.05 / tract);                                                   // a wide open mouth follows a high voice
  }
  return { samples: render(T, { ...voice, seed, open: 0.5, tilt: 0.2 }), rate: RATE, duration, marks: [[0, 0]], f0: T.f0 };
}
