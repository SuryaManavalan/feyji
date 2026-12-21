// Loads a pipeline character (GLB + sidecar JSON) and drives its idle/walk/run loops.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const loader = new GLTFLoader();

export async function loadCharacter(name) {
  const [gltf, meta] = await Promise.all([
    loader.loadAsync(`/models/${name}.glb`),
    fetch(`/models/${name}.json`).then((r) => r.json()),
  ]);
  const root = gltf.scene;
  applyLook(root, meta.style ?? {});
  const mixer = new THREE.AnimationMixer(root);
  const actions = {};
  for (const clip of gltf.animations) {
    actions[clip.name] = mixer.clipAction(clip);
  }
  const c = new Character(root, mixer, actions, meta);
  for (const [socket, prop] of Object.entries(meta.loadout ?? {})) await c.equip(socket, prop);
  return c;
}

// ---------------------------------------------------------------- props
// Props are static GLBs built in socket space (grip at origin, +Y business end, +Z palm normal),
// attached under the character's socket_<name> node. Loaded once, cloned per use.
const propCache = new Map();
export function loadProp(name) {
  if (!propCache.has(name)) {
    propCache.set(name, Promise.all([
      loader.loadAsync(`/models/props/${name}.glb`),
      fetch(`/models/props/${name}.json`).then((r) => r.json()),
    ]).then(([gltf, meta]) => {
      applyLook(gltf.scene, meta.style ?? {});
      return { scene: gltf.scene, meta };
    }));
  }
  return propCache.get(name).then(({ scene, meta }) => ({ object: cloneWithLook(scene), meta }));
}

// Object3D.clone() JSON-copies userData, which would turn the stored materials into plain objects:
// clone, then re-link the material references from the source tree (shared, not duplicated)
function cloneWithLook(src) {
  const dst = src.clone(true);
  const a = [], b = [];
  src.traverse((o) => a.push(o));
  dst.traverse((o) => b.push(o));
  a.forEach((o, i) => {
    for (const k of ['pbr', 'toon']) if (o.userData[k]) b[i].userData[k] = o.userData[k];
  });
  return dst;
}

// toon/PBR materials, pixel filtering and ink outlines for any loaded asset
function applyLook(root, style) {
  const meshes = [];
  root.traverse((o) => { if (o.isMesh) meshes.push(o); });
  for (const o of meshes) {
    o.castShadow = true;
    o.receiveShadow = true;
    o.frustumCulled = false;   // skinned bounds don't follow the animation
    const m = o.material;
    for (const t of [m.map, m.normalMap, m.roughnessMap, m.metalnessMap]) {
      if (!t) continue;
      if (style.pixel) {       // chunky texels: no smoothing up close, mips far away
        t.magFilter = THREE.NearestFilter;
        t.minFilter = THREE.NearestMipmapLinearFilter;
        t.anisotropy = 1;
        t.needsUpdate = true;
      } else {
        t.anisotropy = 8;
      }
    }
    o.userData.pbr = m;
    o.userData.toon = toonFrom(m, style.toon_steps ?? 3);
    if (style.outline) o.parent.add(outlineFor(o, style.outline));
  }
  root.userData.shading = style.shading ?? 'toon';
  setShading(root, root.userData.shading);
}

// ---------------------------------------------------------------- look
const gradients = {};
function gradient(steps) {
  // banded light ramp for MeshToonMaterial (nearest-sampled = hard value steps)
  if (gradients[steps]) return gradients[steps];
  const data = new Uint8Array(steps * 4);
  for (let i = 0; i < steps; i++) {
    const v = Math.round(255 * (0.38 + 0.62 * (i / (steps - 1)) ** 0.9));
    data.set([v, v, v, 255], i * 4);
  }
  const t = new THREE.DataTexture(data, steps, 1, THREE.RGBAFormat);
  t.minFilter = t.magFilter = THREE.NearestFilter;
  t.needsUpdate = true;
  return (gradients[steps] = t);
}

function toonFrom(m, steps) {
  const t = new THREE.MeshToonMaterial({
    map: m.map, normalMap: m.normalMap, normalScale: m.normalScale,
    gradientMap: gradient(steps), color: m.color,
  });
  t.name = m.name + '_toon';
  // metals have bright albedo meant for reflections; under toon light darken them and give them a hard
  // painted glint instead (metal mask = blue channel of the glTF metallic-roughness map)
  const mr = m.metalnessMap ?? m.roughnessMap;
  if (mr) {
    t.onBeforeCompile = (sh) => {
      sh.uniforms.uMR = { value: mr };
      sh.fragmentShader = 'uniform sampler2D uMR;\n' + sh.fragmentShader
        .replace('#include <map_fragment>', `#include <map_fragment>
  float metalMask = texture2D(uMR, vMapUv).b;
  diffuseColor.rgb *= mix(1.0, 0.55, metalMask);`)
        .replace('#include <opaque_fragment>', `vec3 vdir = normalize(vViewPosition);
  float glint = step(0.86, abs(dot(normal, vdir)) * (0.6 + 0.4 * metalMask)) * metalMask;
  outgoingLight += diffuseColor.rgb * glint * 0.45;
  #include <opaque_fragment>`);
    };
  }
  return t;
}

export function setShading(root, mode) {
  root.traverse((o) => {
    if (o.isMesh && o.userData.pbr) o.material = mode === 'toon' ? o.userData.toon : o.userData.pbr;
  });
}

// Inverted-hull ink outline: the same skinned geometry, pushed out along its normals in bind pose
// (skinning then carries the offset), back faces only, flat colour. Width is world metres, widened
// a little with camera distance so the line stays readable when zoomed out.
const outlineUniforms = { uOutline: { value: 1.0 } };   // camera-distance scale, shared
function outlineFor(mesh, { width = 0.012, color = [0.05, 0.035, 0.03] }) {
  const mat = new THREE.MeshBasicMaterial({ color: new THREE.Color(...color), side: THREE.BackSide, fog: false });
  const weighted = !!mesh.geometry.attributes._outline;
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uOutline = outlineUniforms.uOutline;
    sh.uniforms.uWidth = { value: width };
    const w = weighted ? ' * _outline' : '';
    sh.vertexShader = 'uniform float uOutline;\nuniform float uWidth;\n' + (weighted ? 'attribute float _outline;\n' : '') +
      sh.vertexShader.replace('#include <begin_vertex>',
        `#include <begin_vertex>\n  transformed += normalize(normal) * uWidth * uOutline${w};`);
  };
  const o = mesh.isSkinnedMesh ? new THREE.SkinnedMesh(mesh.geometry, mat) : new THREE.Mesh(mesh.geometry, mat);
  if (mesh.isSkinnedMesh) o.bind(mesh.skeleton, mesh.bindMatrix);
  o.position.copy(mesh.position); o.quaternion.copy(mesh.quaternion); o.scale.copy(mesh.scale);
  o.frustumCulled = false;
  o.castShadow = false;
  o.name = mesh.name + '_outline';
  o.userData.outline = true;
  return o;
}

export function updateOutline(camDistance) {
  outlineUniforms.uOutline.value = THREE.MathUtils.clamp(0.35 + camDistance * 0.16, 0.5, 1.6);
}

export class Character {
  constructor(root, mixer, actions, meta) {
    Object.assign(this, { root, mixer, actions, meta });
    this.state = null;      // logical state: idle / walk / run
    this.clip = null;       // playing clip, e.g. 'walk@polearm'
    this.grip = null;       // grip class of the held prop (null = unarmed)
    this.sockets = {};
    this.equipped = {};
    root.traverse((o) => { if (o.name.startsWith('socket_')) this.sockets[o.name.slice(7)] = o; });
    this.busy = null;       // one-shot in progress (attack / jump): locomotion clips wait until it ends
    this.oneshots = new Set(meta.oneshots ?? []);
    mixer.addEventListener('finished', (e) => {
      if (!this.busy || e.action !== this.actions[this.busy]) return;
      const done = this.actions[this.busy];
      this.busy = null;
      const back = this.clipFor(this.state);
      this.actions[back].reset().setEffectiveWeight(1).play();
      done.crossFadeTo(this.actions[back], 0.18, false);
      this.clip = back;
    });
    this.play('idle', 0);
  }

  // play a one-shot (attack, jump) for the held prop's grip class; returns false if one is running
  action(name, fade = 0.1) {
    if (this.busy || !this.oneshots.has(name)) return false;
    const clip = this.clipFor(name);
    const a = this.actions[clip];
    a.setLoop(THREE.LoopOnce, 1);
    a.clampWhenFinished = true;
    a.reset().setEffectiveWeight(1).play();
    if (this.clip) this.actions[this.clip].crossFadeTo(a, fade, false);
    this.busy = clip;
    this.clip = clip;
    return true;
  }

  // gameplay timing of a one-shot event (e.g. 'hit' of the attack) in seconds from its start
  eventTime(name, event) {
    const clip = this.clipFor(name);
    const ph = this.meta.events?.[clip]?.[event];
    return ph == null ? null : ph * this.actions[clip].getClip().duration;
  }

  // debug: freeze a clip at phase t (0..1)
  pose(clip, t) {
    this.mixer.stopAllAction();
    const a = this.actions[clip];
    a.reset().play();
    a.paused = true;
    a.time = t * a.getClip().duration;
    this.mixer.update(0);
    this.busy = clip;
  }

  // put a prop (by name) into a socket, replacing what was there; null empties the socket
  async equip(socket, propName) {
    const node = this.sockets[socket];
    if (!node) throw new Error(`no socket ${socket}`);
    const old = this.equipped[socket];
    const prop = propName ? await loadProp(propName) : null;
    if (old) node.remove(old.object);
    if (prop) {
      prop.object.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.frustumCulled = false; } });
      setShading(prop.object, this.root.userData.shading);
      node.add(prop.object);
      this.equipped[socket] = { name: propName, ...prop };
    } else {
      delete this.equipped[socket];
    }
    if (socket === 'hand_R') {
      this.grip = prop?.meta.grip ?? null;
      if (!this.busy) { const s = this.state; this.state = null; this.play(s, 0.2); }
      // holsters: while a prop is held another socket may show something else (drawn sword -> empty scabbard)
      for (const [sk, def] of Object.entries(this.meta.loadout ?? {})) {
        if (sk === 'hand_R' || !this.sockets[sk]) continue;
        const h = prop?.meta.holster;
        const want = h && h[0] === sk ? h[1] : def;
        if (this.equipped[sk]?.name !== want) await this.equip(sk, want);
      }
    }
    return prop;
  }

  clipFor(name) {
    const v = this.grip ? `${name}@${this.grip}` : name;
    return this.actions[v] ? v : name;
  }

  play(name, fade = 0.25) {
    if (this.busy) { this.state = name; return; }
    const clip = this.clipFor(name);
    if (this.clip === clip || !this.actions[clip]) { this.state = name; return; }
    const next = this.actions[clip];
    next.reset().setEffectiveWeight(1).play();
    if (this.clip) {
      const prev = this.actions[this.clip];
      // phase-match loops of the same gait (grip swap) and between gaits so the feet don't pop
      if ((name !== 'idle' && this.state !== 'idle') || name === this.state) {
        next.time = (prev.time / prev.getClip().duration) * next.getClip().duration;
      }
      prev.crossFadeTo(next, fade, false);
    }
    this.state = name;
    this.clip = clip;
  }

  speed(name) {
    return this.meta.speeds?.[name] ?? (name === 'run' ? 3.5 : 1.4);
  }

  update(dt) {
    this.mixer.update(dt);
  }
}
