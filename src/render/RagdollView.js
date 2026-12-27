// Poses a ragdoll's bones from the simulation (RagdollSystem): the pelvis and spine ride the torso body, each limb
// bone turns (least rotation, from its parent's turn) to point from its anchor or point to the next, the rest keep
// their rest pose against their parent. Blends in from the animated pose over BLEND s; sinks before the corpse goes.
// Presentation only (animate phase, after CombatFeedbackView); rest pose from the skin's bind matrices.
import * as THREE from 'three';
import { RAGDOLL } from '../gameplay/systems/RagdollSystem.js';

const BLEND = 0.18, SINK = 2.5;
const AIM = RAGDOLL.aim;
const _m = new THREE.Matrix4(), _p = new THREE.Vector3(), _q = new THREE.Quaternion(), _s = new THREE.Vector3();
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _r = new THREE.Vector3(), _pq = new THREE.Quaternion();

export class RagdollView {
  phase = 'animate';
  init() { this.rigs = new Map(); }
  update(game, dt, alpha) {
    const W = game.world;
    for (const id of this.rigs.keys()) if (!W.has(id, 'ragdoll')) this.rigs.delete(id);
    for (const [id, R, model] of W.query('ragdoll', 'model')) {
      const rig = this.rigs.get(id) ?? this.rig(model);
      if (!rig) continue;
      this.rigs.set(id, rig);
      rig.t += dt;
      this.pose(game, id, R, model, rig, alpha);
    }
  }
  // the bones in parent-first order and their rest pose (model space, from the bind matrices)
  rig(model) {
    let skin = null;
    model.root.traverse((o) => { if (!skin && o.isSkinnedMesh) skin = o; });
    if (!skin) return null;
    const bones = skin.skeleton.bones, depth = (b) => (b.parent?.isBone ? 1 + depth(b.parent) : 0);
    const rest = new Map(bones.map((b, i) => {
      _m.copy(skin.skeleton.boneInverses[i]).invert().decompose(_p, _q, _s);
      return [b, { q: _q.clone(), p: _p.clone() }];
    }));
    return { t: 0, rest, bones: [...bones].sort((a, b) => depth(a) - depth(b)), world: new Map(bones.map((b) => [b, new THREE.Quaternion()])), anim: new Map() };
  }
  pose(game, id, R, model, rig, alpha) {
    const rb = R.rb, root = model.root, w = Math.min(1, rig.t / BLEND);
    const P = new THREE.Vector3(), Q = new THREE.Quaternion();
    rb.interpolated(P, Q, alpha);
    // the animated pose in the world, to blend from
    if (w < 1) {
      root.updateMatrixWorld(true);
      for (const b of rig.bones) rig.anim.set(b, b.getWorldQuaternion(new THREE.Quaternion()));
      rig.hips = rig.bones[0].getWorldPosition(new THREE.Vector3());
    }
    const H = game.world.get(id, 'health'), e = H?.diedAt != null ? game.time - H.diedAt : 0;
    const sink = H?.corpse != null ? Math.max(0, e - (H.corpse - SINK)) * 0.45 : 0;
    root.position.set(P.x, P.y - sink, P.z); root.quaternion.identity(); root.rotation.set(0, 0, 0);
    root.updateMatrixWorld(true);
    // a key's rest spot (model space) and where it is now
    const restAt = (k, out) => (R.pts[k] ? out.copy(R.pts[k].rest) : out.copy(R.anchors[k]).add(R.com));
    const nowAt = (k, out) => (R.pts[k] ? out.copy(R.pts[k].p) : out.copy(R.anchors[k]).applyQuaternion(Q).add(P));
    const turn = new Map();                                       // bone -> its turn from rest (world)
    for (const b of rig.bones) {
      const pt = b.parent?.isBone ? turn.get(b.parent) : Q, aim = AIM[b.name];
      let T = pt ?? Q;
      if (aim) {
        restAt(aim[1], _a).sub(restAt(aim[0], _b)).applyQuaternion(T).normalize();
        nowAt(aim[1], _r).sub(nowAt(aim[0], _b)).normalize();
        T = new THREE.Quaternion().setFromUnitVectors(_a, _r).multiply(T);
      }
      turn.set(b, T);
      const want = rig.world.get(b).multiplyQuaternions(T, rig.rest.get(b).q);
      if (w < 1) want.slerpQuaternions(rig.anim.get(b), want.clone(), w);
      // world -> local
      if (b.parent) b.parent.getWorldQuaternion(_pq); else _pq.identity();
      b.quaternion.copy(_pq.invert()).multiply(want);
      if (!b.parent?.isBone) {                                    // the pelvis: placed with the torso
        _p.copy(rig.rest.get(b).p).sub(R.com).applyQuaternion(Q).add(P); _p.y -= sink;
        if (w < 1) _p.lerpVectors(rig.hips, _p.clone(), w);
        b.position.copy(b.parent.worldToLocal(_p));
      }
      b.updateMatrixWorld(true);
    }
  }
}
