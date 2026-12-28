// The creeping dread (content/dread.js): when it comes, how it swells and when it lets go. State is the 'dread' service:
//   value   0..1, what the views read;  floor  where it rests;  swell  {t, rise, hold, fall, peak} or null
//   trip    0..1, how far the world has folded into patterns (with depth); vision 0..1, something is seen; seed  0..1, which one
//   echo    0..1, the patterns a kill sets off, in a fight or not (separate from value: the music doesn't follow it)
//   lean    0..1, the forest bends toward the player; hall 0..1, a vision opens into the hall (later islands only)
//   busy    something has to be found, fought or carried: no vision may cover the screen (content/dread.js `cover`)
//   n       swells so far (one thing per swell: compare);  force()  starts a strong one now (debug)
// Emits dread.vision {power, seed} as one begins. It never starts in or just after a fight, while sprinting, talking or dead, and a fight cuts it short.
import { DREAD, dreadFor } from '../../content/dread.js';

const smooth = (t) => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t); };
// how far in a swell is at its time t
export const envelope = (s) => (s.t < s.rise ? smooth(s.t / s.rise) : s.t < s.rise + s.hold ? 1 : 1 - smooth((s.t - s.rise - s.hold) / s.fall));

export class DreadSystem {
  phase = 'sim';
  constructor({ random = Math.random } = {}) { this.random = random; }
  pick([a, b]) { return a + this.random() * (b - a); }
  init(game) {
    this.D = dreadFor(); this.isle = null;
    this.S = game.provide('dread', { value: 0, floor: 0, trip: 0, echo: 0, vision: 0, busy: false, lean: 0, hall: 0, seed: 0, depth: this.D.depth.from, swell: null, n: 0, force: () => this.begin({ t: 0, ...DREAD.test, forced: true }) });
    this.visions = []; this.held = 0; this.wave = null; this.due = null; this.flash = null; this.sawAt = -99; this.coverAt = -1e4; this.veil = 1; this.top = 0; this.fall = this.D.kill.fall[0];
    this.wait = this.pick(this.D.wait.first); this.since = this.D.wait.gap; this.foughtAt = -99;
    const me = () => game.world.first('localPlayer')?.[0];
    game.events.on('health.change', ({ id, source, amount }) => { const m = me(); if (amount > 0 && m != null && (id === m || source === m)) this.foughtAt = game.time; });
    game.events.on('hunt.progress', ({ killed, total } = {}) => {
      const F = this.D.flash, last = total > 0 && killed >= total;
      const K = this.D.kill, k = total > 0 ? Math.max(0, Math.min(1, (killed - 1) / Math.max(1, total - 1))) : 0, by = ([a, b]) => a + (b - a) * k;     // first kill 0, last 1
      this.wave = { left: K.rise + by(K.hold) }; this.top = by(K.power); this.fall = by(K.fall);
      if (last || this.random() < F.chance) this.due = { last, at: game.time + F.after, by: game.time + F.after + F.patience };
      if (this.random() < this.D.afterKill.chance) this.wait = Math.min(this.wait, this.pick(this.D.afterKill.in));
    });
  }
  begin(swell) {
    const w = this.D.swell;
    this.S.swell = swell ?? { t: 0, rise: this.pick(w.rise), hold: this.pick(this.walked ? this.D.build.hold : w.hold), fall: this.pick(w.fall), peak: this.pick(w.peak) };
    this.S.n++; this.since = 0; this.plan(this.S.swell);
  }
  // the visions of a swell: they start once it is nearly at its height, and the last is over before it lets go
  plan(s) {
    const V = this.D.vision, depth = s.forced ? 1 : this.S.depth, n = s.forced ? 3 : this.walked ? this.D.build.count : Math.round(V.count[0] + (V.count[1] - V.count[0]) * Math.max(0, (depth - this.D.depth.from) / (this.D.depth.to - this.D.depth.from)));
    this.visions = [];
    for (let i = 0, at = s.rise * 0.9; i < n; i++) {
      const v = { at, hold: this.pick(V.hold) * (0.6 + 0.4 * depth), power: Math.min(1, V.power[0] + (V.power[1] - V.power[0]) * depth * (n > 1 ? 0.55 + 0.45 * i / (n - 1) : 0.6) + this.held * this.D.build.step), seed: this.random() };
      at += V.rise + v.hold + V.fall;
      if (at > s.rise + s.hold + 0.4 * s.fall) break;
      this.visions.push(v); at += this.pick(V.gap);
    }
  }
  see(game, s, strength) {
    const V = this.D.vision; let k = 0;
    for (const v of this.visions) {
      const t = s.t - v.at; if (t < 0 || t > V.rise + v.hold + V.fall) continue;
      if (!v.seen && (this.flash || (!s.forced && !this.rare(game)))) { v.seen = true; v.power = 0; }      // one at a time, and seldom
      if (!v.seen) { v.seen = true; this.coverAt = game.time; this.S.seed = v.seed; if (strength > 0.5) game.events.emit('dread.vision', { power: v.power, seed: v.seed }); }
      k = v.power * (t < V.rise ? smooth(t / V.rise) : t < V.rise + v.hold ? 1 : 1 - smooth((t - V.rise - v.hold) / V.fall));
    }
    return k * strength;
  }
  // a kill: the patterns well up and drain away; perhaps the whole thing is seen, once nobody is attacking
  afterKill(game, h, body, dead) {
    const S = this.S, K = this.D.kill, F = this.D.flash, V = this.D.vision, top = this.top;
    if (dead) this.wave = this.due = null;
    if (this.wave) { S.echo = Math.max(S.echo, Math.min(top, S.echo + top * h / K.rise)); if ((this.wave.left -= h) <= 0) this.wave = null; }
    else S.echo = Math.max(0, S.echo - top * h / this.fall);
    if (S.vision > 0) this.sawAt = game.time;
    if (this.due && game.time >= this.due.at) {
      if (game.time > this.due.by) this.due = null;                                                 // no quiet moment
      else if (game.time - this.sawAt > 1 && !this.carrying && (this.due.last || this.rare(game)) && !this.attacked(game, body) && !game.services.dialogue?.active) {
        this.flash = { t: 0, last: this.due.last }; this.due = null; this.coverAt = game.time; S.seed = this.random(); game.events.emit('dread.vision', { power: F.power, seed: S.seed });
      }
    }
    if (!this.flash) return 0;
    const t = this.flash.t += h; if (t > V.rise + F.hold + V.fall) { this.flash = null; return 0; }
    return F.power * (t < V.rise ? smooth(t / V.rise) : t < V.rise + F.hold ? 1 : 1 - smooth((t - V.rise - F.hold) / V.fall));
  }
  // may a vision cover the screen now, and is it long enough since the last
  rare(game) { return !this.S.busy && game.time - this.coverAt >= this.D.cover.gap; }
  // nothing to look for, to fight or to carry: hunting the rest of them (a step that only counts them) is the time for it
  clear(game, id, fight) {
    const H = game.services.hunt, Q = game.services.quest, st = Q?.step && H?.spec?.story?.steps.find((s) => s.id === Q.step);
    this.carrying = !!game.world.get(id, 'dragging')?.thing;
    return !fight && !this.carrying && !game.services.sides?.active && H?.phase !== 'build' && (!st || (!!st.done.left && !st.at && !Q.at));
  }
  // let go early, from wherever it is
  release(fall) {
    const s = this.S.swell;
    if (!s || s.t >= s.rise + s.hold) { if (s && s.fall > fall) { const k = (s.t - s.rise - s.hold) / s.fall; s.fall = fall; s.t = s.rise + s.hold + k * fall; } return; }
    s.cut = envelope(s); s.peak *= s.cut; s.fall = fall; s.t = s.rise + s.hold;
  }
  fighting(game, body) { return game.time - this.foughtAt < this.D.fight.calm || this.attacked(game, body); }
  attacked(game, body) {
    for (const [id, B, b] of game.world.query('brain', 'body')) if (B.state === 'attack' && !game.world.get(id, 'health')?.dead && b.position.distanceTo(body.position) < this.D.fight.range) return true;
    return false;
  }
  haste(game, body) {
    if (!this.places && game.services.scenery) this.places = [...game.services.scenery.items].flatMap(([id, x]) => (this.D.places.models.test(id) ? x.list.map((t) => t.p) : []));
    return this.places?.some((p) => Math.hypot(p.x - body.position.x, p.z - body.position.z) < this.D.places.range) ? this.D.places.haste : 1;
  }
  update(game, h) {
    const S = this.S, W = game.world, P = W.first('localPlayer', 'body');
    if (!P) return;
    const [id, , body] = P, H = game.services.hunt, dead = !!W.get(id, 'health')?.dead, fight = this.fighting(game, body);
    if (H && H.spec?.id !== this.isle) { this.isle = H.spec?.id; this.D = dreadFor(this.isle); }
    S.busy = !this.clear(game, id, fight);
    // the floor
    const phase = H?.phase === 'dead' ? H.resume : H?.phase;
    const to = dead || !H || phase === 'won' ? 0 : phase === 'build' ? this.D.floor.build : this.D.floor.kills * (H.total ? H.killed / H.total : 0);
    S.floor += Math.max(-this.D.floor.ease * h, Math.min(this.D.floor.ease * h, to - S.floor));
    S.depth = phase === 'build' ? 1 : this.D.depth.from + (this.D.depth.to - this.D.depth.from) * (H?.total ? H.killed / H.total : 0);
    const walk = phase === 'build', wait = walk ? this.D.build.wait : this.D.wait.next;
    if (!walk) this.held = 0; else if (!this.walked) this.wait = Math.min(this.wait, this.pick(this.D.build.wait) * 0.5);
    this.walked = walk;
    // the swell
    this.since += h;
    if (S.swell) {
      if (dead || (fight && !S.swell.forced) || phase === 'won') this.release(this.D.fight.fall);
      S.swell.t += h;
      if (S.swell.t >= S.swell.rise + S.swell.hold + S.swell.fall) { S.swell = null; this.wait = this.pick(wait); if (walk) this.held++; }
    } else if (!dead && !fight && phase !== 'won' && !W.get(id, 'mover')?.sprinting && !game.services.dialogue?.active) {
      this.wait -= h * this.haste(game, body);
      if (this.wait <= 0 && this.since >= (walk ? this.D.build.gap : this.D.wait.gap)) {
        if (!walk && this.random() < this.D.nothing) this.wait = this.pick(this.D.wait.next); else this.begin();
      }
    }
    const e = S.swell ? envelope(S.swell) : 0;
    S.vision = S.swell ? this.see(game, S.swell, S.swell.t < S.swell.rise + S.swell.hold ? 1 : e * (S.swell.cut ?? 1)) : 0;
    S.vision = Math.max(S.vision, this.afterKill(game, h, body, dead));
    const see = S.swell?.forced || (this.flash?.last ? !this.carrying && !this.attacked(game, body) : !S.busy);
    this.veil = Math.min(1, Math.max(0, this.veil + (see ? h : -h) / this.D.cover.out)); S.vision *= this.veil;
    S.lean = this.D.lean * e * (S.swell?.cut ?? 1); S.hall = this.D.hall * Math.max(0, S.vision - 0.55) / 0.45 * (this.flash ? 0 : 1);
    S.trip = S.swell?.forced ? 1 : 0.35 + 0.65 * S.depth;
    // the binding (BindingSystem): at its height until it is driven into the stone, then gone; the pictures are its own (binding.js)
    const T = game.services.binding?.t;
    if (T != null) { S.swell = this.wave = this.due = this.flash = null; S.vision = S.echo = S.lean = S.hall = 0; S.value += Math.max(-0.5 * h, Math.min(0.5 * h, (T >= game.services.binding.spec.turn ? 0 : this.D.swell.cap) - S.value)); S.floor = Math.min(S.floor, S.value); return; }
    S.value = Math.min(Math.max(this.D.swell.cap, S.floor), S.floor + (S.swell ? e * S.swell.peak : 0));
  }
}
