// Procedural pose layers applied after the sampled pose:
//   1. orientation warp: turn the hips toward travel the directional clips don't cover
//   2. hip counter-warp: library strafes turn the whole body; bring the hips halfway back (legs run crab-wise)
//   3. chest lock: while moving, twist the spine so the shoulders square up to the aim
//   4. aim offset: yaw twist toward the camera (feet planted while idle) and pitch to look up / down
// Upper-body overlays that must keep their authored geometry (strikes) set s.frame = {q, w}: the hips rotation
// the clip was authored on (world); the spine is put back on that frame, so running legs / warps don't skew
// where the strike lands, and the chest lock yields to it.
// The chest lock only squares the shoulders: bones the clip already holds steady in the world (the head looking
// ahead, a weapon hand's carry) are put back where they were, or they'd swing with every step.
import * as THREE from 'three';
import { wrapAngle } from './locomotion.js';

const _up = new THREE.Vector3(0, 1, 0), _ax = new THREE.Vector3(), _pq = new THREE.Quaternion(), _rq = new THREE.Quaternion();
const _la = new THREE.Vector3(), _lb = new THREE.Vector3(), _iq = new THREE.Quaternion();

// yaw (three.js convention, 0 = +Z) of the facing implied by a left/right bone pair (shoulders, thighs)
export function lineYaw(left, right) {
  left.getWorldPosition(_la); right.getWorldPosition(_lb);
  const dx = _la.x - _lb.x, dz = _la.z - _lb.z;          // points to the character's left
  return Math.atan2(-dz, dx);                             // forward = left x up
}

// rotate a bone by angle about a world-space axis (children follow); keeps world matrices current
export function rotateWorld(bone, axis, angle) {
  bone.parent.getWorldQuaternion(_pq);
  _rq.setFromAxisAngle(axis, angle);
  _iq.copy(_pq).invert();
  bone.quaternion.premultiply(_iq.multiply(_rq).multiply(_pq));
  bone.updateMatrixWorld(true);
}

export const SPINE_CHAIN = [['Spine', 0.3], ['Spine1', 0.35], ['Spine2', 0.35]];
export const PROCEDURAL_BONES = ['Hips', 'Spine', 'Spine1', 'Spine2', 'Neck', 'Head', 'RightHand', 'LeftHand', 'LeftHandFingers', 'LeftHandThumb'];
export const STEADY_BONES = ['Head', 'RightHand'];

// The procedural layers rotate bones on top of the sampled pose. three.js' mixer only writes a bone when its
// sampled value differs from the last one it wrote, so on frames where the clip value is unchanged the bone
// still holds last frame's *adjusted* rotation and the adjustment would stack up (the torso spins). PoseGuard
// remembers each bone's clean pose and what we left in it; if the mixer didn't overwrite it, restore the clean pose.
export class PoseGuard {
  constructor(bones, names = PROCEDURAL_BONES) {
    this.bones = names.map((n) => bones[n]).filter(Boolean);
    this.clean = this.bones.map((b) => b.quaternion.clone());
    this.out = this.bones.map(() => null);
  }
  restore() {
    this.bones.forEach((b, i) => {
      if (this.out[i] && b.quaternion.equals(this.out[i])) b.quaternion.copy(this.clean[i]);
      else this.clean[i].copy(b.quaternion);
    });
  }
  commit() { this.bones.forEach((b, i) => { (this.out[i] ??= b.quaternion.clone()).copy(b.quaternion); }); }
}

// set a bone's world rotation (children follow)
const _wq = new THREE.Quaternion(), _hq = new THREE.Quaternion(), _dq = new THREE.Quaternion(), _id = new THREE.Quaternion();
export function setWorldQuat(bone, q) {
  bone.parent.getWorldQuaternion(_pq);
  bone.quaternion.copy(_pq.invert().multiply(q));
  bone.updateMatrixWorld(true);
}
// rotate a bone by a world-space rotation q (children follow)
export function rotateWorldQuat(bone, q) {
  bone.getWorldQuaternion(_wq);
  setWorldQuat(bone, _wq.premultiply(q));
}
const _steady = STEADY_BONES.map(() => new THREE.Quaternion());

// B: bones by name; facing: root yaw; s: {moving, warp, aimPitch (deg), aimYawOffset (rad), aimPitchWeight, strikePitch (deg),
//    frame: {q (hips world rotation the overlay was authored on), w}}
export function postPose(root, B, s) {
  const up = _up, facing = root.rotation.y, moving = s.moving ?? 0;
  const right = _ax.set(1, 0, 0).applyAxisAngle(up, facing);
  const pitch = -THREE.MathUtils.degToRad(s.aimPitch ?? 0) * (s.aimPitchWeight ?? 0.8);
  root.updateMatrixWorld(true);
  if (Math.abs(s.warp ?? 0) > 1e-3 && B.Hips) rotateWorld(B.Hips, up, s.warp);
  if (moving > 0.01 && B.Hips && B.LeftUpLeg && B.RightUpLeg) {
    rotateWorld(B.Hips, up, -wrapAngle(lineYaw(B.LeftUpLeg, B.RightUpLeg) - facing) * 0.5 * moving);
  }
  const fw = s.frame && B.Hips && B.Spine ? s.frame.w : 0;
  if (fw > 1e-3) {
    B.Hips.getWorldQuaternion(_hq);
    _dq.copy(s.frame.q).multiply(_hq.invert());           // current hips -> authored hips
    rotateWorldQuat(B.Spine, _id.identity().slerp(_dq, fw));
  }
  const lock = moving * (1 - fw);
  if (lock > 0.01 && B.LeftArm && B.RightArm) {
    const steady = STEADY_BONES.map((n, i) => B[n] && B[n].getWorldQuaternion(_steady[i]));
    const c = THREE.MathUtils.clamp(wrapAngle(facing - lineYaw(B.LeftArm, B.RightArm)), -1.8, 1.8) * lock;
    for (const [n, k] of SPINE_CHAIN) if (B[n]) rotateWorld(B[n], up, c * k);
    STEADY_BONES.forEach((n, i) => { if (steady[i]) setWorldQuat(B[n], steady[i]); });
  }
  const aimYaw = THREE.MathUtils.clamp(s.aimYawOffset ?? 0, -1.6, 1.6);
  for (const [n, k] of [...SPINE_CHAIN.map(([n]) => [n, 0.25]), ['Neck', 0.25]]) {
    if (!B[n]) continue;
    if (aimYaw) rotateWorld(B[n], up, aimYaw * k);
    if (pitch) rotateWorld(B[n], right, pitch * k);
  }
  // strike pitch: all of it below the shoulders (the arms carry the whole angle), split evenly over the three
  // spine joints - their mean height is the pivot the strike aim solves about (tuning.attack.pivot)
  const sp = -THREE.MathUtils.degToRad(s.strikePitch ?? 0);
  if (sp) for (const [n] of SPINE_CHAIN) if (B[n]) rotateWorld(B[n], right, sp / SPINE_CHAIN.length);
}
