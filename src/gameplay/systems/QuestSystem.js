// An island's story (simulation), from its hunt's `story` (content/hunts.js). Everything here is general; the story is data.
//   story: {goal: what the island is about (a small line under the step), steps: [{id, text (what to do now, HUD), done: cond, at: [x, z] and/or go: {...} (where: gameplay/story.js), way: true (a place on the way: nothing to mark),
//           hint (the prompt beside it), ring: m (its size, at a plain place), lost: s without getting nearer before the guide light comes (GuideSystem)}], beats: [{when: cond, after (s), do: effect}],
//           (picking something up sets the flag found_<kind>, a fighter's next phase <archetype>_<n>, a side goal its id, one of the hunted dying <kind>_dead); captive: {who, tree, free: flag, talk}, needs: {bridge, cage}}
//   cond    those of the talks (DialogueSystem CONDITIONS: killed, left, flag, not, phase...) and: near: [x, z, m] (the player), step: id (is the current one),
//           past: id (that step is done), any: [conds], here: [min, max] of the hunted who have come and live (left counts those still to come too), pieces: [min, max] of the shrine set in, lit: [min, max] lamps burning now (FireSystem; the flag lamps_<n> stays)
//   effect  flag: name | [names], say: {who ('player' or an archetype), text}, note: [title, text], wave: name (hunt quarry.waves), scene: name, follow: archetype | [archetypes],
//           ammo / heal: as in talks
// State is the 'quest' service, the one place that knows what to do now: {step (its id; null when all is done), text (the words as they are this moment), goal, hint,
//   places: [{p, r, mark, near, id?}] (nearest thing the step is about; a piece that is held: where it goes), at: [x, z] | null (only a place that stays put: null while hunting),
//   progress: {n, of?, what} | null, held (its piece is in the player's hands), seek (something has to be found: a step with a place, not reached yet),
//   flags (Set: this island's only), done: Set of step ids}. A step whose end has come before its turn is passed over. Events: quest.done {step}, quest.step {step}, quest.note {title, text},
// quest.flag {flag}, quest.line {id, text} (whatever a beat makes somebody say: ui/Captions.js), quest.say (the same, by somebody nobody can talk to).
// From the level ('level' service, world/levels): `bridge` {tree, over, deck}: that tree, once felled, always comes down across the gap and can be
// walked (flag 'bridge'); `cage`: broken open, it sets the flag 'freed'.
import * as THREE from 'three';
import { holds, CONDITIONS, EFFECTS } from './DialogueSystem.js';
import { BoxCollider } from '../../physics/index.js';
import { spawnQuarry } from '../modes/hunt.js';
import { read } from '../story.js';

const FALL = 1.9;                                                      // s for the tree to come down
const list = (x) => (x == null ? [] : Array.isArray(x) ? x : [x]);
const V = (...a) => new THREE.Vector3(...a), UP = V(0, 1, 0);

export class QuestSystem {
  phase = 'sim';
  init(game) {
    this.S = game.provide('quest', { step: null, text: null, at: null, goal: null, hint: null, places: [], progress: null, held: false, seek: false, flags: new Set(), done: new Set(), outro: null });
    game.events.on('hunt.start', () => this.begin(game));
    game.events.on('pickup', ({ kind }) => this.flag(game, `found_${kind}`));
    game.events.on('side.done', ({ spec }) => this.flag(game, spec.id));
    game.events.on('fire.lit', ({ n }) => this.flag(game, `lamps_${n}`));
    game.events.on('npc.phase', ({ id, n }) => this.flag(game, `${game.world.get(id, 'archetype')?.id}_${n}`));
    game.events.on('death', ({ id }) => { const a = game.world.get(id, 'archetype')?.id; if (a && game.world.has(id, 'quarry')) this.flag(game, `${a.replace('cannibal_', '')}_dead`); });
    const outro = () => { const H = game.services.hunt; if (H?.phase === 'won' && H.spec.outro && !this.told) { this.told = true; this.S.outro = H.spec.outro; } };
    game.events.on('hunt.won', () => { if (!game.services.binding) outro(); }); game.events.on('binding.end', outro);
    game.events.on('debris.add', ({ thing }) => {
      const B = game.services.level?.bridge;
      if (B && !this.fall && thing.gen === 1 && thing.spine && B.tree.gone && Math.hypot(thing.body.position.x - B.tree.p.x, thing.body.position.z - B.tree.p.z) < 3) this.topple(game, thing, B);
    });
    for (const e of ['scenery.gone', 'scenery.burst']) game.events.on(e, ({ thing }) => { if (thing === game.services.level?.cage) this.flag(game, 'freed'); });
  }
  begin(game) {
    this.story = game.services.hunt?.spec.story ?? null; this.beats = (this.story?.beats ?? []).map((b) => ({ ...b }));
    this.S.goal = this.story?.goal ?? null; this.next(game, this.ctx(game));
  }
  flag(game, names) { for (const f of list(names)) if (!this.S.flags.has(f)) { this.S.flags.add(f); game.events.emit('quest.flag', { flag: f }); } }
  ctx(game) {
    const P = game.world.first('localPlayer', 'body'), W = game.world, own = game.services.dialogue?.flags ?? new Set();
    const site = game.services.build?.sites.get(game.services.hunt?.spec.build?.site);
    return { lit: game.services.fires?.lit ?? 0, pieces: site?.slots.filter((s) => s.piece && !s.t).length ?? 0, player: P?.[2].position, quest: this.S, hunt: game.services.hunt, flags: { has: (f) => this.S.flags.has(f) || own.has(f) }, health: P && W.get(P[0], 'health'), equipment: P && W.get(P[0], 'equipment') };
  }
  holds(cond, c) {
    const { near, step, past, pieces, lit, any, here, ...rest } = cond ?? {}, H = c.hunt;
    return (!any || any.some((x) => this.holds(x, c))) && (!here || CONDITIONS.killed(here, { hunt: { killed: (H?.called ?? 0) - (H?.killed ?? 0) } })) && (!near || (c.player && Math.hypot(c.player.x - near[0], c.player.z - near[1]) < near[2])) && (!pieces || CONDITIONS.killed(pieces, { hunt: { killed: c.pieces } })) && (!lit || CONDITIONS.killed(lit, { hunt: { killed: c.lit } })) && (!step || c.quest.step === step) && (!past || c.quest.done.has(past)) && holds(rest, c);
  }
  // the first step that is not done yet
  next(game, c) {
    const S = this.S, was = S.step; let st;
    for (const s of this.story?.steps ?? []) { if (S.done.has(s.id)) continue; if (!this.holds(s.done, c)) { st = s; break; } S.done.add(s.id); game.events.emit('quest.done', { step: s.id }); }
    this.st = st ?? null; S.step = st?.id ?? null; S.hint = st?.hint ?? null; S.places = []; this.tell(game);
    if (st && st.id !== was) game.events.emit('quest.step', { step: st.id });
  }
  // where, what, how far: as it is this moment
  tell(game) {
    const S = this.S, me = game.world.first('localPlayer', 'body')?.[2].position; Object.assign(S, read(game, this.st, S));
    const x = S.places[0]; S.seek = !!x && !x.lives && !!me && Math.hypot(x.p.x - me.x, x.p.z - me.z) > x.near;
  }
  who(game, name) { if (name === 'player') return game.world.first('localPlayer')?.[0]; for (const [id, a] of game.world.query('archetype', 'body')) if (a.id === name) return id; }
  act(game, d, c) {
    if (d.flag) this.flag(game, d.flag);
    if (d.say) { const id = this.who(game, d.say.who); if (id != null) for (const e of [game.world.has(id, 'talk') ? 'bark' : 'quest.say', 'quest.line']) game.events.emit(e, { id, text: d.say.text }); }
    if (d.note) game.events.emit('quest.note', { title: d.note[0], text: d.note[1] ?? '' });
    if (d.wave) { const Q = game.services.hunt.spec.quarry; spawnQuarry(game, game.services.hunt.spec, Q.waves[d.wave]); }
    if (d.scene) { const C = game.service('cutscene'); if (C.castThere(d.scene)) C.play(d.scene); }
    for (const w of list(d.follow)) { const id = this.who(game, w); if (id != null && !game.world.has(id, 'companion')) game.world.add(id, 'companion', { nav: {}, time: 0, helping: null }); }
    for (const k of ['ammo', 'heal']) if (d[k]) EFFECTS[k](d[k], c);
  }
  update(game, h) {
    if (this.fall) this.down(game, h);
    if (game.services.cutscene?.active) return;
    if (this.S.outro) { game.service('cutscene').play(this.S.outro); this.S.outro = null; return; }
    if (!this.story) return;
    const S = this.S, c = this.ctx(game);
    if (this.st && this.holds(this.st.done, c)) this.next(game, c); else this.tell(game);
    for (const b of [...this.beats]) {
      if (b.at == null && this.holds(b.when, c)) b.at = game.time + (b.after ?? 0);
      if (b.at != null && b.do.scene && game.time >= b.at && game.time < b.at + 8 && !game.service('cutscene').castThere(b.do.scene)) continue;      // who plays in it is still on the way
      if (b.at != null && game.time >= b.at) { this.beats.splice(this.beats.indexOf(b), 1); this.act(game, b.do, c); }
    }
  }
  // the felled tree: out of the physics, over in one clean arc, then ground to walk on
  topple(game, thing, B) {
    const phys = game.service('physics'), b = thing.body, S = game.services.scenery, s = thing.scale, spine = thing.model.pieces.spine, r = spine[0][3] * s;
    const base = V(spine[0][0], thing.spine[0], spine[0][2]), foot = base.clone().sub(thing.com).multiplyScalar(s).applyQuaternion(b.quaternion).add(b.position);
    for (const t of game.service('destruction').things) if (t.gen === 2 && t.id === thing.id && t.p && Math.hypot(t.p.x - B.tree.p.x, t.p.z - B.tree.p.z) < 1) { game.service('destruction').take(t); break; }   // it tears its stump out: nothing in the way
    phys.remove(b); b.world = null; b.sleeping = false; b.velocity.set(0, 0, 0); b.angular.set(0, 0, 0); b.hinge = null;
    thing.seated = true; thing.def = { ...thing.def, how: 'fixed' };
    const [ox, oz] = B.over, rest = V(B.tree.p.x, S.ground(B.tree.p.x, B.tree.p.z) + r * 0.8, B.tree.p.z), end = V(ox, S.ground(ox, oz) + r * 0.8 + 0.75, oz);      // its crown props it up: clear of the crumbling edge
    const dir = end.clone().sub(rest).normalize(), up = UP.clone().applyQuaternion(b.quaternion);
    this.fall = { thing, t: 0, foot, rest: rest.addScaledVector(dir, 0.5), dir, fromQ: b.quaternion.clone(), toQ: new THREE.Quaternion().setFromUnitVectors(up, dir).multiply(b.quaternion), arm: thing.com.clone().sub(base).multiplyScalar(s), r, deck: B.deck };
  }
  down(game, h) {
    const F = this.fall, b = F.thing.body; if (F.done) return;
    F.t += h;
    const k = Math.min(1, F.t / FALL), e = k ** 2.6;
    b.prev.copy(b.position); b.prevQ.copy(b.quaternion);
    b.quaternion.slerpQuaternions(F.fromQ, F.toQ, e);
    b.position.copy(F.arm).applyQuaternion(b.quaternion).add(V().lerpVectors(F.foot, F.rest, e));
    b.sync();
    if (k < 1) return;
    F.done = true; b.prev.copy(b.position); b.prevQ.copy(b.quaternion); b.sleeping = true;
    // a flat way along its top, with a ramp up at each end
    const phys = game.service('physics'), S = game.services.scenery, len = (F.thing.spine[1] - F.thing.spine[0]) * F.thing.scale * 0.94, side = V().crossVectors(UP, F.dir).normalize();
    const a = F.rest.clone().addScaledVector(UP, F.r * 0.9), z = a.clone().addScaledVector(F.dir, len), g = (p, d) => { const q = p.clone().addScaledVector(F.dir, d); q.y = S.ground(q.x, q.z) - 0.08; return q; };
    for (const [p, q] of [[g(a, -1.5), a], [a, z], [z, g(z, 2.4)]]) {
      const d = q.clone().sub(p), l = d.length(), m = new THREE.Matrix4().makeBasis(side, V().crossVectors(d.normalize(), side).normalize(), d);
      phys.add(new BoxCollider(p.clone().add(q).multiplyScalar(0.5).addScaledVector(V().setFromMatrixColumn(m, 1), -0.08), V(F.deck, 0.08, l / 2 + 0.05), new THREE.Quaternion().setFromRotationMatrix(m)));
    }
    game.events.emit('scenery.thud', { mat: F.thing.mat, point: a.clone().lerp(z, 0.5), energy: 4000 });
    this.flag(game, 'bridge');
  }
}
export { CONDITIONS };

// Somebody locked up (the story's `captive`) stays where they are, inside bars that would push them out.
export class CaptiveSystem {
  phase = 'postSim';
  update(game) {
    const C = game.services.hunt?.spec.story?.captive; if (!C || game.services.quest.flags.has(C.free)) return;
    for (const [, a, b, T] of game.world.query('archetype', 'body', 'talk')) if (a.id === C.who) { b.position.copy(T.post.at); b.velocity.set(0, 0, 0); b.grounded = true; }
  }
}
