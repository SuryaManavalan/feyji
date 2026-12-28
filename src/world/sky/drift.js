// What hangs, falls and flies in the air (presentation), each kind one draw call, placed once and moved in the shader:
//   flock(spec, U)     specks round the camera, wrapped in a box: motes, spores, fireflies, embers, ash, leaves, petals
//   rain(spec, U)      streaks round the camera
//   mist(spec, ground, sea, U)   soft banks of mist lying in the hollows and on the water
//   shafts(spec, trees, U)       light falling past the crowns of the trees
// U: the shared uniforms (uTime, uSunDir, uSunColor ...). Every material has uFade 0..1 (the sunrise fades some of them).
import * as THREE from 'three';
import { noiseMap } from './paint.js';

const col = (c) => new THREE.Color(c), rnd = (s) => () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const OUT = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n';

// kind: how it moves and what it looks like
export const KINDS = {
  mote: { shape: 0, fall: 0, sway: 1, add: true }, spore: { shape: 0, fall: -0.10, sway: 0.8, add: true, glow: 1.6 }, firefly: { shape: 1, fall: 0, sway: 1.6, add: true, glow: 3.0 },
  ember: { shape: 1, fall: -0.7, sway: 0.7, add: true, glow: 3.2 }, ash: { shape: 2, fall: 0.28, sway: 0.9, turn: 0.6 }, leaf: { shape: 3, fall: 0.62, sway: 1.3, turn: 1.6 }, petal: { shape: 4, fall: 0.45, sway: 1.5, turn: 1.3 },
};
export function flock({ kind = 'mote', count = 200, box = 26, size = 0.06, colors = ['#ffffff'], opacity = 0.6, speed = 1, wind = [0.25, 0.1], seed = 7 }, U) {
  const K = KINDS[kind], R = rnd(seed), pos = new Float32Array(count * 3), tint = new Float32Array(count * 4), c = new THREE.Color();
  for (let i = 0; i < count; i++) { for (let k = 0; k < 3; k++) pos[i * 3 + k] = R() * box; c.set(colors[Math.floor(R() * colors.length)]); tint.set([c.r, c.g, c.b, R()], i * 4); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('tint', new THREE.BufferAttribute(tint, 4));
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: K.add ? THREE.AdditiveBlending : THREE.NormalBlending,
    uniforms: { ...U, uBox: { value: box }, uSize: { value: size }, uMove: { value: new THREE.Vector4(wind[0], (K.fall ?? 0) * speed, wind[1], K.sway * speed) }, uTurn: { value: K.turn ?? 0 }, uOpacity: { value: opacity * (K.glow ?? 1) }, uFade: { value: 1 } },
    vertexShader: /* glsl */`attribute vec4 tint; uniform vec3 uCam; uniform float uBox, uSize, uTime, uScale, uTurn; uniform vec4 uMove; varying float vFade; varying vec4 vTint; varying vec2 vSpin;
      void main() {
        float t = uTime * (0.8 + 0.4 * tint.w), w = tint.w * 40.0;
        vec3 p = position + vec3(uMove.x, -uMove.y, uMove.z) * t + vec3(sin(t * 0.7 + w), 0.35 * cos(t * 0.5 + w * 1.7), cos(t * 0.6 + w * 0.7)) * uMove.w * 0.8;
        p = mod(p - uCam + uBox * 0.5, uBox) + uCam - uBox * 0.5;                             // a box of air that wraps round the camera
        vec4 mv = viewMatrix * vec4(p, 1.0); float d = -mv.z;
        vFade = smoothstep(0.7, 2.4, d) * (1.0 - smoothstep(uBox * 0.34, uBox * 0.5, d));
        ${kind === 'firefly' ? 'vFade *= pow(0.5 + 0.5 * sin(uTime * (0.7 + tint.w) + w), 3.0);' : ''}${kind === 'ember' ? 'vFade *= 0.6 + 0.4 * sin(uTime * 9.0 + w);' : ''}
        vTint = tint; vSpin = vec2(w + t * uTurn, cos(t * uTurn * 1.7 + w * 2.0));
        gl_PointSize = min(uSize * (0.7 + 0.6 * tint.w) * uScale / max(d, 0.1), 64.0); gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */`uniform vec3 uSunColor, uHaze; uniform float uOpacity, uFade; varying float vFade; varying vec4 vTint; varying vec2 vSpin;
      void main() { vec2 p = (gl_PointCoord - 0.5) * 2.0; float a; vec3 c = vTint.rgb;
      ${K.shape < 2 ? `float r = length(p); a = ${K.shape === 1 ? 'smoothstep(0.30, 0.16, r) + 0.22 * smoothstep(1.0, 0.0, r)' : 'smoothstep(1.0, 0.2, r)'}; a *= vFade * uOpacity * uFade; c += uSunColor * 0.2 * ${K.shape === 1 ? '0.0' : '1.0'};`
      : `p = mat2(cos(vSpin.x), -sin(vSpin.x), sin(vSpin.x), cos(vSpin.x)) * p; p = floor(p * 5.0 + 0.5) / 5.0; p.y /= max(abs(vSpin.y), 0.25);                          // turning over as it falls, a few texels big
        ${K.shape === 3 ? 'float w = 0.46 * (1.0 - p.x * p.x) * (1.0 + 0.35 * p.x);' : K.shape === 4 ? 'float w = 0.62 * sqrt(max(1.0 - p.x * p.x, 0.0)) * (0.75 + 0.35 * p.x);' : 'float w = 0.55 * (1.0 - abs(p.x)) + 0.1;'}
        if (abs(p.y) > w || abs(p.x) > 1.0) discard; c *= (vSpin.y > 0.0 ? 1.0 : 0.66) * (abs(p.y) < 0.12 && ${K.shape === 3 ? 'true' : 'false'} ? 0.72 : 1.0); a = vFade * uOpacity * uFade;`}
        gl_FragColor = vec4(c, a);${OUT}}` });
  const o = new THREE.Points(g, m); o.frustumCulled = false; o.name = 'motes'; o.renderOrder = 3; return o;
}

export function rain({ count = 700, box = 20, speed = 13, slant = [2.2, 1.0], length = 0.55, width = 0.012, color = '#dfe9ec', opacity = 0.34 }, U) {
  const R = rnd(11), g = new THREE.InstancedBufferGeometry(), at = new Float32Array(count * 4);
  for (let i = 0; i < count; i++) at.set([R() * box, R() * box, R() * box, R()], i * 4);
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, 0, 0, 1, 0, 0, -1, 1, 0, 1, 1, 0]), 3)); g.setIndex([0, 1, 2, 2, 1, 3]); g.setAttribute('at', new THREE.InstancedBufferAttribute(at, 4)); g.instanceCount = count;
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { ...U, uBox: { value: box }, uFall: { value: new THREE.Vector3(slant[0], -speed, slant[1]) }, uShape: { value: new THREE.Vector2(width, length) }, uColor: { value: col(color) }, uOpacity: { value: opacity }, uFade: { value: 1 } },
    vertexShader: /* glsl */`attribute vec4 at; uniform vec3 uCam, uFall; uniform vec2 uShape; uniform float uBox, uTime; varying float vA;
      void main() { vec3 p = at.xyz + uFall * uTime * (0.85 + 0.3 * at.w); p = mod(p - uCam + uBox * 0.5, uBox) + uCam - uBox * 0.5;
        vec3 way = normalize(uFall), to = p - uCam; float d = length(to); vec3 side = normalize(cross(way, to / max(d, 1e-3)));
        p += side * position.x * uShape.x * (0.6 + d * 0.10) - way * position.y * uShape.y * (0.7 + 0.6 * at.w);
        vA = smoothstep(1.2, 4.0, d) * (1.0 - smoothstep(uBox * 0.3, uBox * 0.5, d)) * (0.5 + 0.5 * at.w) * (1.0 - 0.7 * position.y); gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0); }`,
    fragmentShader: /* glsl */`uniform vec3 uColor; uniform float uOpacity, uFade; varying float vA; void main() { gl_FragColor = vec4(uColor, vA * uOpacity * uFade);${OUT}}` });
  const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.name = 'rain'; o.renderOrder = 3; return o;
}

// where: 'water' (the shallows and close to the beach), 'hollow' (lower than what is round it), 'offing' (big banks out at sea)
export function mist({ banks = [], color, spread = 82 }, ground, sea, U) {
  const R = rnd(5), list = [];
  for (const { where = 'water', count = 20, size = [12, 2.2], opacity = 0.4, lift = 0.3 } of banks) for (let n = 0, tries = 0; n < count && tries < count * 60; tries++) {
    const off = where === 'offing', a = R() * Math.PI * 2, r = off ? 75 + R() * 70 : Math.sqrt(R()) * spread, x = Math.cos(a) * r, z = Math.sin(a) * r, h = ground(x, z), wet = h < sea;
    if (where === 'hollow') { let m = 0; for (let k = 0; k < 8; k++) m += ground(x + Math.cos(k * 0.785) * 7, z + Math.sin(k * 0.785) * 7) / 8; if (wet && h > sea - 0.6 || m - h < 0.45) continue; } else if (off ? h > sea - 2 : !(h < sea - 0.1 && h > sea - 3.2)) continue;
    list.push([x, Math.max(h, sea) + lift, z, size[0] * (0.7 + 0.6 * R()), size[1] * (0.7 + 0.6 * R()), R(), opacity]); n++;
  }
  if (!list.length) return null;
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-0.5, 0, 0, 0.5, 0, 0, -0.5, 1, 0, 0.5, 1, 0]), 3)); g.setIndex([0, 1, 2, 2, 1, 3]);
  g.setAttribute('at', new THREE.InstancedBufferAttribute(new Float32Array(list.flatMap((l) => l.slice(0, 4))), 4)); g.setAttribute('how', new THREE.InstancedBufferAttribute(new Float32Array(list.flatMap((l) => l.slice(4))), 3)); g.instanceCount = list.length;
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { ...U, uColor: { value: col(color) }, uFade: { value: 1 } },
    vertexShader: /* glsl */`attribute vec4 at; attribute vec3 how; uniform vec3 uCam; uniform float uTime; varying vec2 vUv; varying vec3 vHow; varying vec3 vRay;
      void main() { vec3 p = at.xyz; p.xz += vec2(sin(uTime * 0.05 + how.y * 30.0), cos(uTime * 0.04 + how.y * 50.0)) * 2.5; vec3 to = p - uCam; to.y = 0.0; float d = length(to); vec3 side = normalize(vec3(-to.z, 0.0, to.x) + 1e-4);
        p += side * position.x * at.w; p.y += position.y * how.x * (0.85 + 0.15 * sin(uTime * 0.2 + how.y * 20.0)); vUv = position.xy + vec2(0.5, 0.0); vRay = p - uCam;
        vHow = vec3(how.y, how.z * smoothstep(6.0, 17.0, d), at.w / how.x); gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0); }`,
    fragmentShader: /* glsl */`uniform vec3 uColor, uSunColor, uSunDir; uniform float uFade, uTime; uniform sampler2D uNoise; varying vec2 vUv; varying vec3 vHow, vRay;
      void main() { float n = texture2D(uNoise, vec2(vUv.x * vHow.z * 0.09 + vHow.x * 7.0 + uTime * 0.006, vUv.y * 0.13 + vHow.x * 3.0)).r * 0.6 + texture2D(uNoise, vec2(vUv.x * vHow.z * 0.22 - uTime * 0.009, vUv.y * 0.3 + vHow.x * 5.0)).g * 0.4;
        float e = smoothstep(0.0, 0.3, vUv.x) * smoothstep(1.0, 0.7, vUv.x) * smoothstep(0.0, 0.22, vUv.y) * smoothstep(1.0, 0.35, vUv.y + 0.3 * (0.5 - n)), a = e * smoothstep(0.24, 0.62, n) * vHow.y * uFade; if (a < 0.004) discard;
        float s = max(dot(normalize(vRay), uSunDir), 0.0); gl_FragColor = vec4(uColor + uSunColor * s * s * s * 0.35, a);${OUT}}` });
  const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.name = 'mist'; o.renderOrder = 1; return o;
}

// trees: [{p (its foot), reach (m)}]; the light falls past the side of the crown that looks to the sun
export function shafts({ count = 40, color, opacity = 0.12, length = 11, width = 0.9 }, trees, sun, U) {
  const R = rnd(3), pick = [...trees].sort((a, b) => b.reach - a.reach).slice(0, count * 2).filter(() => R() < 0.5).slice(0, count), at = [], how = [];
  for (const t of pick) for (let k = 0; k < 3; k++) { const a = R() * 6.283, r = t.reach * (0.25 + 0.35 * R()), l = length * (0.7 + 0.6 * R()); at.push(t.p.x + Math.cos(a) * r, t.p.y - 0.3, t.p.z + Math.sin(a) * r, l); how.push(width * (0.5 + 1.1 * R()), R()); }
  if (!at.length) return null;
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, 0, 0, 1, 0, 0, -1, 1, 0, 1, 1, 0]), 3)); g.setIndex([0, 1, 2, 2, 1, 3]);
  g.setAttribute('at', new THREE.InstancedBufferAttribute(new Float32Array(at), 4)); g.setAttribute('how', new THREE.InstancedBufferAttribute(new Float32Array(how), 2)); g.instanceCount = how.length / 2;
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { ...U, uWay: { value: sun.clone().normalize() }, uColor: { value: col(color) }, uOpacity: { value: opacity }, uFade: { value: 1 } },
    vertexShader: /* glsl */`attribute vec4 at; attribute vec2 how; uniform vec3 uCam, uWay; uniform float uTime; varying vec2 vUv; varying float vA; varying float vS;
      void main() { vec3 p = at.xyz + uWay * at.w * position.y, to = at.xyz + uWay * at.w * 0.4 - uCam; float d = length(to); to /= max(d, 1e-3); vec3 side = normalize(cross(uWay, to) + 1e-5);
        p += side * position.x * how.x * (1.25 - 0.5 * position.y); vUv = position.xy; vS = how.y;
        vA = smoothstep(4.0, 10.0, d) * (1.0 - smoothstep(38.0, 60.0, d)) * (0.35 + 0.9 * pow(max(dot(to, uWay) * 0.5 + 0.5, 0.0), 3.0)) * smoothstep(0.96, 0.80, abs(dot(to, uWay))) * (0.7 + 0.3 * sin(uTime * 0.35 + how.y * 30.0));
        gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0); }`,
    fragmentShader: /* glsl */`uniform vec3 uColor; uniform float uOpacity, uFade, uTime; uniform sampler2D uNoise; varying vec2 vUv; varying float vA, vS;
      void main() { float x = 1.0 - vUv.x * vUv.x, n = texture2D(uNoise, vec2(vUv.x * 0.11 + vS * 9.0, vUv.y * 0.02 + uTime * 0.004)).r;
        float a = x * x * smoothstep(0.0, 0.35, vUv.y) * smoothstep(1.0, 0.55, vUv.y) * smoothstep(0.25, 0.7, n) * vA * uOpacity * uFade; gl_FragColor = vec4(uColor * a, a);${OUT}}` });
  const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.name = 'motes'; o.renderOrder = 2; return o;
}
export { noiseMap };
