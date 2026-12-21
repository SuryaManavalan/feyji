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
  const style = meta.style ?? {};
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
  setShading(root, style.shading ?? 'toon');
  const mixer = new THREE.AnimationMixer(root);
  const actions = {};
  for (const clip of gltf.animations) {
    actions[clip.name] = mixer.clipAction(clip);
  }
  return new Character(root, mixer, actions, meta);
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
const outlineUniforms = { uOutline: { value: 0.01 } };
function outlineFor(mesh, { width = 0.012, color = [0.05, 0.035, 0.03] }) {
  const mat = new THREE.MeshBasicMaterial({ color: new THREE.Color(...color), side: THREE.BackSide, fog: false });
  const weighted = !!mesh.geometry.attributes._outline;
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uOutline = outlineUniforms.uOutline;
    const w = weighted ? ' * _outline' : '';
    sh.vertexShader = 'uniform float uOutline;\n' + (weighted ? 'attribute float _outline;\n' : '') +
      sh.vertexShader.replace('#include <begin_vertex>',
        `#include <begin_vertex>\n  transformed += normalize(normal) * uOutline${w};`);
  };
  outlineUniforms.base = width;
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
  const base = outlineUniforms.base ?? 0.01;
  outlineUniforms.uOutline.value = base * THREE.MathUtils.clamp(0.35 + camDistance * 0.16, 0.5, 1.6);
}

export class Character {
  constructor(root, mixer, actions, meta) {
    Object.assign(this, { root, mixer, actions, meta });
    this.state = null;
    this.play('idle', 0);
  }

  play(name, fade = 0.25) {
    if (this.state === name || !this.actions[name]) return;
    const next = this.actions[name];
    next.reset().setEffectiveWeight(1).play();
    if (this.state) {
      const prev = this.actions[this.state];
      // phase-match gait loops so the feet don't pop
      if (name !== 'idle' && this.state !== 'idle') {
        next.time = (prev.time / prev.getClip().duration) * next.getClip().duration;
      }
      prev.crossFadeTo(next, fade, false);
    }
    this.state = name;
  }

  speed(name) {
    return this.meta.speeds?.[name] ?? (name === 'run' ? 3.5 : 1.4);
  }

  update(dt) {
    this.mixer.update(dt);
  }
}
