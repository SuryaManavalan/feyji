// Whoever comes along (component `companion`, put on by the story: QuestSystem). What they do, one at a time:
//   carry     the player has hold of something heavy: to its far end, then its sides (companions/carry.js)
//   cover     there is a fight: out of it and into hiding, until it is calm again (companions/cover.js)
//   follow    else: loosely behind and beside the player (companions/follow.js)
// They write their own Intent like any NPC and move with the player's code; numbers in tuning.js COMPANION. Never in the fight: friends can't be hurt.
// companion: {nav, time, helping: the body they have hold of | null, + memory: n (who of them), state, goal / slot (carry.js), hands: [left, right] in
//   `body`'s space for the view, cover, spot, over...}. Events: companion.help {id}
import { COMPANION } from '../tuning.js';
import { letPass } from './DragSystem.js';
import { stop } from '../ai/steer.js';
import { edge } from '../ai/edge.js';
import { Trail } from '../companions/walk.js';
import { follow, catchUp } from '../companions/follow.js';
import { Alarm, hide } from '../companions/cover.js';
import { allot, carry, letGo, stepBack, wanted } from '../companions/carry.js';

export { COMPANION };
export class CompanionSystem {
  phase = 'sim';
  init(game) {
    this.trail = new Trail(); this.alarm = new Alarm(); this.alarm.init(game);
    // before anyone asks whether the thing is free (BuildSystem): the helpers let go with the player
    game.events.on('drag.end', () => { for (const [id, C, body] of game.world.query('companion', 'body')) letGo(id, body, C); });
  }
  update(game, h) {
    const W = game.world;
    for (const [id, m] of W.query('mover')) if (m.tow) { m.tow = null; if (!W.has(id, 'companion')) m.faceYaw = m.load = null; }      // a scene may have taken them out of it
    const list = [...W.query('companion', 'body', 'intent', 'mover')].map(([id, C, body, I, m]) => [id, body, C, I, m]);
    if (game.services.cutscene?.active) { for (const [id, body, C, I, m] of list) { letGo(id, body, C); C.over = C.hands = null; m.load = m.faceYaw = null; stop(I); I.held.clear(); I.pressed.clear(); } return; }
    const P = W.first('localPlayer', 'body', 'mover'); if (!P || !list.length) return;
    const [who, , pb, pm] = P, d = W.get(who, 'dragging'), S = { sys: this, pb, pm, pc: W.get(who, 'combat'), trail: this.trail, alarm: this.alarm, d, list, all: list };
    this.trail.update(game, pb);
    const fight = this.alarm.update(game, pb), work = wanted(d);
    for (const [i, [id, , C, , m]] of list.entries()) if (C.n == null) { C.n = i; C.nav.seed ??= Math.imul(id + 1, 2654435761) | 0; C.away = 0; m.tuning.sprintMode = m.tuning.crouchMode = 'hold'; }
    if (work) allot(d, list, list[0][2].time);
    for (const [id, body, C, I, m] of list) {
      C.time += h; C.wedged = !C.slot && !C.over && I.move.lengthSq() > 0.2 && Math.hypot(body.velocity.x, body.velocity.z) < 0.1 ? (C.wedged ?? 0) + h : 0; I.move.set(0, 0); I.held.clear(); I.aimPitch = 0; m.load = m.faceYaw = null;
      const T = W.get(id, 'talk'); if (T) { T.post.at.copy(body.position); T.post.facing = m.facing; }      // wherever they are is their post now
      if (body.carry && !C.slot && !C.over) letPass(body);
      if (game.services.dialogue?.active?.id === id) { letGo(id, body, C); C.over = C.hands = null; continue; }
      if (m.mantling || m.stagger) continue;
      if (this.lost(game, C, body, pb, h, fight)) { letGo(id, body, C); C.over = C.hands = body.carry = null; catchUp(game, C, body, S); continue; }
      if (C.over && stepBack(game, id, C, body, I, m, h)) { C.state = 'back'; continue; }
      if (work) { C.state = 'carry'; C.cover = null; carry(game, id, C, body, I, m, S); if (!C.slot) edge(game, id, I, body, m, (C.edge ??= {})); continue; }
      C.goal = null;
      if (fight) { C.state = 'cover'; hide(game, id, C, body, I, S); }
      else { if (C.cover) { C.cover = null; C.lookAt = 0; } C.state = 'follow'; follow(game, id, C, body, I, S); }
      edge(game, id, I, body, m, (C.edge ??= {}));
    }
  }
  // too far off, out of touch for long, or down where they can't get out of
  lost(game, C, body, pb, h, fight) {
    const d = Math.hypot(pb.position.x - body.position.x, pb.position.z - body.position.z), water = game.services.water, y = body.position.y;
    if (this.trail.pit) { C.away = 0; return false; }                                          // the player is down there: they wait at the edge
    const under = y < (game.services.level?.pit ?? -Infinity) || (water && y < water.level - (water.wade ?? 0.3) - 0.2);
    C.away = under || (d > 14 && !fight) || Math.abs(pb.position.y - y) > 6 ? C.away + h : 0;
    if (C.wedged > COMPANION.wedged) { C.wedged = 0; return true; }                           // they want to go and can't move at all
    return d > COMPANION.lost || C.away > (under ? 2.5 : COMPANION.late);
  }
}
