// The light and air of the side goals (presentation; SideView.js uses them): a thin plume that marks a banner from afar, the glow of the next hoop, the edge of a circle.
// Everything is chunky (whole texels, stepped time), additive or soft, and cheap: one card or strip each, no lights of their own.
import * as THREE from 'three';
import { wind } from './envkit.js';

const NOISE = /* glsl */`
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }`;
const shader = (vertexShader, fragmentShader, uniforms, o = {}) => new THREE.ShaderMaterial({ vertexShader, fragmentShader: NOISE + fragmentShader, uniforms: { uTime: wind.uTime, ...uniforms }, transparent: true, depthWrite: false, side: THREE.DoubleSide, ...o });

// A plume `h` m high that starts at the object's origin and leans with the wind: coloured smoke by day, rising sparks of light by night (night 0..1). It fades out near the camera.
const plumeGeo = new THREE.PlaneGeometry(1, 1, 1, 14).translate(0, 0.5, 0);
export function plume(color, { h = 21, w = 3.2, night = 0, near = [10, 22] } = {}) {
  const m = shader(/* glsl */`uniform float uTime; uniform vec4 uP; uniform vec2 uNear; varying vec2 vQ; varying float vA;
    void main() { vec4 o = modelMatrix * vec4(0.0, 0.0, 0.0, 1.0); float y = uv.y, d = distance(cameraPosition, o.xyz); vec2 to = normalize(cameraPosition.xz - o.xz + 1e-4);
      float bend = 3.4 * y * y + 0.5 * y * sin(uTime * 0.35 + o.x + y * 3.0);
      vec3 p = o.xyz + vec3(bend, y * uP.x, bend * 0.4) + vec3(to.y, 0.0, -to.x) * position.x * uP.y * (0.22 + y);
      vQ = vec2(position.x, y); vA = smoothstep(uNear.x, uNear.y, d); gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0); }`,
  /* glsl */`uniform float uTime; uniform vec4 uP; uniform vec3 uColor; varying vec2 vQ; varying float vA;
    void main() { float t = floor(uTime * 12.0) / 12.0, wide = uP.y * (0.22 + vQ.y); vec2 q = floor(vec2(vQ.x * wide, vQ.y * uP.x) * 7.0) / 7.0;                    // texels of 14 cm
      float edge = 1.0 - abs(vQ.x) * 2.0, up = smoothstep(0.0, 0.05, vQ.y) * pow(1.0 - vQ.y, 1.3);
      if (uP.z < 0.5) { float n = noise(vec2(q.x * 1.6, q.y * 0.75 - t * 1.1)) * 0.65 + noise(vec2(q.x * 3.7, q.y * 1.9 - t * 1.9)) * 0.35, a = smoothstep(0.42, 0.75, n * 0.75 + edge * 0.42); a = floor(a * 4.0 + 0.5) / 4.0;
        gl_FragColor = vec4(uColor * mix(0.42, 1.15, smoothstep(0.35, 0.75, n * 0.6 + edge * 0.35)), a * up * 0.92 * vA); }
      else { vec2 c = vec2(vQ.x * wide * 7.0, vQ.y * uP.x * 7.0 - t * 9.0), i = floor(c); float s = step(0.965, hash(i)) * step(0.25, edge), blink = 0.5 + 0.5 * sin(t * 7.0 + hash(i + 3.0) * 40.0);
        gl_FragColor = vec4(uColor * 2.0, (s * (0.4 + 0.6 * blink) + 0.10 * edge * edge) * up * vA); }
      if (gl_FragColor.a < 0.01) discard; }`, { uP: { value: new THREE.Vector4(h, w, night, 0) }, uNear: { value: new THREE.Vector2(...near) }, uColor: { value: new THREE.Color(color) } }, night ? { blending: THREE.AdditiveBlending } : {});
  const x = new THREE.Mesh(plumeGeo, m); x.frustumCulled = false; x.renderOrder = 4; return x;
}

// The way through a hoop (lying in the x-y plane, radius r): k 1 = the next one: light runs round it, a thin veil stirs inside, a shaft of light stands over it; k small: a hint
export function veil(color, r) {
  const m = shader('varying vec2 vQ; void main() { vQ = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', /* glsl */`uniform float uTime, uK, uR; uniform vec3 uColor; varying vec2 vQ;
    void main() { float t = floor(uTime * 15.0) / 15.0; vec2 q = (floor(vQ * 22.0) + 0.5) / 22.0; float d = length(q) / uR, a = atan(q.y, q.x);
      float ring = smoothstep(0.80, 0.97, d) * (1.0 - smoothstep(1.0, 1.30, d)), run = 0.55 + 0.45 * sin(a * 3.0 - t * 5.0);
      float in1 = (1.0 - smoothstep(0.9, 1.0, d)) * (0.05 + 0.16 * smoothstep(0.45, 0.85, noise(vec2(a * 2.0 + t, d * 5.0 - t * 1.6))) + 0.25 * d * d * d);
      float shaft = step(0.0, q.y) * (1.0 - smoothstep(0.0, 1.0, abs(q.x) / (uR * 0.5))) * smoothstep(1.0, 1.25, d) * (1.0 - smoothstep(1.0, 6.5, q.y)) * 0.34;
      float s = (ring * (0.55 + 0.75 * run) + in1) * step(q.y, 99.0) + shaft; s = floor(s * 9.0 + 0.5) / 9.0 * uK; if (s < 0.01) discard; gl_FragColor = vec4(uColor * 1.35, s); }`,
  { uK: { value: 1 }, uR: { value: r }, uColor: { value: new THREE.Color(color) } }, { blending: THREE.AdditiveBlending });
  const g = new THREE.PlaneGeometry(r * 2.8, r * 1.4 + 6.8).translate(0, (6.8 - r * 1.4) / 2, 0); const x = new THREE.Mesh(g, m); x.renderOrder = 4; x.userData.k = m.uniforms.uK; return x;
}

// A soft round glow that faces the camera (a bell that still has to be rung): size m
const haloGeo = new THREE.PlaneGeometry(1, 1);
export function halo(color, size) {
  const m = shader('uniform float uS; varying vec2 vQ; void main() { vQ = position.xy * 2.0; vec4 p = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0); p.xy += position.xy * uS; gl_Position = projectionMatrix * p; }', /* glsl */`uniform float uTime, uK; uniform vec3 uColor; varying vec2 vQ;
    void main() { vec2 q = (floor(vQ * 20.0) + 0.5) / 20.0; float d = length(q), a = atan(q.y, q.x), g = pow(max(1.0 - d, 0.0), 2.0) * (0.75 + 0.25 * sin(a * 8.0 + uTime * 1.5)); g = floor(g * 10.0 + 0.5) / 10.0 * uK; if (g < 0.01) discard; gl_FragColor = vec4(uColor * 1.2, g); }`,
  { uK: { value: 1 }, uS: { value: size }, uColor: { value: new THREE.Color(color) } }, { blending: THREE.AdditiveBlending });
  const x = new THREE.Mesh(haloGeo, m); x.renderOrder = 4; x.userData.k = m.uniforms.uK; return x;
}

// The edge of a circle: a chalk line on the ground, rubbed and broken, and a low curtain of light above it. ground(x, z) -> height; returns {group, k (how bright), alarm (0..1 red)}
export function edge([cx, cz], r, ground, color) {
  const N = 96, strip = (inner, outer, lift, top) => {
    const v = [], q = [], ix = [];
    for (let i = 0; i <= N; i++) { const a = i / N * Math.PI * 2; for (const s of [0, 1]) { const R = s ? outer : inner, x = cx + Math.sin(a) * R, z = cz + Math.cos(a) * R; v.push(x, ground(x, z) + lift + s * top, z); q.push(a * r, s); } }
    for (let i = 0; i < N; i++) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(q, 2)); g.setIndex(ix); return g;
  };
  const U = { uK: { value: 1 }, uAlarm: { value: 0 }, uColor: { value: new THREE.Color(color) } }, vs = 'varying vec2 vQ; void main() { vQ = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';
  const chalk = new THREE.Mesh(strip(r - 0.17, r + 0.17, 0.05, 0), shader(vs, /* glsl */`uniform vec3 uColor; uniform float uAlarm; varying vec2 vQ;
    void main() { vec2 q = floor(vec2(vQ.x, vQ.y * 0.34) * 26.0) / 26.0; float n = noise(q * 9.0) * 0.6 + hash(q) * 0.4, m = 1.0 - abs(vQ.y - 0.5) * 2.0; if (n * 0.8 + m * 0.75 < 0.72) discard; gl_FragColor = vec4(mix(vec3(0.80, 0.76, 0.66), vec3(1.0, 0.25, 0.12), uAlarm * 0.7), 0.88); }`, U, { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
  const curtain = new THREE.Mesh(strip(r, r, 0.02, 0.85), shader(vs, /* glsl */`uniform vec3 uColor; uniform float uTime, uK, uAlarm; varying vec2 vQ;
    void main() { float t = floor(uTime * 12.0) / 12.0; vec2 q = floor(vec2(vQ.x, vQ.y * 0.85) * 14.0) / 14.0; float h = 0.25 + 0.75 * noise(vec2(q.x * 1.3 + t * 0.4, t * 0.7)), a = max(1.0 - q.y / (0.85 * h), 0.0); a = floor(a * a * 5.0 + 0.5) / 5.0 * (0.30 + 0.5 * uAlarm) * uK; if (a < 0.01) discard; gl_FragColor = vec4(mix(uColor, vec3(1.0, 0.15, 0.06), uAlarm) * 1.2, a); }`, U, { blending: THREE.AdditiveBlending }));
  const group = new THREE.Group(); chalk.renderOrder = 1; curtain.renderOrder = 4; group.add(chalk, curtain); return { group, k: U.uK, alarm: U.uAlarm };
}
