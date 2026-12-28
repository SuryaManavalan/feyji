// The guide light (simulation): when somebody has not come nearer to what they have to do for a while, it says so, and which way to go. What it looks like: render/GuideView.js.
// Reads the 'quest' service (the step's place) and lays a way to it over ground that can be walked (ai/ways.js), a little of it in every step.
// Service 'guide': {dist: m left along the way (null: no way known), lost: s without getting nearer, on: it has started, path (of the last streak), n: streaks so far, way(p) -> {dist, path} | null}
// Events: guide.run {path: [Vector3...], len (m)}: one streak from the player onward; guide.stop {} when it is not needed any more.
// Never in a fight, a scene, a talk, a side goal or the binding, nor within `near` of the place: there the ring takes over.
import { Ground, Field, soften } from '../ai/ways.js';

// s without getting nearer (a step's `lost` overrides it), once it has come on this island before: s the next time in the same step; m that count as nearer; m a streak runs; m/s; s between streaks;
// m won since it came: it goes; m from the place where it isn't needed; s after a blow, m round a fight; places looked at in a step of the simulation; m a goal moves before the way is laid anew, s at least between
export const GUIDE = { after: 40, again: 18, nearer: 6, run: 26, speed: 7.5, pause: 3.2, enough: 28, near: 6, calm: 7, foe: 12, work: 40, moved: 5, every: 3 };
const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

export class GuideSystem {
  phase = 'sim';
  init(game) {
    this.S = game.provide('guide', { dist: null, lost: 0, on: false, path: null, n: 0, way: (p) => this.field?.from(p) ?? null });
    this.hurtAt = -99; this.reset(); const E = game.events, dirty = (p) => { this.G?.forget(p); this.stale = true; };
    E.on('quest.step', () => { this.stop(game); this.reset(); });
    E.on('health.change', ({ id, source, amount }) => { const me = game.world.first('localPlayer')?.[0]; if (amount > 0 && me != null && (id === me || source === me)) this.hurtAt = game.time; });
    for (const e of ['scenery.gone', 'debris.add']) E.on(e, ({ thing }) => { if (thing.gen !== 2) dirty(thing.p ?? thing.body?.position); });             // a gate broken, a tree felled
    E.on('quest.flag', ({ flag }) => { if (flag === 'bridge') dirty(null); });
  }
  reset() { this.best = Infinity; this.S.lost = 0; this.came = false; this.wait = 0; this.from = null; this.who = undefined; }
  stop(game) { if (!this.S.on) return; this.S.on = false; this.S.lost = 0; this.from = null; game.events.emit('guide.stop', {}); }
  fight(game, body) {
    if (game.time - this.hurtAt < GUIDE.calm) return true;
    for (const [id, B, b] of game.world.query('brain', 'body')) if (B.state === 'attack' && !game.world.get(id, 'health')?.dead && flat(b.position, body.position) < GUIDE.foe) return true;
    return false;
  }
  // the field of ways round the place, kept while the place stays
  lay(game, x, body) {
    const L = game.services.level; if (!this.G) this.G = new Ground(game.service('physics'), { sea: game.services.water?.level, paths: L?.paths });
    this.laid = (this.laid ?? 0) + 1 / 60; const F = this.field;
    if (!F || flat(F.p, x.p) > GUIDE.moved || Math.abs(F.p.y - x.p.y) > 2 || (this.stale && F === this.whole)) {
      if (!this.next || flat(this.next.p, x.p) > GUIDE.moved || this.stale) { if (this.next && this.laid < GUIDE.every) return; this.next = new Field(this.G, { p: x.p, reach: Math.max(2.6, x.r + 1.4) }); this.laid = 0; this.stale = false; }
    }
    const N = this.next ?? F; if (N && !N.ready(body.position)) N.grow(GUIDE.work);
    if (this.next && this.next.ready(body.position)) { this.field = this.whole = this.next; this.next = null; }                                    // the old way serves until the new one is there
  }
  update(game, h) {
    const S = this.S, Q = game.services.quest, P = game.world.first('localPlayer', 'body', 'health'); if (!P || !Q || !game.services.scenery) return;
    const [, , body, H] = P, x = Q.places[0];
    if (!x || H.dead || x.busy || game.services.sides?.active || game.services.binding?.t != null || game.services.cutscene?.active || game.services.dialogue?.active) { this.stop(game); return; }
    const other = x.id !== this.who && this.who !== undefined; this.who = x.id;
    this.lay(game, x, body); this.tick = ((this.tick ?? 0) + 1) % 15;
    if (this.tick === 0) S.dist = this.field && flat(this.field.p, x.p) <= GUIDE.moved ? this.field.node(body.position)?.len ?? null : null;
    const d = S.dist ?? flat(x.p, body.position); if (this.fight(game, body)) { this.stop(game); return; }
    if (other || this.known !== (S.dist != null)) { this.known = S.dist != null; this.best = d; this.from = d; }                                                                      // hunting, another one is nearer, or the way is known now and longer than the straight line: still as lost as before
    if (this.held !== Q.held) { this.held = Q.held; this.best = d; S.lost = 0; }                                        // the stone taken up: another place
    if (d < Math.max(GUIDE.near, x.near)) { this.stop(game); this.best = Math.min(this.best, d); S.lost = 0; return; }
    if (d < this.best - GUIDE.nearer || this.best === Infinity) { this.best = d; if (!S.on) S.lost = 0; }
    if (!S.on) { S.lost += h; const after = this.st(game)?.lost ?? GUIDE.after; if (S.lost < (this.came ? Math.min(after, GUIDE.again) : after)) return; S.on = this.came = true; this.from = d; this.wait = 0; }
    if (this.from - d > GUIDE.enough) { this.best = d; this.stop(game); return; }
    if ((this.wait -= h) > 0) return;
    const W = this.field?.from(body.position, GUIDE.run); if (!W || W.path.length < 4 || flat(this.field.p, x.p) > GUIDE.moved * 2) { this.wait = 1; return; }
    S.path = soften(W.path, 3); S.n++; const len = S.path.reduce((s, p, i) => (i ? s + p.distanceTo(S.path[i - 1]) : 0), 0);
    this.wait = len / GUIDE.speed + GUIDE.pause; game.events.emit('guide.run', { path: S.path, len });
  }
  st(game) { return game.services.hunt?.spec.story?.steps.find((s) => s.id === game.services.quest.step); }
}
