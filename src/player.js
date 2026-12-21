// Player: actions -> physics capsule -> animation. Shooter-style control: the camera's yaw is the aim, the body
// turns to face it whenever you move, aim or attack (and turns in place past a threshold when idle), and
// movement is camera-relative with separate forward / sideways / backward speeds. The capsule (physics.js)
// owns position; the Character only shows it, and gets the move direction relative to the body so the legs
// can turn toward travel while the chest stays on the aim.
import * as THREE from 'three';
import { CharacterController } from './physics.js';

// Tuning from reports/Fortnite movement camera and controls.md (measured / Lyra values; estimates marked). m/s, degrees.
export const TUNING = {
  walk: 1.6,                     // slow walk (light stick tilt / walk modifier)
  run: 5.5,                      // default movement speed (forward), measured ~5.48
  sprint: 6.5,                   // forward sprint, measured ~6.47
  sideMul: 0.9, backMul: 0.75,   // multipliers for pure sideways / backwards input
  sprintCone: 50,                // sprint only applies within this angle of forward
  crouchMul: 0.55, aimMul: 0.6, attackMul: 0.85,
  sprintMode: 'hold',            // 'hold' | 'toggle' | 'auto'
  crouchMode: 'toggle',          // 'hold' | 'toggle'
  jumpHeight: 1.1,               // m
  faceRate: 20,                  // 1/s: how hard the body tracks the camera yaw while moving / aiming
  turnInPlace: 90,               // idle: feet stay planted until the aim is this far off (Lyra ~90; 50 while aiming)
  turnInPlaceRate: 8,
  jumpBuffer: 0.15,
  // slide (crouch while sprinting): keeps speed on the flat for a while, gains it downhill
  slide: { minSpeed: 4.0, flatDecel: 1.2, slopeAccel: 0.6, endSpeed: 2.2, maxTime: 2.5, steerRate: 1.5, traction: 0.08 },
  // mantle: ledges in this height range are climbed when you jump / fall into them while moving toward them
  mantle: { min: 0.5, max: 2.2, reach: 0.55, vaultMax: 1.1 },
  capsule: { radius: 0.28, height: 1.70, crouchHeight: 1.15 },
  anim: { walk: 1.5, run: 5.5 },  // speeds at which the walk / run clips are fully weighted
};

const _f = new THREE.Vector3(), _r = new THREE.Vector3(), _dir = new THREE.Vector3();
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

export class Player {
  constructor(world, character, { position, tuning = {} } = {}) {
    this.t = { ...TUNING, ...tuning };
    this.world = world;
    this.hero = character;
    this.body = world.add(new CharacterController({ position, radius: this.t.capsule.radius, height: this.t.capsule.height }));
    this.facing = character.root.rotation.y;        // radians, three.js yaw (0 = +Z)
    this.jumpQueued = -1;
    this.takeoffIn = -1;
    this.rootMotion = new THREE.Vector3();
    this.sprinting = false; this.sprintLatched = false;
    this.crouched = false;
    this.aiming = false;
    this.turning = false;
    this.sliding = null;      // {t, dir: Vector3, speed}
    this.mantling = null;     // {clip, t, dur, from, to, rise, track, yaw}
  }

  // ledge in front: wall at chest height, a walkable top within reach, and room to stand on it
  _findLedge(dir) {
    const { body, t } = this, M = t.mantle, p = body.position;
    const o = new THREE.Vector3(p.x, p.y + 0.9, p.z);
    const wall = this.world.raycast(o, dir, body.radius + M.reach);
    if (!wall || Math.abs(wall.normal.y) > 0.5) return null;
    const into = new THREE.Vector3(-wall.normal.x, 0, -wall.normal.z).normalize();
    const top0 = wall.point.clone().addScaledVector(into, body.radius + 0.1);
    top0.y = p.y + M.max + 0.1;
    const top = this.world.raycast(top0, new THREE.Vector3(0, -1, 0), M.max + 0.1);
    if (!top || top.normal.y < 0.7) return null;
    const h = top.point.y - p.y;
    if (h < M.min || h > M.max) return null;
    const clear = this.world.raycast(top.point.clone().add(new THREE.Vector3(0, 0.05, 0)), new THREE.Vector3(0, 1, 0), body.height);
    if (clear) return null;
    return { h, to: top.point.clone(), into, wall: wall.point.clone() };
  }

  // scripted climb: the capsule follows the clip's own root path, warped to land exactly on the ledge
  _startMantle(m) {
    const { body, hero, t } = this;
    const clip = m.h <= t.mantle.vaultMax && this.sprinting && hero.has('vault') ? 'vault' : m.h < 1.4 ? 'mantle_1m' : 'mantle_2m';
    const name = hero.has(clip) ? clip : (hero.has('mantle_1m') ? 'mantle_1m' : null);
    const track = name ? hero.meta.root_motion?.[hero.clipFor(name)] : null;
    const dur = name ? hero.duration(name) : 0.5;
    this.facing = Math.atan2(m.into.x, m.into.z);
    body.kinematic = true; body.velocity.set(0, 0, 0);
    this.sliding = null; this.crouched = false; body.traction = 1;
    this.mantling = { name, t: 0, dur, from: body.position.clone(), to: m.to.clone(), track,
      riseEnd: track ? Math.max(...track.y) : 1, fwdEnd: track ? track.z[track.z.length - 1] : 1 };
    if (name) hero.overlay(name, { lower: 1, fadeIn: 0.06, fadeOut: 0.15 });
    return this._mantleStep(0);
  }

  _mantleStep(dt) {
    const { body, hero } = this, M = this.mantling;
    M.t += dt;
    const u = Math.min(1, M.t / M.dur);
    let fy, fz;
    if (M.track) {           // sample the clip's root path, normalized to 0..1 in rise and forward travel
      const tr = M.track, x = u * (tr.t.length - 1), i = Math.min(Math.floor(x), tr.t.length - 2), f = x - i;
      fy = THREE.MathUtils.lerp(tr.y[i], tr.y[i + 1], f) / (M.riseEnd || 1);
      fz = THREE.MathUtils.lerp(tr.z[i], tr.z[i + 1], f) / (M.fwdEnd || 1);
    } else { fy = Math.min(1, u * 1.6); fz = Math.max(0, (u - 0.5) * 2); }
    const rise = M.to.y - M.from.y;
    body.position.set(THREE.MathUtils.lerp(M.from.x, M.to.x, fz), M.from.y + rise * THREE.MathUtils.clamp(fy, 0, 1.05),
      THREE.MathUtils.lerp(M.from.z, M.to.z, fz));
    body.prev.copy(body.position);
    if (u >= 1) {
      body.position.copy(M.to); body.prev.copy(M.to);
      body.kinematic = false; body.grounded = true; body.velocity.set(0, 0, 0);
      this.mantling = null;
    }
    hero.root.position.copy(body.position);
    hero.root.rotation.y = this.facing;
    hero.update(dt, { speed: 0, walk: this.t.anim.walk, run: this.t.anim.run, vy: 0, grounded: true, moveAngle: 0, aimPitch: 0, aimYawOffset: 0 });
    return hero.root.position;
  }

  get jumpSpeed() { return Math.sqrt(2 * -this.world.gravity * this.t.jumpHeight); }

  // input: an Input (actions), cam: ThirdPersonCamera
  update(dt, input, cam) {
    const { body, hero, t } = this;
    if (this.mantling) return this._mantleStep(dt, cam);
    // ---- intents
    const mx = input.axis('moveX'), my = input.axis('moveY');
    const mag = Math.min(1, Math.hypot(mx, my));
    this.aiming = input.down('aim');
    const attacking = !!hero.busy;
    if (input.pressed('fire')) hero.attack();
    if (input.pressed('jump')) this.jumpQueued = 0;
    if (t.crouchMode === 'toggle' ? input.pressed('crouch') : true) {
      this.crouched = t.crouchMode === 'toggle' ? !this.crouched : input.down('crouch');
    }
    if (t.sprintMode === 'toggle' && input.pressed('sprint')) this.sprintLatched = !this.sprintLatched;
    const wantSprint = t.sprintMode === 'auto' ? !input.down('sprint') : t.sprintMode === 'toggle' ? this.sprintLatched : input.down('sprint');

    // ---- direction: camera-relative wish, then its angle relative to where the body will face
    cam.basis(_f, _r);
    _dir.set(0, 0, 0).addScaledVector(_f, my).addScaledVector(_r, mx);
    if (mag > 0) _dir.normalize();
    const aimYaw = THREE.MathUtils.degToRad(cam.yaw);
    const moveYaw = Math.atan2(_dir.x, _dir.z);
    const rel = mag > 0 ? wrap(moveYaw - aimYaw) : 0;       // 0 forward, ±π/2 strafe, π back

    // sprint: forward-ish only; aiming, attacking and crouching cancel it
    this.sprinting = wantSprint && mag > 0.5 && Math.abs(rel) < THREE.MathUtils.degToRad(t.sprintCone) &&
      !this.aiming && !attacking && !this.crouched && body.grounded;
    if (this.sprinting && this.crouched) this.crouched = false;
    if (!wantSprint) this.sprintLatched = false;

    // speed: run by default, scaled by direction (forward -> side -> back), stance and actions
    const a = Math.abs(rel) / Math.PI;                       // 0 fwd .. 0.5 side .. 1 back
    const dirMul = a <= 0.5 ? THREE.MathUtils.lerp(1, t.sideMul, a * 2) : THREE.MathUtils.lerp(t.sideMul, t.backMul, (a - 0.5) * 2);
    let speed = (this.sprinting ? t.sprint : mag < 0.5 ? t.walk : t.run) * dirMul;
    if (this.crouched) speed *= t.crouchMul;
    if (this.aiming) speed *= t.aimMul;
    if (attacking) speed *= t.attackMul;
    body.wishVelocity.copy(_dir).multiplyScalar(speed * Math.min(1, mag * 1.5));

    // ---- slide: crouch pressed while sprinting fast enough; ends on jump / sprint / crouch again / speed loss
    const hvNow = Math.hypot(body.velocity.x, body.velocity.z);
    if (!this.sliding && input.pressed('crouch') && (this.sprinting || hvNow > t.slide.minSpeed) && body.grounded && hvNow > t.slide.minSpeed * 0.8) {
      this.sliding = { t: 0, dir: new THREE.Vector3(body.velocity.x, 0, body.velocity.z).normalize(), speed: Math.max(hvNow, t.run) };
      this.crouched = true; this.sprinting = false;
      hero.overlay('slide_start', { lower: 1, fadeIn: 0.08, fadeOut: 0.1, next: { name: 'slide', loop: true, fadeIn: 0.1, fadeOut: 0.15 } });
    }
    if (this.sliding) {
      const S = this.sliding, n = body.groundNormal;
      S.t += dt;
      const downhill = -(n.x * S.dir.x + n.z * S.dir.z) * -1;      // >0 when the ground falls away ahead
      S.speed += (Math.max(-1, downhill) * 9.8 * t.slide.slopeAccel - t.slide.flatDecel) * dt;
      // gentle steering toward the stick
      if (mag > 0) {
        const cross = S.dir.x * _dir.z - S.dir.z * _dir.x, ang = Math.atan2(-cross, S.dir.dot(_dir));
        S.dir.applyAxisAngle(THREE.Object3D.DEFAULT_UP, THREE.MathUtils.clamp(ang, -1, 1) * t.slide.steerRate * dt);
      }
      body.traction = t.slide.traction;
      body.wishVelocity.copy(S.dir).multiplyScalar(S.speed);
      body.velocity.x = S.dir.x * S.speed; body.velocity.z = S.dir.z * S.speed;
      const end = S.speed < t.slide.endSpeed || (S.t > t.slide.maxTime && downhill <= 0.02) || !body.grounded ||
        input.pressed('jump') || input.pressed('sprint') || (S.t > 0.2 && input.pressed('crouch'));
      if (end) {
        this.sliding = null; body.traction = 1;
        hero.stop('slide'); hero.stop('slide_start');
        if (body.grounded && !input.pressed('jump')) hero.overlay('slide_end', { lower: 1, fadeIn: 0.1, fadeOut: 0.2 });
        if (input.pressed('sprint') || input.pressed('jump')) this.crouched = false;
      } else {
        this.crouched = true;
      }
    }

    // ---- mantle: moving toward a ledge while jumping / airborne
    if (!this.sliding && (input.pressed('jump') || !body.grounded) && mag > 0.3) {
      const m = this._findLedge(_dir);
      if (m) { this.jumpQueued = -1; this.takeoffIn = -1; return this._startMantle(m, cam); }
    }

    // ---- facing: lock to the aim while moving / aiming / attacking; idle turns in place past a threshold
    let d = wrap(aimYaw - this.facing);
    if (this.sliding) {
      d = wrap(Math.atan2(this.sliding.dir.x, this.sliding.dir.z) - this.facing);   // slide faces its travel
      this.facing += d * Math.min(1, dt * 12);
    } else if (mag > 0 || this.aiming || attacking || hero.overlays.length) {
      this.facing += d * Math.min(1, dt * t.faceRate);
      this.turning = false;
    } else {
      if (Math.abs(d) > THREE.MathUtils.degToRad(t.turnInPlace)) this.turning = true;
      if (this.turning) {
        this.facing += d * Math.min(1, dt * t.turnInPlaceRate);
        if (Math.abs(d) < 0.05) this.turning = false;
      }
    }
    this.facing = wrap(this.facing);

    // ---- capsule height for crouch (only stand up if there's room)
    const wantH = this.crouched ? t.capsule.crouchHeight : t.capsule.height;
    if (wantH > body.height) {
      const p = body.position;
      const hit = this.world.raycast(new THREE.Vector3(p.x, p.y + body.height - 0.05, p.z), new THREE.Vector3(0, 1, 0), wantH - body.height + 0.05);
      if (hit) this.crouched = true; else body.height = wantH;
    } else body.height = wantH;

    // ---- jump: buffered request -> anticipation (clip crouch) -> impulse at take-off
    if (this.jumpQueued >= 0) {
      this.jumpQueued += dt;
      if (this.takeoffIn < 0 && body.canJump() && !this.crouched) { this.takeoffIn = hero.jumpStart(); this.jumpQueued = -1; }
      else if (this.jumpQueued > t.jumpBuffer) this.jumpQueued = -1;
    }
    if (this.takeoffIn >= 0) {
      this.takeoffIn -= dt;
      if (this.takeoffIn < 0) { if (body.jump(this.jumpSpeed)) hero.takeoff(this.jumpSpeed); else hero.land(0); }
    }

    // ---- physics
    body.external.copy(this.rootMotion).divideScalar(Math.max(dt, 1e-3));
    this.world.update(dt);
    body.external.set(0, 0, 0);
    for (const e of body.events.splice(0)) if (e.type === 'land') hero.land(e.speed);

    // ---- show
    body.interpolated(hero.root.position);
    hero.root.rotation.y = this.facing;
    const hv = Math.hypot(body.velocity.x, body.velocity.z);
    // travel direction relative to the body (for leg orientation warping / directional clips)
    const velYaw = hv > 0.2 ? Math.atan2(body.velocity.x, body.velocity.z) : moveYaw;
    const grounded = body.grounded || this.takeoffIn >= 0;
    const rm = hero.update(dt, {
      speed: grounded ? hv : hv * 0.5, walk: t.anim.walk, run: t.anim.run, vy: body.velocity.y, grounded,
      moveAngle: hv > 0.2 || mag > 0 ? wrap(velYaw - this.facing) : 0,
      aimPitch: cam.pitch, aimYawOffset: wrap(aimYaw - this.facing), crouch: t.run * t.crouchMul,
      aiming: this.aiming, crouched: this.crouched, sprinting: this.sprinting,
    });
    this.rootMotion.set(0, 0, 0);
    if (rm) this.rootMotion.set(rm.x, 0, rm.z).applyAxisAngle(THREE.Object3D.DEFAULT_UP, this.facing);
    return hero.root.position;
  }
}
