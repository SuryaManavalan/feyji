// NPC brains: each step, a brain's behaviour (gameplay/ai/behaviors) reads what the NPC perceives and writes its
// Intent, the same input a player's controller writes, so NPCs move and fight with the player's code (stance,
// mantle, combat). Runs first in the sim phase, after PerceptionSystem.
// Brains hold buttons rather than toggling them: their sprint and crouch are set to 'hold' mode.
import { edge } from '../ai/edge.js';
import { BEHAVIORS } from '../ai/behaviors/index.js';

export class NpcBrainSystem {
  phase = 'sim';
  init(game) {
    game.events.on('damage', ({ id, source }) => {
      const B = game.world.get(id, 'brain');
      if (B) { B.mem.hurtAt = B.time; B.mem.hurtBy = source; }
    });
  }
  update(game, h) {
    const W = game.world;
    if (game.services.cutscene?.active) {                    // nobody hunts anybody during a scene: they stand where they are
      for (const [, , I] of W.query('brain', 'intent')) { I.move.set(0, 0); I.held.clear(); I.pressed.clear(); }
      return;
    }
    for (const [id, B, I] of W.query('brain', 'intent')) {
      const beh = BEHAVIORS[B.kind], body = W.get(id, 'body'), m = W.get(id, 'mover');
      if (!beh || !body || !m) continue;
      if (!B.state) {
        B.cfg = { ...beh.defaults, ...B.cfg };
        B.home = body.position.clone();
        B.nav.seed = Math.imul(id + 1, 2654435761) | 0;
        m.tuning.sprintMode = 'hold'; m.tuning.crouchMode = 'hold';
        I.aimYaw = m.facing;                     // keep the spawn facing until the behaviour turns it
        B.state = beh.initial; B.since = 0;
        game.events.emit('npc.state', { id, from: null, to: B.state });
      }
      B.time += h;
      I.move.set(0, 0); I.held.clear(); I.aimDir = null; I.aimOrigin = null;
      const P = W.get(id, 'perception');
      const next = beh.update({ game, id, I, B, P, body, m, cb: W.get(id, 'combat'), h });
      edge(game, id, I, body, m, (B.edge ??= {}));
      if (next && next !== B.state) {
        game.events.emit('npc.state', { id, from: B.state, to: next });
        B.state = next; B.since = B.time; B.goal = null; B.nav.detour = null; B.nav.stuck = 0;
      }
    }
  }
}
