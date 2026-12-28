// Collects placements of environment-kit models, then builds them in one go: one InstancedMesh per model part and
// one collider set per placement. Levels describe where things stand; nothing here knows about a particular level.
// A kit or model that isn't built yet is left out with a console warning, so a level stays playable while its kits are made.
import * as THREE from 'three';
import { BoxCollider, SphereCollider, CylinderCollider, HullCollider } from '../physics/index.js';
import { loadKit, wind } from '../render/envkit.js';

const UP = new THREE.Vector3(0, 1, 0);

export class Scenery {
  // ground(x, z) -> height
  constructor(ground) { this.ground = ground; this.kits = new Map(); this.items = new Map(); this.missing = new Set(); this.meshes = new Map(); }

  async load(...names) {
    await Promise.all(names.map(async (n) => {
      try { this.kits.set(n, await loadKit(n)); } catch (e) { console.warn(`environment kit "${n}" left out: ${e.message}`); }
    }));
    return this;
  }

  model(id) {                                     // 'kit/model'; null if it isn't built (yet)
    const [kit, name] = id.split('/');
    const m = this.kits.get(kit)?.get(name) ?? null;
    if (!m && !this.missing.has(id)) {
      this.missing.add(id);
      if (this.kits.has(kit)) console.warn(`no environment model "${id}": left out`);
    }
    return m;
  }

  // y: height above the ground (or absolute with abs); tilt: [x, z] degrees; solid: false leaves out the colliders; climb: false: nobody gets over it
  place(id, x, z, { y = 0, abs = false, yaw = 0, scale = 1, tilt = null, solid = true, climb = true } = {}) {
    const model = this.model(id);
    if (!model) return this;
    const q = new THREE.Quaternion().setFromAxisAngle(UP, THREE.MathUtils.degToRad(yaw));
    if (tilt) q.premultiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(tilt[0] * Math.PI / 180, 0, tilt[1] * Math.PI / 180)));
    const p = new THREE.Vector3(x, (abs ? 0 : this.ground(x, z)) + y, z);
    const m = new THREE.Matrix4().compose(p, q, new THREE.Vector3(scale, scale, scale));
    if (!this.items.has(id)) this.items.set(id, { model, list: [] });
    const { list } = this.items.get(id), [a, b] = [model.min ?? [0, 0, 0], model.max ?? [0, 0, 0]];
    list.push({ id, model, index: list.length, m, p, q, scale, solid, climb, colliders: [], gone: false, reach: Math.hypot(...a.map((x, k) => Math.max(-x, b[k]))) * scale });
    return this;
  }

  // a frame for building structures in local coordinates: origin, yaw and a fixed base height
  at(x, z, yaw = 0, base = this.ground(x, z)) {
    const a = yaw * Math.PI / 180, c = Math.cos(a), s = Math.sin(a);
    const world = (lx, lz) => [x + lx * c + lz * s, z - lx * s + lz * c];
    return {
      base, world,
      put: (id, lx, lz, o = {}) => { this.place(id, ...world(lx, lz), { ...o, y: o.onGround ? (o.y ?? 0) : base + (o.y ?? 0), abs: !o.onGround, yaw: yaw + (o.yaw ?? 0) }); },
    };
  }

  // every placement: {id, model, index (instance), p, q, scale, colliders, gone}; what DestructionSystem breaks
  placements() { return (this.all ??= [...this.items.values()].flatMap((i) => i.list)); }

  build(scene, physics) {
    this.all = null;
    const group = new THREE.Group();
    group.name = 'scenery';
    for (const [id, { model, list }] of this.items) {
      for (const part of model.parts) {
        const im = new THREE.InstancedMesh(part.geometry, part.material, list.length);
        list.forEach((it, i) => im.setMatrixAt(i, it.m));
        im.name = id;
        im.castShadow = !part.outline;
        im.receiveShadow = !part.outline;
        if (part.depth) im.customDepthMaterial = part.depth;  // cloth: its shadow waves too
        im.computeBoundingSphere();
        if (part.leaf) im.boundingSphere.radius += 0.5;      // room for the wind
        (this.meshes.get(id) ?? this.meshes.set(id, []).get(id)).push(im);
        group.add(im);
      }
      for (const it of list) if (it.solid) it.colliders = model.colliders.map((c) => Object.assign(physics.add(collider(c, it)), { thing: it, climb: it.climb && (c.climb ?? true) }));   // climb: false = no mantling up it (ship sides)
    }
    scene.add(group);
    return group;
  }
}

function collider(c, { p, q, scale }) {
  const at = new THREE.Vector3(...c.c).multiplyScalar(scale).applyQuaternion(q).add(p);
  if (c.type === 'sphere') return new SphereCollider(at, c.r * scale);
  if (c.type === 'cylinder') return new CylinderCollider(at, c.r * scale, c.half * scale);
  if (c.type === 'hull') {
    return new HullCollider(at, c.planes.map(([x, y, z, h]) => ({ n: new THREE.Vector3(x, y, z).applyQuaternion(q), h: h * scale })));
  }
  return new BoxCollider(at, new THREE.Vector3(...c.half).multiplyScalar(scale), new THREE.Quaternion(...c.q).premultiply(q));
}

// animate phase: drives the leaves
export class WindSystem {
  phase = 'animate';
  update(game, dt) { wind.uTime.value += dt; }
}
