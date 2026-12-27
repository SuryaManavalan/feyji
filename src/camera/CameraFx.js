// Camera feel on top of the third-person boom: recoil kicks (a spring that snaps the view up and settles back) and
// trauma shake (decays; shake = trauma^2, so small knocks stay small). Applied after the boom each frame
// (CameraSystem); the aim ray is read off the camera, so a kick briefly lifts the aim too, as recoil does.
//   kick(pitchDeg, yawDeg)   an impulse: the view jumps by about that much and comes back in ~0.2 s
//   trauma(amount 0..1)      shake; hits taken, kills
import * as THREE from 'three';

const D = THREE.MathUtils.degToRad;

export class CameraFx {
  constructor({ stiffness = 260, damping = 26, maxShake = 2.2, decay = 1.8 } = {}) {
    Object.assign(this, { stiffness, damping, maxShake, decay });
    this.off = new THREE.Vector2(); this.vel = new THREE.Vector2(); this.t = 0; this.amount = 0;
  }
  // the spring reaches roughly the given degrees at its peak
  kick(pitchDeg, yawDeg = 0) { this.vel.x += pitchDeg * 20; this.vel.y += yawDeg * 20; }
  trauma(a) { this.amount = Math.min(1, this.amount + a); }
  apply(camera, dt) {
    dt = Math.min(dt, 1 / 30);
    this.t += dt;
    const ax = -this.stiffness * this.off.x - this.damping * this.vel.x, ay = -this.stiffness * this.off.y - this.damping * this.vel.y;
    this.vel.x += ax * dt; this.vel.y += ay * dt; this.off.addScaledVector(this.vel, dt);
    this.amount = Math.max(0, this.amount - this.decay * dt);
    const s = this.amount * this.amount * this.maxShake, t = this.t;
    const sx = s * Math.sin(t * 37.1 + Math.sin(t * 11.3)), sy = s * Math.sin(t * 29.7 + 1.3), sz = s * 0.6 * Math.sin(t * 23.3 + 2.1);
    if (Math.abs(this.off.x) + Math.abs(this.off.y) + s < 1e-4) return;
    camera.rotateY(D(this.off.y + sy));
    camera.rotateX(D(this.off.x + sx));
    camera.rotateZ(D(sz));
  }
}
