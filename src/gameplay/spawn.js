// Entity factory: archetype (content/characters.js) -> entity with simulation components; if a 'views'
// service exists (not on a headless sim) it adds the model and animator. The same path spawns the local
// player, NPCs and remote players; only the tags (localPlayer / npc / remote) and who writes the Intent differ.
import * as THREE from 'three';
import { CharacterController } from '../physics/index.js';
import { MotionData } from '../animation/MotionData.js';
import { loadJSON } from '../platform/assets.js';
import { Intent, Mover, Combat, Equipment, Stamina, Health } from './components.js';
import { Guard } from './systems/GuardSystem.js';
import { tuningFor } from './tuning.js';

export async function spawnCharacter(game, archetype, { position = new THREE.Vector3(), facing = 0, tags = {} } = {}) {
  const def = lookOf(game.registry('character').get(archetype), tags.tribe ?? game.services.hunt?.spec?.tribe ?? game.services.hunt?.spec?.id);
  const W = game.world;
  const meta = await loadJSON(`/models/${def.model}.json`);
  const id = W.create();
  const t = tuningFor(def.tuning);
  W.add(id, 'archetype', { id: archetype });
  W.add(id, 'motion', new MotionData(meta));
  W.add(id, 'intent', Intent()).aimYaw = facing;                       // looks where it was put until somebody tells it otherwise
  W.add(id, 'mover', Mover(t)).facing = facing;
  W.add(id, 'body', game.service('physics').add(new CharacterController({ position: position.clone(), radius: t.capsule.radius, height: t.capsule.height })));
  W.add(id, 'stamina', Stamina());
  W.add(id, 'combat', Combat());
  W.add(id, 'equipment', Equipment(def));
  W.add(id, 'health', Health(def.health ?? 100));    // tags may replace it (game modes: regen, corpse time)
  if (def.guard) W.add(id, 'guard', Guard(def.guard));
  for (const [tag, data] of Object.entries(tags)) W.add(id, tag, data);
  await game.services.views?.attach(id, def);
  // initial held item through the normal equip path (sets grip, emits 'equip' for the view)
  game.systemOf('EquipmentSystem').set(game, id, def.held ?? null);
  return id;
}

// every island's people look like themselves: an archetype's looks[tribe] (content/characters.js) replaces its model, what it
// wears and its shield; how it fights stays the same
export const lookOf = (def, tribe) => {
  const l = typeof def?.looks === 'function' ? def.looks(tribe, def.id) : def?.looks?.[tribe];
  return l ? { ...def, ...l } : def;
};

export function despawn(game, id) {
  const body = game.world.get(id, 'body');
  if (body) game.service('physics').remove(body);
  game.services.views?.detach(id);
  game.world.destroy(id);
}
