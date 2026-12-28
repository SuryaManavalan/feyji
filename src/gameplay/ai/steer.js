// Steering: drive an Intent toward a world point the way a player would, so NPCs move with the player's whole
// moveset (run / sprint / crouch from the stance ability, mantles and vaults from the mantle ability).
//   - heading: the aim yaw (optionally facing something else while moving: opts.face)
//   - a wall ahead with a standable top in climbing range: keep going and press jump once it's in reach (the
//     mantle ability does the climb, exactly as for the player)
//   - a wall it can't climb, a long drop or water ahead: go round it (the first clear heading off the direct one,
//     preferring the side it already chose)
//   - stuck (wants to move, barely moves): jump, then a short detour to the side
// Memory lives in brain.nav. Nothing here moves the body: it only writes intent.move / aimYaw / held / pressed.
import * as THREE from 'three';
import { findLedge } from '../abilities/mantle.js';

const _o = new THREE.Vector3(), _dir = new THREE.Vector3();
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const DETOURS = [35, 70, 105, 140];                   // degrees off the direct heading, tried in order (both sides)

// nearest wall (not floor / ramp) along a heading within `ahead` m of the capsule, at shin and chest height
export function wallAhead(physics, body, yaw, ahead) {
  _dir.set(Math.sin(yaw), 0, Math.cos(yaw));
  let best = null;
  for (const y of [body.stepHeight + 0.08, body.height * 0.7]) {
    const hit = physics.raycast(_o.copy(body.position).setY(body.position.y + y), _dir, body.radius + ahead);
    if (hit && Math.abs(hit.normal.y) < 0.6 && (!best || hit.distance < best.distance)) best = { distance: hit.distance, normal: hit.normal.clone(), point: hit.point.clone() };
  }
  return best;
}

// no ground within maxDrop just past `d` m along the heading (a cliff, a deep pit), or the ground there is under
// water (the level's 'water' service: {level, wade (m it may wade in, default 0.3)})
export function dropAhead(game, body, yaw, d, maxDrop) {
  const p = body.position, g = game.service('physics').raycastDown(p.x + Math.sin(yaw) * d, p.y + 0.6, p.z + Math.cos(yaw) * d, maxDrop + 0.6);
  return !g || wet(game, g.point.y);
}

// ground at height y is too deep in the level's water to go there
export function wet(game, y) {
  const w = game.services.water;
  return !!w && y < w.level - (w.wade ?? 0.3);
}

// can it go this way? -> 'clear' | 'hop' (too high to step, too low to mantle: jump it) | 'climb' (a wall it
// can mantle onto) | 'blocked'
function passable(game, body, yaw, M, opts) {
  const physics = game.service('physics');
  if (dropAhead(game, body, yaw, body.radius + 0.6, opts.maxDrop)) return 'blocked';
  const wall = wallAhead(physics, body, yaw, opts.ahead);
  if (!wall) return 'clear';
  const ledge = findLedge(physics, body, _dir.set(Math.sin(yaw), 0, Math.cos(yaw)), { ...M, reach: opts.ahead });
  if (ledge?.to) return 'climb';
  const top = physics.raycastDown(wall.point.x - wall.normal.x * 0.15, body.position.y + M.min + 0.1, wall.point.z - wall.normal.z * 0.15, M.min + 0.1);
  return top && top.normal.y > 0.7 && top.point.y - body.position.y < M.min ? 'hop' : 'blocked';
}

// opts: { speed (0..1 stick), sprint, crouch, face (yaw to look at while moving), arrive (m), ahead (m), maxDrop (m), brain ({nav, time}: someone without a brain) }
// -> { arrived, dist, mode: 'clear' | 'climb' | 'detour' | 'stuck' }
export function steer(game, id, goal, opts = {}) {
  const W = game.world, I = W.get(id, 'intent'), body = W.get(id, 'body'), m = W.get(id, 'mover'), B = opts.brain ?? W.get(id, 'brain'), nav = B.nav;
  const o = { speed: 1, arrive: 0.5, ahead: 1.1, maxDrop: 3.5, ...opts };
  const now = B.time, M = m.tuning.mantle;
  const dx = goal.x - body.position.x, dz = goal.z - body.position.z, dist = Math.hypot(dx, dz);
  if (dist < o.arrive) { stop(I); nav.stuck = 0; return { arrived: true, dist, mode: 'clear' }; }

  // stuck: sampled every half second while it means to move
  if (now - (nav.checkAt ?? -1) >= 0.5) {
    const moved = nav.last ? Math.hypot(body.position.x - nav.last.x, body.position.z - nav.last.z) : 1;
    nav.stuck = moved < 0.2 && !m.mantling ? (nav.stuck ?? 0) + 0.5 : 0;
    nav.last = (nav.last ?? new THREE.Vector3()).copy(body.position); nav.checkAt = now;
  }
  const direct = Math.atan2(dx, dz);
  let yaw = direct, mode = 'clear';
  if (nav.detour && now < nav.detour.until) { yaw = nav.detour.yaw; mode = 'detour'; }
  if (!m.mantling) {
    const way = passable(game, body, yaw, M, o);
    if (way === 'climb' || way === 'hop') {
      mode = way;
      // in the mantle's reach: jump into it (the ability climbs when jumping toward a ledge)
      const reach = body.radius + M.reach + Math.hypot(body.velocity.x, body.velocity.z) * M.reachPerSpeed;
      const wall = wallAhead(game.service('physics'), body, yaw, o.ahead);
      if (wall && wall.distance <= reach && body.grounded) I.pressed.add('jump');
    } else if (way === 'blocked') {
      const side = nav.side ?? (rand(nav) < 0.5 ? 1 : -1);
      let found = null;
      for (const deg of DETOURS) for (const s of [side, -side]) {
        if (found != null) break;
        const y = wrap(direct + s * THREE.MathUtils.degToRad(deg));
        if (passable(game, body, y, M, o) !== 'blocked') { found = y; nav.side = s; }
      }
      if (found != null) { yaw = found; nav.detour = { yaw, until: now + 0.6 }; mode = 'detour'; }
      else { yaw = wrap(direct + Math.PI); mode = 'blocked'; }       // boxed in: back out
    } else if (mode === 'clear') nav.side = null;
    // a hop or climb that doesn't take: stuck handling below turns it into a detour
    if (nav.stuck >= 1) {
      mode = 'stuck';
      if (body.grounded) I.pressed.add('jump');
      if (nav.stuck >= 1.5) {
        const s = nav.side ?? 1;
        nav.detour = { yaw: wrap(direct + s * THREE.MathUtils.degToRad(100 + rand(nav) * 50)), until: now + 0.9 };
        nav.side = -s; nav.stuck = 0;
      }
    }
  }
  move(I, yaw, o.speed, o.face);
  I.held.delete('sprint'); I.held.delete('crouch');
  if (o.sprint) I.held.add('sprint');
  if (o.crouch) I.held.add('crouch');
  return { arrived: false, dist, mode };
}

// travel along `heading` at stick magnitude `speed`, looking along `face` (default: the heading)
export function move(I, heading, speed = 1, face = null) {
  const f = face ?? heading, d = wrap(heading - f);
  I.aimYaw = f;
  I.move.set(-Math.sin(d) * speed, Math.cos(d) * speed);
}

export function stop(I) { I.move.set(0, 0); }

// repeatable randomness per brain (tests, replays): mulberry32 over a seed kept in the given memory object
export function rand(mem) {
  let t = (mem.seed = ((mem.seed ?? 0x9e3779b9) + 0x6d2b79f5) | 0);
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

// look at a point (yaw, and pitch toward it from the eyes)
export function lookAt(I, body, p) {
  const dx = p.x - body.position.x, dz = p.z - body.position.z;
  I.aimYaw = Math.atan2(dx, dz);
  I.aimPitch = THREE.MathUtils.radToDeg(Math.atan2(p.y - (body.position.y + body.height * 0.9), Math.hypot(dx, dz)));
}
