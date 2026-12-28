// The fighter: comes for the player and means it. A general behaviour; the archetypes (content/characters.js `brain: {kind: 'fighter', ...}`) make
// a rushing pack or one big man of it by tuning.
//
//   calm     idles near home                    --notices the player, or is hit---> chase (and wakes those within `alarm` m)
//   chase    runs up to its place in the ring    --in the ring--------------------> circle
//   circle   keeps `ring` m off, goes round toward its own side of the player, eyes on them
//              --its turn (a free place among `crowd` attackers), `patience` s over-> attack
//   attack   the warning first: still and low for `windup` s (event npc.windup {id, dur}: the views show it), then a rush in and `combo` strikes
//              --done, or too late----------------------------------------------> recover
//   recover  stands open for `open` s (event npc.open {id, dur}); a blow then hurts more (content/characters.js toughness.open), then backs off to the ring
//   any      --the player is out of sight for `giveUp` s-------------------------> calm
//
// Only `crowd` of all fighters attack one player at a time, so a pack is a rhythm and not a wall. A heavy blow that isn't shrugged off
// (toughness, HitReactionSystem) breaks the warning.
import * as THREE from 'three';
import { steer, stop, move, lookAt, rand, dropAhead } from '../steer.js';

export const defaults = {
  notice: 0.3,                // awareness at which it comes
  alarm: 12,                  // m: others within this come too
  ring: 3.4, slack: 0.9,      // m it keeps from the player while it waits; and how far off that is still fine
  around: 0.55,               // stick, going round
  crowd: 2,                   // attackers at once, over everybody after the same player
  patience: [0.5, 1.8],       // s in the ring before it wants a turn
  windup: 0.5, rush: 1.6,     // s of warning; s it may take to reach the player afterwards
  reach: 1.15,                // m, body to body, from which it strikes
  combo: 1, sprint: true, guard: false,     // guard: holds its shield up between attacks (archetype `guard`)
  open: 0.7, back: 0.8,       // s it stands open after an attack; then s it backs off
  giveUp: 9,                  // s without a sign of the player
  wander: 3,
};
export const initial = 'calm';

// phases [{below (share of its health), open, ...tuning, toughness}]: from there on it fights by that tuning. It reels for `open` s first; event npc.phase {id, n}
function phase(game, id, B) {
  const H = game.world.get(id, 'health'), n = B.phase ?? 0, next = B.cfg.phases[n]; if (!next || !H || H.hp / H.max > next.below) return false;
  const { below, toughness, reel = 1.5, ...cfg } = next; B.phase = n + 1; B.cfg = { ...B.cfg, ...cfg }; B.mem.reel = reel;
  if (toughness) game.world.add(id, 'toughness', { ...game.world.get(id, 'toughness'), ...toughness });
  game.events.emit('npc.phase', { id, n: B.phase + 1 });
  return true;
}

const ATTACKING = new Set(['attack']);
const between = (B, [a, b]) => a + rand(B.nav) * (b - a);
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

// how many are at the player's throat, and which place in the ring is this one's (the n-th of all, evenly spread over the side they came from)
function crowdOf(game, id, target) {
  let busy = 0, n = 0, mine = 0;
  for (const [o, b, P] of game.world.query('brain', 'perception')) {
    if (b.kind !== 'fighter' || P.target !== target || !b.state || b.state === 'calm') continue;
    if (o === id) mine = n; else if (ATTACKING.has(b.state)) busy++;
    n++;
  }
  return { busy, n, mine };
}
export function wake(game, id, at, r) {
  for (const [o, b, body] of game.world.query('brain', 'body')) if (o !== id && b.kind !== 'scared' && b.state === 'calm' && body.position.distanceTo(at) < r) b.mem.woken = true;
}

export function update({ game, id, I, B, P, body, m, cb }) {
  if (B.cfg.phases && B.state !== 'calm' && phase(game, id, B)) { if (cb) cb.attack = null; if (B.state !== 'recover') return 'recover'; B.since = B.time; }
  const c = B.cfg, t = B.time - B.since, M = B.mem, tb = P.target != null ? game.world.get(P.target, 'body') : null;
  const hurt = M.hurtAt != null && B.time - M.hurtAt < 0.1;
  if (B.state !== 'calm') {
    if (P.sees > 0.05 || P.heard || hurt || P.dist < 4) M.sign = B.time;
    if (!tb || game.world.get(P.target, 'health')?.dead || B.time - (M.sign ?? B.time) > c.giveUp) { M.sign = null; B.home = body.position.clone(); return 'calm'; }
  }
  if (c.guard && (B.state === 'chase' || B.state === 'circle' || (B.state === 'recover' && t > (M.open ?? 0)))) I.held.add('block');      // behind its shield until it strikes
  const eyes = () => lookAt(I, body, tb.position.clone().setY(tb.position.y + (tb.height ?? 1.8) * 0.6));
  switch (B.state) {
    case 'calm': {
      if (tb && (P.awareness >= c.notice || hurt || M.woken)) { M.woken = false; M.sign = B.time; wake(game, id, body.position, c.alarm); return 'chase'; }
      M.woken = false; M.idleUntil ??= 1 + rand(B.nav) * 4;
      if (!B.goal && t > M.idleUntil) { const a = rand(B.nav) * Math.PI * 2, r = rand(B.nav) * c.wander; B.goal = new THREE.Vector3(B.home.x + Math.sin(a) * r, body.position.y, B.home.z + Math.cos(a) * r); }
      if (B.goal && steer(game, id, B.goal, { speed: 0.3 }).arrived) { B.goal = null; M.idleUntil = t + 3 + rand(B.nav) * 5; }
      return 'calm';
    }
    case 'chase': {
      if (P.dist < c.ring + c.slack) return 'circle';
      steer(game, id, tb.position, { sprint: c.sprint && P.dist > c.ring + 3, arrive: c.ring });
      return 'chase';
    }
    case 'circle': {
      if (P.dist > c.ring + c.slack * 3) return 'chase';
      if (M.waitFrom !== B.since) { M.waitFrom = B.since; M.wait = between(B, c.patience); }
      const { busy, n, mine } = crowdOf(game, id, P.target);
      if (t > M.wait && busy < c.crowd) return 'attack';
      // its own bearing: spread round the player, starting from where it is
      const from = Math.atan2(body.position.x - tb.position.x, body.position.z - tb.position.z), pf = game.world.get(P.target, 'mover')?.facing ?? 0;
      const want = n > 1 ? pf + ((mine + 0.5) / n - 0.5) * Math.PI * 1.7 : from + (id % 2 ? 0.5 : -0.5), off = wrap(want - from);
      const step = from + Math.sign(off) * Math.min(Math.abs(off), 0.5), far = c.ring;
      const gx = tb.position.x + Math.sin(step) * far, gz = tb.position.z + Math.cos(step) * far, d = Math.hypot(gx - body.position.x, gz - body.position.z);
      if (d > 0.25) steer(game, id, new THREE.Vector3(gx, body.position.y, gz), { speed: Math.min(1, c.around + Math.max(0, d - 1.5) * 0.4), face: Math.atan2(tb.position.x - body.position.x, tb.position.z - body.position.z), arrive: 0.2 }); else stop(I);
      eyesOnly(I, body, tb);
      return 'circle';
    }
    case 'attack': {
      if (M.from !== B.since) { M.from = B.since; M.strikes = 0; M.swing = false; M.go = null; game.events.emit('npc.windup', { id, dur: c.windup }); }
      if (m.stagger) { M.go = null; return 'recover'; }                              // knocked out of it
      if (t < c.windup) { eyes(); stop(I); I.held.add('crouch'); return 'attack'; }
      M.go ??= B.time;
      if (cb?.attack) { M.swing = true; eyes(); I.move.set(0, cb.attack.hit ? 0 : 0.35); if (M.strikes < c.combo && cb.attack.hit && !cb.attack.queued) { I.pressed.add('fire'); M.strikes++; } return 'attack'; }
      if (M.swing) return 'recover';
      if (B.time - M.go > c.rush) return 'recover';
      if (P.dist > c.reach) { steer(game, id, tb.position, { sprint: c.sprint, arrive: 0.1 }); return 'attack'; }
      eyes(); I.pressed.add('fire'); M.strikes = 1;
      return 'attack';
    }
    case 'recover': {
      if (M.openFrom !== B.since) { M.openFrom = B.since; M.open = M.reel ?? c.open; M.reel = null; B.openUntil = B.time + M.open; game.events.emit('npc.open', { id, dur: M.open }); }
      eyes();
      if (t < M.open) { stop(I); return 'recover'; }
      const back = Math.atan2(body.position.x - tb.position.x, body.position.z - tb.position.z);
      if (dropAhead(game, body, back, body.radius + 0.7, 1.5)) stop(I); else move(I, back, 0.7, I.aimYaw);                   // never backwards into the sea or off an edge
      return t > M.open + c.back || P.dist > c.ring ? 'circle' : 'recover';
    }
  }
  return 'calm';
}
function eyesOnly(I, body, tb) { I.aimPitch = THREE.MathUtils.radToDeg(Math.atan2(tb.position.y + 1 - (body.position.y + body.height * 0.9), Math.hypot(tb.position.x - body.position.x, tb.position.z - body.position.z))); }
