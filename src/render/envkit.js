// Environment kits: GLBs with many static models sharing one atlas (assets/environment/<kit>/spec.py). Each model
// becomes instanceable parts: solid (toon + ink outline) and leaves (alpha-cut cards that sway in the wind).
import * as THREE from 'three';
import { loadGLB, loadJSON } from '../platform/assets.js';
import { gradient, toonFrom, outlineFor } from './look.js';
import { crystal } from './crystal.js';
import { clothParts } from './Cloth.js';

const SPECIAL = { crystal };                                       // style.material: a kit with a material of its own

export const wind = { uTime: { value: 0 }, uWind: { value: 1 } };      // shared by every leaf material
const cache = new Map();
const leaves = new Map();                                            // one leaf material per sprite atlas, whichever kit brings it first: every kit made with an atlas embeds the same sheet (M_foliage, M_flora: tools/charkit/env/leafart.py)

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
      const sheet = o.material.name;
      if (!leaves.has(sheet)) leaves.set(sheet, leavesFrom(o.material));
      model.parts.push({ geometry: o.geometry, material: leaves.get(sheet), leaf: true });
    } else {
      if (!solid && SPECIAL[meta.style.material]) { chunky(o.material.map, o.material.normalMap, o.material.roughnessMap); solid = SPECIAL[meta.style.material](o.material, meta.style); }
      solid ??= solidFrom(o.material, meta.style);
      model.parts.push({ geometry: o.geometry, material: solid });
      if (meta.style.outline) model.parts.push({ geometry: o.geometry, material: outlineFor(o, { ...meta.style.outline, fog: true }).material, outline: true });
    }
  }
  if (/^(trees|plants|flora_)/.test(name)) for (const m of models.values()) for (const p of m.parts) (p.material.defines ??= {}).LEANS = '';      // they bend in the dread (render/dread/morph.js)
  for (const m of models.values()) if (m.sockets?.pin) m.parts = clothParts(m, wind);                 // flags and hangings wave (Cloth.js)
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
  if (style.glow === 'gild') t.onBeforeCompile = gild; else if (style.glow && !style.glint) t.onBeforeCompile = (sh) => { Object.assign(sh.uniforms, wind); sh.vertexShader = PULSE + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\n${AT}`); shine(sh); };
  return t;
}

// where the instance stands, and a slow breath of its own for what glows
const PULSE = 'uniform float uTime;\nvarying float vPulse;\n';
const AT = `#ifdef USE_INSTANCING
    vec3 at = instanceMatrix[3].xyz;
  #else
    vec3 at = vec3(0.0);
  #endif
  vPulse = 0.85 + 0.30 * sin(uTime * 0.9 + at.x * 1.7 + at.z * 2.3);`;
// gold leaf on old stone (kits angkor, angkor_high): it keeps a glow of the sky in the shade and flashes where it faces you. Told by its colour, no stone is as yellow
function gild(sh) {
  sh.fragmentShader = sh.fragmentShader.replace('#include <opaque_fragment>', `vec3 leaf = sampledDiffuseColor.rgb;
  float gilt = smoothstep(0.30, 0.45, leaf.r) * smoothstep(0.42, 0.28, leaf.b / max(leaf.r, 0.01)) * smoothstep(0.30, 0.42, leaf.g / max(leaf.r, 0.01));
  outgoingLight += leaf * gilt * (0.24 + 0.45 * step(0.93, abs(dot(normal, normalize(vViewPosition)))));
  #include <opaque_fragment>`);
}
// living light: the clear teal of the dark island's fungi (GLOW in leafart_flora.py) shines by itself; no other paint comes near it
function shine(sh) {
  sh.fragmentShader = 'varying float vPulse;\n' + sh.fragmentShader.replace('#include <opaque_fragment>', `vec3 lamp = sampledDiffuseColor.rgb;
  outgoingLight += lamp * smoothstep(0.22, 0.45, lamp.g - lamp.r) * smoothstep(0.55, 0.75, lamp.b / max(lamp.g, 0.01)) * vPulse * 1.25;
  #include <opaque_fragment>`);
}

function leavesFrom(m) {
  chunky(m.map);
  const t = new THREE.MeshToonMaterial({ map: m.map, gradientMap: gradient(3), vertexColors: true, side: THREE.DoubleSide, alphaTest: 0.4 });
  t.name = m.name;
  t.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, wind);
    // sway grows with the baked per-vertex weight; its phase follows the instance's place in the world. Gusts cross the island as slow
    // fronts, and leaves flutter while one passes. No two plants of a kind have quite the same green
    sh.vertexShader = `attribute float _sway;\nuniform float uWind;\n${PULSE}` + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
  ${AT}
  float ph = uTime * 1.25 + at.x * 0.55 + at.z * 0.40;
  float gust = smoothstep(0.05, 0.9, sin(uTime * 0.55 - at.x * 0.075 - at.z * 0.05) * (0.7 + 0.3 * sin(uTime * 0.21 + at.z * 0.06)));
  transformed += _sway * uWind * ((0.75 + 1.0 * gust) * vec3(sin(ph + position.y * 0.6), 0.35 * sin(ph * 1.7 + position.x * 1.3), cos(ph * 0.8 + position.x * 0.7))
    + gust * 0.22 * vec3(sin(uTime * 7.0 + position.x * 4.0 + position.z * 3.0), sin(uTime * 8.3 + position.z * 5.0), 0.0));
  float own = fract(sin(dot(at.xz, vec2(12.9898, 78.233))) * 43758.5453);
  vColor.rgb *= mix(vec3(0.86, 0.90, 0.92), vec3(1.12, 1.05, 0.94), own);`);
    // leaves are lit by the crown's own (outward) normals, whichever side of the card faces the camera
    sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>',
      THREE.ShaderChunk.normal_fragment_begin.replace(/float faceDirection = .*;/, 'float faceDirection = 1.0;'))
      // and against the sun it shines through them
      .replace('#include <opaque_fragment>', `#if NUM_DIR_LIGHTS > 0
    float through = max(0.0, -dot(normalize(vViewPosition), directionalLights[0].direction));
    outgoingLight += diffuseColor.rgb * vec3(1.10, 1.0, 0.55) * directionalLights[0].color * through * through * 0.17;
  #endif
  #include <opaque_fragment>`);
    shine(sh);
  };
  return t;
}
