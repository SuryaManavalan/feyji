// The voice of a talk: says a line of the speaker's, and knows which lines may follow (rendered ahead, so no answer waits).
import { VOICES } from '../content/voices.js';

export const list = (x) => (x == null ? [] : Array.isArray(x) ? x : [x]);

// lines that can come right after this one
export function following(A) {
  const pages = list(A.node.say), at = (to) => list(A.tree.nodes[to]?.say)[0];
  if (A.page < pages.length - 1) return [pages[A.page + 1]];
  return (A.options ? A.options.map((o) => at(o.option.to)) : [at(A.node.to)]).filter(Boolean);
}
export function onVoice(game, A) {
  const V = game.services.voices, who = game.world.get(A.id, 'archetype')?.id, voice = who in VOICES ? who : 'elder', b = game.world.get(A.id, 'body');
  const point = b && { x: b.position.x, y: b.position.y + (b.height ?? 1.7) * 0.9, z: b.position.z };
  return { say: (t) => V.say(t, voice, { id: A.id, point, gain: 1, ref: 6 }), prepare: (t) => V.prepare(t, voice), ahead: following(A) };
}
