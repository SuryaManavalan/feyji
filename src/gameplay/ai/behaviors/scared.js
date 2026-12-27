// Variant 1, the scared islander: never takes a fair fight, and doesn't run about in the open either. It hides
// (crouched in a bush, behind a rock), scurries from one hiding place to the next when it's spotted, creeps up
// cover to cover while the player isn't looking, and goes in for the attack only from behind; then it scurries
// off to hide again.
//
//   calm    idles and potters near home; a glimpse or a sound stops it to look  --notices the player--> wary
//   wary    freezes, crouched, watching  --spotted / exposed & player coming---------> scurry
//                                        --already well hidden-----------------------> hide
//   scurry  while chased (or watched from close by): runs (escape points away from the player, re-picked before it gets
//           there, so it never stops to duck); once no one has chased or watched it for `settle` s: a dash to
//           the best hiding spot (bush, far side of a rock)  --there---> hide
//   hide    crouched, still, peeking at the player
//             --spotted clearly / found out (its spot no longer hides it) / too close-> scurry
//             --unseen a while and the player's back is turned (bolder each second)--> stalk
//             --the player passes close with its back turned------------------------> attack
//   stalk   cover to cover toward the player, pausing in each   --spotted-----------> scurry
//             --close behind a turned back---------------------------------------------> attack
//   attack  rushes the player's back, one combo   ------------------------------------> scurry
//   any     --hit-------------------------------------------------------------------------> scurry
//
// It never knows the player's screen. It judges from what it can see itself: perception.thinksSeen (the player's
// gaze toward it x how exposed it is, lagging and sometimes wrong), .exposure (how visible it would be if the
// player looked its way: solid cover blocks, foliage dims), .facingAway (the player's back, when last seen).
import * as THREE from 'three';
import { steer, stop, lookAt, rand } from '../steer.js';
import { findCover } from '../cover.js';
import { viewOf } from '../perception.js';

export const defaults = {
  notice: 0.35,           // awareness at which it notices the player (calm -> wary)
  forget: 0.1,            // awareness below which it calms down
  spotted: 0.4,           // perception.thinksSeen at which it believes it's been spotted
  unnoticed: 0.2,         // ... and below which it believes it isn't being looked at
  closeFlee: 3.5,         // m: the player this close and not turned away: it bolts
  exposed: 0.55,          // its spot's exposure above this means it's no longer hidden
  courage: 2.5,           // s unseen before it may start creeping up
  boldness: 0.25,         // per second after that: chance it starts the stalk
  stalkRange: 24,         // m: only creeps up on a player this near
  rush: 6,                // m behind a turned back: it goes in for the attack
  commit: 3.5,            // m: this close in the attack it goes through with it even if it shows on screen
  reach: 1.2,             // m: strikes from here
  combo: 2,               // strikes per attack
  pause: [0.6, 1.6],      // s it waits in each cover while stalking
  scurryMax: 4,           // s: a dash that hasn't arrived by then looks for somewhere nearer
  chase: 14,              // m: the player closing in from this near (heard or seen) is chasing it
  closing: 0.8,           // m/s toward it that counts as closing in
  settle: 1.5,            // s with no one chasing or watching before a running NPC looks for somewhere to hide
  wander: 4,              // m around home while calm
  calmDown: 0.04,         // fear lost per second (spotted or hit = 1): it only calms down once fear is low too
};

export const initial = 'calm';

const threatOf = (game, P) => (P.target != null ? game.world.get(P.target, 'body') : null);
// it believes it's been spotted (perception.thinksSeen: read off the player's gaze, never the player's screen),
// or the player is right there facing it
const spotted = (P, c) => P.thinksSeen >= c.spotted || (P.dist < c.closeFlee && !P.facingAway && P.sees > 0.3);
const between = (B, [a, b]) => a + rand(B.nav) * (b - a);
// the player is after it: near, perceived (heard or seen), and closing in
function chased(game, P, c, body) {
  if (P.target == null || P.dist > c.chase || !(P.heard || P.sees > 0.2)) return false;
  const tb = game.world.get(P.target, 'body'), dx = body.position.x - tb.position.x, dz = body.position.z - tb.position.z, d = Math.hypot(dx, dz) || 1;
  return (tb.velocity.x * dx + tb.velocity.z * dz) / d > c.closing;
}

// find a hiding spot (away) or the next cover in (toward) and remember it
function pick(game, id, B, P, mode) {
  const view = viewOf(game, P.target, P.watchCone, { camera: true });
  const spot = findCover(game, id, view, { mode, mem: B.nav, exclude: B.mem.spot });
  B.goal = spot?.point ?? null; B.mem.spot = spot?.point ?? null; B.mem.spotKind = spot?.kind ?? null;
  return spot;
}

export function update(ctx) {
  const { game, id, I, B, P, body, cb } = ctx, c = B.cfg, t = B.time - B.since;
  const tb = threatOf(game, P);
  const hurt = B.mem.hurtAt != null && B.time - B.mem.hurtAt < 0.2;
  if (hurt && B.state !== 'scurry' && tb) return 'scurry';
  const watch = () => { if (P.lastSeen) lookAt(I, body, P.lastSeen.clone().setY(P.lastSeen.y + 1.2)); };
  // fear: a scare (spotted, hit) fills it, it ebbs slowly; calm needs both fear and awareness low
  B.mem.fear = Math.max(0, (B.mem.fear ?? 0) - c.calmDown * ctx.h);
  if (hurt || spotted(P, c)) B.mem.fear = 1;
  const settled = P.awareness < c.forget && B.mem.fear < 0.2;

  switch (B.state) {
    case 'calm': {
      if (P.awareness >= c.notice) return spotted(P, c) ? 'scurry' : 'wary';
      // a glimpse or a sound: stop and look that way ("hm?")
      if ((P.sees > 0 || P.heard) && P.awareness > 0.05) { stop(I); watch(); B.goal = null; B.mem.idleUntil = t + 2; return 'calm'; }
      // potter about: stand a while, a short walk, stand again
      B.mem.idleUntil ??= 1 + rand(B.nav) * 3;
      if (!B.goal && t > B.mem.idleUntil) {
        const a = rand(B.nav) * Math.PI * 2, r = rand(B.nav) * c.wander;
        B.goal = new THREE.Vector3(B.home.x + Math.sin(a) * r, body.position.y, B.home.z + Math.cos(a) * r);
      }
      if (B.goal && steer(game, id, B.goal, { speed: 0.3 }).arrived) { B.goal = null; B.mem.idleUntil = t + 3 + rand(B.nav) * 5; }
      return 'calm';
    }
    case 'wary': {
      stop(I); I.held.add('crouch'); watch();
      if (!tb) return settled ? 'calm' : 'wary';
      if (spotted(P, c)) return 'scurry';
      if (P.exposure < c.exposed * 0.7) return 'hide';                       // already somewhere it can't be seen
      if (P.awareness > 0.6 && P.dist < c.stalkRange) return 'scurry';        // standing in the open: get under cover
      if (settled) { B.home = body.position.clone(); return 'calm'; }
      return 'wary';
    }
    case 'scurry': {
      if (!tb) return 'hide';
      if (B.mem.enteredAt !== B.since) { B.mem.enteredAt = B.since; B.mem.focusAt = -99; B.mem.mode = null; }
      // the player is on its tail: chasing it, or watching it from close by (spotted from afar, it just dashes to cover)
      const near = P.dist < c.closeFlee * 2 && (P.sees > 0.2 ? P.thinksSeen >= c.unnoticed : B.time - (B.mem.hurtAt ?? -99) < c.settle);
      // already on the run, footsteps behind it are enough: it can't look back to check
      if (chased(game, P, c, body) || near || (B.mem.mode === 'run' && P.heard)) B.mem.focusAt = B.time;
      if (B.time - B.mem.focusAt < c.settle) {
        // on the run: keep going, a fresh escape point before it reaches the last one
        if (B.mem.mode !== 'run' || !B.goal || body.position.distanceTo(B.goal) < 2.5 || t - (B.mem.pickedAt ?? 0) > c.scurryMax) {
          B.mem.mode = 'run'; B.mem.pickedAt = t;
          if (!pick(game, id, B, P, 'flee')) B.goal = body.position.clone().add(new THREE.Vector3(body.position.x - tb.position.x, 0, body.position.z - tb.position.z).setLength(8));
        }
        steer(game, id, B.goal, { sprint: true, arrive: 0.3 });
        return 'scurry';
      }
      // no one on its tail: off to the best hiding spot
      if (B.mem.mode !== 'hide') { B.mem.mode = 'hide'; B.mem.hideFrom = t; B.goal = null; B.mem.retried = false; }
      const ht = t - B.mem.hideFrom;
      if (!B.goal || (ht > c.scurryMax && !B.mem.retried)) { B.mem.retried = !!B.goal; if (!pick(game, id, B, P, 'away')) return 'hide'; }
      const r = steer(game, id, B.goal, { sprint: true, arrive: 0.5 });
      // there, or out of sight in a good spot on the way: hide
      if (r.arrived || (P.safeFor > 1 && P.exposure < c.exposed * 0.6 && ht > 0.8)) { B.mem.retried = false; return 'hide'; }
      return 'scurry';
    }
    case 'hide': {
      stop(I); I.held.add('crouch'); watch();
      if (!tb) return settled ? 'calm' : 'hide';
      if (spotted(P, c) && t > 0.3) return 'scurry';
      // found out: its spot no longer hides it and the player is looking about its way (no cover anywhere: stay put)
      if (P.exposure > c.exposed && P.thinksSeen > c.unnoticed && t > 1.5) return 'scurry';
      // the player walks by with its back turned: ambush
      if (P.facingAway && P.thinksSeen < c.unnoticed && P.dist < c.rush * 0.6) return 'attack';
      if (P.safeFor > c.courage && P.facingAway && P.dist < c.stalkRange && rand(B.nav) < c.boldness * ctx.h) return 'stalk';
      if (settled) { B.home = body.position.clone(); return 'calm'; }
      return 'hide';
    }
    case 'stalk': {
      if (!tb) return 'hide';
      if (spotted(P, c)) return 'scurry';
      if (P.facingAway && P.dist < c.rush && P.thinksSeen < c.unnoticed) return 'attack';
      // in a cover: wait a moment, peeking, then on to the next one in
      if (B.mem.pauseUntil != null && B.time < B.mem.pauseUntil) { stop(I); I.held.add('crouch'); watch(); return 'stalk'; }
      if (!B.goal) {
        const spot = pick(game, id, B, P, 'toward');
        if (!spot) B.goal = tb.position.clone();                             // no cover on the way in: creep straight
      }
      const crouch = P.dist < 12 || !P.facingAway;
      const r = steer(game, id, B.goal, { speed: crouch ? 1 : 0.7, crouch, arrive: 0.5 });
      if (r.arrived) { B.goal = null; B.mem.pauseUntil = B.time + between(B, c.pause); }
      return 'stalk';
    }
    case 'attack': {
      if (!tb) return 'scurry';
      const committed = P.dist < c.commit && P.facingAway;
      if (!committed && spotted(P, c) && !B.mem.swung) return 'scurry';
      B.mem.strikes ??= 0;
      if (P.dist > c.reach + 0.2 && !cb?.attack) {
        steer(game, id, tb.position, { sprint: P.dist > 2.5, arrive: 0.1 });
      } else {
        lookAt(I, body, tb.position.clone().setY(tb.position.y + tb.height * 0.6));
        I.move.set(0, 0.2);
        if (!cb?.attack && B.mem.strikes < c.combo && !B.mem.waitEnd) { I.pressed.add('fire'); B.mem.strikes++; B.mem.waitEnd = true; B.mem.swung = true; }
      }
      if (cb?.attack) B.mem.inSwing = true;
      else if (B.mem.inSwing) { B.mem.inSwing = false; B.mem.waitEnd = false; }
      const done = B.mem.strikes >= c.combo && !cb?.attack && !B.mem.inSwing;
      if (done || t > 4) { B.mem.strikes = 0; B.mem.waitEnd = false; B.mem.swung = false; B.goal = null; return 'scurry'; }
      return 'attack';
    }
  }
  return 'calm';
}
