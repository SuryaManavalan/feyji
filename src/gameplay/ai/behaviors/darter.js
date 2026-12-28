// The darter: keeps its distance and shoots. For archetypes holding a ranged item (content/items.js `ranged`); it presses the same buttons as a player.
//
//   calm    idles near home                     --notices the player, or is hit--> move
//   move    goes to another place within `leash` m of home, never off an edge ------> aim (sees the player within `range`)
//   aim     stands still, the warning (event npc.windup {id, dur}); follows the player until `lock` s before the shot, then holds the line: a step
//           aside dodges it   --shot-------------------------------------------------> move
//                             --hit----------------------------------------------------> move (the shot is lost)
//   flee    the player is within `near` m: away, still inside the leash; after `panic` s of it, it shoots anyway
//
// Only `crowd` aim at one player at once.
import * as THREE from 'three';
import { steer, stop, lookAt, rand } from '../steer.js';
import { wake } from './fighter.js';

export const defaults = {
  notice: 0.3, alarm: 14, range: 30, near: 4.5, leash: 5, crowd: 2,
  windup: 1.0, lock: 0.25,    // s of warning; the last `lock` s of it the line is fixed
  rest: [0.6, 1.6],           // s before the next shot
  panic: 1.6, giveUp: 12, step: 0.7,       // m: drops deeper than this it won't go down
};
export const initial = 'calm';

const aiming = (game, id, target) => { let n = 0; for (const [o, b, P] of game.world.query('brain', 'perception')) if (o !== id && b.kind === 'darter' && b.state === 'aim' && P.target === target) n++; return n; };

export function update({ game, id, I, B, P, body, m, cb }) {
  const c = B.cfg, t = B.time - B.since, M = B.mem, tb = P.target != null ? game.world.get(P.target, 'body') : null;
  const hurt = M.hurtAt != null && B.time - M.hurtAt < 0.1;
  const place = (away) => {                                  // somewhere else on its ground; away: the side the player isn't on
    const a = away ? Math.atan2(body.position.x - tb.position.x, body.position.z - tb.position.z) + (rand(B.nav) - 0.5) * 1.6 : rand(B.nav) * Math.PI * 2, r = c.leash * (0.4 + 0.6 * rand(B.nav));
    return new THREE.Vector3(B.home.x + Math.sin(a) * r, body.position.y, B.home.z + Math.cos(a) * r);
  };
  const go = (goal, o) => { const r = steer(game, id, goal, { maxDrop: c.step, ...o }); return r.arrived || r.mode === 'blocked' || r.mode === 'stuck'; };
  if (B.state !== 'calm') {
    if (P.sees > 0.05 || P.heard || hurt) M.sign = B.time;
    if (!tb || game.world.get(P.target, 'health')?.dead || B.time - (M.sign ?? B.time) > c.giveUp) { M.sign = null; return 'calm'; }
  }
  switch (B.state) {
    case 'calm':
      if (tb && (P.awareness >= c.notice || hurt || M.woken)) { M.woken = false; M.sign = B.time; wake(game, id, body.position, c.alarm); return 'move'; }
      M.woken = false; stop(I);
      return 'calm';
    case 'move':
    case 'flee': {
      if (M.from !== B.since) { M.from = B.since; M.rest = c.rest[0] + rand(B.nav) * (c.rest[1] - c.rest[0]); B.goal = place(B.state === 'flee'); }
      const there = !B.goal || go(B.goal, { sprint: B.state === 'flee' });
      if (there) { B.goal = null; stop(I); lookAt(I, body, tb.position.clone().setY(tb.position.y + 1)); }
      if (B.state === 'flee') { if (t > c.panic) return 'aim'; if (there && P.dist > c.near * 1.3) return 'move'; if (there && P.dist < c.near) return 'aim'; return 'flee'; }
      if (P.dist < c.near && B.time - (M.fled ?? -9) > 4) { M.fled = B.time; return 'flee'; }
      if (t > M.rest && P.sees > 0.05 && P.dist < c.range && aiming(game, id, P.target) < c.crowd) return 'aim';
      return 'move';
    }
    case 'aim': {
      if (M.from !== B.since) { M.from = B.since; M.at = null; M.shot = false; game.events.emit('npc.windup', { id, dur: c.windup }); }
      if (hurt || m.stagger) return 'move';
      stop(I);
      if (M.shot && !cb.draw) return 'move';
      if (t < c.windup - c.lock || !M.at) M.at = tb.position.clone().setY(tb.position.y + (tb.height ?? 1.8) * 0.62);
      lookAt(I, body, M.at);
      (I.aimOrigin ??= new THREE.Vector3()).copy(body.position).setY(body.position.y + 1.5); I.aimDir = M.at.clone().sub(I.aimOrigin).normalize();
      if (t < c.windup) I.held.add('fire'); else M.shot = true;                                                   // letting go shoots
      return t > c.windup + 1 ? 'move' : 'aim';
    }
  }
  return 'calm';
}
