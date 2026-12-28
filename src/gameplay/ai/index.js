// NPCs: a character (content/characters.js) spawned with a brain and perception. The archetype may name its
// `toughness`: what each weapon does to it (HealthSystem, HitReactionSystem).
// behaviour (`brain: 'scared'` or `brain: {kind, ...tuning}`) and perception tuning (`perception: {...}`);
// opts override both. NPCs are slowed when hit (`hurtSlow`: archetype or opts, else HURT_SLOW; see
// HitReactionSystem): a wounded enemy can be run down.
import { spawnCharacter } from '../spawn.js';
import { Brain, Perception } from '../components.js';

export const HURT_SLOW = { mul: 0.35, time: 3, recover: 1 };   // speed x mul for `time` s, the last `recover` s easing back

export async function spawnNpc(game, archetype, { brain, perception, hurtSlow, ...opts } = {}) {
  const def = game.registry('character').get(archetype);
  const b = brain ?? def.brain ?? 'scared';
  const { kind, ...cfg } = typeof b === 'string' ? { kind: b } : b;
  const id = await spawnCharacter(game, archetype, {
    ...opts,
    tags: { npc: {}, brain: Brain(kind, cfg), perception: Perception({ ...def.perception, ...perception }), ...(def.toughness && { toughness: def.toughness }), ...opts.tags },
  });
  const m = game.world.get(id, 'mover');
  if (m) m.tuning = { ...m.tuning, hurtSlow: { ...HURT_SLOW, ...def.hurtSlow, ...hurtSlow } };   // own copy: tuning is shared
  return id;
}
