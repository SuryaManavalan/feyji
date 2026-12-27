// A line of text in somebody's voice: text -> sounds (text.js) -> an accent (accents.js) -> timing, melody and the movement
// of the mouth -> samples (synth.js). `score` is everything but the samples.
//   speak(text, voice) -> {samples, rate, duration, marks, shown(t)}
// marks: [[s, letter]]: when each letter is spoken. The text on screen follows the voice: show text.slice(0, shown(t)).
// voice (content/voices.js): {accent, pitch (Hz), tract, rate, range (of the melody), breath, rough, wobble (st, an old voice), rasp 0..1,
//   lurch (0..1: rushes some words and drags others),
//   mouth (0 mutters .. 1 speaks out), clear (0 mumble .. 1 every sound), seed}
import { CONS, VOWELS } from './phones.js';
import { ACCENTS } from './accents.js';
import { words } from './text.js';
import { render, noise, RATE, FRAME } from './synth.js';

const isV = (x) => !!x && x.p in VOWELS, lerp = (a, b, k) => a + (b - a) * k;
const PAUSE = { ',': 0.17, '.': 0.36, '!': 0.32, '?': 0.36, '...': 0.55 };

// a mumble keeps a word's vowels, the consonant that opens each syllable, and a nasal or liquid closing it
function mumble(L) {
  return L.filter((x, k) => {
    if (isV(x)) return true;
    const a = L[k - 1], b = L[k + 1];
    if (isV(b)) return true;
    if (['m', 'n', 'N', 'l', 'r', 'r.'].includes(x.p)) return true;
    return !b && isV(a);                                                                          // a lone closing consonant
  });
}

// lines of [t, value] keys, read in order
export class Line {
  constructor(v) { this.k = [[-1, v]]; }
  to(t, v) { const K = this.k; while (K.length > 1 && K[K.length - 1][0] > t) K.pop(); K.push([t, v]); return this; }
  fill(n) {
    const out = new Float32Array(n), K = this.k; let j = 0;
    for (let i = 0; i < n; i++) {
      const t = i * FRAME; while (j < K.length - 1 && K[j + 1][0] <= t) j++;
      const a = K[j], b = K[j + 1]; if (!b) { out[i] = a[1]; continue; }
      const u = (t - a[0]) / Math.max(1e-6, b[0] - a[0]); out[i] = lerp(a[1], b[1], u * u * (3 - 2 * u));
    }
    return out;
  }
}

export function score(text, voice = {}) {
  const { pitch = 120, rate = 1, range = 1, wobble = 0, lurch = 0, mouth = 0.7, clear = 0.4, seed = 1 } = voice, A = ACCENTS[voice.accent ?? 'plain'], rnd = noise(seed * 31 + text.length);
  // --- words, as this mouth says them
  const W = words(text).map((w) => {
    let L = w.phones; if (clear < 0.75) L = mumble(L);
    L = L.map((x) => (A.swap[x.p] ? { ...x, p: A.swap[x.p] } : x));
    if (A.word) L = A.word(L);
    return { ...w, phones: L, n: L.filter(isV).length };
  }).filter((w) => w.phones.length);
  // --- when each sound comes
  const P = [], phrases = []; let t = 0.03, from = 0, unit = (A.vowel[0] + 0.06) / rate;
  W.forEach((w, wi) => {
    w.pick = lurch ? (rnd() + 1) / 2 : 0.5;
    const last = !!w.end, slow = (1 + lurch * (w.pick > 0.7 ? 0.9 : w.pick < 0.4 ? -0.3 : 0)) * (w.end === '...' ? 1.5 : 1) * (w.shout ? 1.12 : 1); let syl = -1;
    w.first = wi === from; w.t0 = t;
    w.phones.forEach((x, k) => {
      const v = isV(x), y = { ...x, word: w, t0: t, v }; let d;
      if (v) {
        syl++; y.syl = syl; d = x.brief ? A.vowel[0] * 0.55 : A.vowel[x.long || VOWELS[x.p].length > 3 ? 1 : 0];
        if (last && syl === w.n - 1) d *= A.last[1]; else if (last && syl === w.n - 2) d *= A.last[0];
        d *= 1 + rnd() * 0.10;
      } else d = CONS[x.p].s * (x.twin ? A.twin : 1) * (x.brief ? 0.6 : 1) * (k === 0 && wi > from ? 0.9 : 1);
      d = d * slow / rate;
      if (v && A.beat && P.length && !P[P.length - 1].v && !(last && syl >= w.n - 2)) d = lerp(d, Math.max(0.045, unit * slow - (P[P.length - 1].t1 - P[P.length - 1].t0)), A.beat * 0.6);
      t += d; y.t1 = t; P.push(y);
    });
    w.t1 = t;
    if (last) {
      phrases.push({ from, to: wi, t0: W[from].t0, t1: t, end: w.end });
      from = wi + 1; t += PAUSE[w.end] / Math.sqrt(rate); P[P.length - 1].stop = true;
    }
  });
  const duration = t + 0.03, n = Math.ceil(duration / FRAME) + 2;
  // --- the melody
  const F0 = new Line(0), S = { av: new Line(0), ah: new Line(0), af: new Line(0), shut: new Line(0), nose: new Line(0) }, F = [new Line(500), new Line(1450), new Line(2500)], H = Array.from({ length: 6 }, () => new Line(0));
  for (const q of phrases) {
    const ws = W.slice(q.from, q.to + 1), up = q.end === '!' ? 2.5 : 0;
    ws.forEach((w, k) => {
      const vs = P.filter((x) => x.word === w && x.v); if (!vs.length) return;
      for (const [s, u, st] of A.melody({ n: vs.length, first: k === 0, last: k === ws.length - 1, at: ws.length > 1 ? k / (ws.length - 1) : 0, end: q.end, pick: w.pick })) {
        const x = vs[Math.max(0, Math.min(vs.length - 1, s))]; F0.to(lerp(x.t0, x.t1, u), st * range * (q.end === '!' ? 1.25 : 1) + up + (w.shout ? 4 : 0) + rnd() * 0.35);
      }
    });
    F0.to(q.t1 + 0.05, F0.k[F0.k.length - 1][1]);
  }
  // --- the mouth. A vowel is a place to reach; each consonant bends the way in and out
  const full = (x) => { const f = VOWELS[x.p], m = 0.75 + 0.25 * mouth; return f.map((v, i) => (i % 3 === 0 ? lerp(380, v, m) : i % 3 === 1 ? lerp(1450, v, 0.86 + 0.14 * mouth) : v)); };
  const at = (c, v) => { const C = CONS[c.p]; return C.kind === 'h' || C.kind === 'catch' ? v : C.f.map((l, i) => lerp(l, v[i], i === 0 ? Math.min(C.pull, 0.25) : C.pull)); };
  P.forEach((x, i) => {
    const a = P[i - 1]?.stop ? null : P[i - 1], b = x.stop ? null : P[i + 1], d = x.t1 - x.t0, loud = (x.word.shout ? 1.25 : 1) * (x.word.end === '...' ? 0.55 : 1);
    if (x.v) {
      const f = full(x), g = f.length > 3 ? f.slice(3) : f.slice(0, 3), tr = Math.min(a && CONS[a.p]?.kind === 'glide' ? 0.065 : 0.045, d * 0.42);
      const lead = a && !a.v ? at(a, f.slice(0, 3)) : null, tail = b && !b.v ? at(b, g) : null;
      F.forEach((l, k) => { l.to(x.t0, lead ? lead[k] : a ? l.k[l.k.length - 1][1] : f[k]); l.to(x.t0 + tr, f[k]); if (f.length > 3) l.to(x.t0 + d * 0.4, f[k]); l.to(x.t1 - tr, g[k]); if (tail) l.to(x.t1, tail[k]); });
      const C = a && !a.v ? CONS[a.p] : null, vot = C?.kind === 'stop' && !C.v ? A.breathy + (C.tail ? 0.01 : 0) : 0;
      if (vot) { S.ah.to(x.t0, 0.5).to(x.t0 + vot, 0.35).to(x.t0 + vot + 0.02, 0); S.av.to(x.t0 + vot * 0.7, 0); }
      S.av.to(x.t0 + vot + (a ? 0.012 : 0.035), 0.9 * loud).to(x.t0 + d * 0.5, loud);
      if (!b) { S.av.to(x.t1 - Math.min(0.09, d * 0.55), 0.8 * loud).to(x.t1 + 0.015, 0); S.ah.to(x.t1 - 0.07, 0).to(x.t1 - 0.01, 0.16 * loud).to(x.t1 + 0.05, 0); } else S.av.to(x.t1 - 0.012, 0.92 * loud);
      return;
    }
    const C = CONS[x.p], va = a?.v ? full(a).slice(-3) : null, vb = b?.v ? full(b).slice(0, 3) : null, near = vb ?? va ?? [500, 1450, 2500], r = Math.min(0.012, d * 0.3);
    const f = at(x, near), voiced = C.v ? 1 : 0;
    F.forEach((l, k) => { if (C.kind === 'glide') l.to(x.t0 + d * 0.5, C.f[k]); else if (va && a) l.to(x.t0, at(x, va)[k]); l.to(x.t1, f[k]); });
    const ring = C.hiss ?? null; if (ring) H.forEach((l, k) => { l.to(x.t0 + 0.001, ring[k]); l.to(x.t1 + 0.03, ring[k]); });
    if (C.kind === 'stop') {                                                                       // shut, then let go
      S.shut.to(x.t0 - r, 0).to(x.t0 + r, 1).to(x.t1 - 0.004, 1).to(x.t1 + 0.006, 0);
      S.av.to(x.t0 + r, 0.55 * voiced).to(x.t1 - 0.004, 0.45 * voiced);
      if (b) { const k = C.burst * (0.6 + 0.4 * clear) * loud, tl = C.tail ? C.tail / rate : 0.008; S.af.to(x.t1 - 0.004, 0).to(x.t1, k).to(x.t1 + tl, C.tail ? k * 0.6 : k * 0.4).to(x.t1 + tl + 0.012, 0); }
    } else if (C.kind === 'nasal') {
      S.nose.to(x.t0 - 0.035, 0).to(x.t0, 0.8).to(x.t0 + r, 1).to(x.t1, 0.9).to(x.t1 + 0.04, 0); S.av.to(x.t0 + r, 0.62 * loud).to(x.t1 - r, 0.62 * loud);
      if (!b) S.av.to(x.t1 + 0.02, 0);
    } else if (C.kind === 'hiss') {
      const k = C.level * loud, ends = !b; S.af.to(x.t0 - 0.008, 0).to(x.t0 + d * 0.35, k).to(x.t1 - 0.018, k * (ends ? 0.5 : 0.9)).to(x.t1 + 0.008, 0);
      S.av.to(x.t0 + 0.012, 0.4 * voiced).to(x.t1 - 0.008, 0.4 * voiced); if (voiced) S.shut.to(x.t0, 0).to(x.t0 + 0.01, 0.45).to(x.t1 - 0.01, 0.45).to(x.t1, 0);
    } else if (C.kind === 'glide') { S.av.to(x.t0 + d * 0.5, (C.level ?? 0.72) * loud); if (!b) S.av.to(x.t1 + 0.02, 0); }
    else if (C.kind === 'tap') {
      const m = C.beats ?? 1, step = d / m;
      for (let k = 0; k < m; k++) { const c = x.t0 + step * (k + 0.5); S.av.to(c - step * 0.45, 0.8 * loud).to(c, 0.18).to(c + step * 0.45, 0.8 * loud); S.shut.to(c - step * 0.45, 0).to(c, 0.7).to(c + step * 0.45, 0); }
      if (!b) S.av.to(x.t1 + 0.02, 0);
    } else if (C.kind === 'h') { S.av.to(x.t0 + 0.01, 0.15).to(x.t1 - 0.01, 0.2); S.ah.to(x.t0 - 0.005, 0).to(x.t0 + d * 0.4, 0.5 * loud).to(x.t1 + 0.02, 0); }
    else { S.av.to(x.t0, 0.8 * loud).to(x.t0 + 0.014, 0).to(x.t1 - 0.004, 0); }                            // caught in the throat
  });
  const T = { n, av: S.av.fill(n), ah: S.ah.fill(n), af: S.af.fill(n), shut: S.shut.fill(n), nose: S.nose.fill(n), f1: F[0].fill(n), f2: F[1].fill(n), f3: F[2].fill(n), f0: F0.fill(n) };
  H.forEach((l, k) => { T[k < 5 ? `h${k + 2}` : 'hb'] = l.fill(n); });
  for (let i = 0; i < n; i++) T.f0[i] = pitch * 2 ** ((T.f0[i] - 0.7 * T.shut[i] + wobble * Math.sin(i * FRAME * 2 * Math.PI * 2.1 + seed)) / 12);
  // --- when each letter shows
  const marks = [[0, 0]];
  const mark = (s, l) => { if (l >= marks[marks.length - 1][1]) marks.push([Math.max(s, marks[marks.length - 1][0]), l]); };
  for (const w of W) { for (const x of w.phones.keys()) { const y = P.find((q) => q.word === w && !q.seen); if (y) { y.seen = true; mark(y.t0, y.at); } } mark(w.t1, w.stop); }
  mark(W.length ? W[W.length - 1].t1 : 0, text.length);
  return { tracks: T, duration, marks, phones: P.map((x) => ({ p: x.p, t0: x.t0, t1: x.t1, letter: x.at })), phrases };
}

// letters to show at time t
export function shown(marks, t) {
  let k = 0; while (k < marks.length - 1 && marks[k + 1][0] <= t) k++;
  const a = marks[k], b = marks[k + 1]; if (!b) return a[1];
  return Math.floor(lerp(a[1], b[1], Math.min(1, Math.max(0, (t - a[0]) / Math.max(1e-3, b[0] - a[0]))))) + (t > 0 ? 1 : 0);
}

export function speak(text, voice = {}) {
  const s = score(text, voice), loud = /!/.test(text) || text === text.toUpperCase();
  const samples = render(s.tracks, { ...voice, tilt: (voice.tilt ?? 0.45) * (loud ? 0.6 : 1), open: loud ? 0.5 : 0.62 });
  return { samples, rate: RATE, duration: s.duration, marks: s.marks, shown: (t) => shown(s.marks, t), phones: s.phones };
}
