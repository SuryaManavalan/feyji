// Environment kits: GLBs with many static models sharing one atlas (assets/environment/<kit>/spec.py). Each model
// becomes instanceable parts: solid (toon + ink outline) and leaves (alpha-cut cards that sway in the wind).
import * as THREE from 'three';
import { loadGLB, loadJSON } from '../platform/assets.js';
import { gradient, toonFrom, outlineFor } from './look.js';

export const wind = { uTime: { value: 0 }, uWind: { value: 1 } };      // shared by every leaf material
const cache = new Map();
let leafMaterial = null;                                             // all kits embed the same sprite atlas: use one

export function loadKit(name) {
  if (!cache.has(name)) cache.set(name, build(name));
  return cache.get(name);
}

async function build(name) {
  const [gltf, meta, pieces] = await Promise.all([loadGLB(`/models/env/${name}.glb`), loadJSON(`/models/env/${name}.json`), loadJSON('/models/env/pieces.json').catch(() => ({}))]);
  const models = new Map(Object.entries(meta.models).map(([k, m]) => [k, { ...m, name: k, parts: [], pieces: pieces[`${name}/${k}`] ?? null }]));
  let solid = null;
  const meshes = [];
  gltf.scene.traverse((o) => { if (o.isMesh) meshes.push(o); });
  for (const o of meshes) {
    const leaf = o.name.endsWith('__leaf'), model = models.get(leaf ? o.name.slice(0, -6) : o.name);
    if (!model) throw new Error(`kit ${name}: mesh "${o.name}" matches no model`);
    if (leaf) {
      leafMaterial ??= leavesFrom(o.material);
      model.parts.push({ geometry: o.geometry, material: leafMaterial, leaf: true });
    } else {
      solid ??= solidFrom(o.material, meta.style);
      model.parts.push({ geometry: o.geometry, material: solid });
      if (meta.style.outline) model.parts.push({ geometry: o.geometry, material: outlineFor(o, { ...meta.style.outline, fog: true }).material, outline: true });
    }
  }
  return models;
}

function chunky(...maps) {
  for (const t of maps) {
    if (!t) continue;
    t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestMipmapLinearFilter; t.anisotropy = 1; t.needsUpdate = true;
  }
}

function solidFrom(m, style) {
  chunky(m.map, m.normalMap, m.roughnessMap, m.metalnessMap);
  const t = toonFrom(style.glint ? m : { ...m, metalnessMap: null, roughnessMap: null }, style.toon_steps ?? 3);    // most kits have no metal: skip the glint
  t.name = m.name;
  return t;
}

function leavesFrom(m) {
  chunky(m.map);
  const t = new THREE.MeshToonMaterial({ map: m.map, gradientMap: gradient(3), vertexColors: true, side: THREE.DoubleSide, alphaTest: 0.4 });
  t.name = 'foliage';
  t.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, wind);
    // sway grows with the baked per-vertex weight; its phase follows the instance's place in the world
    sh.vertexShader = 'attribute float _sway;\nuniform float uTime;\nuniform float uWind;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
  #ifdef USE_INSTANCING
    vec3 at = instanceMatrix[3].xyz;
  #else
    vec3 at = vec3(0.0);
  #endif
  float ph = uTime * 1.25 + at.x * 0.55 + at.z * 0.40;
  transformed += _sway * uWind * vec3(sin(ph + position.y * 0.6), 0.35 * sin(ph * 1.7 + position.x * 1.3), cos(ph * 0.8 + position.x * 0.7));`);
    // leaves are lit by the crown's own (outward) normals, whichever side of the card faces the camera
    sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>',
      THREE.ShaderChunk.normal_fragment_begin.replace(/float faceDirection = .*;/, 'float faceDirection = 1.0;'));
  };
  return t;
}
