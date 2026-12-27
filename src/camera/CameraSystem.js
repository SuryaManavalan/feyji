// Follows the local player: look input is applied in the input phase (so the step sees the new aim), the boom
// / profile / collision update here after animation placed the model.
import * as THREE from 'three';
import { CameraFx } from './CameraFx.js';

const wrap = (d) => ((d + 540) % 360) - 180;
const _from = new THREE.Vector3(), _to = new THREE.Vector3();

// Which shoulder sees the speaker's face past posts and masts: the one in use if it does, else the other (+1 right, -1 left).
export function clearSide(physics, me, other, side, { back = 1.15, right = 0.58, up = 1.57 } = {}) {
  const dx = other.position.x - me.x, dz = other.position.z - me.z, d = Math.max(0.3, Math.hypot(dx, dz)), fx = dx / d, fz = dz / d;
  const face = other.position.y + (other.height ?? 1.7) * 0.9;
  const sees = (s) => [-0.1, 0.1].every((w) => {                                            // two rays: the width of a head
    _from.set(me.x - fx * back - fz * right * s, me.y + up, me.z - fz * back + fx * right * s);
    _to.set(other.position.x - fz * w, face, other.position.z + fx * w).sub(_from);
    const len = _to.length();
    return !physics.raycast(_from, _to.divideScalar(len), len - 0.25);
  });
  return sees(side) || !sees(-side) ? side : -side;
}

const _head = new THREE.Vector3();
export class CameraSystem {
  phase = 'camera';
  head = 0; fresh = true;                                                                   // the speaker's head height above their feet
  own = null;                                                                               // the player's shoulder, kept during a talk
  // a talk: swing round until the speaker's face is in view, a little to the side of the listener's shoulder
  frame(cam, me, other, head, dt) {
    const k = 1 - Math.exp(-dt * 5), dx = other.position.x - me.x, dz = other.position.z - me.z, d = Math.max(0.8, Math.hypot(dx, dz));
    const yaw = Math.atan2(dx, dz) * 180 / Math.PI + 9 * cam.side, stands = (other.height ?? 1.7) * 0.86;
    // where their head really is (an old man stoops), slowly, so the camera doesn't breathe with them
    const at = head ? head.getWorldPosition(_head).y - other.position.y : stands;
    this.head += (at - this.head) * (this.fresh ? 1 : 1 - Math.exp(-dt * 1.2)); this.fresh = false;
    const face = other.position.y + this.head - (me.y + 1.52);
    cam.yaw += wrap(yaw - cam.yaw) * k;
    cam.pitch += (Math.atan2(face, d + 1.4) * 180 / Math.PI - 16 - cam.pitch) * k;           // their face in the upper third: the panel takes the lower
  }
  update(game, dt) {
    const cam = game.service('camera'), W = game.world;
    const local = W.first('localPlayer', 'model');
    if (!local) return;
    const [id, , model] = local;
    const m = W.get(id, 'mover');
    const A = game.services.dialogue?.active, other = A && W.get(A.id, 'body');
    if (other) {
      if (this.own === null) { this.own = cam.side; this.look = 0; this.fresh = true; }
      if ((this.look -= dt) <= 0) { this.look = 0.5; cam.side = clearSide(game.service('physics'), model.root.position, other, cam.side); }
      this.frame(cam, model.root.position, other, W.get(A.id, 'model')?.bones?.Head, dt);
    } else if (this.own !== null) { cam.side = this.own; this.own = null; }
    if (other) cam.profile = 'talk'; else if (m) cam.profile = m.sliding ? 'slide' : m.aiming ? 'aim' : m.crouched ? 'crouch' : m.sprinting ? 'sprint' : 'hip';
    cam.update(dt, model.root.position);
    (cam.fx ??= new CameraFx()).apply(cam.camera, dt);   // recoil and shake (CameraFx.js) on top of the boom
  }
}
