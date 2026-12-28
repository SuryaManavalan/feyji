// The camera of a cutscene (CutsceneSystem's state): after the player's own camera has moved, put it where the shot says; when the
// scene is over, ease from the last shot into the player's camera. A breath of movement keeps it from looking bolted down.
import * as THREE from 'three';

const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0);
const smooth = (x) => x * x * (3 - 2 * x);

export class CutsceneCamera {
  phase = 'camera';
  last = null; left = 0;
  init(game) { game.events.on('cutscene.end', ({ skipped }) => { this.left = this.blend = skipped || !this.last ? 0 : this.dur ?? 1.5; }); }
  update(game, dt) {
    const A = game.services.cutscene?.active, cam = game.services.camera?.camera; if (!cam) return;
    this.time = (this.time ?? 0) + dt;
    this.clear(game, A?.shot ? cam : null, A?.shot);
    if (A?.shot) {
      const own = { p: cam.position.clone(), q: cam.quaternion.clone(), fov: cam.fov };
      const { from, to, dur, ease } = A.shot, u = Math.min(1, A.shotT / dur), k = ease === 'smooth' ? smooth(u) : u, t = this.time, w = 0.006;
      this.dur = A.spec.blend;
      _a.fromArray(from.at).lerp(_b.fromArray(to.at), k); cam.position.copy(_a);
      _a.fromArray(from.look).lerp(_b.fromArray(to.look), k);
      const d = _a.distanceTo(cam.position) * w;
      _a.x += (Math.sin(t * 0.9) + Math.sin(t * 1.7 + 1)) * d * 0.5; _a.y += (Math.sin(t * 1.1 + 2) + Math.sin(t * 2.3)) * d * 0.4;
      cam.quaternion.setFromRotationMatrix(_m.lookAt(cam.position, _a, UP));
      this.lens(cam, from.fov + (to.fov - from.fov) * k);
      if (A.t < (A.spec.into ?? 0)) this.enter(cam, smooth(A.t / A.spec.into), _a, own);
      this.last ??= { p: new THREE.Vector3(), q: new THREE.Quaternion(), fov: 0 };
      this.last.p.copy(cam.position); this.last.q.copy(cam.quaternion); this.last.fov = cam.fov;
    } else if (this.left > 0 && !A) {
      this.left -= dt;
      const k = smooth(THREE.MathUtils.clamp(1 - this.left / this.blend, 0, 1)), own = cam.fov;
      // round the hero rather than through them: the way sideways is longest in the middle
      _b.copy(cam.position).sub(this.last.p); const swing = Math.sin(k * Math.PI) * _b.length() * 0.45;
      _a.set(_b.z, 0, -_b.x).normalize();
      cam.position.lerpVectors(this.last.p, cam.position, k).addScaledVector(_a, swing);
      _q.copy(cam.quaternion); cam.quaternion.slerpQuaternions(this.last.q, _q, k);
      this.lens(cam, this.last.fov + (own - this.last.fov) * k);
    }
  }
  // whoever stands right at the lens, before what the shot looks at, isn't shown for that shot
  clear(game, cam, shot) {
    for (const m of this.hid ?? []) m.visible = true;
    this.hid = []; if (!cam) return;
    const p = _a.fromArray(shot.from.at).lerp(_b.fromArray(shot.to.at), 0.5).clone(), far = _b.fromArray(shot.from.look).distanceTo(p), to = _b.clone().sub(p).setY(0).normalize();
    for (const [, model, body] of game.world.query('model', 'body')) {
      const x = body.position.x - p.x, z = body.position.z - p.z, d = Math.hypot(x, z), ahead = x * to.x + z * to.z;
      if (d < 0.95 && ahead > -0.35 && ahead < far * 0.6 && Math.abs(body.position.y + 0.9 - p.y) < 1.4 && model.root.visible) { model.root.visible = false; this.hid.push(model.root); }
    }
  }
  // scene.into: no cut at the start: from the player's own view, round what the shot looks at, not through it
  enter(cam, k, look, own) {
    const a = own.p.clone().sub(look), b = cam.position.clone().sub(look), ya = Math.atan2(a.x, a.z), yb = Math.atan2(b.x, b.z), y = ya + Math.atan2(Math.sin(yb - ya), Math.cos(yb - ya)) * k;
    const r = THREE.MathUtils.lerp(Math.hypot(a.x, a.z), Math.hypot(b.x, b.z), k), fov = cam.fov;
    cam.position.set(look.x + Math.sin(y) * r, look.y + THREE.MathUtils.lerp(a.y, b.y, k), look.z + Math.cos(y) * r);
    cam.quaternion.setFromRotationMatrix(_m.lookAt(cam.position, look, UP)); _q.copy(cam.quaternion); cam.quaternion.slerpQuaternions(own.q, _q, Math.min(1, k * 1.6));
    this.lens(cam, own.fov + (fov - own.fov) * k);
  }
  lens(cam, fov) { if (Math.abs(cam.fov - fov) > 0.01) { cam.fov = fov; cam.updateProjectionMatrix(); } }
}
