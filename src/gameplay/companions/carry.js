// Helping to carry (the stone itself: gameplay/carry.js, DragSystem). The places come from the stone: the far end is taken first, then the sides. Whoever has
// hold of it moves with it (mover.tow): no steps of their own, no collision with it. Where there is no room or no ground for them (a narrow gate, the edge
// of a stair) those at the side let go, come after it and take hold again behind it.
import * as THREE from 'three';
import { COMPANION } from '../tuning.js';
import { standAt, yawOf } from '../carry.js';
import { stop } from '../ai/steer.js';
import { footing, go } from './walk.js';

const _s = new THREE.Vector3(), _v = new THREE.Vector3(), flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const BLOCKED = { far: [1.2, 0.7], side: [0.45, 0.25] };              // so far (m) from their place for so long (s): they can't get through
const PATIENCE = 0.8;                                                  // s somebody at the side waits for the far end to be taken, before going there
const AGAIN = 1.1;                                                     // s before a place that had no room is tried again

export const wanted = (d) => d?.body && d.frame && d.body.mass > COMPANION.heavy && d.thing.corpse == null;      // the dead are the player's own affair

// who takes which place: C.goal = a slot of d.frame. Places are taken in their order by whoever is nearest
export function allot(d, list, time) {
  const L = d.frame.slots, taken = new Set();
  for (const [, , C] of list) { if (C.goal && !L.includes(C.goal)) { const i = C.goalN; C.goal = L[i] ?? null; if (C.slot) C.slot = C.goal; if (C.hands) C.hands = C.goal?.hands ?? null; } if (C.goal) taken.add(C.goal); }
  for (const [i, s] of L.entries()) {
    if (taken.has(s) || (s.until ?? 0) > time) continue;
    standAt(d.body, s, _s); let best = null, near = Infinity;
    for (const x of list) { const C = x[2]; if (C.goal && !(s.kind === 'far' && !C.slot)) continue; const l = flat(x[1].position, _s); if (l < near && l < 25) { near = l; best = C; } }
    if (!best) { if (s.kind !== 'far') return; const x = list.find(([, , C]) => C.slot); if (!x) return; letGo(x[0], x[1], x[2]); best = x[2]; }        // the far end matters most
    best.goal = s; best.goalN = i; taken.add(s);
  }
}

// over: {b, slot}: they have just let go of it and step back from it
export function letGo(id, body, C) {
  if (C.slot) { C.helping?.holders?.delete(id); C.over = { b: C.body, slot: C.slot, t: 0 }; }
  C.goal = C.slot = C.helping = null;
}
export function carry(game, id, C, body, I, m, S) {
  const { d } = S, b = d.body, s = C.goal, p = body.position;
  if (!s) { after(game, id, C, body, I, S); return; }
  standAt(b, s, _s); const left = flat(_s, p), ground = footing(game, _s.x, _s.z, p.y, 0.8, 0.9);
  if (!C.slot) {
    if (!ground && left < 2) { s.until = C.time + AGAIN; C.goal = null; return; }
    const farHeld = s.kind === 'far' || S.list.some(([, , o]) => o.slot?.kind === 'far');
    if (left < 0.32 && farHeld) { Object.assign(C, { slot: s, helping: b, body: b, hands: s.hands, off: 0, over: null }); b.holders.add(id); body.carry = b; game.events.emit('companion.help', { id }); }
    else {
      if (left < 0.3) {                                                                             // in place, waiting for the one at the end
        stop(I); I.aimYaw = _s.facing; m.load = 1; C.idle = (C.idle ?? 0) + 1 / 60;
        const x = C.idle > PATIENCE && S.list.find(([, , o]) => o.goal?.kind === 'far' && !o.slot);
        if (x && flat(x[1].position, standAt(b, x[2].goal, _s)) > 1.5) { const o = x[2]; [C.goal, C.goalN, o.goal, o.goalN] = [o.goal, o.goalN, C.goal, C.goalN]; C.idle = o.idle = 0; }      // who is still far off: change places
        return;
      }
      C.idle = 0;
      const to = round(b, d.frame, p, _s), close = flat(p, b.position) < d.frame.ha + 3, v = Math.hypot(b.velocity.x, b.velocity.z);
      go(game, id, C, to, Math.min(6.5, Math.max(1.6, v + left * 1.8)), { direct: close, arrive: 0.1, face: left < 0.9 ? _s.facing : null });
      return;
    }
  }
  // hands on it
  const [far, late] = BLOCKED[s.kind];
  C.off = left > far || !ground ? C.off + 1 / 60 : 0;
  if (C.off > late) { s.until = C.time + AGAIN; letGo(id, body, C); return; }
  b.velocityAt(_v.copy(s.foot).applyQuaternion(b.quaternion).add(b.position).clone(), _v);
  const k = 9; let x = _v.x + (_s.x - p.x) * k, z = _v.z + (_s.z - p.z) * k; const l = Math.hypot(x, z), most = 5.5; if (l > most) { x *= most / l; z *= most / l; }
  if (l < 0.06) x = z = 0;
  m.tow = { x, z }; m.load = 1; m.faceYaw = _s.facing; I.aimYaw = _s.facing; stop(I);
}
// round the stone and the one who leads, not through them: the corner to pass first, if the straight way is barred
const _to = new THREE.Vector3();
function round(b, F, p, to) {
  const yaw = yawOf(b, F); if (yaw == null) return _to.copy(to);
  const ax = Math.sin(yaw), az = Math.cos(yaw), lx = az, lz = -ax, c = b.position, L = (q) => [(q.x - c.x) * ax + (q.z - c.z) * az, (q.x - c.x) * lx + (q.z - c.z) * lz];
  const lo = [-F.ha - 0.95, -F.hl - 0.3], hi = [F.ha + 0.3, F.hl + 0.3], A = L(p), B = L(to);
  const hits = (u, v) => { let t0 = 0, t1 = 1; for (let k = 0; k < 2; k++) { const e = v[k] - u[k]; if (Math.abs(e) < 1e-6) { if (u[k] <= lo[k] || u[k] >= hi[k]) return false; continue; } let a = (lo[k] - u[k]) / e, z = (hi[k] - u[k]) / e; if (a > z) [a, z] = [z, a]; t0 = Math.max(t0, a); t1 = Math.min(t1, z); } return t1 - t0 > 0.02; };
  if (!hits(A, B)) return _to.copy(to);
  const len = (u, v) => Math.hypot(u[0] - v[0], u[1] - v[1]), m = 0.22, C = [[lo[0] - m, lo[1] - m], [lo[0] - m, hi[1] + m], [hi[0] + m, lo[1] - m], [hi[0] + m, hi[1] + m]];
  let best = null, cost = Infinity;
  for (const q of C) { const inside = A[0] > lo[0] && A[0] < hi[0] && A[1] > lo[1] && A[1] < hi[1]; if (!inside && hits(A, q)) continue; if (len(A, q) < 0.15) continue; const rest = hits(q, B) ? Math.min(...C.filter((r) => r !== q && !hits(q, r)).map((r) => len(q, r) + len(r, B))) : len(q, B), x = len(A, q) + rest; if (x < cost) { cost = x; best = q; } }
  return best ? _to.set(c.x + ax * best[0] + lx * best[1], p.y, c.z + az * best[0] + lz * best[1]) : _to.copy(to);
}
// no place for them: behind whatever moves, out of its way
function after(game, id, C, body, I, S) {
  const { d, pb } = S, b = d.body, yaw = yawOf(b, d.frame) ?? 0, v = pb.velocity.x * Math.sin(yaw) + pb.velocity.z * Math.cos(yaw), n = C.n % 4, side = (n % 2 ? 1 : -1) * 0.55;

  const fwd = game.time - (S.sys.pushed ?? -9) < 1; if (v > 0.25) S.sys.pushed = game.time;
  const out = fwd ? -(d.frame.ha + 2.4 + n * 0.4) : d.frame.ha + 1.9 + n * 0.4, x = b.position.x + Math.sin(yaw) * out + Math.cos(yaw) * side, z = b.position.z + Math.cos(yaw) * out - Math.sin(yaw) * side;
  _s.set(x, b.position.y, z); const l = flat(_s, body.position), g = footing(game, x, z, body.position.y, 1.2, 1.6);
  if (l < 0.6 || !g) { stop(I); I.aimYaw = Math.atan2(b.position.x - body.position.x, b.position.z - body.position.z); return; }
  _to.copy(round(b, d.frame, body.position, g)); go(game, id, C, _to, Math.min(5.5, Math.max(1.3, Math.hypot(b.velocity.x, b.velocity.z) + (l - 0.6) * 1.6)), { direct: flat(body.position, b.position) < d.frame.ha + 3, arrive: 0.2 });
}
// after letting go: hands stay on it until it is down, then a step or two back. true while it lasts
export function stepBack(game, id, C, body, I, m, h) {
  const O = C.over; O.t += h; m.faceYaw = null;
  if (O.b.carried && O.t < 1.4 && !O.b.data?.seated) { stop(I); m.load = 1; return true; }
  C.hands = null; O.off = (O.off ?? 0) + h;
  if (O.off > 0.75) { C.over = null; return false; }
  _v.copy(O.slot.out).applyQuaternion(O.b.quaternion).setY(0); if (_v.lengthSq() < 0.01) _v.subVectors(body.position, O.b.position).setY(0);
  const a = Math.atan2(_v.x, _v.z), p = body.position;
  if (footing(game, p.x + Math.sin(a) * 0.7, p.z + Math.cos(a) * 0.7, p.y, 0.6, 0.6)) go(game, id, C, { x: p.x + _v.x, z: p.z + _v.z }, 1.5, { direct: true, face: a + Math.PI }); else stop(I);
  return true;
}
