// People on the player's side. The tag `friend` keeps them out of the fighting: strikes don't seek them (CombatSystem),
// blows do no harm (HealthSystem emits 'friend.hit' instead), nobody is thrown about (HitReactionSystem).
// spawnPerson puts someone in the level who can be talked to (DialogueSystem reads the `talk` component):
//   {who (archetype), tree (content/dialogue.js), position [x, y, z], facing}
import * as THREE from 'three';
import { spawnCharacter } from './spawn.js';
import { Talk } from './components.js';

export const isFriend = (W, id) => W.has(id, 'friend');

export function spawnPerson(game, { who, tree, position, facing = 0 }) {
  const [x, y, z] = position, g = game.service('physics').raycastDown(x, y + 0.6, z, 2);
  const at = new THREE.Vector3(x, (g?.point.y ?? y) + 0.01, z);
  return spawnCharacter(game, who, { position: at, facing, tags: { friend: {}, talk: Talk(tree, { at: at.clone(), facing }) } });
}
