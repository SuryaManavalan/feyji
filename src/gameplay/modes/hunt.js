// The hunt (content/hunts.js): the player arrives at the start; every quarry (tag `quarry`) must die; then, if the
// spec has `build`, a site must be finished (BuildSystem: the shrine). The site is locked (its reason shown) until
// the last quarry is dead.
// State is the 'hunt' service: { spec, phase: 'hunting' | 'build' | 'won' | 'dead', total, killed, deaths,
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

const ground = (game, x, z, y0 = 0) => {
  const g = game.service('physics').raycastDown(x, y0 + 40, z, 80);
  return new THREE.Vector3(x, (g?.point.y ?? y0) + 0.05, z);
};

// spawn the player and the quarry; returns the player's id
export async function startHunt(game, spec, { character, tags = {} } = {}) {
  const state = game.provide('hunt', { spec, phase: 'hunting', total: 0, killed: 0, deaths: 0, deadAt: null, resume: null, player: null,
    startedAt: game.time, endedAt: null });
  const P = spec.player ?? {};
  const pid = await spawnCharacter(game, character, {
    position: ground(game, ...spec.start.at), facing: spec.start.facing,
    tags: { localPlayer: {}, health: Health(P.health ?? 100, { regen: P.regen ?? null }), ...tags },
  });
  state.player = pid;
  for (const p of spec.people ?? []) spawnPerson(game, p).catch((e) => console.error(`hunt: ${p.who}:`, e));
  const Q = spec.quarry, chars = game.registry('character');
  const spawns = Q.spots.map(([x, z, facing, kind]) => spawnNpc(game, kind && chars.has(kind) ? kind : Q.archetype, {
    position: ground(game, x, z), facing,
    tags: { quarry: {}, health: Health(Q.health ?? 60, { corpse: Q.corpse ?? null }) },
  }).catch((e) => { console.error(`hunt: ${kind ?? Q.archetype}:`, e); return null; }));
  state.total = (await Promise.all(spawns)).filter((id) => id != null).length;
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
    game.events.on('death', ({ id }) => {
      const S = game.services.hunt;
      if (!S) return;
      if (game.world.has(id, 'quarry')) {
        S.killed++;
        game.events.emit('hunt.progress', { killed: S.killed, total: S.total, id });
        if (S.killed < S.total) return;
        // the last one: on to the build, or done
        if (S.spec.build) {
          if (S.phase === 'hunting') S.phase = 'build'; else if (S.phase === 'dead') S.resume = 'build';
          game.events.emit('hunt.build', { site: S.spec.build.site });
        } else if (S.phase === 'hunting') win(S);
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
  update(game) {
    const S = game.services.hunt;
    if (!S) return;
    // the site stays locked while any quarry lives
    const site = S.spec.build && game.services.build?.sites.get(S.spec.build.site);
    if (site) site.locked = S.killed < S.total || S.total === 0 ? S.spec.build.locked ?? 'Not yet' : null;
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
