// Cloth that waves (flags, banners, hangings, ribbons): one vertex shader for all of it, driven by the `wind` of envkit.js. Gusts come and go, ripples run away
// from where the cloth is held and grow, its free end sags when the wind drops, and the folds are shaded in steps. Works on instanced meshes: every place has its own phase.
//
// In a kit: make the cloth a model of its own (a thin `sheet`, flat, 10+ columns along the way it runs) with a socket named `pin`:
//   sockets={'pin': ((x, y, z), (dx, dy, dz))}      a point on the held edge, and the way the cloth runs from there: (1, 0, 0) off a pole, (0, 0, -1) hanging from a bar
//   + 'cloth': ((span, amp, speed), (0, 0, 0))         if wanted: m from the held edge to the free one, how far that one swings (m), how fast (1)
// What lies behind the pin (the pole's sleeve) keeps still. envkit.js then gives the model these materials: S.place('kit/pole', x, z, o); S.place('kit/cloth', x, z, o).
import * as THREE from 'three';

const PARS = /* glsl */`
#ifndef CLOTH
#define CLOTH
uniform float uTime, uWind; uniform vec3 uPin, uRun, uCloth;
float clothOff(float d, float v, float ph) {
  float k = clamp(d / uCloth.x, 0.0, 1.4), q = 5.2 / uCloth.x, t = uTime * uCloth.z;
  float g = uWind * (0.66 + 0.34 * sin(t * 0.61 + ph) * sin(t * 0.23 + ph * 1.7 + 1.0));
  return uCloth.y * g * (pow(k, 1.15) * sin(q * d - 4.1 * t + ph * 3.0 + v * 0.7) + 0.32 * k * sin(2.4 * q * d - 7.3 * t + ph + v * 1.9) + 0.7 * k * sin(t * 0.47 + ph * 2.0));
}
#endif
`;
const HEAD = /* glsl */`
#ifdef USE_INSTANCING
  vec3 clothAt = (modelMatrix * vec4(instanceMatrix[3].xyz, 1.0)).xyz;
#else
  vec3 clothAt = modelMatrix[3].xyz;
#endif
  vec3 clothFace = normalize(cross(uRun, abs(uRun.y) > 0.5 ? vec3(1.0, 0.0, 0.0) : vec3(0.0, 1.0, 0.0)));
  float clothPh = clothAt.x * 0.37 + clothAt.z * 0.29, clothD = max(dot(position - uPin, uRun), 0.0), clothV = abs(uRun.y) > 0.5 ? position.x : position.y;
  float clothO = clothOff(clothD, clothV, clothPh), clothS = clothD > 0.0 ? (clothOff(clothD + 0.03, clothV, clothPh) - clothO) / 0.03 : 0.0;
`;
const MOVE = /* glsl */`
  { float k = clothD / uCloth.x, still = 1.0 - uWind * (0.66 + 0.34 * sin(uTime * uCloth.z * 0.61 + clothPh) * sin(uTime * uCloth.z * 0.23 + clothPh * 1.7 + 1.0));
    transformed += clothFace * clothO - uRun * min(clothS * clothS * 0.5, 0.35) * clothD * 0.45;
    transformed.y -= (1.0 - abs(uRun.y)) * max(still, 0.0) * k * k * uCloth.x * 0.22; }
`;

// material -> one that waves: {pin, run: Vector3 in the model's space (y up), span, amp, speed}
export function waving(material, wind, { pin, run, span = 1, amp = 0.16, speed = 1 }) {
  const m = material.clone(), before = material.onBeforeCompile, own = Object.hasOwn(material, 'onBeforeCompile'), depth = !!m.isMeshDepthMaterial, flat = !!m.isMeshBasicMaterial;
  const U = { uPin: { value: pin.clone() }, uRun: { value: run.clone().normalize() }, uCloth: { value: new THREE.Vector3(span, amp, speed) } };
  m.onBeforeCompile = (sh, r) => {
    if (own && flat) before.call(m, sh, r);                             // the ink outline swells first
    Object.assign(sh.uniforms, wind, U);
    let v = PARS + sh.vertexShader;
    if (depth || flat) v = v.replace('#include <begin_vertex>', `${HEAD}\n#include <begin_vertex>\n${MOVE}`);
    else {
      v = 'varying float vFold;\n' + v.replace('#include <beginnormal_vertex>', `${HEAD}
  vec3 objectNormal = normalize(normal - uRun * clothS * dot(normal, clothFace)); vFold = clothS * dot(clothFace, vec3(0.6, 0.5, 0.62)) + 0.35 * abs(clothS);`)
        .replace('#include <begin_vertex>', `#include <begin_vertex>\n${MOVE}`);
      sh.fragmentShader = 'varying float vFold;\n' + sh.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
  diffuseColor.rgb *= 1.0 + 0.16 * clamp(floor(vFold * 3.0 + 0.5), -2.0, 2.0);`);
    }
    sh.vertexShader = v;
  };
  m.customProgramCacheKey = () => `cloth${depth ? 'd' : flat ? 'o' : 't'}`;
  return m;
}
// the parts of a kit model (envkit.js) whose sockets say it is cloth -> the same parts, waving; part.depth: what draws its shadow
export function clothParts(model, wind) {
  const { pin, cloth } = model.sockets, V = (a) => new THREE.Vector3(...a), run = V(pin.dir).normalize(), p = V(pin.p);
  const far = (c) => [0, 1, 2].reduce((s, k) => s + (run.getComponent(k) > 0 ? c.max[k] : c.min[k]) * run.getComponent(k), 0) - p.dot(run);
  const o = { pin: p, run, span: cloth?.p[0] || far(model), amp: cloth?.p[2] ? Math.abs(cloth.p[2]) : 0.16, speed: cloth?.p[1] || 1 };      // sockets are exported y up: (span, amp, speed) comes as (span, speed, -amp)
  const depth = waving(new THREE.MeshDepthMaterial({ side: THREE.DoubleSide }), wind, o);
  return model.parts.map((part) => (part.leaf ? part : { ...part, material: waving(part.material, wind, o), cloth: true, depth: part.outline ? null : depth }));
}
