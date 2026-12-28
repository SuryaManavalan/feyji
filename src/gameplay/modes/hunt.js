// The hunt (content/hunts.js): the player arrives at the start; every quarry (tag `quarry`) must die; then, if the
// spec has `build`, a site must be finished (BuildSystem: the shrine). The site is locked (its reason shown) until
// the last quarry is dead.
// State is the 'hunt' service: { spec, phase: 'hunting' | 'build' | 'won' | 'dead', total (all who live here or will come), called (those who
// have come), killed, deaths,
// startedAt, endedAt, deadAt, resume (the phase a respawn goes back to) }.
// Emits hunt.start {total}, hunt.progress {killed, total, id}, hunt.build {site}, hunt.won {time, killed, deaths},
// hunt.lost {}, hunt.respawn {id}.
// The player dying is not the end: after spec.respawn s it is revived at the start (quarry killed stay dead).
// Simulation only: views (ui/HuntView.js) show it.
import * as THREE from 'three';
import { spawnCharacter } from '../spawn.js';
import { spawnNpc } from '../ai/index.js';
import { spawnPerson } from '../friends.js';
import { Health } from '../components.js';
import { revive } from '../systems/HealthSystem.js';
import { foesOf } from '../../content/sides.js';

const ground = (game, x, z, y0 = 0) => {
  const g = game.service('physics').raycastDown(x, y0 + 40, z, 80);
  return new THREE.Vector3(x, (g?.point.y ?? y0) + 0.05, z);
};

// some of the hunted: spots [x, z, facing, archetype?]; resolves to how many came
export async function spawnQuarry(game, spec, spots) {
  if (game.services.hunt) game.services.hunt.called += spots.length;
  const Q = spec.quarry, chars = game.registry('character');
  const all = await Promise.all(spots.map(([x, z, facing, kind]) => {
    const k = kind && chars.has(kind) ? kind : Q.archetype, hp = chars.get(k).health ?? Q.health ?? 60;
    return spawnNpc(game, k, { position: ground(game, x, z), facing, tags: { quarry: {}, health: Health(hp, { corpse: Q.corpse ?? null }) } })
      .catch((e) => { console.error(`hunt: ${k}:`, e); return null; });
  }));
  return all.filter((id) => id != null).length;
}

// spawn the player and the quarry; returns the player's id
export async function startHunt(game, spec, { character, tags = {} } = {}) {
  const state = game.provide('hunt', { spec, phase: 'hunting', total: 0, called: 0, killed: 0, deaths: 0, deadAt: null, resume: null, player: null,
    startedAt: game.time, endedAt: null });
  const P = spec.player ?? {};
  const pid = await spawnCharacter(game, character, {
    position: ground(game, ...spec.start.at), facing: spec.start.facing,
    tags: { localPlayer: {}, health: Health(P.health ?? 100, { regen: P.regen ?? null }), ...tags },
  });
  state.player = pid;
  for (const p of spec.people ?? []) spawnPerson(game, p).catch((e) => console.error(`hunt: ${p.who}:`, e));
  // those who come later (quarry.waves, called by the story: QuestSystem) count from the start, so the hunt can't be won before them;
  // so do those a side goal of the story calls (content/sides.js `story`: a drum, a fire): SideSystem
  state.total = await spawnQuarry(game, spec, spec.quarry.spots) + Object.values(spec.quarry.waves ?? {}).reduce((n, w) => n + w.length, 0) + (game.services.sides?.table[spec.id] ?? []).reduce((n, s) => n + (s.story ? foesOf(s) : 0), 0);
  game.events.emit('hunt.start', { total: state.total });
  return pid;
}

export class HuntSystem {
  phase = 'sim';
  init(game) {
    const win = (S) => {
      S.phase = 'won'; S.endedAt = game.time;
      game.events.emit('hunt.won', { time: S.endedAt - S.startedAt, killed: S.killed, deaths: S.deaths });
    };
    // the last one dead: on to the build, or done
    const last = (S) => {
      if (S.killed < S.total) return;
      if (S.spec.build) {
        if (S.phase === 'hunting') S.phase = 'build'; else if (S.phase === 'dead' && S.resume === 'hunting') S.resume = 'build'; else return;
        game.events.emit('hunt.build', { site: S.spec.build.site });
      } else if (S.phase === 'hunting') win(S);
    };
    // a story's side goal is over and some of those it would have called never came: nobody waits for them
    game.events.on('side.done', ({ spec, missing = spec.story ? foesOf(spec) : 0 }) => { const S = game.services.hunt; if (S && missing) { S.total -= missing; last(S); } });
    game.events.on('death', ({ id }) => {
      const S = game.services.hunt;
      if (!S) return;
      if (game.world.has(id, 'quarry')) {
        S.killed++;
        game.events.emit('hunt.progress', { killed: S.killed, total: S.total, id });
        last(S);
      } else if (id === S.player && (S.phase === 'hunting' || S.phase === 'build')) {
        S.resume = S.phase; S.phase = 'dead'; S.deadAt = game.time; S.deaths++;
        game.events.emit('hunt.lost', {});
      }
    });
    game.events.on('build.complete', ({ site }) => {
      const S = game.services.hunt;
      if (S?.spec.build?.site === site && (S.phase === 'build' || S.phase === 'dead')) win(S);
    });
  }
  // in deep water with no way up: after a while back to the last dry ground
  ashore(game, S, h) {
    const b = game.world.get(S.player, 'body'), sea = game.services.water?.level; if (!b || sea == null || S.phase === 'dead') return;
    if (b.grounded && b.position.y > sea + 0.5) { this.dryFor = (this.dryFor ?? 0) + h; if (this.dryFor > 0.5) { (this.dry ??= new THREE.Vector3()).copy(b.position); this.dryFor = 0; } }
    this.deep = b.position.y < sea - 0.5 ? (this.deep ?? 0) + h : 0;
    if (this.deep < 6 || !this.dry) return;
    this.deep = 0; b.position.copy(this.dry); b.position.y += 0.1; b.velocity.set(0, 0, 0); game.events.emit('hunt.ashore', { id: S.player });
  }
  // the hunted in deep water: the small ones drown (knock them in!), the big ones (toughness.heavy) climb out where they came from. Nobody is lost to the sea
  drown(game, S, h) {
    const sea = game.services.water?.level, W = game.world; if (sea == null) return;
    this.wet ??= new Map(); this.from ??= new Map(); this.pit ??= new Map();
    for (const [id, , b, H] of W.query('quarry', 'body', 'health')) {
      if (H.dead) continue;
      if (!this.from.has(id)) this.from.set(id, b.position.clone());
      // down a gorge (level.pit) and the player nowhere near: back up where it came from
      const pit = game.services.level?.pit, me = W.get(S.player, 'body');
      if (pit != null && this.from.get(id).y > pit) { const k = b.position.y < pit && me && me.position.distanceTo(b.position) > 9 ? (this.pit.get(id) ?? 0) + h : 0; this.pit.set(id, k); if (k > 12) { this.pit.set(id, 0); b.position.copy(this.from.get(id)); b.velocity.set(0, 0, 0); continue; } }
      const t = b.position.y < sea - 0.8 ? (this.wet.get(id) ?? 0) + h : 0; this.wet.set(id, t);
      if (t < 2.5) continue;
      this.wet.set(id, 0);
      if (W.get(id, 'toughness')?.heavy) { b.position.copy(this.from.get(id)); b.velocity.set(0, 0, 0); const m = W.get(id, 'mover'); if (m) m.push = null; }
      else game.events.emit('damage', { id, source: H.lastSource ?? S.player, amount: 1e6, knockback: false, dir: { x: 0, z: 0 }, kind: 'drown', weapon: 'sea' });
    }
  }
  update(game, h) {
    const S = game.services.hunt;
    if (!S) return;
    this.drown(game, S, h);
    // the site stays locked while any quarry lives
    const site = S.spec.build && game.services.build?.sites.get(S.spec.build.site);
    const early = !!site?.slots && site.slots.filter((s) => !s.piece).length > (S.spec.build.hold ?? Infinity);      // the first pieces may go in before
    if (site) site.locked = !early && (S.killed < S.total || S.total === 0) ? S.spec.build.locked ?? 'Not yet' : null;
    const needs = S.phase === 'build' && S.spec.build?.needs, wait = needs && game.services.quest && !game.services.quest.flags.has(needs.flag);       // build.needs {flag, text}: the story isn't there yet
    S.waits = wait ? needs.text : null; if (site && wait) site.locked = needs.text;
    this.ashore(game, S, h);
    if (S.phase !== 'dead' || game.time - S.deadAt < (S.spec.respawn ?? 4)) return;
    // back at the start, whole again
    const W = game.world, id = S.player, body = W.get(id, 'body'), m = W.get(id, 'mover');
    if (body) { body.position.copy(ground(game, ...S.spec.start.at)); body.velocity.set(0, 0, 0); }
    if (m) { m.facing = S.spec.start.facing; m.stagger = null; }
    const I = W.get(id, 'intent'); if (I) I.aimYaw = S.spec.start.facing;
    revive(game, id);
    S.phase = S.resume ?? 'hunting'; S.resume = null; S.deadAt = null;
    game.events.emit('hunt.respawn', { id });
  }
}
