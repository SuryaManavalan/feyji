// Over-the-shoulder third-person camera. Yaw/pitch come from look input; the camera sits on a boom behind a pivot
// at the character's upper chest, shifted to the right shoulder. Profiles (hip / aim / crouch / sprint) are data
// and blend with a time constant. A ray from the pivot pulls the camera in front of walls; the aim point is the
// first hit along the camera's centre ray (third-person shooters fire along that ray, not along the gun barrel).
import * as THREE from 'three';
import { CAMERA } from './profiles.js';

// profile at a pitch -> flat {pivot, fov, back, right, up}
function sampleProfile(p, pitch) {
  const k = p.keys;
  let i = 0;
  while (i < k.length - 2 && pitch > k[i + 1][0]) i++;
  const f = THREE.MathUtils.clamp((pitch - k[i][0]) / (k[i + 1][0] - k[i][0]), 0, 1);
  const L = (j) => THREE.MathUtils.lerp(k[i][j], k[i + 1][j], f);
  return { pivot: p.pivot, fov: p.fov, distance: L(1), right: L(2), up: L(3) };
}
const KEYS = ['distance', 'right', 'up', 'pivot', 'fov'];
const _q = new THREE.Quaternion(), _e = new THREE.Euler(0, 0, 0, 'YXZ');
const _pivot = new THREE.Vector3(), _want = new THREE.Vector3(), _dir = new THREE.Vector3(), _off = new THREE.Vector3();

const passing = (c) => c.body && c.body.bound < 1.2;      // loose rubble doesn't push the camera about

export class ThirdPersonCamera {
  constructor(camera, world, cfg = CAMERA) {
    Object.assign(this, { camera, world, cfg });
    this.yaw = 0;            // degrees; 0 looks down +Z (the direction the character spawns facing)
    this.pitch = -10;
    this.side = 1;           // +1 right shoulder, -1 left
    this.sideBlend = 1;
    this.profile = 'hip';
    this.cur = sampleProfile(cfg.profiles.hip, this.pitch);
    this.boom = this.cur.distance;     // current (collision-limited) boom length
    this.aimPoint = new THREE.Vector3();
    this.aimHit = null;
  }

  look(dxDeg, dyDeg) {
    this.yaw -= dxDeg;
    this.pitch = THREE.MathUtils.clamp(this.pitch + dyDeg, this.cfg.pitchMin, this.cfg.pitchMax);
  }
  swapShoulder() { this.side *= -1; }

  // yaw-only forward / right vectors on the ground plane (for camera-relative movement)
  basis(fwd, right) {
    const y = THREE.MathUtils.degToRad(this.yaw);
    fwd.set(Math.sin(y), 0, Math.cos(y));
    right.set(-Math.cos(y), 0, Math.sin(y));
  }

  // target: the character's feet position
  update(dt, target) {
    const c = this.cfg, p = sampleProfile(c.profiles[this.profile] ?? c.profiles.hip, this.pitch);
    const tighter = p.distance < this.cur.distance - 0.01;
    const k = 1 - Math.exp(-dt * 3 / (tighter ? c.blendIn : c.blendOut));   // ~95% of the way in blendIn/Out
    for (const key of KEYS) this.cur[key] += (p[key] - this.cur[key]) * k;
    this.sideBlend += (this.side - this.sideBlend) * k;
    _e.set(THREE.MathUtils.degToRad(this.pitch), THREE.MathUtils.degToRad(this.yaw + 180), 0);
    _q.setFromEuler(_e);
    // pivot + shoulder offset in camera space (three cameras look down -Z, so +Z is "behind")
    // vertical follow: critically damped spring (smooth velocity, no jolt per stair step), lag capped
    if (this.followY === undefined || !(c.lagY > 0)) { this.followY = target.y; this.followVY = 0; }
    else {
      const w = 2 / c.lagY, x = w * dt, e = 1 / (1 + x + 0.48 * x * x + 0.235 * x * x * x);   // SmoothDamp
      const d = this.followY - target.y, t = (this.followVY + w * d) * dt;
      this.followVY = (this.followVY - w * t) * e;
      this.followY = target.y + (d + t) * e;
      if (Math.abs(this.followY - target.y) > c.maxLagY) {
        this.followY = target.y + Math.sign(this.followY - target.y) * c.maxLagY;
        this.followVY = (target.y - (this.prevTargetY ?? target.y)) / Math.max(dt, 1e-4);   // ride along
      }
    }
    this.prevTargetY = target.y;
    _pivot.set(target.x, this.followY + this.cur.pivot, target.z);
    _off.set(this.cur.right * this.sideBlend, this.cur.up, this.cur.distance).applyQuaternion(_q);
    _want.copy(_pivot).add(_off);
    // collision: shoulder point first (so the camera never pops to the other side of a thin wall), then the boom
    _dir.copy(_want).sub(_pivot);
    const len = _dir.length(); _dir.divideScalar(len);
    const hit = this.world.raycast(_pivot, _dir, len + c.collisionMargin, undefined, passing);
    const allowed = hit ? Math.max(0.15, hit.distance - c.collisionMargin) : len;
    this.boom = allowed < this.boom ? allowed : this.boom + (allowed - this.boom) * Math.min(1, dt * 3 / c.recoverTime);
    this.camera.position.copy(_pivot).addScaledVector(_dir, Math.min(this.boom, len));
    this.camera.quaternion.copy(_q);
    // FOV: horizontal degrees -> vertical for this aspect
    const h = THREE.MathUtils.degToRad(this.cur.fov * c.hfov / 80);   // hfov scales the whole profile set
    const v = THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(h / 2) / this.camera.aspect));
    if (Math.abs(this.camera.fov - v) > 0.01) { this.camera.fov = v; this.camera.updateProjectionMatrix(); }
    // aim point: first world hit along the view centre (from the camera, ignoring the space behind the pivot)
    this.camera.getWorldDirection(_dir);
    const start = _off.copy(this.camera.position).addScaledVector(_dir, this.boom);
    this.aimHit = this.world.raycast(start, _dir, 300);
    this.aimPoint.copy(start).addScaledVector(_dir, this.aimHit ? this.aimHit.distance : 300);
  }
}
