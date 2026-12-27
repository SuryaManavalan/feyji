// NPCs: a character (content/characters.js) spawned with a brain and perception. The archetype may name its
// behaviour (`brain: 'scared'` or `brain: {kind, ...tuning}`) and perception tuning (`perception: {...}`);
// opts override both.
import { spawnCharacter } from '../spawn.js';
import { Brain, Perception } from '../components.js';

export async function spawnNpc(game, archetype, { brain, perception, ...opts } = {}) {
  const def = game.registry('character').get(archetype);
  const b = brain ?? def.brain ?? 'scared';
  const { kind, ...cfg } = typeof b === 'string' ? { kind: b } : b;
  return spawnCharacter(game, archetype, {
    ...opts,
    tags: { npc: {}, brain: Brain(kind, cfg), perception: Perception({ ...def.perception, ...perception }), ...opts.tags },
  });
}
