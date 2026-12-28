// The game's look for any loaded asset: toon (banded) or PBR shading with a metal glint, chunky nearest-filtered
// texels (pixel style), and inverted-hull ink outlines weighted per vertex. Driven by the asset's style metadata.
import * as THREE from 'three';

// toon/PBR materials, pixel filtering and ink outlines for any loaded asset
export function applyLook(root, style) {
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
    o.userData.toon = toonFrom(m, style.toon_steps ?? 3, o.geometry, style.rim);
    const hide = o.userData.toon.userData.hide;
    if (hide) {                                      // hidden pieces cast no shadow either
      o.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
      o.customDepthMaterial.onBeforeCompile = (sh) => hideShader(sh, hide);
      o.customDepthMaterial.customProgramCacheKey = () => 'depth_pc';
    }
    if (style.outline) o.parent.add(outlineFor(o, style.outline));
  }
  root.userData.shading = style.shading ?? 'toon';
  setShading(root, root.userData.shading);
}

// ---------------------------------------------------------------- look
const gradients = {};
export function gradient(steps) {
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

// Soft, warm ramp for skin: one feathered step whose shadow side is a warm red-brown, never grey (lit skin on a
// stepped ramp turns every facet into a blotch). RGB, linear-filtered.
let softSkin = null;
export function skinGradient() {
  if (softSkin) return softSkin;
  const n = 64, data = new Uint8Array(n * 4), lo = [0.50, 0.40, 0.37];
  for (let i = 0; i < n; i++) {
    const x = i / (n - 1), t = THREE.MathUtils.smoothstep(x, 0.40, 0.62), u = 0.86 + 0.14 * THREE.MathUtils.smoothstep(x, 0.62, 0.95);
    data.set([...lo.map((c) => Math.round(255 * (c + (u - c) * t))), 255], i * 4);
  }
  softSkin = new THREE.DataTexture(data, n, 1, THREE.RGBAFormat);
  softSkin.minFilter = softSkin.magFilter = THREE.LinearFilter;
  softSkin.needsUpdate = true;
  return softSkin;
}

// Shared by every face: lifted during talks and cutscenes (render/FaceLight.js), so faces read in a dark hold.
export const faceUniforms = { uFaceFill: { value: 0 } };

// rim: [r, g, b, strength] (sRGB, meta style.rim): a cool light along the silhouette, for dark figures on dark ground
export function toonFrom(m, steps, geometry = null, rim = null) {
  const t = new THREE.MeshToonMaterial({
    map: m.map, normalMap: m.normalMap, normalScale: m.normalScale,
    gradientMap: gradient(steps), color: m.color,
  });
  t.name = m.name + '_toon';
  // metals have bright albedo meant for reflections; under toon light darken them and give them a hard
  // painted glint instead (metal mask = blue channel of the glTF metallic-roughness map)
  const mr = m.metalnessMap ?? m.roughnessMap;
  const faces = !!geometry?.attributes._part;          // a character tagged by the face pipeline (charkit people.py)
  const pieces = !!geometry?.attributes._piece;        // pieces a spawn may leave off (showPieces)
  if (!mr && !faces && !rim && !pieces) return t;
  const rimColor = rim && new THREE.Color().setRGB(rim[0], rim[1], rim[2], THREE.SRGBColorSpace);
  t.onBeforeCompile = (sh) => {
    if (rim) {
      sh.uniforms.uRim = { value: new THREE.Vector4(rimColor.r, rimColor.g, rimColor.b, rim[3] ?? 0.5) };
      sh.fragmentShader = 'uniform vec4 uRim;\n' + sh.fragmentShader.replace('#include <opaque_fragment>', `float rimF = 1.0 - abs(dot(normal, normalize(vViewPosition)));
  outgoingLight += uRim.rgb * uRim.a * smoothstep(0.55, 0.95, rimF);
  #include <opaque_fragment>`);
    }
    if (mr) {
      sh.uniforms.uMR = { value: mr };
      sh.fragmentShader = 'uniform sampler2D uMR;\n' + sh.fragmentShader
        .replace('#include <map_fragment>', `#include <map_fragment>
  float metalMask = texture2D(uMR, vMapUv).b;
  diffuseColor.rgb *= mix(1.0, 0.55, metalMask);`)
        .replace('#include <opaque_fragment>', `vec3 vdir = normalize(vViewPosition);
  float glint = step(0.86, abs(dot(normal, vdir)) * (0.6 + 0.4 * metalMask)) * metalMask;
  outgoingLight += diffuseColor.rgb * glint * 0.45;
  #include <opaque_fragment>`);
    }
    if (faces) faceShader(sh, t.userData.face);
    if (pieces) hideShader(sh, t.userData.hide);
  };
  if (pieces) t.userData.hide = { uHide: { value: new Float32Array(MAX_PIECES) } };     // this model's own (geometry is shared by clones)
  if (!faces) t.customProgramCacheKey = () => (rim ? 'rim' : '') + (mr ? 'mr' : '') + (pieces ? 'pc' : '');
  if (faces) {
    t.customProgramCacheKey = () => 'face' + (mr ? 'mr' : '') + (rim ? 'rim' : '') + (pieces ? 'pc' : '');
    // this character's own face state (render/FaceView.js drives it): gaze (yaw, pitch; rad), blink and jaw 0..1,
    // pivots in bind space from meta.face
    t.userData.face = { uGaze: { value: new THREE.Vector2() }, uBlink: { value: 0 }, uJaw: { value: 0 }, uBlinkMax: { value: 0.75 },
      uEyeL: { value: new THREE.Vector3() }, uEyeR: { value: new THREE.Vector3() }, uHinge: { value: new THREE.Vector3() } };
  }
  return t;
}

// Faces (tags from the rig stage: _part 1 head, 2/3 eyes, 4 body skin; _snormal the head's smoothed normal):
//   skin   the soft warm ramp, on the head the smoothed normal
//   eyes   out of the ramp (a terminator across an iris looks broken): ambient-led, the upper lid's shadow across
//          the top, and a catchlight fixed toward the camera so it lives in every view
//   moving  no face bones: eyeballs turn about their centres, upper lids (weight _face.x) roll down over the eyeball
//           to blink and follow its pitch, the jaw (weight _face.y) turns about its hinge; all in bind space, before skinning
function faceShader(sh, U) {
  Object.assign(sh.uniforms, U);
  sh.uniforms.uSkinRamp = { value: skinGradient() };
  sh.uniforms.uFaceFill = faceUniforms.uFaceFill;
  sh.vertexShader = `attribute float _part;
attribute vec3 _snormal;
attribute vec2 _face;
uniform vec2 uGaze;
uniform float uBlink, uJaw, uBlinkMax;
uniform vec3 uEyeL, uEyeR, uHinge;
varying float vPart;
varying vec3 vBindN;
varying float vJawW;
mat3 rotX(float a) { float c = cos(a), s = sin(a); return mat3(1.0, 0.0, 0.0, 0.0, c, s, 0.0, -s, c); }
mat3 rotY(float a) { float c = cos(a), s = sin(a); return mat3(c, 0.0, -s, 0.0, 1.0, 0.0, s, 0.0, c); }
` + sh.vertexShader
    .replace('#include <beginnormal_vertex>', `vec3 objectNormal = (_part > 0.5 && _part < 1.5) ? _snormal : vec3(normal);
  vPart = _part; vBindN = normal; vJawW = _face.y;
  mat3 fR = mat3(1.0); vec3 fC = vec3(0.0);
  if (_part > 1.5 && _part < 3.5) { fC = _part < 2.5 ? uEyeL : uEyeR; fR = rotY(uGaze.x) * rotX(uGaze.y); }
  else if (_face.x > 0.001) { fC = position.x > 0.0 ? uEyeL : uEyeR; fR = rotX(_face.x * (uBlink * uBlinkMax + 0.5 * max(uGaze.y, -0.2) * (1.0 - uBlink))); }
  else if (_face.y > 0.001) { fC = uHinge; fR = rotX(_face.y * uJaw * 0.17); }
  objectNormal = fR * objectNormal;`)
    .replace('#include <begin_vertex>', `#include <begin_vertex>
  transformed = fC + fR * (transformed - fC);`);
  sh.fragmentShader = 'uniform sampler2D uSkinRamp;\nuniform float uFaceFill, uJaw, uBlink;\nvarying float vPart;\nvarying vec3 vBindN;\nvarying float vJawW;\n' + sh.fragmentShader
    .replace('#include <map_fragment>', `#include <map_fragment>
  diffuseColor.rgb *= 1.0 - 0.85 * uJaw * smoothstep(0.04, 0.25, vJawW) * (1.0 - smoothstep(0.5, 0.85, vJawW));   // the open mouth`)
    .replace('#include <gradientmap_pars_fragment>', `#include <gradientmap_pars_fragment>
vec3 faceIrradiance(vec3 n, vec3 l) {
  if (vPart < 0.5 || (vPart > 1.5 && vPart < 3.5)) return getGradientIrradiance(n, l);
  return texture2D(uSkinRamp, vec2(dot(n, l) * 0.5 + 0.5, 0.0)).rgb;
}`)
    .replace('#include <lights_toon_pars_fragment>', THREE.ShaderChunk.lights_toon_pars_fragment.replace('getGradientIrradiance(', 'faceIrradiance('))
    .replace('#include <opaque_fragment>', `if (vPart > 1.5 && vPart < 3.5) {
    float lid = mix(1.0, 0.42, smoothstep(0.05 - 0.9 * uBlink, 0.6 - 0.9 * uBlink, normalize(vBindN).y));
    vec3 amb = reflectedLight.indirectDiffuse * 1.7 + reflectedLight.directDiffuse * 0.35;
    float level = clamp(dot(amb / max(diffuseColor.rgb, vec3(0.02)), vec3(0.333)), 0.0, 1.2);
    float hl = smoothstep(0.972, 0.985, dot(normalize(normal), normalize(vec3(-0.32, 0.42, 0.85))));
    outgoingLight = amb * lid + vec3(0.95, 0.92, 0.86) * hl * clamp(level * 1.5, 0.35, 1.0);
  }
  if (vPart > 0.5) outgoingLight += diffuseColor.rgb * uFaceFill * (vPart < 1.5 || (vPart > 1.5 && vPart < 3.5) ? 1.0 : 0.6);
  #include <opaque_fragment>`);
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
export function outlineFor(mesh, { width = 0.012, color = [0.05, 0.035, 0.03], fog = false, space = 'linear' }) {
  // space 'srgb': the colour is what shows (real ink), drawn after tone mapping; otherwise linear, as kits author it
  const srgb = space === 'srgb';
  const mat = new THREE.MeshBasicMaterial({ color: srgb ? new THREE.Color().setRGB(...color, THREE.SRGBColorSpace) : new THREE.Color(...color),
    side: THREE.BackSide, fog, toneMapped: !srgb });
  const weighted = !!mesh.geometry.attributes._outline, pieces = !!mesh.geometry.attributes._piece;
  const hide = pieces && mesh.userData.toon?.userData.hide;
  if (hide) mat.customProgramCacheKey = () => 'outline_pc';
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uOutline = outlineUniforms.uOutline;
    sh.uniforms.uWidth = { value: width };
    const w = weighted ? ' * _outline' : '';
    sh.vertexShader = 'uniform float uOutline;\nuniform float uWidth;\n' + (weighted ? 'attribute float _outline;\n' : '') +
      sh.vertexShader.replace('#include <begin_vertex>',
        `#include <begin_vertex>\n  transformed += normalize(normal) * uWidth * uOutline${w};`);
    if (hide) hideShader(sh, hide);                    // after the push: the hull folds with its piece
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

// ---------------------------------------------------------------- optional pieces
// A model may carry pieces that not every spawn wears (meta.optional, tagged _piece = 1 + index by the rig stage):
// one bake, many looks. A hidden piece's vertices fold to a point, in the toon pass and its outline alike.
const MAX_PIECES = 32;
function hideShader(sh, U) {
  Object.assign(sh.uniforms, U);
  sh.vertexShader = `attribute float _piece;\nuniform float uHide[${MAX_PIECES}];\n` + sh.vertexShader.replace('#include <skinning_vertex>', `#include <skinning_vertex>
  // after skinning: every vertex of a hidden piece on one point, so its triangles have no area (before skinning the
  // bone matrices would scatter that point between the bones)
  if (_piece > 0.5 && uHide[int(_piece + 0.5) - 1] > 0.5) transformed = vec3(0.0);`);
}
// show only `show` of the model's optional pieces (names from meta.optional); null shows them all
export function showPieces(root, optional = [], show = null) {
  root.traverse((o) => {
    const U = o.isMesh && o.userData.toon?.userData.hide;
    if (U) optional.forEach((n, i) => { U.uHide.value[i] = show && !show.includes(n) ? 1 : 0; });
  });
}

export function updateOutline(camDistance) {
  outlineUniforms.uOutline.value = THREE.MathUtils.clamp(0.35 + camDistance * 0.16, 0.5, 1.6);
}
