// The creeping dread (content/dread.js): when it comes, how it swells and when it lets go. State is the 'dread' service:
//   value   0..1, what the views read;  floor  where it rests;  swell  {t, rise, hold, fall, peak} or null
//   trip    0..1, how far the world has folded into patterns (with depth); vision 0..1, something is seen; seed  0..1, which one
//   echo    0..1, the patterns a kill sets off, in a fight or not (separate from value: the music doesn't follow it)
//   n       swells so far (one thing per swell: compare);  force()  starts a strong one now (debug)
// Emits dread.vision {power, seed} as one begins. It never starts in or just after a fight, while sprinting, talking or dead, and a fight cuts it short.
import { DREAD as D } from '../../content/dread.js';

const smooth = (t) => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t); };
// how far in a swell is at its time t
export const envelope = (s) => (s.t < s.rise ? smooth(s.t / s.rise) : s.t < s.rise + s.hold ? 1 : 1 - smooth((s.t - s.rise - s.hold) / s.fall));

export class DreadSystem {
  phase = 'sim';
  constructor({ random = Math.random } = {}) { this.random = random; }
  pick([a, b]) { return a + this.random() * (b - a); }
  init(game) {
    this.S = game.provide('dread', { value: 0, floor: 0, trip: 0, echo: 0, vision: 0, seed: 0, depth: D.depth.from, swell: null, n: 0, force: () => this.begin({ t: 0, ...D.test, forced: true }) });
    this.visions = []; this.held = 0; this.wave = null; this.due = null; this.flash = null; this.dry = 0; this.sawAt = -99;
    this.wait = this.pick(D.wait.first); this.since = D.wait.gap; this.foughtAt = -99;
    const me = () => game.world.first('localPlayer')?.[0];
    game.events.on('health.change', ({ id, source, amount }) => { const m = me(); if (amount > 0 && m != null && (id === m || source === m)) this.foughtAt = game.time; });
    game.events.on('hunt.progress', ({ killed, total } = {}) => {
      const F = D.flash, last = total > 0 && killed >= total;
      this.wave = { left: D.kill.rise + D.kill.hold };
      if (last || this.dry >= F.dry || this.random() < F.chance) this.due = { at: game.time + F.after, by: game.time + F.after + F.patience }; else this.dry++;
      if (this.random() < D.afterKill.chance) this.wait = Math.min(this.wait, this.pick(D.afterKill.in));
    });
  }
  begin(swell) {
    const w = D.swell;
    this.S.swell = swell ?? { t: 0, rise: this.pick(w.rise), hold: this.pick(this.walked ? D.build.hold : w.hold), fall: this.pick(w.fall), peak: this.pick(w.peak) };
    this.S.n++; this.since = 0; this.plan(this.S.swell);
  }
  // the visions of a swell: they start once it is nearly at its height, and the last is over before it lets go
  plan(s) {
    const V = D.vision, depth = s.forced ? 1 : this.S.depth, n = this.walked ? D.build.count : Math.round(V.count[0] + (V.count[1] - V.count[0]) * Math.max(0, (depth - D.depth.from) / (D.depth.to - D.depth.from)));
    this.visions = [];
    for (let i = 0, at = s.rise * 0.9; i < n; i++) {
      const v = { at, hold: this.pick(V.hold) * (0.6 + 0.4 * depth), power: Math.min(1, V.power[0] + (V.power[1] - V.power[0]) * depth * (n > 1 ? 0.55 + 0.45 * i / (n - 1) : 0.6) + this.held * D.build.step), seed: this.random() };
      at += V.rise + v.hold + V.fall;
      if (at > s.rise + s.hold + 0.4 * s.fall) break;
      this.visions.push(v); at += this.pick(V.gap);
    }
  }
  see(game, s, strength) {
    const V = D.vision; let k = 0;
    for (const v of this.visions) {
      const t = s.t - v.at; if (t < 0 || t > V.rise + v.hold + V.fall) continue;
      if (this.flash) { v.seen = true; v.power = 0; }                             // one at a time
      if (!v.seen) { v.seen = true; this.S.seed = v.seed; if (strength > 0.5) game.events.emit('dread.vision', { power: v.power, seed: v.seed }); }
      k = v.power * (t < V.rise ? smooth(t / V.rise) : t < V.rise + v.hold ? 1 : 1 - smooth((t - V.rise - v.hold) / V.fall));
    }
    return k * strength;
  }
  // a kill: the patterns well up and drain away; perhaps the whole thing is seen, once nobody is attacking
  afterKill(game, h, body, dead) {
    const S = this.S, K = D.kill, F = D.flash, V = D.vision, top = K.power[0] + (K.power[1] - K.power[0]) * (S.depth - D.depth.from) / (D.depth.to - D.depth.from);
    if (dead) { this.wave = this.due = null; }
    if (this.wave) { S.echo = Math.max(S.echo, Math.min(top, S.echo + top * h / K.rise)); if ((this.wave.left -= h) <= 0) this.wave = null; }
    else S.echo = Math.max(0, S.echo - top * h / K.fall);
    if (S.vision > 0) this.sawAt = game.time;
    if (this.due && game.time >= this.due.at) {
      if (game.time > this.due.by) { this.due = null; this.dry = F.dry; }                                // no quiet moment: owed at the next kill
      else if (game.time - this.sawAt > 1 && !this.attacked(game, body) && !game.services.dialogue?.active) {
        this.due = null; this.dry = 0; this.flash = { t: 0 }; S.seed = this.random(); game.events.emit('dread.vision', { power: F.power, seed: S.seed });
      }
    }
    if (!this.flash) return 0;
    const t = this.flash.t += h; if (t > V.rise + F.hold + V.fall) { this.flash = null; return 0; }
    return F.power * (t < V.rise ? smooth(t / V.rise) : t < V.rise + F.hold ? 1 : 1 - smooth((t - V.rise - F.hold) / V.fall));
  }
  // let go early, from wherever it is
  release(fall) {
    const s = this.S.swell;
    if (!s || s.t >= s.rise + s.hold) { if (s && s.fall > fall) { const k = (s.t - s.rise - s.hold) / s.fall; s.fall = fall; s.t = s.rise + s.hold + k * fall; } return; }
    s.cut = envelope(s); s.peak *= s.cut; s.fall = fall; s.t = s.rise + s.hold;
  }
  fighting(game, body) { return game.time - this.foughtAt < D.fight.calm || this.attacked(game, body); }
  attacked(game, body) {
    for (const [id, B, b] of game.world.query('brain', 'body')) if (B.state === 'attack' && !game.world.get(id, 'health')?.dead && b.position.distanceTo(body.position) < D.fight.range) return true;
    return false;
  }
  haste(game, body) {
    if (!this.places && game.services.scenery) this.places = [...game.services.scenery.items].flatMap(([id, x]) => (D.places.models.test(id) ? x.list.map((t) => t.p) : []));
    return this.places?.some((p) => Math.hypot(p.x - body.position.x, p.z - body.position.z) < D.places.range) ? D.places.haste : 1;
  }
  update(game, h) {
    const S = this.S, W = game.world, P = W.first('localPlayer', 'body');
    if (!P) return;
    const [id, , body] = P, H = game.services.hunt, dead = !!W.get(id, 'health')?.dead, fight = this.fighting(game, body);
    // the floor
    const phase = H?.phase === 'dead' ? H.resume : H?.phase;
    const to = dead || !H || phase === 'won' ? 0 : phase === 'build' ? D.floor.build : D.floor.kills * (H.total ? H.killed / H.total : 0);
    S.floor += Math.max(-D.floor.ease * h, Math.min(D.floor.ease * h, to - S.floor));
    S.depth = phase === 'build' ? 1 : D.depth.from + (D.depth.to - D.depth.from) * (H?.total ? H.killed / H.total : 0);
    const walk = phase === 'build', wait = walk ? D.build.wait : D.wait.next;
    if (!walk) this.held = 0; else if (!this.walked) this.wait = Math.min(this.wait, this.pick(D.build.wait) * 0.5);
    this.walked = walk;
    // the swell
    this.since += h;
    if (S.swell) {
      if (dead || (fight && !S.swell.forced) || phase === 'won') this.release(D.fight.fall);
      S.swell.t += h;
      if (S.swell.t >= S.swell.rise + S.swell.hold + S.swell.fall) { S.swell = null; this.wait = this.pick(wait); if (walk) this.held++; }
    } else if (!dead && !fight && phase !== 'won' && !W.get(id, 'mover')?.sprinting && !game.services.dialogue?.active) {
      this.wait -= h * this.haste(game, body);
      if (this.wait <= 0 && this.since >= (walk ? D.build.gap : D.wait.gap)) {
        if (!walk && this.random() < D.nothing) this.wait = this.pick(D.wait.next); else this.begin();
      }
    }
    const e = S.swell ? envelope(S.swell) : 0;
    S.vision = S.swell ? this.see(game, S.swell, S.swell.t < S.swell.rise + S.swell.hold ? 1 : e * (S.swell.cut ?? 1)) : 0;
    S.vision = Math.max(S.vision, this.afterKill(game, h, body, dead));
    S.trip = S.swell?.forced ? 1 : 0.35 + 0.65 * S.depth;
    S.value = Math.min(Math.max(D.swell.cap, S.floor), S.floor + (S.swell ? e * S.swell.peak : 0));
  }
}
