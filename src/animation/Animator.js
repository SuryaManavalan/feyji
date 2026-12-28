// Per-character animation policy. Each frame it turns character state into weighted samples per body layer
// and hands them to the LayeredMixer, then applies the procedural layers:
//   locomotion  idle / walk / run (or crouch) blend on speed; each gait an 8-way directional blend; one shared
//               phase advanced by distance travelled, so feet stay planted at any speed or direction
//   air         take-off clip scrubbed by vertical velocity (tuck going up, legs reach for the ground falling)
//   overlays    one-shots and loops (attack, draw, landing, slide) stacked on top with envelopes; each says how
//               much of the legs it takes (attacks take them only when standing still)
// Grip classes swap clip variants (`walk@polearm`) with a short cross-blend; armed characters keep the grip's
// upper body while the legs play the directional clips.
// It never moves the character: position, facing and root motion belong to the simulation.
import * as THREE from 'three';
import { dirBlend, strideOf, smooth } from './locomotion.js';
import { postPose, PoseGuard } from './procedural.js';
import { nearest, whole } from './fallback.js';

export class Animator {
  constructor(model, mixer, motion) {
    Object.assign(this, { model, mixer, motion });
    this.grip = null; this.prevGrip = null; this.gripBlend = 1;
    this.phase = 0;                 // gait phase (0 = left mid-stance)
    this.idleTime = 0;
    this.air = { w: 0, t: 0, active: false, vy0: 6 };
    this.overlays = [];
    this.handlers = {};             // clip event -> fn(overlayName, event)
    this.frozen = null;
    this.speed = 0;
    this.warp = 0;                  // current hip yaw warp (rad)
    this.guard = new PoseGuard(model.bones);
    this.missing = new Set();       // clips the game asked for that this model doesn't have (another one was shown: fallback.js)
  }

  // ---- queries
  has(clip) { return this.mixer.has(clip); }
  clipFor(name, grip = this.grip) { return this.motion.clipFor(name, grip); }
  duration(name) { return this.mixer.duration(this.clipFor(name)); }
  // a clip this model has, for one that was asked for
  have(clip) { if (!this.has(clip)) this.missing.add(clip); return nearest(clip, (c) => this.has(c)); }
  playing(name) { return this.overlays.some((o) => o.name === name); }
  on(ev, fn) { this.handlers[ev] = fn; }

  // ---- commands
  setGrip(g) { if (g !== this.grip) { this.prevGrip = this.grip; this.grip = g; this.gripBlend = 0; } }
  // finger hold: these bones take their pose from a clip while the held item says so (a closed fist around it
  // when the plain clips have that hand open): {clip, t, bones: [...]} | null. Blends in with the grip.
  setFingerHold(hold) { this.fingerHold = hold ?? null; }

  // overlay opts: lower (0..1 share of the legs), upper (0..1 share of the upper body, default 1), fadeIn, fadeOut, from (start phase), end (phase), rate, weight,
  // loop, next (chain: name or opts, starts as this one fades), keepLegs:false (give the legs back once moving)
  // when an overlay finishes (s, overlay time): its end phase, plus `tail` seconds holding the last pose (short
  // strikes fade out after their clip instead of during it), or wherever release() cut it short
  endOf(o) { return o.endAt ?? (o.end ?? 1) * o.dur + (o.tail ?? 0); }
  // fade an overlay out over `sec` from now
  release(o, sec) {
    o.fadeOut = Math.min(o.fadeOut, sec);
    o.endAt = Math.min(this.endOf(o), o.t + o.fadeOut);
  }
  overlay(name, opts = {}) {
    const clip = this.clipFor(name);
    if (!this.has(clip)) { this.missing.add(clip); return null; }
    // restarting an overlay that's still playing (a combo repeating a strike): opts.handover keeps the old one
    // as a short fade-out so the new one blends from the current pose instead of snapping to its first frame
    for (const o of this.overlays) if (o.name === name && opts.handover) {
      o.name = `${name}#out`; o.handedOver = true;
      this.release(o, opts.handover);
    }
    this.overlays = this.overlays.filter((o) => o.name !== name);
    const dur = this.mixer.duration(clip);
    const o = { name, clip, dur, t: (opts.from ?? 0) * dur, lower: 1, fadeIn: 0.1, fadeOut: 0.25, rate: 1, weight: 1,
      events: this.motion.events[clip] ?? {}, ...opts };
    this.overlays.push(o);
    return o;
  }
  // end an overlay early (fades out from now); a looping one stops looping
  stop(name) {
    for (const o of this.overlays) if (o.name === name) { o.loop = false; o.next = null; this.release(o, o.fadeOut); }
  }
  // lead: seconds until the feet leave the ground (shows that much of the clip's anticipation)
  jumpStart(lead) {
    const t = this.motion.jumpTiming(this.grip), take = t.take;
    lead = Math.min(lead ?? t.lead, take);
    Object.assign(this.air, { active: true, clip: this.have(this.clipFor('jump_up')), t: take - lead, take, scrub: false });
  }
  takeoff(vy0) { Object.assign(this.air, { vy0, scrub: true }); }
  // leave the air pose without a landing (a mantle takes over mid-jump and ends standing on the top)
  endAir() { this.air.active = false; }
  land(fallSpeed) {
    this.air.active = false;
    const k = THREE.MathUtils.clamp((fallSpeed - 2) / 8, 0.25, 1);
    const moving = this.speed > 0.5;
    this.overlay('jump_land', { weight: moving ? k * 0.6 : k, lower: 1, fadeIn: 0.03, from: 0.02,
      fadeOut: moving ? 0.2 : 0.35, end: moving ? 0.3 : (this.motion.event('jump_land', 'recovered', this.grip) ?? 0.6) });
  }
  // debug: freeze a clip at phase t (0..1)
  pose(clip, t) {
    this.frozen = { clip, t };
    this.mixer.apply([{ clip, t: t * this.mixer.duration(clip), w: 1, layer: 'both' }]);
  }

  // ---- per frame
  // s: {speed, walk, run, crouch (gait speeds, m/s), vy, grounded, crouched, moveAngle (rad, body-relative),
  //     aimPitch (deg), aimYawOffset (rad)}
  update(dt, s) {
    if (this.frozen) return;
    this.speed = s.speed;
    this.gripBlend = Math.min(1, this.gripBlend + dt / 0.25);
    const M = this.motion, wv = s.walk, rv = s.run, th = s.moveAngle ?? 0;
    const crouch = !!(s.crouched && M.sets.crouch);
    if (s.crouched && !crouch) this.missing.add('crouch');
    // gait phase: distance over stride
    const b = smooth((s.speed - wv) / (rv - wv));
    const stride = crouch ? strideOf(M, 'crouch', th)
      : THREE.MathUtils.lerp(strideOf(M, 'walk', th) * (wv / (M.gaitSpeed('walk') || wv)) ** 0.5, strideOf(M, 'run', th), b);
    this.phase = (this.phase + (s.speed / Math.max(stride || 0, 0.4)) * dt) % 1;       // no gait clip: no stride
    this.idleTime += dt;
    // air
    const A = this.air;
    if (A.active) {
      const dur = this.mixer.duration(A.clip);
      if (!A.scrub) A.t = Math.min(A.t + dt, A.take);
      else A.t = Math.max(A.t, A.take + THREE.MathUtils.clamp((A.vy0 - s.vy) / (2 * A.vy0), 0, 1) * (dur - A.take - 0.02));
    } else if (!s.grounded) {                     // walked off a ledge: fall pose without the jump
      Object.assign(A, { active: true, clip: this.have(this.clipFor('jump_up')), take: 0, t: 0.5 * this.mixer.duration(this.have(this.clipFor('jump_up'))), scrub: true, vy0: 6 });
    }
    // safety net: on the ground for a moment with no landing seen (anything that sets grounded without 'land')
    A.groundT = A.active && A.scrub && s.grounded ? (A.groundT ?? 0) + dt : 0;
    if (A.groundT > 0.15) A.active = false;
    A.w = THREE.MathUtils.clamp(A.w + (A.active ? dt / 0.08 : -dt / 0.12), 0, 1);
    // long falls: blend from the jump clip's descent into the falling loop
    const falling = A.active && (s.airTime ?? 0) > 0.55 && s.vy < -5 && this.has(this.clipFor('fall'));
    A.fallW = THREE.MathUtils.clamp((A.fallW ?? 0) + (falling ? dt / 0.35 : -dt / 0.1), 0, 1);
    A.fallT = falling || A.fallW > 0 ? (A.fallT ?? 0) + dt : 0;

    // samples, lowest first; each overlay scales everything beneath it on the layers it takes
    const S = [];
    let residual = 0;
    const loco = (grip, gw) => {
      const base = (1 - A.w) * gw;
      const add = (clip, w, t, layer = 'both') => { if (w > 1e-3) S.push({ clip, t, w, layer }); };
      const timeOf = (clip) => ((this.phase + (M.events[clip]?.lstep ?? 0)) % 1) * this.mixer.duration(clip);
      const idleClip = crouch ? 'crouch_idle' : 'idle';
      const moveSets = crouch ? [['crouch', smooth(s.speed / (s.crouch ?? 1.5))]]
        : [['walk', (1 - b) * smooth(s.speed / wv)], ['run', b * smooth(s.speed / wv)]];
      const idleW = 1 - moveSets.reduce((acc, [, w]) => acc + w, 0);
      const ic = this.have(M.clipFor(idleClip, grip));
      add(ic, idleW * base, this.idleTime % (this.mixer.duration(ic) || 1));
      for (const [set, w] of moveSets) {
        if (w <= 1e-3) continue;
        const blend = dirBlend(M.sets[set], th);
        const fwd = this.have(M.clipFor(set, grip));
        if (!blend) { add(fwd, w * base, timeOf(fwd)); continue; }
        residual += blend.residual * w;
        const armedUpper = grip && fwd.includes('@');      // legs: directional; upper body: the grip's forward clip
        for (const part of blend.parts) add(part.clip, part.w * w * base, timeOf(part.clip), armedUpper ? 'lo' : 'both');
        if (armedUpper) add(fwd, w * base, timeOf(fwd), 'up');
      }
      if (A.w > 0 && A.clip) {
        const fw = A.fallW ?? 0, fc = this.have(M.clipFor('fall', grip)), jc = this.have(M.clipFor('jump_up', grip));
        const armed = jc?.includes('@');              // armed: keep the grip's upper body, fall with the legs only
        if (armed) S.push({ clip: jc, t: A.t, w: A.w * gw, layer: 'up' });
        S.push({ clip: jc, t: A.t, w: A.w * gw * (1 - fw), layer: armed ? 'lo' : 'both' });
        if (fw > 0) S.push({ clip: fc, t: A.fallT % (this.mixer.duration(fc) || 1), w: A.w * gw * fw, layer: armed ? 'lo' : 'both' });
      }
    };
    if (this.gripBlend < 1 && this.prevGrip !== this.grip) loco(this.prevGrip, 1 - this.gripBlend);
    loco(this.grip, this.prevGrip !== this.grip ? this.gripBlend : 1);

    for (const o of [...this.overlays]) {
      const t0 = o.t;
      o.t += dt * o.rate;
      const end = this.endOf(o);
      for (const [ev, ph] of Object.entries(o.events)) {
        if (t0 < ph * o.dur && o.t >= ph * o.dur) this.handlers[ev]?.(o.name, ev);
      }
      if (o.loop && o.t >= o.dur) { o.t %= o.dur; o.looped = true; }
      if (o.next && !o.spawned && o.t >= end - o.fadeOut) {
        o.spawned = true;
        const nx = typeof o.next === 'string' ? { name: o.next } : o.next;
        this.overlay(nx.name, { lower: o.lower, fadeIn: o.fadeOut, ...nx });
      }
      if (!o.loop && o.t >= end) { this.overlays.splice(this.overlays.indexOf(o), 1); continue; }
      const env = (o.looped ? 1 : smooth(o.t / o.fadeIn)) * (o.loop ? 1 : smooth((end - o.t) / o.fadeOut)) * o.weight;
      o.env = env;
      if (o.keepLegs === false && s.speed > 0.6) o.lower = Math.max(0, o.lower - dt * 5);
      for (const [layer, w] of [['up', env * (o.upper ?? 1)], ['lo', env * o.lower]]) {
        if (w <= 1e-3) continue;
        for (const x of S) if (x.layer === layer || x.layer === 'both') {
          if (x.layer === 'both') { S.push({ ...x, layer: 'up' }); x.layer = 'lo'; }
          if (x.layer === layer) x.w *= 1 - w;
        }
        S.push({ clip: o.clip, t: Math.min(o.t, o.dur - 1e-3), w, layer });
      }
    }
    const rest = this.have('idle');
    this.mixer.apply(whole(S, (c) => this.has(c), { clip: rest, t: this.idleTime % (this.mixer.duration(rest) || 1) }, this.missing));      // never a part of the bind pose

    const moving = THREE.MathUtils.clamp(s.speed / 0.5, 0, 1) * (1 - A.w) * (this.overlays.some((o) => o.lower > 0.5) ? 0 : 1);
    this.warp += (THREE.MathUtils.clamp(residual, -1.2, 1.2) * moving - this.warp) * Math.min(1, dt * 10);
    this.guard.restore();
    // overlays authored standing (frame: true, i.e. strikes): their upper body goes back on the clip's own hips
    let frame = null;
    const fo = this.overlays.filter((o) => o.frame && o.env > 1e-3).pop();
    if (fo && this.model.bones.Hips && this.mixer.sampleQuat(fo.clip, 'Hips', Math.min(fo.t, fo.dur), this._fq ??= new THREE.Quaternion())) {
      this.model.bones.Hips.parent.getWorldQuaternion(this._fp ??= new THREE.Quaternion());
      frame = { q: this._fp.multiply(this._fq), w: fo.env * (1 - Math.min(1, fo.lower)) };
    }
    const fh = this.fingerHold;
    if (fh && this.has(fh.clip)) for (const b of fh.bones) {
      const bone = this.model.bones[b];
      if (bone && this.mixer.sampleQuat(fh.clip, b, fh.t ?? 0, this._hq ??= new THREE.Quaternion())) bone.quaternion.slerp(this._hq, this.gripBlend);
    }
    postPose(this.model.root, this.model.bones, { moving, warp: this.warp, aimPitch: s.aimPitch, aimPitchWeight: s.aimPitchWeight,
      aimYawOffset: s.aimYawOffset, strikePitch: s.strikePitch, frame, aimLine: s.aimLine, reach: s.reach });
    this.guard.commit();
  }
}
