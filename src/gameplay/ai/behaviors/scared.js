// Variant 1, the scared islander: never takes a fair fight. It scurries away from a player who can see it,
// hides where it can't be seen, and creeps back to strike only when it thinks it's unseen and the player's back
// is turned; then it runs again.
//
//   calm   --notices the player-------------------------------------------> wary
//   wary   (crouched, frozen, watching)  --seen / player close-----------> flee
//   flee   (sprint to cover the player can't see)  --there, unseen------> hide
//   hide   (crouched, watching)  --unseen a while, back turned, near----> stalk
//   stalk  (creeps up behind)  --seen / player turns----------------------> flee
//                              (not once it's within `commit` of a turned back: an attacker showing at
//                              the bottom of a third-person screen just before the hit is fair warning)
//                              --in reach-----------------------------------> strike
//   strike (one combo, then runs)  ----------------------------------------> flee
//   any    --hit---------------------------------------------------------------> flee
//
// "Seen" is perception.seen (on the player's screen, nothing in between); "looked at" adds perception.watched.
import * as THREE from 'three';
import { steer, stop, lookAt, rand } from '../steer.js';
import { findCover } from '../cover.js';
import { viewOf } from '../perception.js';

export const defaults = {
  notice: 0.35,           // awareness at which it notices the player (calm -> wary)
  forget: 0.12,           // awareness below which it calms down
  spotted: 0.25,          // watched (closeness to the player's screen centre) that counts as being looked at
  closeFlee: 6,           // m: seen this close always sends it running
  courage: 2.0,           // s unseen before it dares to creep up
  stalkRange: 22,         // m: only creeps up on a player this near
  commit: 3.5,            // m: this close behind a turned back it goes through with it, even if it pops on screen
  reach: 1.2,             // m: strikes from here (its fists / rock)
  combo: 2,               // strikes per attack before it runs
  safe: 28,               // m: this far and unseen, it stops running
  coverEvery: 1.0,        // s between cover searches while fleeing
  wander: 5,              // m around home while calm
};

export const initial = 'calm';

const threatOf = (game, P) => (P.target != null ? game.world.get(P.target, 'body') : null);
const seenNow = (P, c) => P.seen > 0 && (P.watched >= c.spotted || P.dist < c.closeFlee);

export function update(ctx) {
  const { game, id, I, B, P, body, cb } = ctx, c = B.cfg, t = B.time - B.since;
  const tb = threatOf(game, P);
  const hurt = B.mem.hurtAt != null && B.time - B.mem.hurtAt < 0.2;
  if (hurt && B.state !== 'flee') return 'flee';

  switch (B.state) {
    case 'calm': {
      if (P.awareness >= c.notice) return seenNow(P, c) ? 'flee' : 'wary';
      if (!B.goal || t > (B.mem.wanderFor ?? 0)) {
        const a = rand(B.nav) * Math.PI * 2, r = rand(B.nav) * c.wander;
        B.goal = new THREE.Vector3(B.home.x + Math.sin(a) * r, body.position.y, B.home.z + Math.cos(a) * r);
        B.mem.wanderFor = t + 4 + rand(B.nav) * 4;
      }
      steer(game, id, B.goal, { speed: 0.35 });
      return 'calm';
    }
    case 'wary': {
      stop(I); I.held.add('crouch');
      if (P.lastSeen) lookAt(I, body, P.lastSeen);
      if (seenNow(P, c) || (tb && P.dist < c.closeFlee * 0.7)) return 'flee';
      if (P.awareness < c.forget) { B.home = body.position.clone(); return 'calm'; }
      if (tb && P.unseenFor > c.courage && P.facingAway && P.dist < c.stalkRange) return 'stalk';
      return 'wary';
    }
    case 'flee': {
      if (!tb) return 'hide';
      const view = viewOf(game, P.target, P.watchCone, { camera: true });
      if (!B.goal || B.time - (B.mem.coverAt ?? -9) > c.coverEvery) {
        const spot = findCover(game, id, view, { mem: B.nav });
        B.goal = spot?.point ?? B.goal; B.mem.coverAt = B.time; B.mem.coverHidden = !!spot?.hidden;
      }
      const r = B.goal ? steer(game, id, B.goal, { sprint: true, arrive: 0.8 }) : { arrived: true };
      if (P.unseenFor > 0.6 && (r.arrived || P.dist > c.safe)) return 'hide';
      if (r.arrived) B.mem.coverAt = -9;                            // there but still seen: find somewhere else
      return 'flee';
    }
    case 'hide': {
      stop(I); I.held.add('crouch');
      if (P.lastSeen) lookAt(I, body, P.lastSeen);
      if (seenNow(P, c) || (tb && P.dist < c.closeFlee * 0.5)) return 'flee';
      if (tb && P.unseenFor > c.courage && P.facingAway && P.dist < c.stalkRange) return 'stalk';
      if (P.awareness < c.forget) { B.home = body.position.clone(); return 'calm'; }
      return 'hide';
    }
    case 'stalk': {
      if (!tb) return 'hide';
      const committed = P.dist < c.commit && P.facingAway;
      if (!committed && (seenNow(P, c) || (P.seen > 0 && !P.facingAway))) return 'flee';
      // come up behind it: a point just back from where it's looking
      const look = P.targetLook ?? new THREE.Vector3(0, 0, 1);
      const behind = tb.position.clone().addScaledVector(look.clone().normalize(), -0.8);
      if (P.dist <= c.reach + 0.3) return 'strike';
      steer(game, id, P.dist < 5 ? tb.position : behind, { speed: 1, sprint: P.dist < 5, arrive: 0.1 });
      return 'stalk';
    }
    case 'strike': {
      if (!tb) return 'flee';
      lookAt(I, body, tb.position.clone().setY(tb.position.y + tb.height * 0.6));
      if (P.dist > c.reach + 0.6) stop(I); else I.move.set(0, 0.2);
      B.mem.strikes ??= 0;
      if (!cb?.attack && B.mem.strikes < c.combo && (t < 0.05 || B.mem.lastStrikeEnd != null)) {
        I.pressed.add('fire'); B.mem.strikes++; B.mem.lastStrikeEnd = null;
      }
      if (cb?.attack) B.mem.swinging = true;
      else if (B.mem.swinging) { B.mem.swinging = false; B.mem.lastStrikeEnd = B.time; }
      if ((B.mem.strikes >= c.combo && !cb?.attack && B.mem.lastStrikeEnd != null) || t > 2.5) {
        B.mem.strikes = 0; B.mem.lastStrikeEnd = null; return 'flee';
      }
      return 'strike';
    }
  }
  return 'calm';
}
