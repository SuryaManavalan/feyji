// Attacks as simulation state: timing, the hit moment, root motion and the contact point all come from
// MotionData (pipeline clip facts), so damage / hit detection never depends on the animation runtime.
// Emits attack.start / attack.hit / attack.strike / damage.
//   combos:  the held item's melee.combo lists its strikes in order (sword: forehand -> backhand; fists: right
//            cross -> left jab); an entry is a clip name or {clip, from}: where the clip is entered when chained
//            (phase 0..1; the forehand after a backhand starts at its wind-up apex).
//   spam:    one buffered press: clicking during a strike queues exactly one follow-up (more clicks don't stack);
//            holding fire keeps chaining. A strike is never cut before it lands: the follow-up starts `recover`
//            seconds after the hit (per weapon, heavier = longer), blending from the current pose. A pause longer
//            than comboReset after the last strike restarts the combo.
//   aim:     each strike is posed (body yaw + spine pitch, combat.strikeAim) so its contact point - the fist, or
//            the weapon's business end - lands on the aim ray (the crosshair) at the hit; tracked until the hit.
//   hits:    at the hit, the striking segment (shoulder -> fist, grip -> contact) is tested against every other
//            body's capsule. Room for: finishers, specials, hurtboxes, health.
import { isFriend } from '../friends.js';
import * as THREE from 'three';
import { zoneOfSegment, multiplier } from '../combat/zones.js';
import { sampleRoot } from '../../animation/MotionData.js';
import { contactLocal, pitchLocal, toWorld, aimDir, solveStrike } from '../combat/aim.js';

const _p = new THREE.Vector3(), _q = new THREE.Vector3(), _r = new THREE.Vector3();
const DEG = THREE.MathUtils.degToRad;

// closest distance between segments p1-q1 and p2-q2
function segDist(p1, q1, p2, q2) {
  const d1 = q1.clone().sub(p1), d2 = q2.clone().sub(p2), r = p1.clone().sub(p2);
  const a = d1.dot(d1), e = d2.dot(d2), f = d2.dot(r);
  let s, t;
  if (a < 1e-9 && e < 1e-9) return r.length();
  if (a < 1e-9) { s = 0; t = THREE.MathUtils.clamp(f / e, 0, 1); }
  else {
    const c = d1.dot(r);
    if (e < 1e-9) { t = 0; s = THREE.MathUtils.clamp(-c / a, 0, 1); }
    else {
      const b = d1.dot(d2), den = a * e - b * b;
      s = den > 1e-9 ? THREE.MathUtils.clamp((b * f - c * e) / den, 0, 1) : 0;
      t = (b * s + f) / e;
      if (t < 0) { t = 0; s = THREE.MathUtils.clamp(-c / a, 0, 1); }
      else if (t > 1) { t = 1; s = THREE.MathUtils.clamp((b - c) / a, 0, 1); }
    }
  }
  return p1.clone().addScaledVector(d1, s).sub(p2.clone().addScaledVector(d2, t)).length();
}

export class CombatSystem {
  phase = 'sim';
  init(game) { this.items = game.registry('item'); }
  melee(game, id) {
    const eq = game.world.get(id, 'equipment'), m = game.world.get(id, 'mover');
    const item = eq?.held ? this.items.get(eq.held) : null;
    const spec = item?.melee || m?.tuning.attack.unarmed || { reach: 0.8, arc: 70, damage: 20 };
    return { impact: item?.impact, ...spec, length: item?.length ?? 0, combo: spec.combo ?? ['attack'] };
  }
  // character-space contact point of a strike (null: the clip has no contact data -> reach / arc fallback)
  contact(motion, clip, grip, spec, legs = 1) {
    return contactLocal(motion, clip, grip, (spec.length || spec.reach) * (spec.contactAt ?? 0.9), legs);
  }
  // aim ray: from the aim origin (the camera for players; else chest height, so a level aim strikes level)
  aimRay(body, I) {
    const O = I.aimOrigin ? I.aimOrigin.clone() : body.position.clone().add(_p.set(0, 1.35, 0));
    return { O, D: I.aimDir ? I.aimDir.clone().normalize() : aimDir(I.aimYaw, I.aimPitch ?? 0) };
  }
  // soft lock: a character in reach near the crosshair takes the strike, rather than whatever the crosshair is
  // exactly on (a shrub, the ground behind it). Nearest to the aim line within assist.cone (deg) wins.
  lockOn(game, id, body, O, D, assist) {
    const A = { range: 2.6, cone: 70, ...assist }, chest = body.position.clone().setY(body.position.y + 1.2);
    let best = null, bestAng = THREE.MathUtils.degToRad(A.cone / 2);
    for (const [tid, , tb] of game.world.query('mover', 'body')) {
      if (tid === id || game.world.get(tid, 'health')?.dead || isFriend(game.world, tid) || (game.world.has(id, 'npc') && game.world.has(tid, 'npc'))) continue;
      const aim = tb.position.clone().setY(tb.position.y + (tb.height ?? 1.8) * 0.6);
      const flat = Math.hypot(aim.x - chest.x, aim.z - chest.z);
      if (flat - tb.radius - body.radius > A.range || Math.abs(aim.y - chest.y) > 1.6) continue;
      const ang = _q.subVectors(aim, chest).setY(0).angleTo(_r.copy(D).setY(0));
      if (ang < bestAng) { bestAng = ang; best = aim; }
    }
    return best;
  }
  aim(game, id, a) {
    const W = game.world, body = W.get(id, 'body'), I = W.get(id, 'intent'), cb = W.get(id, 'combat'), m = W.get(id, 'mover');
    if (!a.contact || !body || !I) { cb.strikeAim = null; return; }
    let { O, D } = this.aimRay(body, I);
    const t = m.tuning.attack;
    const locked = this.lockOn(game, id, body, O, D, t.assist);
    if (locked) D = locked.clone().sub(O).normalize();
    const s = solveStrike(a.contact, body.position, O, D, { pivot: t.pivot, maxPitch: DEG(t.maxPitch) });
    cb.strikeAim = { yaw: s.yaw, pitch: s.pitch, target: s.target };
  }
  start(game, id, idx, chained = false) {
    const W = game.world, cb = W.get(id, 'combat'), motion = W.get(id, 'motion'), m = W.get(id, 'mover');
    const grip = W.get(id, 'equipment')?.grip ?? null, body = W.get(id, 'body');
    const spec = this.melee(game, id);
    const step = spec.combo[idx % spec.combo.length];
    const name = typeof step === 'string' ? step : step.clip;
    const from = chained && typeof step === 'object' ? step.from ?? 0 : 0;
    if (!motion?.has(motion.clipFor(name, grip))) return false;
    const speed = body ? Math.hypot(body.velocity.x, body.velocity.z) : 0;
    const upperOnly = motion.isUpperOnly(name, grip);
    const lower = !upperOnly && speed < m.tuning.attack.standStill ? 1 : 0;
    const track = upperOnly ? null : motion.root(name, grip);
    const dur = motion.duration(name, grip), hitAt = motion.eventTime(name, 'hit', grip);
    cb.attack = { name, t: from * dur, dur, lower, hitAt, hit: hitAt != null && from * dur >= hitAt,
      recover: spec.recover ?? m.tuning.attack.chainAfterHit,
      track, last: sampleRoot(track, from), contact: this.contact(motion, name, grip, spec, lower), spec, grip, queued: false };
    cb.combo = (idx + 1) % spec.combo.length;
    this.aim(game, id, cb.attack);
    game.events.emit('attack.start', { id, name, lower, combo: idx, from, chained });
    return true;
  }
  // targets the strike connects with -> damage events
  strike(game, id, a) {
    const W = game.world, me = W.get(id, 'body'), m = W.get(id, 'mover'), cb = W.get(id, 'combat');
    if (!me || !m) return;
    const spec = this.melee(game, id);
    const hits = [];
    if (a.contact) {
      // the striking segment in world space, posed as presented (facing + strike pitch)
      const pitch = cb.strikeAim?.pitch ?? 0, piv = m.tuning.attack.pivot;
      const tip = toWorld(pitchLocal(a.contact, pitch, piv), me.position, m.facing);
      const base = toWorld(pitchLocal(new THREE.Vector3(a.contact.x * 0.5, 1.4, 0.1), pitch, piv), me.position, m.facing);
      const tol = spec.tolerance ?? 0.3;
      for (const [tid, tb] of W.query('body')) {
        if (tid === id || W.get(tid, 'health')?.dead) continue;
        const bot = tb.position.clone().add(_p.set(0, tb.radius, 0));
        const top = tb.position.clone().add(_p.set(0, Math.max(tb.radius, (tb.height ?? 1.8) - tb.radius), 0));
        if (segDist(base, tip, bot, top) <= tb.radius + tol) hits.push([tid, tb, zoneOfSegment(tb, base, tip)]);
      }
      // scenery (DestructionSystem): a blow that lands on a character is spent on it, not on the shrubs round it
      game.events.emit('attack.strike', { id, base, tip, tolerance: tol, impact: hits.length ? null : spec.impact ?? null, characters: hits.length });
    } else {
      const fx = Math.sin(m.facing), fz = Math.cos(m.facing);
      for (const [tid, tb] of W.query('body')) {
        if (tid === id || W.get(tid, 'health')?.dead) continue;
        _p.subVectors(tb.position, me.position);
        if (Math.abs(_p.y) > 1.2) continue;
        const dist = Math.hypot(_p.x, _p.z);
        if (dist - tb.radius - me.radius > spec.reach) continue;
        const ang = Math.acos(THREE.MathUtils.clamp((_p.x * fx + _p.z * fz) / Math.max(dist, 1e-4), -1, 1));
        if (dist > me.radius + tb.radius && THREE.MathUtils.radToDeg(ang) > spec.arc / 2) continue;
        hits.push([tid, tb]);
      }
    }
    // a sweeping weapon (spec.sweep {arc, reach, mul}) goes on through everybody else in front
    const swept = new Set(), first = hits[0]?.[1].position, front = first ? Math.atan2(first.x - me.position.x, first.z - me.position.z) : m.facing;       // the body is turned to put the blade on the first
    if (spec.sweep && hits.length) for (const [tid, tb] of W.query('body')) {
      if (tid === id || !W.has(tid, 'mover') || W.get(tid, 'health')?.dead || hits.some((x) => x[0] === tid)) continue;
      const dx = tb.position.x - me.position.x, dz = tb.position.z - me.position.z, d = Math.hypot(dx, dz);
      if (d - tb.radius - me.radius > spec.sweep.reach || Math.abs(tb.position.y - me.position.y) > 1.2) continue;
      if (Math.abs(Math.atan2(Math.sin(Math.atan2(dx, dz) - front), Math.cos(Math.atan2(dx, dz) - front))) > DEG(spec.sweep.arc / 2)) continue;
      hits.push([tid, tb]); swept.add(tid);
    }
    const npc = W.has(id, 'npc');                                       // they don't hurt each other
    for (const [tid, tb, zone = 'body'] of hits) {
      if (npc && W.has(tid, 'npc')) continue;
      const dx = tb.position.x - me.position.x, dz = tb.position.z - me.position.z, dist = Math.hypot(dx, dz) || 1;
      game.events.emit('damage', { id: tid, source: id, amount: spec.damage * multiplier(zone, 'melee', spec) * (swept.has(tid) ? spec.sweep.mul : 1), knockback: !!spec.knockback, dir: { x: dx / dist, z: dz / dist }, zone, weapon: W.get(id, 'equipment')?.held ?? 'fists' });
    }
  }
  update(game, h) {
    const W = game.world;
    for (const [id, I, cb] of W.query('intent', 'combat')) {
      const m = W.get(id, 'mover'), body = W.get(id, 'body');
      const tune = m?.tuning.attack ?? { chainAfterHit: 0.12, comboReset: 0.45, standStill: 0.4 };
      const speed = body ? Math.hypot(body.velocity.x, body.velocity.z) : 0;
      const eq = W.get(id, 'equipment');
      if (eq?.held && this.items.get(eq.held)?.ranged) continue;        // fire draws a ranged weapon (RangedSystem)
      const fire = I.pressed.has('fire'), firing = fire || (I.held?.has('fire') && !W.get(id, 'dragging')?.pend);   // pend: about to take hold of something (DragSystem)
      let a = cb.attack;
      if (m?.mantling || m?.stagger) { if (a) a.queued = false; }
      else if (!a) {
        cb.comboUntil -= h;
        if (fire) this.start(game, id, cb.comboUntil > 0 ? cb.combo : 0);
      } else if (fire) a.queued = true;
      a = cb.attack;
      if (!a) continue;
      // chain: the next strike starts shortly after this one lands, if queued (or fire still held). It starts
      // before time advances, so its clock runs this very step - exactly like a fresh strike and its animation
      const chainAt = Math.min((a.hitAt ?? a.dur * 0.5) + a.recover, a.dur);
      if (a.hit && a.t >= chainAt && (a.queued || (firing && !fire)) && !m?.mantling && !m?.stagger) {
        if (this.start(game, id, cb.combo, true)) a = cb.attack;
      }
      a.t += h;
      if (!a.hit) {                                           // track the crosshair until the strike lands
        const motion = W.get(id, 'motion');
        if (motion) a.contact = this.contact(motion, a.name, a.grip, a.spec, a.lower) ?? a.contact;
        this.aim(game, id, a);
      }
      if (!a.hit && a.hitAt != null && a.t >= a.hitAt) {
        a.hit = true;
        game.events.emit('attack.hit', { id, name: a.name });
        this.strike(game, id, a);
      }
      if (speed > 0.6) a.lower = Math.max(0, a.lower - h * 5);   // moving: the legs go back to locomotion
      // root motion (the lunge), only the share the attack owns of the legs
      if (a.track && m && a.lower > 0) {
        const r = sampleRoot(a.track, a.t / a.dur);
        m.rootMotion.add(new THREE.Vector3(r.x - a.last.x, 0, r.z - a.last.z).multiplyScalar(a.lower).applyAxisAngle(THREE.Object3D.DEFAULT_UP, m.facing));
        a.last = r;
      }
      if (a.t >= a.dur) { cb.attack = null; cb.strikeAim = null; cb.comboUntil = tune.comboReset; }
    }
  }
}
