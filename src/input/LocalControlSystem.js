// Local player controller: devices -> camera look -> the local player's Intent. This is one of several possible
// intent sources (NPC brains, network peers, replays) - the simulation can't tell them apart.
// Pressed actions accumulate until a fixed step consumes them (IntentSystem clears them in postSim), so a tap
// is never lost on a frame that runs no simulation step.
import * as THREE from 'three';

const ACTIONS = ['jump', 'sprint', 'crouch', 'aim', 'fire', 'block', 'reload', 'interact'];

export class LocalControlSystem {
  phase = 'input';
  update(game, dt) {
    const input = game.service('input'), cam = game.service('camera'), W = game.world;
    const local = W.first('localPlayer', 'intent');
    input.update(dt, local ? W.get(local[0], 'mover')?.aiming : false);
    if (!local) return;
    const [id, , I] = local;
    if (game.services.cutscene?.active) { I.move.set(0, 0); I.held.clear(); I.pressed.clear(); return; }      // ui/CutsceneView.js reads the skip key
    // in a talk the same keys turn pages and pick answers (ui/DialogueView.js writes Intent.talk)
    if (game.services.dialogue?.active) { I.move.set(0, 0); I.held.clear(); I.pressed.clear(); I.aimYaw = THREE.MathUtils.degToRad(cam.yaw); I.aimPitch = 0; return; }
    cam.look(input.lookDelta.x, input.lookDelta.y);
    I.move.set(input.axis('moveX'), input.axis('moveY'));
    if (I.move.lengthSq() > 1) I.move.normalize();
    I.aimYaw = THREE.MathUtils.degToRad(cam.yaw);
    I.aimPitch = cam.pitch;
    // the crosshair ray (screen centre): melee strikes are posed to connect on it
    (I.aimOrigin ??= new THREE.Vector3()).copy(cam.camera.position);
    cam.camera.getWorldDirection(I.aimDir ??= new THREE.Vector3());
    I.held.clear();
    for (const a of ACTIONS) {
      if (input.down(a)) I.held.add(a);
      if (input.pressed(a)) I.pressed.add(a);
    }
    // hotbar: slot 1 = empty hands (harvest slot), 2.. = items; Q / prev cycle
    const eq = W.get(id, 'equipment');
    if (eq) {
      const bar = eq.hotbar, cur = Math.max(0, bar.indexOf(eq.held));
      const slot = [1, 2, 3, 4, 5, 6, 7].find((i) => input.pressed('slot' + i) && i <= bar.length);
      let next = slot ? slot - 1 : null;
      if (input.pressed('nextWeapon')) next = (cur + 1) % bar.length;
      if (input.pressed('prevWeapon')) next = (cur + bar.length - 1) % bar.length;
      if (next != null) I.equip = bar[next];
    }
    if (input.pressed('shoulder')) cam.swapShoulder();
  }
}
