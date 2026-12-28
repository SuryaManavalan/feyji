// Cutscenes (simulation): the clock of a scene from content/cutscenes.js. State is the 'cutscene' service:
//   active  {name, spec, t (s, null while the cast isn't there yet), i (shot), shotT, shots: [resolved]} or null
// play(game, name) starts one. While it lasts the player's Intent is held empty, talks and the islanders wait (their systems ask
// `active`). Intent.skip ends it. What is seen and heard (camera, words, clips) is presentation: camera/CutsceneCamera.js,
// ui/CutsceneView.js. Events: cutscene.start {name}, cutscene.cue {cue}, cutscene.end {name, skipped}
import { CUTSCENES } from '../../content/cutscenes.js';
import { onShip } from '../../content/crew.js';
import { SHIP } from '../../world/island/landing.js';
import { SEA } from '../../world/island/terrain.js';

const WAIT = 12;                                            // s for the cast to turn up; without them there is no scene
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

export const shipPoint = ([x, y, z], S = SHIP) => {
  const t = S.yaw * Math.PI / 180, c = Math.cos(t), s = Math.sin(t);
  return [S.x + x * c + z * s, SEA + y, S.z - x * s + z * c];
};
export const shipYaw = (look, S = SHIP) => S.yaw * Math.PI / 180 - look * Math.PI / 180 + Math.PI / 2;

export class CutsceneSystem {
  phase = 'sim';
  constructor(scenes = CUTSCENES) { this.scenes = scenes; }
  init(game) { this.S = game.provide('cutscene', { active: null, play: (name, spec) => this.play(game, name, spec), skip: () => this.end(game, true), castThere: (name) => this.scenes[name].cast.every((w) => this.find(game, w) != null) }); }
  play(game, name, spec = this.scenes[name]) {                      // spec: a scene laid out on the spot (the binding's)
    if (!spec) throw new Error(`no cutscene '${name}'`);
    this.S.active = { name, spec, t: null, i: -1, shotT: 0, shot: null, waited: 0, facing: new Map(), back: [] };
  }
  find(game, who) {
    const W = game.world;
    if (who === 'player') return W.first('localPlayer', 'body')?.[0] ?? null;
    for (const [id, a] of W.query('archetype', 'body')) if (a.id === who) return id;
    return null;
  }
  point(game, p) {
    if (p.ship) return shipPoint(p.ship);
    if (p.level) return p.level;
    if (p.mark) { const m = game.services.level?.marks?.[p.mark] ?? { at: [0, 6, 0], look: [0, 2, 10] }; return p.off ? m.at.map((v, k) => m.look[k] + (v - m.look[k]) * p.off) : m.look; }      // a place the level names: {at, look}
    const id = this.find(game, p.who), b = game.world.get(id, 'body'), f = this.S.active.facing.get(id) ?? game.world.get(id, 'talk')?.post.facing ?? game.world.get(id, 'mover').facing;
    const [a, u, r] = p.off, s = Math.sin(f), c = Math.cos(f);
    return [b.position.x + s * a - c * r, b.position.y + u, b.position.z + c * a + s * r];
  }
  frame(game, f) { return { at: this.point(game, f.at), look: this.point(game, f.look), fov: f.fov }; }
  cut(game, i) {
    const A = this.S.active, shot = A.spec.shots[i];
    if (A.back.length) this.back(game, i);
    A.i = i; A.next = 0;
    for (const c of shot.cues) if (c.face) A.facing.set(this.find(game, c.face.who), shipYaw(c.face.look));      // framed on where they will look
    A.shot = { from: this.frame(game, shot.from), to: this.frame(game, shot.to ?? shot.from), dur: shot.dur, ease: shot.ease ?? 'linear', lights: !!shot.lights, gold: !!shot.gold };
  }
  // everyone where the scene wants them, for good (whoever came along stays there too), or with `back: shot` until that cut
  place(game, list = []) {
    const W = game.world;
    for (const p of list) {
      const id = this.find(game, p.who), b = W.get(id, 'body'), m = W.get(id, 'mover'), T = W.get(id, 'talk'), { position, facing } = onShip(p); if (!b) continue;
      if (p.back != null && T) this.S.active.back.push({ id, shot: p.back, at: b.position.clone(), facing: T.post.facing });
      W.remove(id, 'companion'); W.get(id, 'intent')?.held.clear();
      b.position.set(...position); b.position.y += 0.03; b.velocity?.set(0, 0, 0); b.carry = null; if (m) { m.facing = facing; m.load = null; m.crouched = false; }
      const i = W.get(id, 'intent'); if (i) { i.aimYaw = facing; i.aimPitch = p.pitch ?? 0; if (W.get(id, 'equipment')?.held) i.equip = null; }      // nobody sits down armed
      if (T) { T.post.at.set(...position); T.post.facing = facing; }
    }
  }
  // those whose time is up go back to where they stood
  back(game, shot = Infinity) {
    const A = this.S.active;
    A.back = A.back.filter((B) => {
      if (B.shot > shot) return true;
      const b = game.world.get(B.id, 'body'), m = game.world.get(B.id, 'mover'), i = game.world.get(B.id, 'intent'), T = game.world.get(B.id, 'talk'); if (!b) return false;
      b.position.copy(B.at); b.velocity?.set(0, 0, 0); if (m) m.facing = B.facing; if (i) i.aimYaw = B.facing; if (T) { T.post.at.copy(B.at); T.post.facing = B.facing; }
      return false;
    });
  }
  end(game, skipped = false) {
    const A = this.S.active; if (!A) return;
    this.back(game); this.S.active = null;
    const hunt = game.services.hunt; if (hunt && A.began != null) hunt.startedAt += game.time - A.began;            // the hunt's clock starts after it
    game.events.emit('cutscene.end', { name: A.name, skipped });
  }
  update(game, h) {
    const A = this.S.active; if (!A) return;
    const W = game.world, P = W.first('localPlayer', 'intent'), I = P?.[2];
    if (I) { const skip = I.skip; I.skip = false; I.move.set(0, 0); I.held.clear(); I.pressed.clear(); I.equip = undefined; if (skip) { this.end(game, true); return; } }
    if (A.began == null) A.began = game.time;
    if (A.t == null) {
      if (!P || !A.spec.cast.every((w) => this.find(game, w) != null)) { if ((A.waited += h) > WAIT) this.end(game, true); return; }
      this.place(game, A.spec.place); A.t = 0; this.cut(game, 0); game.events.emit('cutscene.start', { name: A.name });
    } else { A.t += h; A.shotT += h; }
    if (A.shotT >= A.shot.dur) {
      if (A.i + 1 >= A.spec.shots.length) { this.end(game); return; }
      A.shotT -= A.shot.dur; this.cut(game, A.i + 1);
    }
    const cues = A.spec.shots[A.i].cues;
    while (A.next < cues.length && cues[A.next].t <= A.shotT) game.events.emit('cutscene.cue', { cue: cues[A.next++] });
    for (const [id, yaw] of A.facing) {                                             // they turn, eyes first
      const m = W.get(id, 'mover'), i = W.get(id, 'intent'); if (!m) continue;
      if (Math.abs(wrap(yaw - m.facing)) > 0.02) m.facing = wrap(m.facing + wrap(yaw - m.facing) * 0.06);
      if (i) { i.aimYaw = yaw; i.aimPitch = 0; }
    }
  }
}
