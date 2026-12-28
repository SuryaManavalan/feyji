// Presentation of characters: places each model at its (interpolated) body, drives its Animator from simulation
// state, and turns simulation events into animation (overlays, jump phases, landing, grip changes). Pure
// read-only consumer of game state: removing this system leaves a working headless simulation.
import * as THREE from 'three';
import { HitStop, holdFor } from './HitStop.js';

// where a pipe is held to: a point on a bone (off: x left, y up, z ahead), and straight ahead
export function mouthOf(model, pipe, facing) {
  const h = model.bones?.[pipe.bone]; if (!h) return null;
  const s = Math.sin(facing), c = Math.cos(facing), [x, y, z] = pipe.off, k = model.root.scale.y;
  return { at: h.getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3((x * c + z * s) * k, y * k, (-x * s + z * c) * k)), dir: new THREE.Vector3(s, 0, c) };
}

const _p = new THREE.Vector3(), _q = new THREE.Quaternion();
export class AnimationSystem {
  phase = 'animate';
  init(game) {
    const E = game.events, W = game.world;
    const A = (id) => W.get(id, 'animator');
    // a melee blow lands: both hold still for a moment. Not somebody whose own blow is still on its way (it would be seen to land late)
    const stop = this.hitStop = new HitStop();
    E.on('health.change', ({ id, source, amount, zone }) => {
      const at = source != null && amount > 0 ? W.get(source, 'combat')?.attack : null; if (!at) return;
      const s = holdFor({ amount, zone, dead: W.get(id, 'health')?.dead }), own = W.get(id, 'combat')?.attack;
      stop.hit(source, s); if (!own || own.hit) stop.hit(id, s);
    });
    E.on('jump.start', ({ id, lead }) => A(id)?.jumpStart(lead));
    E.on('jump.takeoff', ({ id, vy0 }) => A(id)?.takeoff(vy0));
    E.on('land', ({ id, speed }) => A(id)?.land(speed));
    // strikes: a chained strike takes over from the one still playing with a short crossfade (handover), and
    // may enter its clip partway (from: e.g. the forehand from its wind-up apex after a backhand)
    E.on('attack.cancel', ({ id }) => {
      for (const o of A(id)?.overlays ?? []) if (o.name.startsWith('attack') && !o.handedOver) {
        o.handedOver = true; A(id).release(o, 0.12);
      }
    });
    E.on('attack.start', ({ id, name, lower, from = 0, chained }) => {
      const a = A(id);
      stop.clear(id);                              // the strike's animation runs with the simulation's clock
      if (!a) return;
      const hand = 0.1;
      if (chained) for (const o of a.overlays) if (o.name.startsWith('attack') && o.name !== name && !o.handedOver) {
        o.handedOver = true; a.release(o, hand);
      }
      // the fade-out never eats into the strike: short clips hold their last pose and fade after it (tail)
      const ov = a.overlay(name, { lower, from, fadeIn: chained ? hand : 0.06, fadeOut: 0.3, keepLegs: false, frame: true, handover: hand });
      const hitAt = a.motion.eventTime?.(name, 'hit', a.grip);
      if (ov && hitAt != null) ov.tail = Math.max(0, ov.fadeOut - (ov.dur - hitAt - 0.1));
    });
    E.on('slide.start', ({ id, resume }) => {
      const a = A(id); if (!a) return;
      if (resume) a.overlay('slide', { lower: 1, loop: true, fadeIn: 0.12, fadeOut: 0.15 });   // landed from a slide off a ledge
      else a.overlay('slide_start', { lower: 1, fadeIn: 0.08, fadeOut: 0.1, next: { name: 'slide', loop: true, fadeIn: 0.1, fadeOut: 0.15 } });
    });
    E.on('slide.end', ({ id, recover }) => {
      const a = A(id); if (!a) return;
      a.stop('slide'); a.stop('slide_start');
      if (recover) a.overlay('slide_end', { lower: 1, fadeIn: 0.1, fadeOut: 0.2 });
    });
    // crouching down / standing up in place: transition clip over the stance change (moving stances blend instead)
    E.on('crouch', ({ id, crouched, sliding, grounded }) => {
      const a = A(id); if (!a || sliding || !grounded || a.speed > 0.5 || a.playing('slide_end')) return;
      a.stop(crouched ? 'crouch_exit' : 'crouch_enter');
      a.overlay(crouched ? 'crouch_enter' : 'crouch_exit', { lower: 1, fadeIn: 0.06, fadeOut: 0.18, keepLegs: false });
    });
    // turn in place: legs / hips step (the body's rotation comes from the simulation); armed keep the grip's upper body
    E.on('turn.start', ({ id, name, rate, end }) => {
      const a = A(id); if (!a) return;
      a.overlay(name, { lower: 1, upper: a.grip ? 0 : 1, rate, end, fadeIn: 0.12, fadeOut: 0.2, keepLegs: false });
    });
    E.on('turn.end', ({ id, cancelled }) => { if (cancelled) { A(id)?.stop('turn_l'); A(id)?.stop('turn_r'); } });
    E.on('hit.react', ({ id, name, lower }) => {
      const a = A(id); if (!a) return;
      if (name === 'hit_knockback') { a.stop('attack'); a.stop('attack2'); a.overlay(name, { lower: 1, fadeIn: 0.04, fadeOut: 0.25 }); }
      else a.overlay(name, { lower, weight: 0.85, fadeIn: 0.03, fadeOut: 0.15, keepLegs: false });
    });
    // ranged (slingshot): draw clip timed to the weapon's drawTime, then hold the aim loop; release snaps; upper
    // body only (the legs keep moving)
    const rangedOf = (id) => { const eq = W.get(id, 'equipment'); return eq?.held ? game.registry('item').get(eq.held)?.ranged : null; };
    E.on('draw.start', ({ id }) => {
      const a = A(id), R = rangedOf(id); if (!a || !R) return;
      for (const n of ['ranged_shoot', 'ranged_aim']) a.stop(n);
      const dur = a.duration('ranged_draw') || R.drawTime;
      a.overlay('ranged_draw', { lower: 0, frame: true, fadeIn: 0.08, fadeOut: 0.12, rate: dur / R.drawTime, tail: 0.12,
        next: { name: 'ranged_aim', lower: 0, frame: true, loop: true, fadeIn: 0.12, fadeOut: 0.15 } });
    });
    E.on('ranged.fire', ({ id }) => {
      const a = A(id); if (!a) return;
      for (const n of ['ranged_draw', 'ranged_aim']) for (const o of a.overlays) if (o.name === n) { o.loop = false; o.next = null; a.release(o, 0.05); }
      a.overlay('ranged_shoot', { lower: 0, frame: true, fadeIn: 0.03, fadeOut: 0.25 });
    });
    E.on('draw.cancel', ({ id }) => { const a = A(id); if (a) for (const n of ['ranged_draw', 'ranged_aim']) a.stop(n); });
    E.on('mantle.start', ({ id, name }) => {
      const a = A(id); if (!a) return;
      a.endAir();                                  // jumped into the climb: it ends standing, with no 'land'
      if (name) a.overlay(name, { lower: 1, fadeIn: 0.06, fadeOut: 0.15 });
    });
  }
  // a drawn ranged weapon sighted on the crosshair (RangedSystem's draw.target): the line from the item's sight
  // bone to its muzzle point on the prop (meta.tips' midpoint) is bent onto the target; it eases in with the draw
  // and stays on the last target through the release
  sight(game, id, model, cb, dt) {
    const eq = game.world.get(id, 'equipment'), item = eq?.held ? game.registry('item').get(eq.held) : null;
    const S = item?.ranged?.sight, prop = model.attached[item?.slot ?? 'hand_R'];
    this.sightW ??= new Map();
    const target = cb?.draw?.target ?? cb?.lastTarget;
    const on = !!(S && prop?.meta?.tips && target && (cb.draw || (cb.cooldown > 0)));
    const w = THREE.MathUtils.damp(this.sightW.get(id) ?? 0, on ? 1 : 0, cb?.draw ? 14 : 8, dt);
    this.sightW.set(id, w);
    if (!S || !prop?.meta?.tips || !target || w < 1e-3) return null;
    // tips are in Blender axes; prop-local three.js is (x, z, -y)
    const tips = prop.meta.tips, n = tips.length;
    const mid = tips.reduce((v, t) => v.add(new THREE.Vector3(t[0], t[2], -t[1])), new THREE.Vector3()).divideScalar(n);
    return { from: S.from, to: prop.object, toLocal: mid, target, w };
  }
  // both hands on what is being dragged (DragSystem), either side of the grip; or on a pipe held to the mouth (item.ranged.mouth) while it is drawn
  reach(game, id, m, dt, model, alpha) {
    this.reachW ??= new Map();
    const held = game.world.get(id, 'equipment')?.held, pipe = held && game.registry('item').get(held)?.ranged?.mouth;
    if (pipe) {
      const p = mouthOf(model, pipe, m.facing), cb = game.world.get(id, 'combat'), R = this.reachW.get(id) ?? { w: 0 }; R.w = THREE.MathUtils.damp(R.w, cb?.draw ? 1 : 0, 12, dt); this.reachW.set(id, R);
      if (!p || R.w < 1e-2) return null;
      return { left: p.at.clone().addScaledVector(p.dir, pipe.left), right: p.at.clone().addScaledVector(p.dir, pipe.right), w: R.w };
    }
    const G = game.world.get(id, 'guard'); if (G?.grip && !game.world.get(id, 'dragging')?.body) return { left: G.grip.at, w: G.grip.w };           // the shield arm (GuardView)
    const g = game.world.get(id, 'dragging'), C = game.world.get(id, 'companion'), d = g?.body ? g : C?.hands ? C : g, b = d?.hands || g?.body ? d.body : null, R = this.reachW.get(id) ?? { w: 0, at: new THREE.Vector3() };
    R.w = THREE.MathUtils.damp(R.w, b ? 1 : 0, b ? 9 : 12, dt); this.reachW.set(id, R);
    if (b) {                                                                                       // where it is drawn, not where the last step left it
      b.interpolated(_p, _q, b.sleeping ? 1 : alpha); if (d.grip) R.at.copy(d.grip).applyQuaternion(_q).add(_p);
      const H = d.hands?.map((v) => v.clone().applyQuaternion(_q).add(_p)); if (H) { const k = 1 - Math.exp(-14 * dt); R.hands = R.hands && R.w > 0.05 ? R.hands.map((v, i) => v.add(H[i]).sub(R.off?.[i] ?? H[i]).lerp(H[i], k)) : H.map((v) => v.clone()); R.off = H; } else R.hands = null;
    }
    if (R.w < 1e-2) { R.hands = null; return null; }
    if (R.hands) return { left: R.hands[0].clone(), right: R.hands[1].clone(), w: R.w };
    const x = Math.cos(m.facing) * 0.13, z = -Math.sin(m.facing) * 0.13;                  // the character's left
    return { left: R.at.clone().add(new THREE.Vector3(x, 0.02, z)), right: R.at.clone().add(new THREE.Vector3(-x, 0.02, -z)), w: R.w };
  }
  update(game, dt, alpha) {
    const W = game.world;
    for (const [id, model, anim] of W.query('model', 'animator')) {
      const body = W.get(id, 'body'), m = W.get(id, 'mover'), I = W.get(id, 'intent');
      if (body) body.interpolated(model.root.position, body.kinematic ? 1 : alpha);
      if (m) model.root.rotation.y = m.facing;
      if (!body || !m) { anim.update(dt, { speed: 0, walk: 1, run: 5, vy: 0, grounded: true }); continue; }
      const t = m.tuning;
      const hv = Math.hypot(body.velocity.x, body.velocity.z);
      const grounded = body.grounded || m.takeoffIn >= 0 || !!m.mantling;
      const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
      // a strike is posed by its own aim (CombatSystem.strikeAim: yaw is the facing, pitch bends the spine)
      const cb = W.get(id, 'combat'), sa = cb?.attack && cb.strikeAim;
      const at = cb?.attack, after = at ? at.t - (at.hitAt ?? at.dur * 0.5) - 0.1 : 0;   // full through the hit, then ease off
      const sw = sa ? Math.min(1, at.t / 0.08, Math.max(0, 1 - after / 0.35)) : 0;
      this.strikeW ??= new Map();
      const w = THREE.MathUtils.damp(this.strikeW.get(id) ?? 0, sw, 20, dt); this.strikeW.set(id, w);
      const freeYaw = m.mantling || !I || m.faceYaw != null ? 0 : wrap(I.aimYaw - m.facing), freePitch = m.mantling ? 0 : (I?.aimPitch ?? 0) * 0.8;
      const strikePitch = sa ? THREE.MathUtils.radToDeg(sa.pitch) : (this.lastPitch?.get(id) ?? 0);
      (this.lastPitch ??= new Map()).set(id, strikePitch);
      const aimLine = this.sight(game, id, model, cb, dt);
      anim.update(this.hitStop.step(id, dt), {
        speed: m.mantling ? 0 : grounded ? hv : hv * 0.5, walk: t.anim.walk, run: t.anim.run, crouch: t.run * t.crouchMul,
        vy: m.mantling ? 0 : body.velocity.y, grounded, airTime: grounded ? 0 : body.airTime, crouched: m.crouched, moveAngle: m.moveAngle,
        aimPitch: freePitch * (1 - w), aimPitchWeight: 1, aimYawOffset: freeYaw * (1 - w), strikePitch: strikePitch * w, aimLine, reach: this.reach(game, id, m, dt, model, alpha),
      });
    }
  }
}
