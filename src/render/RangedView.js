// Ranged-weapon presentation: a drawn slingshot's pouch follows the drawing (right) hand, through the prop's
// morph targets (meta.drives, e.g. pouch_x / pouch_y / pouch_z: influence = metres the pouch moves). The morph
// directions are read from the geometry itself, so this works whatever axes the prop was built in. When the shot
// is released the pouch snaps back past rest and settles (a damped spring). Reads simulation state only.
import * as THREE from 'three';

const _hand = new THREE.Vector3(), _want = new THREE.Vector3(), _inv = new THREE.Matrix4();

// per prop mesh: the pouch's rest point (local) and each drive's unit-influence direction (local)
function rigOf(mesh, meta) {
  if (mesh.userData.drive) return mesh.userData.drive;
  const names = meta.drives ?? [], dict = mesh.morphTargetDictionary ?? {}, morph = mesh.geometry.morphAttributes.position ?? [];
  const dirs = names.map((n) => {
    const a = morph[dict[n]];
    if (!a) return null;
    let best = 0, v = new THREE.Vector3();
    for (let i = 0; i < a.count; i++) {
      const x = a.getX(i), y = a.getY(i), z = a.getZ(i), l = x * x + y * y + z * z;
      if (l > best) { best = l; v.set(x, y, z); }
    }
    return { index: dict[n], dir: v };            // the pouch vertex moves furthest: its delta = the direction
  });
  // rest pouch: Blender axes in the JSON -> the prop's three.js local space
  const p = meta.pouch ?? [0, 0.1, 0], rest = new THREE.Vector3(p[0], p[2], -p[1]);
  return (mesh.userData.drive = { dirs: dirs.filter(Boolean), rest, max: meta.max_draw ?? 0.4 });
}

export class RangedViewSystem {
  phase = 'animate';
  init(game) {
    this.items = game.registry('item');
    this.state = new Map();               // entity -> {off: Vector3 (local pouch offset), vel}
    game.events.on('ranged.fire', ({ id }) => { const s = this.state.get(id); if (s) s.vel.copy(s.off).multiplyScalar(-28); });
  }
  update(game, dt) {
    const W = game.world;
    for (const [id, model] of W.query('model')) {
      const eq = W.get(id, 'equipment'), cb = W.get(id, 'combat');
      const item = eq?.held ? this.items.get(eq.held) : null;
      if (!item?.ranged) { this.state.delete(id); continue; }
      const att = Object.values(model.attached ?? {}).find((a) => a.name === item.prop);
      const mesh = att?.object && findDriven(att.object);
      if (!mesh) continue;
      const rig = rigOf(mesh, att.meta);
      let s = this.state.get(id);
      if (!s) this.state.set(id, (s = { off: new THREE.Vector3(), vel: new THREE.Vector3() }));
      if (cb?.draw) {
        // the pouch sits in the drawing hand (a little toward the fingers), as far as the cords stretch
        const hand = model.bones?.RightHand;
        if (hand) {
          hand.getWorldPosition(_hand);
          mesh.updateWorldMatrix(true, false);
          _want.copy(_hand).applyMatrix4(_inv.copy(mesh.matrixWorld).invert()).sub(rig.rest);
          if (_want.length() > rig.max) _want.setLength(rig.max);
          s.off.lerp(_want, Math.min(1, dt * 30)); s.vel.set(0, 0, 0);
        }
      } else {                                      // released / idle: spring back to rest
        s.vel.addScaledVector(s.off, -900 * dt).multiplyScalar(Math.exp(-dt * 18));
        s.off.addScaledVector(s.vel, dt);
      }
      // offset -> influences (drive directions are near-orthogonal unit-ish vectors)
      for (const d of rig.dirs) mesh.morphTargetInfluences[d.index] = s.off.dot(d.dir) / d.dir.lengthSq();
    }
  }
}

function findDriven(root) {
  let found = null;
  root.traverse((o) => { if (!found && o.isMesh && !o.userData.outline && o.morphTargetInfluences?.length) found = o; });
  return found;
}
