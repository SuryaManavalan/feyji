// Tiny synthesized sound effects (Web Audio, no files): the "juice" of hits. Presentation only.
//   hit()            a soft knock
//   headshot(streak) a bright two-note ding that climbs with the streak (2 semitones a step), and a pop
//   kill(head)       a quick rising arpeggio (brighter for a headshot kill)
//   hurt()           a low thud
// The context starts on the first user gesture (browsers block audio before one). volume 0..1; off: silent.
const NOTE = (semi) => 440 * 2 ** (semi / 12);

export class Sfx {
  constructor() {
    this.volume = 0.5; this.on = true; this.ctx = null;
    const wake = () => { this.wake(); removeEventListener('pointerdown', wake); removeEventListener('keydown', wake); };
    addEventListener('pointerdown', wake); addEventListener('keydown', wake);
  }
  wake() {
    if (this.ctx) return;
    const C = globalThis.AudioContext ?? globalThis.webkitAudioContext;
    if (!C) return;
    this.ctx = new C();
    this.out = this.ctx.createGain(); this.out.gain.value = this.volume;
    this.out.connect(this.ctx.destination);
  }
  setVolume(v) { this.volume = v; if (this.out) this.out.gain.value = v; }
  ok() { return this.on && this.ctx && this.ctx.state !== 'closed'; }
  // one enveloped oscillator
  tone(freq, { at = 0, dur = 0.12, type = 'triangle', gain = 0.3, slide = 1 } = {}) {
    const c = this.ctx, t = c.currentTime + at, o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t); if (slide !== 1) o.frequency.exponentialRampToValueAtTime(freq * slide, t + dur);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + 0.005); g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    o.connect(g).connect(this.out); o.start(t); o.stop(t + dur + 0.02);
  }
  // a burst of filtered noise
  noise({ at = 0, dur = 0.06, gain = 0.25, freq = 1800 } = {}) {
    const c = this.ctx, t = c.currentTime + at, n = Math.ceil(c.sampleRate * dur), buf = c.createBuffer(1, n, c.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 2;
    const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = buf; f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = 0.9; g.gain.value = gain;
    s.connect(f).connect(g).connect(this.out); s.start(t);
  }
  hit() { if (!this.ok()) return; this.noise({ gain: 0.22, freq: 900 }); this.tone(180, { dur: 0.08, type: 'sine', gain: 0.25, slide: 0.6 }); }
  headshot(streak = 1) {
    if (!this.ok()) return;
    const k = Math.min(streak - 1, 8) * 2;
    this.noise({ gain: 0.18, freq: 3200, dur: 0.05 });
    this.tone(NOTE(7 + k), { dur: 0.09, gain: 0.26 });
    this.tone(NOTE(14 + k), { at: 0.07, dur: 0.22, gain: 0.24 });
    this.tone(NOTE(26 + k), { at: 0.07, dur: 0.18, type: 'sine', gain: 0.08 });
  }
  kill(head = false) {
    if (!this.ok()) return;
    const base = head ? 12 : 3;
    [0, 4, 7, 12].forEach((s, i) => this.tone(NOTE(base + s), { at: i * 0.055, dur: 0.16, type: 'square', gain: 0.07 }));
    this.tone(NOTE(base + 24), { at: 0.22, dur: 0.35, type: 'triangle', gain: 0.12 });
  }
  hurt() { if (!this.ok()) return; this.tone(90, { dur: 0.18, type: 'sine', gain: 0.35, slide: 0.5 }); this.noise({ gain: 0.15, freq: 400, dur: 0.1 }); }
}
