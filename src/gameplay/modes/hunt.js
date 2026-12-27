// The hunt (content/hunts.js): the player arrives at the start; every quarry (tag `quarry`) must die.
// State is the 'hunt' service: { spec, phase: 'hunting' | 'won' | 'dead', total, killed, deadAt }.
// Emits hunt.start {total}, hunt.progress {killed, total, id}, hunt.won {}, hunt.lost {}, hunt.respawn {id}.
// The player dying is not the end: after spec.respawn s it is revived at the start (quarry killed stay dead).
// Simulation only: views (ui/HuntView.js) show it.
import * as THREE from 'three';
import { spawnCharacter } from '../spawn.js';
import { spawnNpc } from '../ai/index.js';
import { Health } from '../components.js';
import { revive } from '../systems/HealthSystem.js';

const ground = (game, x, z, y0 = 0) => {
  const g = game.service('physics').raycastDown(x, y0 + 40, z, 80);
  return new THREE.Vector3(x, (g?.point.y ?? y0) + 0.05, z);
};

// spawn the player and the quarry; returns the player's id
export async function startHunt(game, spec, { character, tags = {} } = {}) {
  const state = game.provide('hunt', { spec, phase: 'hunting', total: 0, killed: 0, deadAt: null, player: null });
  const P = spec.player ?? {};
  const pid = await spawnCharacter(game, character, {
    position: ground(game, ...spec.start.at), facing: spec.start.facing,
    tags: { localPlayer: {}, health: Health(P.health ?? 100, { regen: P.regen ?? null }), ...tags },
  });
  state.player = pid;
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
    game.events.on('death', ({ id }) => {
      const S = game.services.hunt;
      if (!S) return;
      if (game.world.has(id, 'quarry')) {
        S.killed++;
        game.events.emit('hunt.progress', { killed: S.killed, total: S.total, id });
        if (S.killed >= S.total && S.phase === 'hunting') { S.phase = 'won'; game.events.emit('hunt.won', {}); }
      } else if (id === S.player && S.phase === 'hunting') {
        S.phase = 'dead'; S.deadAt = game.time;
        game.events.emit('hunt.lost', {});
      }
    });
  }
  update(game) {
    const S = game.services.hunt;
    if (!S || S.phase !== 'dead' || game.time - S.deadAt < (S.spec.respawn ?? 4)) return;
    // back at the start, whole again
    const W = game.world, id = S.player, body = W.get(id, 'body'), m = W.get(id, 'mover');
    if (body) { body.position.copy(ground(game, ...S.spec.start.at)); body.velocity.set(0, 0, 0); }
    if (m) { m.facing = S.spec.start.facing; m.stagger = null; }
    const I = W.get(id, 'intent'); if (I) I.aimYaw = S.spec.start.facing;
    revive(game, id);
    S.phase = 'hunting'; S.deadAt = null;
    game.events.emit('hunt.respawn', { id });
  }
}
