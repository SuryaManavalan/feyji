// Plays the background music: every 8 bars it draws a clip for each part of the current mood (content/audio.js MOODS) and strings
// them together on one clock. Mood changes are musical: a drum fill leads into the action, the drums come in on a two-bar line, the
// bass two bars later, the pipe two after that; on the way out the phrase is finished and one half-time stretch winds it down.
//   new Music(ctx, out, {load(name) -> Promise<AudioBuffer>, random})
//   update(dt, {sprinting, near, charge, blows (since last time), place: 'calm' | 'shrine' | 'dead', dread: 0..1, island: hunt id})   once a frame
//   force(mood | null)   hold one mood (sound lab)
import { moodsFor, ENERGY, TEMPO, DREAD_MUSIC as DM } from '../content/audio.js';

export const BAR = 240 / TEMPO.bpm, SLOT = BAR * TEMPO.bars, LEAD = 1.1;
const ACTION = ['kuthu', 'low', 'pipe'], ENTRY = { kuthu: 0, low: 2, pipe: 4 };            // bars after the drums
const KEEP = 14;                                                                          // decoded clips held (about 6 MB each)

// how lively it is; pure, so it can be tested without sound
export function energyStep(e, dt, s) {
  const E = ENERGY;
  let up = (s.sprinting ? E.sprint : 0) + (s.charge ? E.charge : 0);
  if (s.near && e < E.nearMax) up += E.near + E.fade;
  return Math.min(1, Math.max(0, e + (up - E.fade) * dt + (s.blows ?? 0) * E.blow));
}

export class Music {
  constructor(ctx, out, { load, random = Math.random }) {
    Object.assign(this, { ctx, out, load, random, energy: 0, action: false, rode: 0, place: 'calm', held: null, slot: -1, t0: null, last: {}, quiet: 9, playing: [], bufs: new Map(), mood: null, gate: {}, moods: moodsFor() });
    for (const n of ['drone1', 'fill', 'kuthu1', 'low1', 'pipe1']) this.need(n);
  }
  need(name) {
    let p = this.bufs.get(name);
    if (p) this.bufs.delete(name);
    else p = this.load(name).catch((e) => { this.bufs.delete(name); console.warn(`music ${name}:`, e?.message); return null; });
    this.bufs.set(name, p);
    for (const k of this.bufs.keys()) if (this.bufs.size <= KEEP) break; else if (!['fill', 'kuthu1', 'low1'].includes(k)) this.bufs.delete(k);
    return p;
  }
  start0(k) { return this.t0 + k * SLOT; }
  // draw a clip: not one of the last two if there is a choice
  draw(part, clips) {
    const old = (this.last[part] ??= []), L = clips.filter((c) => !old.includes(c)), pool = L.length ? L : clips.filter((c) => c !== old[0] || clips.length === 1);
    const c = pool[Math.floor(this.random() * pool.length)];
    this.last[part] = [c, ...old].slice(0, Math.min(2, clips.length - 1));
    return c;
  }
  // start a clip of slot k at time `at` (joins it part way if that is later than the slot), fading in over `fade` s
  async cue(part, name, k, level, at = this.start0(k), fade = 0.02) {
    const v = { part, name, k, node: null, gain: null, end: this.start0(k) + SLOT + 2.2, off: null };
    this.playing.push(v);
    const buf = await this.need(name);
    if (!buf || v.off === true) return;
    const c = this.ctx, now = c.currentTime + 0.03;
    if (now > at) { at = this.t0 + Math.ceil((now - this.t0) / BAR) * BAR; fade = Math.max(fade, 0.15); }       // late: at the next bar
    const into = at - this.start0(k);
    if (into >= buf.duration) return;
    const s = c.createBufferSource(), g = c.createGain();
    s.buffer = buf; g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(level, at + fade);
    if (part === 'drone' && s.detune && this.bent) s.detune.value = this.bent;
    s.connect(g).connect(this.out); s.start(at, Math.max(0, into));
    v.node = s; v.gain = g.gain;
    if (v.off) this.leave(v, ...v.off);
  }
  // fade one voice out from time `at`
  leave(v, at, dur) {
    if (!v.gain) { v.off = [at, dur]; return; }
    const a = Math.max(at, this.ctx.currentTime);
    v.gain.setTargetAtTime(0, a, dur / 3); v.node.stop(a + dur * 1.6); v.end = Math.min(v.end, a + dur * 1.6);
  }
  drop(parts, at, dur, from = -1) { for (const v of this.playing) if (parts(v.part) && v.k >= from) this.leave(v, at, dur); }

  // the dread: its own mood, coming in part way through a stretch. Of the game's music only the drone stays, bent out of tune (it has no
  // beat to fall out of step with). When it lets go, a melody comes back at once
  haunt(k) {
    const cents = -DM.sag * k;
    if (Math.abs(cents - (this.bent ?? 0)) > 0.5 || (!k && this.bent)) {
      this.bent = cents;
      for (const v of this.playing) if (v.part === 'drone') v.node?.detune?.setTargetAtTime(cents, this.ctx.currentTime, DM.ease);
    }
    if (!this.hollow && k > DM.leave) { this.hollow = true; this.action = false; this.gate = {}; this.drop(() => true, this.ctx.currentTime, 4); if (this.slot >= 0) this.plan(this.slot, 3); }
    else if (this.hollow && k < DM.back) { this.hollow = false; this.quiet = 9; this.drop(() => true, this.ctx.currentTime, 4); if (this.slot >= 0 && this.place !== 'dead') this.plan(this.slot, 2.5); }
    if (this.hollow) this.energy = Math.min(this.energy, ENERGY.travel);
  }
  moodNow() {
    if (this.held) return this.held;
    if (this.place === 'dead' || this.place === 'hush') return this.place;
    if (this.hollow) return 'dread';
    if (this.action) return 'action';
    if (this.mood === 'action') return 'outro';
    return this.place === 'shrine' ? 'shrine' : this.energy > ENERGY.travel ? 'travel' : 'calm';
  }
  plan(k, fade = 0.4) {
    const mood = (this.mood = this.moodNow()), M = this.moods[mood];
    let sang = false;
    for (const [part, spec] of Object.entries(M)) {
      if (part === 'rest') continue;
      const [clips, chance, level] = spec, wait = part === 'lead' && M.rest !== undefined && this.quiet >= M.rest;
      if (part === 'lead' && mood === 'action' && this.piping) continue;                      // pipe or veena, never both
      let on = wait || this.random() < chance;
      if (part === 'pipe') { on = on || !this.piped; this.piping = on; this.piped = on; }     // rests one stretch at most
      if (!on) continue;
      if (part === 'glint' && this.last.lead?.[0]?.startsWith('bowls')) continue;
      if (part === 'lead') sang = true;
      const at = Math.max(this.start0(k), this.gate[part] ?? 0);
      if (at < this.start0(k + 1)) this.cue(part, this.draw(part, clips), k, level, at, at > this.start0(k) || fade > 0.4 ? fade : 0.02);
    }
    this.quiet = sang ? 0 : this.quiet + 1;
    if (mood === 'outro') this.drop((p) => p === 'kuthu' || p === 'low', this.start0(k) + 4 * BAR, 4 * BAR, k);
  }
  // into the action: fill, then drums on the next two-bar line, bass and pipe after them
  enter() {
    this.action = true; this.rode = 0;
    const now = this.ctx.currentTime, two = 2 * BAR, E = this.t0 + Math.ceil((now + BAR + 0.12 - this.t0) / two) * two, k0 = Math.floor((E - this.t0) / SLOT + 1e-6);
    for (const p of ACTION) this.gate[p] = E + ENTRY[p] * BAR;
    this.piped = this.piping = true;
    this.fill(E - BAR);
    this.drop((p) => p === 'lead' || p === 'glint', E - 2 * BAR, 2 * BAR);
    this.drop((p) => p === 'hand' || p === 'pulse', E, BAR);
    this.mood = 'action';
    for (let k = k0; k <= this.slot; k++) for (const p of ACTION) {                          // stretches already under way
      const [clips, , level] = this.moods.action[p];
      if (this.gate[p] < this.start0(k + 1)) this.cue(p, this.draw(p, clips), k, level, Math.max(this.gate[p], this.start0(k)), p === 'pipe' ? 0.05 : 0.3);
    }
  }
  async fill(at) {
    const buf = await this.need('fill'), c = this.ctx;
    if (!buf || c.currentTime > at + 0.05) return;
    const s = c.createBufferSource(); s.buffer = buf; s.connect(this.out); s.start(at);
  }
  update(dt, s = {}) {
    const now = this.ctx.currentTime;
    this.t0 ??= now + 0.4;
    if (s.island !== this.island) { this.island = s.island; this.moods = moodsFor(s.island); this.last = {}; }
    if (s.place && s.place !== this.place) {
      if (s.place === 'dead') { this.drop((p) => p !== 'drone', now, 2.4); this.energy = 0; this.action = false; }
      const back = this.place === 'hush';
      if (s.place === 'hush') { this.drop(() => true, now, 1.5); this.energy = 0; this.action = this.hollow = false; }
      this.place = s.place;
      if (back && this.slot >= 0) { this.quiet = 9; this.plan(this.slot, 3); }
    }
    if (this.place !== 'dead') this.energy = energyStep(this.energy, dt, s);
    if (this.action) { this.rode += dt; if (this.rode > ENERGY.ride && this.energy < ENERGY.leave) this.action = false; }      // heard at the next stretch
    this.haunt(this.place === 'dead' || this.place === 'hush' || this.held ? 0 : s.dread ?? 0);
    const next = Math.floor((now + LEAD - this.t0) / SLOT);
    if (next > this.slot && now + LEAD >= this.t0) { this.slot = next; this.plan(next); }
    if (this.slot >= 0 && !this.action && !this.held && this.place !== 'dead' && this.energy >= ENERGY.enter) this.mood === 'action' ? (this.action = true, this.rode = 0) : this.enter();
    this.playing = this.playing.filter((v) => v.end > now);
  }
  force(mood) {
    this.held = mood;
    if (this.slot < 0 || !mood) return;
    if (mood === 'action') { if (this.mood !== 'action') this.enter(); return; }
    this.action = false; this.gate = {};
    this.drop(() => true, this.ctx.currentTime, 1.6); this.t0 = this.ctx.currentTime + 0.5 - (this.slot + 1) * SLOT;             // the lab doesn't wait for the phrase
  }
}
