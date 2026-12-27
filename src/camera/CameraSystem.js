// Follows the local player: look input is applied in the input phase (so the step sees the new aim), the boom
// / profile / collision update here after animation placed the model.
import { CameraFx } from './CameraFx.js';

export class CameraSystem {
  phase = 'camera';
  update(game, dt) {
    const cam = game.service('camera'), W = game.world;
    const local = W.first('localPlayer', 'model');
    if (!local) return;
    const [id, , model] = local;
    const m = W.get(id, 'mover');
    if (m) cam.profile = m.sliding ? 'slide' : m.aiming ? 'aim' : m.crouched ? 'crouch' : m.sprinting ? 'sprint' : 'hip';
    cam.update(dt, model.root.position);
    (cam.fx ??= new CameraFx()).apply(cam.camera, dt);   // recoil and shake (CameraFx.js) on top of the boom
  }
}
