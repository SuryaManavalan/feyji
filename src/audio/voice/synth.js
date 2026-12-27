// A small speech synthesizer: a glottal buzz and noise shaped by moving resonances, after Klatt 1980 ("Software for a
// cascade/parallel formant synthesizer"). Knows nothing of letters or accents: it renders tracks (speak.js makes them).
// Plain numbers in and out, no Web Audio, so it runs in tests and tools too.
export const RATE = 22050, HOP = 110;                 // samples; one frame of the tracks = 5 ms
export const FRAME = HOP / RATE;

// second order resonator; set(f, bw) as in Klatt eq. 2 (unity gain at 0 Hz); norm: unity at its peak instead
class Reso {
  constructor() { this.y1 = this.y2 = this.a = this.b = this.c = 0; }
  set(f, bw, norm = false) {
    const r = Math.exp(-Math.PI * bw / RATE), w = 2 * Math.PI * Math.min(f, RATE * 0.47) / RATE;
    this.c = -r * r; this.b = 2 * r * Math.cos(w); this.a = 1 - this.b - this.c;
    if (norm) this.a = (1 - r) * Math.sqrt(1 - 2 * r * Math.cos(2 * w) + r * r);
  }
  run(x) { const y = this.a * x + this.b * this.y1 + this.c * this.y2; this.y2 = this.y1; this.y1 = y; return y; }
}
class Zero {                                              // its mirror image: a notch
  constructor() { this.x1 = this.x2 = 0; }
  set(f, bw) { const r = Math.exp(-Math.PI * bw / RATE), c = -r * r, b = 2 * r * Math.cos(2 * Math.PI * f / RATE), a = 1 - b - c; this.a = 1 / a; this.b = -b / a; this.c = -c / a; }
  run(x) { const y = this.a * x + this.b * this.x1 + this.c * this.x2; this.x2 = this.x1; this.x1 = x; return y; }
}

export function noise(seed) { let s = (seed >>> 0) || 1; return () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return (s >>> 0) / 2147483648 - 1; }; }

// tracks: {n, f0 (Hz), av voicing, ah breath, shut (0..1 mouth closed: only a hum gets out), nose 0..1, f1 f2 f3 (Hz),
// af hiss, h2..h6 + hb: which resonances the hiss rings (0..1)}: Float32Arrays of n frames.
// grit (optional track, 0..1): rasp on top of the voice's own: the folds above the vocal folds joining in, a growl at 45-90 Hz,
//   every other pulse weaker, air tearing through. Roughness in that range is what makes a scream sound like one.
// voice: {rasp 0..1, tract (1 = a man's; higher = shorter), breath, rough 0..1, seed}
export function render(T, voice = {}) {
  const { tract = 1, breath = 0.1, rough = 0, rasp = 0, open = 0.6, tilt = 0.45, seed = 1 } = voice, N = T.n * HOP, out = new Float32Array(N);
  const rnd = noise(seed * 7919 + 13), R = Array.from({ length: 5 }, () => new Reso()), P = Array.from({ length: 5 }, () => new Reso());
  const np = new Reso(), nz = new Zero(), wide = Math.sqrt(tract);
  R[3].set(3400 * tract, 260 * wide); R[4].set(4400 * tract, 320 * wide); P[2].set(3500 * tract, 350, true); P[3].set(4500 * tract, 500, true); P[4].set(Math.min(6300 * tract, 9000), 1300, true); np.set(270, 100);
  let phase = 1, period = 100, amp = 1, long = 0, drift = 0, lp = 0, hum = 0, humA = 0, flow = 0, hp = 0, hx = 0, growl = 0, gv = 0;
  const grits = new Float32Array(T.n); for (let i = 0; i < T.n; i++) grits[i] = Math.min(1, Math.max(rasp, T.grit?.[i] ?? 0));
  const cur = {}, KEYS = ['f0', 'av', 'ah', 'af', 'shut', 'h2', 'h3', 'h4', 'h5', 'h6', 'hb'];
  for (let i = 0; i < T.n; i++) {
    const j = Math.min(i + 1, T.n - 1), nose = T.nose[i];
    const f1 = T.f1[i] + nose * 60;
    R[0].set(f1 * tract, (60 + 40 * T.ah[i] + 70 * nose) * wide); R[1].set(T.f2[i] * tract, (85 + 90 * nose) * wide); R[2].set(T.f3[i] * tract, (130 + 90 * nose) * wide);
    P[0].set(T.f2[i] * tract, 180, true); P[1].set(T.f3[i] * tract, 220, true);
    nz.set(270 + nose * ((f1 + 270) / 2 - 270 + 40), 100);
    for (const k of KEYS) cur[k] = T[k][i];
    const g0 = grits[i], g1 = grits[j];
    for (let s = 0; s < HOP; s++) {
      const u = s / HOP, gr = g0 + (g1 - g0) * u, L = (k) => cur[k] + (T[k][j] - cur[k]) * u;
      // --- the vocal folds: a KLGLOTT88 pulse, no two alike
      phase += 1 / period;
      if (phase >= 1) {
        phase -= Math.floor(phase); drift = drift * 0.93 + rnd() * 0.004; long = 1 - long;
        period = RATE / (Math.max(40, L('f0')) * (1 + drift + rnd() * (0.006 + 0.03 * rough + 0.045 * gr))) * (1 + (long - 0.5) * 0.16 * rough);
        amp = L('av') * (1 + rnd() * (0.04 + 0.22 * rough)) * (1 - 0.35 * rough * long) * (1 - gr * (0.42 * long + 0.45 * Math.abs(rnd())));
        if (gr) gv = 0.8 * gv + rnd() * 9;
      }
      const q = phase / open;
      const pulse = q < 1 ? (2 * q - 3 * q * q) * amp : 0;                                          // derivative of the flow
      flow = q < 1 ? q * (1 - q) * 4 : 0;
      let src = pulse;
      if (gr) { growl += (66 + gv) / RATE; src *= 1 - gr * 0.55 * (0.5 + 0.5 * Math.sin(2 * Math.PI * growl)); src = src * (1 - gr) + gr * 0.8 * Math.tanh(src * 2.6); }
      lp += (src - lp) * (1 - tilt * (1 - 0.75 * gr));
      const n = rnd(), air = n * (L('ah') + breath * amp * (0.25 + 0.75 * flow) + gr * 1.1 * amp * (0.3 + 0.7 * flow)) * 0.30;
      // --- the throat and mouth, and the hum that is left when it is shut
      const shut = L('shut');
      let x = nz.run(np.run(lp + air));
      for (let k = 4; k >= 0; k--) x = R[k].run(x);
      hum += (lp * 0.5 - hum) * 0.05; humA += (hum - humA) * 0.09;
      x = x * (1 - shut) + humA * 1.6 * shut;
      // --- hiss at the lips, teeth or palate; it flutters with the voice if there is one
      const af = L('af');
      if (af > 1e-4) {
        const h = n * af * (1 - 0.45 * Math.min(1, amp) * (1 - flow));
        x += P[0].run(h * L('h2')) + P[1].run(h * L('h3')) + P[2].run(h * L('h4')) + P[3].run(h * L('h5')) + P[4].run(h * L('h6')) * 1.2 + h * L('hb') * 0.12;
      } else for (const p of P) p.run(0);
      hp = 0.985 * (hp + x - hx); hx = x;                                                            // no rumble
      out[i * HOP + s] = hp;
    }
  }
  // even loudness from voice to voice: the loud parts at -17 dB, peaks rounded off
  let e = 0, c = 0; for (let k = 0; k < N; k += 256) { let p = 0; for (let m = k; m < Math.min(N, k + 256); m++) p += out[m] ** 2; p /= 256; if (p > 1e-7) { e += p * p; c += p; } }
  const g = c ? 0.141 / Math.sqrt(e / c) : 0;
  for (let k = 0; k < N; k++) out[k] = Math.tanh(out[k] * g * 1.1) / 1.1;
  return out;
}
