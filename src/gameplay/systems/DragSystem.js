// Dragging loose things with empty hands: press and hold `fire` on one to take hold of it, let go to drop it; a quick
// tap is still a punch. What can be dragged: scenery marked `loose` (content/destructibles.js) and anything that is
// already a rigid body (rubble, logs), up to `carry` kg per person holding it.
// The thing stays a rigid body: its grip point is pulled toward a point in front of the holder, the rest trails on the
// ground, bumps into things and climbs steps. Heavier = slower (mover.load scales the speed; no sprint, jump or slide).
// With somebody at the other end (CompanionSystem) the thing is carried instead: gameplay/carry.js, numbers in tuning.js CARRY.
// Component `dragging`: {focus: {thing, mass, heavy, needsHands} | null (what a hold would take), pend, thing, body, grip, lag, hands: [left, right] (body space, null: round the grip),
//   frame: how it lies, with the places for helpers (carry.js), lift: the state of a carry (carry.js) | null, waits: how many more people it takes to get it off the ground}
// Events: drag.start {id, thing}, drag.end {id, thing, reason: 'release' | 'slipped' | 'interrupted' | 'lost'}
// Runs in sim, before CombatSystem (it decides whether a press is a punch).
import * as THREE from 'three';
import { CARRY } from '../tuning.js';
import { carryStep, frameOf, lift, lowerStep, pace } from '../carry.js';

export const DRAG = { hold: 0.17, reach: 2.3, near: 1.3, carry: CARRY.person, slip: 1.9 };
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const _o = V(), _d = V(), _n = V(), _g = V(), _t = V(), _v = V();

export class DragSystem {
  phase = 'sim';
  init(game) { game.events.on('despawn', ({ id }) => { const d = game.world.get(id, 'dragging'); if (d?.thing) this.end(game, id, d, 'lost'); }); }
  update(game, h) {
    const W = game.world;
    if (this.lowering?.length) this.lowering = this.lowering.filter((S) => !S.b.holders?.size && !S.thing.seated && !S.thing.gone && lowerStep(S.b, S, h, game.service('physics').gravity));
    for (const [id, I, m, body, eq] of W.query('intent', 'mover', 'body', 'equipment')) {
      if (W.has(id, 'brain') || !game.services.destruction) continue;
      const d = W.get(id, 'dragging') ?? W.add(id, 'dragging', { focus: null, pend: null, thing: null, body: null, grip: V(), lag: 0, hands: null, frame: null, lift: null, waits: 0 });
      letPass(body, d.body);
      const busy = m.stagger || m.mantling || W.get(id, 'health')?.dead, armed = !!eq.held || !!I.equip;
      if (d.thing) { this.drag(game, h, id, I, m, body, d, busy || armed); continue; }
      d.focus = busy ? null : this.look(game, id, I, m, body, armed);
      if (d.pend) {
        d.pend.t += h;
        if (busy || armed || !d.focus) d.pend = null;
        else if (!I.held.has('fire')) { d.pend = null; I.pressed.add('fire'); }                // a tap: punch after all
        else if (d.pend.t >= DRAG.hold && this.freeHands(game, id)) { d.pend = null; this.start(game, id, m, body, d); }
      } else if (I.pressed.has('fire') && d.focus && !armed && !d.focus.heavy && !this.foe(game, id, m, body)) {
        d.pend = { t: 0 };
        I.pressed.delete('fire');
      }
    }
  }
  // a punch still under way lands first, then the hands are free (holding fire would chain the next one)
  freeHands(game, id) {
    const cb = game.world.get(id, 'combat');
    if (!cb?.attack) return true;
    if (!cb.attack.hit) return false;
    cb.attack = null;
    game.events.emit('attack.cancel', { id });
    return true;
  }
  // someone in front to hit: then a press is always a punch, at once
  foe(game, id, m, body) {
    for (const [o, b] of game.world.query('body', 'mover')) {
      if (o === id || game.world.get(o, 'health')?.dead || game.world.has(o, 'friend')) continue;
      _v.subVectors(b.position, body.position);
      if (_v.length() < 2.8 && _v.x * Math.sin(m.facing) + _v.z * Math.cos(m.facing) > 0) return true;
    }
    return false;
  }
  usable(game, t) { return t && !t.gone && !t.seated && !t.body?.hinge && (t.body || game.services.destruction.prepare(t).def.loose); }
  // whoever comes along takes hold too (CompanionSystem)
  friends(game, body) { let n = 0; for (const [, , b] of game.world.query('companion', 'body')) if (b.position.distanceTo(body.position) < 14) n++; return n; }
  // what the crosshair is on, else the nearest thing in front, within reach
  look(game, id, I, m, body, armed) {
    const physics = game.service('physics'), D = game.services.destruction, p = body.position;
    const near = (q) => Math.hypot(q.x - p.x, q.z - p.z) < DRAG.reach && Math.abs(q.y - p.y - 0.8) < 1.3;
    let t = null;
    if (I.aimOrigin && I.aimDir) {
      const hit = physics.raycast(I.aimOrigin, _d.copy(I.aimDir).normalize(), 9);
      if (hit && near(hit.point)) t = hit.collider.thing ?? hit.collider.body?.data;
    }
    if (!this.usable(game, t)) {
      t = null;
      let best = DRAG.near;
      const fx = Math.sin(I.aimYaw), fz = Math.cos(I.aimYaw);
      _o.set(p.x, p.y + 0.6, p.z);
      for (const c of physics.colliders) {
        const o = c.thing ?? c.body?.data;
        if (!o || c.center.distanceToSquared(_o) > (c.bound + DRAG.near) ** 2) continue;
        const dist = 3 - c.contact(_o, 3, _n);
        if (dist < best && -(_n.x * fx + _n.z * fz) > 0.55 && this.usable(game, o)) { best = dist; t = o; }
      }
    }
    if (!t) return null;
    const mass = t.body?.mass ?? D.mass(t), hands = 1 + Math.max(t.body?.holders?.size ?? 0, this.friends(game, body));
    return { thing: t, mass, heavy: mass > DRAG.carry * hands, needsHands: armed };
  }
  start(game, id, m, body, d) {
    const D = game.services.destruction, t = d.focus.thing.body ? d.focus.thing : D.release(d.focus.thing), b = t.body, p = body.position;
    // long things are taken by the nearer end, others where they are nearest
    const lo = V(Infinity, Infinity, Infinity), hi = V(-Infinity, -Infinity, -Infinity);
    for (const x of b.boxes) for (const s of [[1, 1, 1], [1, 1, -1], [1, -1, 1], [-1, 1, 1]]) for (const k of [1, -1]) { _v.set(...s).multiplyScalar(k).multiply(x.half).applyQuaternion(x.q).add(x.c); lo.min(_v); hi.max(_v); }
    const half = hi.clone().sub(lo).multiplyScalar(0.5), mid = hi.clone().add(lo).multiplyScalar(0.5), L = ['x', 'y', 'z'].sort((a, c) => half[c] - half[a]);
    _o.set(p.x, p.y + 0.7, p.z);
    const frame = frameOf(b, p); let hands = null;
    if (half[L[0]] > half[L[1]] * 1.7) {
      hands = frame.own.hands;
      const ends = [1, -1].map((s) => { const e = mid.clone(); e[L[0]] += s * half[L[0]] * 0.86; return e; });
      const far = (e) => _g.copy(e).applyQuaternion(b.quaternion).add(b.position).distanceTo(_o);
      d.grip.copy(far(ends[0]) < far(ends[1]) ? ends[0] : ends[1]);
    } else {
      let best = Infinity;
      for (const c of b.colliders) { const dist = 3 - c.contact(_o, 3, _n); if (dist < best) { best = dist; _g.copy(_o).addScaledVector(_n, -dist); } }
      d.grip.copy(_g).sub(b.position).applyQuaternion(b.quaternion.clone().invert());
    }
    Object.assign(d, { thing: t, body: b, focus: null, lag: 0, stuck: 0, high: 0, hands, frame, lift: null, waits: 0 });
    (b.holders ??= new Set()).add(id);
    body.carry = b;                                                   // the holder doesn't trip over it
    b.wake();
    game.events.emit('drag.start', { id, thing: t });
  }
  drag(game, h, id, I, m, body, d, stop) {
    const b = d.body, p = body.position, g = game.service('physics').gravity;
    I.pressed.delete('fire');                                         // no punches meanwhile
    for (const a of ['jump', 'crouch', 'sprint']) I.pressed.delete(a);
    I.held.delete('sprint'); m.sprintLatched = false; m.crouched = false;
    if (d.thing.gone) return this.end(game, id, d, 'lost');
    if (stop || body.airTime > 0.5) return this.end(game, id, d, 'interrupted');
    if (!I.held.has('fire')) return this.end(game, id, d, 'release');
    let pull = 0, far = null; for (const o of b.holders) { const C = game.world.get(o, 'companion'); if (!C) pull++; else if (C.slot?.kind === 'far') far = o; }
    const help = b.holders.size - pull, kg = b.mass / Math.max(1, b.holders.size), heavy = Math.min(1, kg / DRAG.carry);
    d.waits = d.lift ? 0 : Math.max(0, Math.ceil(b.mass / DRAG.carry - 1e-6) - b.holders.size);
    if (d.waits) { m.load = 0.06; d.lag = _g.copy(d.grip).applyQuaternion(b.quaternion).add(b.position).setY(p.y).distanceTo(p) - 0.7; if (d.lag > DRAG.slip) this.end(game, id, d, 'slipped'); return; }     // not to be moved before there are enough of them
    if (far != null || d.lift) return this.carry(game, h, id, I, m, body, d, pull, help, far);
    // hands: light things at the waist, heavy ones lower; it takes a moment to get them up there
    d.high = Math.min(1, d.high + h * 2.2);
    const dist = 0.62 + 0.12 * heavy, want = 0.92 - 0.22 * heavy;
    _g.copy(d.grip).applyQuaternion(b.quaternion).add(b.position);
    _t.set(p.x + Math.sin(m.facing) * dist, p.y + THREE.MathUtils.lerp(Math.min(_g.y - p.y, want), want, d.high), p.z + Math.cos(m.facing) * dist);
    d.lag = _t.distanceTo(_g);
    if (d.lag > DRAG.slip) return this.end(game, id, d, 'slipped');
    m.load = pace(b.mass, pull, help) * THREE.MathUtils.clamp(1 - (d.lag - 0.4) / 0.9, 0.2, 1);
    b.wake();
    // pull the grip toward the hands, at most about one and a half times the thing's weight
    _v.subVectors(_t, _g).multiplyScalar(9).add(_d.set(body.velocity.x, 0, body.velocity.z)).clampLength(0, 5);
    _v.sub(b.velocityAt(_g, _n)).multiplyScalar(b.mass * 0.4 / pull).clampLength(0, 1.5 * b.mass * -g * h / pull);
    b.applyImpulse(_v, _g);
    b.velocity.y -= g * h * 0.45 / pull;                    // part of the weight is on the hands
    b.angular.multiplyScalar(1 - Math.min(0.5, 5 * h));
    // caught on a step or a root: heave it over
    d.stuck = d.lag > 0.4 ? d.stuck + h : Math.max(0, d.stuck - 2 * h);
    if (d.stuck > 0.3) b.velocity.y = Math.max(b.velocity.y, 1.1);
  }
  // between several: the leader's hands have the near end, and it goes where they go (carry.js)
  carry(game, h, id, I, m, body, d, pull, help, far) {
    const b = d.body;
    if (!d.lift) { d.lift = lift(b, body.position, d.frame.a); d.frame = d.lift.F; d.grip.copy(d.lift.F.near); d.hands = d.lift.F.own.hands; game.events.emit('carry.start', { id, thing: d.thing }); }
    const C = d.lift;
    carryStep(b, C, h, game.service('physics').gravity, body, I.aimYaw, far == null ? null : game.world.get(far, 'body').position.y);
    d.lag = C.lag;
    m.load = pace(b.mass, pull, help) * THREE.MathUtils.lerp(0.25, 1, C.up) * THREE.MathUtils.clamp(1 - (C.lag - 0.35) / 0.8, 0.04, 1);
    m.faceYaw = C.yaw + THREE.MathUtils.clamp(Math.atan2(Math.sin(I.aimYaw - C.yaw), Math.cos(I.aimYaw - C.yaw)), -0.3, 0.3);        // they turn with the stone, not ahead of it
    if (C.lag > DRAG.slip) return this.end(game, id, d, 'slipped');
    if (far == null && C.up <= 0) { d.lift = null; m.faceYaw = null; b.carried = false; }                  // nobody at the other end any more: dragged again
  }
  end(game, id, d, reason) {
    const t = d.thing, b = d.body, m = game.world.get(id, 'mover');
    b.holders.delete(id);
    b.velocity.clampLength(0, 2.5);
    if (d.lift?.up > 0.1) (this.lowering ??= []).push({ b, thing: t, t: 0 }); else b.carried = false;          // set down, not dropped
    Object.assign(d, { thing: null, body: null, pend: null, lag: 0, hands: null, frame: null, lift: null, waits: 0 });
    if (m) m.load = m.faceYaw = null;
    game.events.emit('drag.end', { id, thing: t, reason });
  }
}
// a dropped thing is solid to its holder again once they are out of it
export function letPass(body, held = null) {
  const b = body.carry;
  if (!b || held === b) return;
  const inside = b.world && [0.3, 0.85, 1.4].some((y) => b.colliders.some((c) => c.contact(_o.set(body.position.x, body.position.y + y, body.position.z), body.radius, _n) > 0.005));
  if (!inside) body.carry = null;
}
