// Coming along: everybody has a place of their own along the way the player came, some steps back and off to a side (COMPANION.places), and is not strict
// about it: they set off late, stop early, and look about. They make way for a player who walks up to them or swings something.
import * as THREE from 'three';
import { COMPANION as T } from '../tuning.js';
import { rand } from '../ai/steer.js';
import { clear, footing, go } from './walk.js';

const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

// a place on the trail that can be stood on: to its side, nearer to it, on the other side, or on the trail itself
function placeOf(game, trail, pb, yaw, { back, side }) {
  const at = trail.at(pb.position, back, yaw);
  for (const s of [side, side * 0.5, -side, 0]) {
    const x = at.p.x + at.z * s, z = at.p.z - at.x * s, g = footing(game, x, z, at.p.y);
    if (g && Math.abs(g.y - at.p.y) < 1 && (!s || clear(game, at.p, g))) return g.clone();
  }
  return (at.beyond ?? pb.position).clone();
}
// on the way there: straight, or by the newest point of the trail that can be reached straight
function routeOf(game, trail, p, spot) {
  if (clear(game, p, spot)) return spot;
  const L = trail.points; for (let i = L.length - 1; i >= 0; i -= 2) if (flat(L[i], p) > 0.8 && clear(game, p, L[i])) return L[i].clone();
  return spot;
}

export function follow(game, id, C, body, I, S) {
  const { pb, pm, pc, trail, all } = S, p = body.position, d = flat(pb.position, p), place = T.places[C.n % T.places.length], now = C.time;
  if (now >= (C.lookAt ?? 0)) { C.lookAt = now + 0.3 + rand(C.nav) * 0.1; C.spot = placeOf(game, trail, pb, pm.facing, place); C.via = null; }
  // in the way: somebody walking or swinging toward them
  const v = pb.velocity, sp = Math.hypot(v.x, v.z), dx = p.x - pb.position.x, dz = p.z - pb.position.z, swing = !!pc?.attack || !!pc?.draw, ux = swing || sp < 1 ? Math.sin(pm.facing) : v.x / sp, uz = swing || sp < 1 ? Math.cos(pm.facing) : v.z / sp;
  const ahead = dx * ux + dz * uz, across = dx * uz - dz * ux, reach = swing ? 3.6 : T.way + sp * 0.12, wide = swing ? 2.2 : 0.8;
  if ((swing || sp > 1) && ahead > -0.3 && ahead < reach && Math.abs(across) < wide) C.dodge = { until: now + 0.5, s: Math.abs(across) > 0.1 ? Math.sign(across) : C.n % 2 ? 1 : -1, x: uz, z: -ux };
  if (C.dodge && now < C.dodge.until) {
    for (const s of [C.dodge.s, -C.dodge.s]) { const g = footing(game, p.x + C.dodge.x * s * 1.2, p.z + C.dodge.z * s * 1.2, p.y, 0.7, 0.8); if (g && clear(game, p, g)) { go(game, id, C, g.clone(), 2.6, { direct: true, face: Math.atan2(-dx, -dz) }); C.going = false; return; } }
  }
  // room between two of them
  for (const [o, b] of all) {
    const l = flat(b.position, p); if (o === id || l > T.room * 0.75 || (o > id && l > 0.4)) continue;
    const a = l > 0.02 ? Math.atan2(p.x - b.position.x, p.z - b.position.z) : id, g = footing(game, p.x + Math.sin(a) * 0.6, p.z + Math.cos(a) * 0.6, p.y, 0.7, 0.8);
    if (g) { go(game, id, C, g.clone(), 1.3, { direct: true, face: C.going ? null : I.aimYaw }); return; }
  }
  const far = flat(C.spot, p);
  C.going = C.going ? far > 0.6 : far > T.slack + C.n * 0.35;
  if (!C.going) { C.speed = null; idle(C, p, pb, I); return; }
  if (!C.via || flat(C.via, p) < 0.6 || now > C.viaAt) { C.via = routeOf(game, trail, p, C.spot); C.viaAt = now + 0.45; }
  const speed = far > T.sprint ? 6.5 : Math.min(5.5, Math.max(1.3, sp * 0.95) + Math.max(0, far - T.slack) * 1.4);
  go(game, id, C, C.via, speed, { arrive: 0.25 });
}
// standing about: mostly toward the player, now and then somewhere else
function idle(C, p, pb, I) {
  if (C.time > (C.turnAt ?? 0)) { C.turnAt = C.time + 3 + rand(C.nav) * 5; C.look = rand(C.nav) < 0.6 ? 0 : (rand(C.nav) - 0.5) * 3.4; }
  I.aimYaw = wrap(Math.atan2(pb.position.x - p.x, pb.position.z - p.z) + (C.look ?? 0));
}
// lost: turns up on the trail behind the player, out of their sight if it is long enough
export function catchUp(game, C, body, S) {
  const { pb, pm, trail } = S; let best = null;
  for (let back = 7 + C.n; back < 20 && !best?.hid; back += 1.5) {
    const a = trail.at(pb.position, back, pm.facing); if (a.beyond && best) break;
    const g = footing(game, a.p.x, a.p.z, a.p.y, 1.5, 2); if (!g) continue;
    best = { p: g.clone(), hid: Math.abs(wrap(Math.atan2(g.x - pb.position.x, g.z - pb.position.z) - pm.facing)) > 1.7 };
  }
  const p = best?.p ?? trail.points.at(-1)?.clone() ?? pb.position.clone();
  body.position.copy(p); body.position.y += 0.05; body.prev.copy(body.position); body.velocity.set(0, 0, 0); body.kinematic = false; C.nav = { seed: C.nav.seed }; C.spot = C.via = C.dodge = null; C.lookAt = 0; C.away = 0;
}
