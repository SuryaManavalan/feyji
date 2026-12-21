// Player: input -> physics capsule -> animation. The capsule (physics.js) owns where the character is;
// the Character (character.js) only shows it. Animation reads speed / air state back from the capsule,
// and one-shots may hand root motion (the slash's lunge) back to the capsule.
import * as THREE from 'three';
import { CharacterController } from './physics.js';

export const TUNING = {
  walk: 1.5, run: 5.0,            // m/s
  attackMove: 0.8,               // speed multiplier while an attack plays
  jumpHeight: 1.1,               // m
  turnRate: 12, attackTurnRate: 4,
  jumpBuffer: 0.15,              // s: a jump pressed this long before landing still fires
};

const _fwd = new THREE.Vector3(), _right = new THREE.Vector3(), _dir = new THREE.Vector3(), _p = new THREE.Vector3();

export class Player {
  constructor(world, character, { position, tuning = {} } = {}) {
    this.t = { ...TUNING, ...tuning };
    this.world = world;
    this.hero = character;
    this.body = world.add(new CharacterController({ position, radius: 0.28, height: (character.meta.height ?? 1.72) * 0.98 }));
    this.facing = character.root.rotation.y;
    this.jumpQueued = -1;     // seconds since a jump was requested (buffer)
    this.takeoffIn = -1;      // anticipation countdown before the feet leave the ground
    this.rootMotion = new THREE.Vector3();
    this.running = false;
  }

  get jumpSpeed() { return Math.sqrt(2 * -this.world.gravity * this.t.jumpHeight); }

  attack() { return this.hero.attack(); }
  jump() { this.jumpQueued = 0; }

  // input: {forward, right} in [-1, 1], run (bool); camera: for camera-relative movement
  update(dt, input, camera) {
    const { body, hero, t } = this;
    // movement wish, camera-relative
    camera.getWorldDirection(_fwd); _fwd.y = 0; _fwd.normalize();
    _right.crossVectors(_fwd, THREE.Object3D.DEFAULT_UP).normalize();
    _dir.set(0, 0, 0).addScaledVector(_fwd, input.forward).addScaledVector(_right, input.right);
    const mag = Math.min(1, _dir.length());
    if (mag > 0) _dir.normalize();
    const speed = (input.run ? t.run : t.walk) * mag * (hero.busy ? t.attackMove : 1);
    body.wishVelocity.copy(_dir).multiplyScalar(speed);

    // jump: buffered request -> anticipation (crouch from the clip) -> take-off impulse
    if (this.jumpQueued >= 0) {
      this.jumpQueued += dt;
      if (this.takeoffIn < 0 && body.canJump()) { this.takeoffIn = hero.jumpStart(); this.jumpQueued = -1; }
      else if (this.jumpQueued > t.jumpBuffer) this.jumpQueued = -1;
    }
    if (this.takeoffIn >= 0) {
      this.takeoffIn -= dt;
      if (this.takeoffIn < 0) {
        if (body.jump(this.jumpSpeed)) hero.takeoff(this.jumpSpeed);
        else hero.land(0);
      }
    }

    // root motion from the previous frame's animation, applied as velocity over this frame
    body.external.copy(this.rootMotion).divideScalar(Math.max(dt, 1e-3));
    this.world.update(dt);
    body.external.set(0, 0, 0);
    for (const e of body.events.splice(0)) {
      if (e.type === 'land') hero.land(e.speed);
    }

    // show: interpolated capsule position, facing toward travel
    body.interpolated(hero.root.position);
    const hv = Math.hypot(body.velocity.x, body.velocity.z);
    if (mag > 0 && hv > 0.05) {
      const target = Math.atan2(_dir.x, _dir.z);
      let d = target - this.facing;
      d = Math.atan2(Math.sin(d), Math.cos(d));
      this.facing += d * Math.min(1, dt * (hero.busy ? t.attackTurnRate : t.turnRate));
    }
    hero.root.rotation.y = this.facing;
    const rm = hero.update(dt, { speed: body.grounded || this.takeoffIn >= 0 ? hv : hv * 0.5, walk: t.walk, run: t.run,
      vy: body.velocity.y, grounded: body.grounded || this.takeoffIn >= 0 });
    this.rootMotion.set(0, 0, 0);
    if (rm) this.rootMotion.set(rm.x, 0, rm.z).applyAxisAngle(THREE.Object3D.DEFAULT_UP, this.facing);
    return hero.root.position;
  }

  get position() { return _p.copy(this.hero.root.position); }
}
