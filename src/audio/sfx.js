// The 'sfx' service: loads the built sounds (public/audio, tools/audio/build.py) and plays them. Presentation only.
//   hit() headshot(streak) kill(head) hurt() : what CombatHud calls; the first three climb one shared ladder (content/audio.js)
//   play(name, {at (s from now), gain, rate, dip (0..1: how far the music ducks)})
//     name may be an AudioBuffer (a spoken line: voice/Voices.js); returns {fade(s)}, or nothing if it can't be heard
//   playAt(name, point, {... ref, range, ambient}): the same from a place in the world, as heard by listen(camera)
//   bed(name, level): an endless ambience loop; setAmbience 0..1
//   music: the Music player (Music.js) once awake; setVolume / setMusic 0..1; on = false: no effects
// Browsers hold the sound back until the player has clicked or pressed a key.
import { LADDER, WORLD_FX, DREAD_MUSIC } from '../content/audio.js';
import { Music } from './Music.js';

const FX = ['cascade', 'jackpot', 'binding', 'binding_last', ...['pop', 'juicy', 'crit'].flatMap((k) => Array.from({ length: LADDER.rungs }, (_, i) => k + i)), ...WORLD_FX, ...Array.from({ length: DREAD_MUSIC.visions }, (_, i) => `vision${i}`)];
const MUSIC_GAIN = 2.2;

export class Sfx {
  constructor() {
    this.volume = 0.5; this.musicVolume = 0.5; this.ambienceVolume = 0.5; this.voiceVolume = 0.7; this.beds = {}; this.ear = null; this.on = true; this.ctx = null; this.buf = {}; this.music = null;
    this.chain = 0; this.chainAt = -1e9;
    // Not every key press counts as a gesture (Esc, or an Enter still held from "Play again" reloading the page), so keep
    // asking until the sound really runs; and again if the browser stops it later. Asked at once too: after a reload it may be allowed.
    for (const e of ['pointerdown', 'pointerup', 'keydown', 'keyup', 'click']) addEventListener(e, () => this.wake(), true);
    document.addEventListener('visibilitychange', () => { if (!document.hidden && this.ctx) this.wake(); });
    this.wake();
  }
  wake() {
    if (this.ctx) { if (this.ctx.state !== 'running') this.ctx.resume()?.catch?.(() => {}); return; }
    const C = globalThis.AudioContext ?? globalThis.webkitAudioContext;
    if (!C) return;
    const c = (this.ctx = new C());
    const lim = c.createDynamicsCompressor();                          // everything meets here, so big moments never clip
    lim.threshold.value = -8; lim.ratio.value = 8; lim.attack.value = 0.002; lim.release.value = 0.12;
    lim.connect(c.destination);
    this.out = c.createGain(); this.out.gain.value = this.volume; this.out.connect(lim);
    this.amb = c.createGain(); this.amb.gain.value = this.ambienceVolume * 2; this.amb.connect(lim);
    this.voc = c.createGain(); this.voc.gain.value = this.voiceVolume * 2; this.voc.connect(lim);
    this.mus = c.createGain(); this.mus.gain.value = this.musicVolume * MUSIC_GAIN;
    this.duck = c.createGain(); this.mus.connect(this.duck).connect(lim);
    const get = async (f) => c.decodeAudioData(await (await fetch(`/audio/${f}`)).arrayBuffer());
    for (const n of FX) get(`fx/${n}.flac`).then((b) => { this.buf[n] = b; }, (e) => console.warn(`sound ${n}:`, e.message));
    this.get = get;
    this.music = new Music(c, this.mus, { load: (n) => get(`music/${n}.mp3`) });
  }
  setVolume(v) { this.volume = v; if (this.out) this.out.gain.value = v; }
  setMusic(v) { this.musicVolume = v; if (this.mus) this.mus.gain.value = v * MUSIC_GAIN; }
  setAmbience(v) { this.ambienceVolume = v; if (this.amb) this.amb.gain.value = v * 2; }
  setVoice(v) { this.voiceVolume = v; if (this.voc) this.voc.gain.value = v * 2; }
  // an endless loop. The files carry 0.5 s of the same loop at both ends (mp3 smears them), so it turns round inside
  bed(name, level) {
    let b = this.beds[name];
    if (!b) {
      if (level < 0.01) return;                                          // not loaded until it is first heard
      const g = this.ctx.createGain(); g.gain.value = 0; g.connect(this.amb); b = this.beds[name] = { gain: g.gain, level: 0 };
      this.get(`loops/${name}.mp3`).then((buf) => { const s = this.ctx.createBufferSource(); s.buffer = buf; s.loop = true; s.loopStart = 0.25; s.loopEnd = 16.25; s.connect(g); s.start(0, 0.25 + Math.random() * 15); }, (e) => console.warn(`ambience ${name}:`, e.message));
    }
    if (Math.abs(level - b.level) > 0.01 || (level === 0 && b.level)) { b.level = level; b.gain.setTargetAtTime(level, this.ctx.currentTime, 0.7); }
  }
  // where the listener is: a THREE camera
  listen(camera) { const e = camera.matrixWorld.elements; this.ear = { x: e[12], y: e[13], z: e[14], rx: e[0], ry: e[1], rz: e[2] }; }
  distance(p) { const e = this.ear; return e ? Math.hypot(p.x - e.x, p.y - e.y, p.z - e.z) : 0; }
  playAt(name, p, { ref = 8, range = 40, gain = 1, ...o } = {}) {
    const d = this.distance(p), e = this.ear;
    if (d > range) return;
    const side = e && d > 0.01 ? ((p.x - e.x) * e.rx + (p.y - e.y) * e.ry + (p.z - e.z) * e.rz) / d : 0;
    return this.play(name, { ...o, gain: gain * Math.min(1, 1 - ((d / range) ** 4)) / (1 + d / ref), pan: side * 0.8 * Math.min(1, d / 3), far: d / range });
  }
  // softer music (a menu is open)
  hush(on) { if (this.mus && on !== this.hushed) { this.hushed = on; this.mus.gain.setTargetAtTime(this.musicVolume * MUSIC_GAIN * (on ? 0.35 : 1), this.ctx.currentTime, 0.2); } }
  ok() { return this.on && this.ctx && this.ctx.state !== 'closed'; }
  play(name, { at = 0, gain = 1, rate = 1, dip = 0, pan = 0, far = 0, ambient = false, bus = ambient ? 'amb' : 'out' } = {}) {
    const said = typeof name !== 'string', b = said ? name : this.buf[name];
    if (!this.ok() || !b) return;
    const c = this.ctx, t = c.currentTime + at, s = c.createBufferSource(), g = c.createGain();
    s.buffer = b; s.playbackRate.value = said ? rate : rate * (1 + (Math.random() - 0.5) * 0.008); g.gain.value = gain;
    let end = s.connect(g);
    if (far > 0.35 && !ambient) { const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 9000 * (1.25 - far); end = end.connect(f); }     // air and leaves swallow the highs
    if (pan) { const q = c.createStereoPanner(); q.pan.value = pan; end = end.connect(q); }
    end.connect(this[bus]); s.start(t);
    if (dip) { const d = this.duck.gain; d.cancelScheduledValues(t); d.setTargetAtTime(1 - dip, t, 0.01); d.setTargetAtTime(1, t + b.duration * 0.5, 0.25); }
    return { fade: (sec) => { const n = c.currentTime; g.gain.setTargetAtTime(0, n, sec / 3); s.stop(n + sec * 2); } };
  }
  // the next rung; at the top it pays out and starts over
  climb(kind, gain = 1) {
    const now = performance.now() / 1000;
    this.chain = now - this.chainAt < LADDER.gap ? this.chain + 1 : 1; this.chainAt = now;
    const k = (this.chain - 1) % LADDER.rungs;
    this.play(kind + k, { gain });
    if (k === LADDER.rungs - 1) this.play('cascade', { at: 0.11, gain: 0.8, dip: 0.4 });
  }
  tap() { this.climb('pop', 0.7); }
  hit() { this.climb('juicy'); }
  headshot() { this.climb('crit'); }
  kill() { this.play('cascade', { at: 0.09, dip: 0.4 }); }
  // a low thud, off the ladder: nothing rewarding about it
  hurt() {
    this.chain = 0;
    if (!this.ok()) return;
    const c = this.ctx, t = c.currentTime, o = c.createOscillator(), g = c.createGain();
    o.frequency.setValueAtTime(110, t); o.frequency.exponentialRampToValueAtTime(45, t + 0.18);
    g.gain.setValueAtTime(0.7, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
    o.connect(g).connect(this.out); o.start(t); o.stop(t + 0.26);
  }
}
