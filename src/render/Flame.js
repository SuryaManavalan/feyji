// One flame for every fire in the game: lamps, torches, hearths, a signal fire. Drawn in the shader on a card that faces the camera: chunky texels, tongues that
// lick upward in layers (dark red, orange, gold, near white), sparks, and a soft glow round it. All flames of a scene are one instanced draw call.
//   const f = flames(scene).add({p: Vector3, size: m (the flame's height), glow: 1, sparks: 0..1, tint: colour | null})
//   f.p, f.size, f.k (0 dark .. 1 full; in between it is low and red: going out) may change every frame;  f.remove()
// FlameSystem (animate phase) writes them once a frame; `flicker(t, seed)` is for the light that goes with one.
import * as THREE from 'three';

const MAX = 160, W = 3.6, H = 3.4, FOOT = 1.05;                     // the card in flame heights: its width and height, how much of it lies under the flame's foot
export const flicker = (t, s) => 1 - 0.16 * (0.5 + 0.5 * Math.sin(t * 11 + s) * Math.sin(t * 7.3 + s * 2)) - 0.05 * Math.sin(t * 23 + s * 3);

const VERT = /* glsl */`
attribute vec4 aAt;      // the foot of the flame, its height
attribute vec4 aHow;     // k, seed, glow, sparks
attribute vec3 aTint;
varying vec2 vP; varying vec4 vHow; varying vec3 vTint; varying float vFar, vNear;
#include <fog_pars_vertex>
void main() {
  vP = vec2(position.x * ${W.toFixed(1)}, (position.y + 0.5) * ${H.toFixed(1)} - ${FOOT.toFixed(2)}); vHow = aHow; vTint = aTint;
  vec4 mvPosition = viewMatrix * vec4(aAt.xyz, 1.0);
  vec3 up = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz), right = normalize(cross(up, normalize(-mvPosition.xyz)) + vec3(1e-5, 0.0, 0.0));
  up = normalize(mix(cross(normalize(-mvPosition.xyz), right), up, 0.6));                  // looked down on, it still stands
  vNear = smoothstep(0.35, 1.3, -mvPosition.z);
  mvPosition.xyz += (right * vP.x + up * vP.y) * aAt.w + normalize(-mvPosition.xyz) * min(0.12, 0.2 * aAt.w);
  vFar = -mvPosition.z; gl_Position = projectionMatrix * mvPosition;
}`;
const FRAG = /* glsl */`
uniform float uTime; uniform float uFogFar;
varying vec2 vP; varying vec4 vHow; varying vec3 vTint; varying float vFar, vNear;
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
void main() {
  float k = vHow.x, s = vHow.y * 17.0; if (k < 0.01) discard;
  vec2 q = (floor(vP * 26.0) + 0.5) / 26.0;                                                   // 26 texels to a flame's height
  float t = floor(uTime * 15.0) / 15.0, h = mix(0.35, 1.0, k), y = q.y / h;                   // it moves in steps, like something drawn
  // tongues: a body that narrows upward, pushed about by noise that rises through it
  float lean = (noise(vec2(t * 1.3 + s, y * 1.4 - t * 2.2)) - 0.5) * 0.42 * max(y, 0.0);
  float n = noise(vec2(q.x * 5.0 + s, y * 3.2 - t * 4.2)) * 0.62 + noise(vec2(q.x * 11.0 - s, y * 6.5 - t * 7.0)) * 0.38;
  float body = 0.30 * pow(max(1.0 - y / 1.18, 0.0), 0.72) * smoothstep(-0.12, 0.10, y) * (1.0 + 0.35 * sin(3.0 * clamp(y, 0.0, 1.0)));
  float d = (body * (0.55 + 0.95 * n) - abs(q.x + lean)) / 0.30 - 0.38 * max(y, 0.0) * (1.0 - n);
  float heat = d * mix(0.55, 1.0, k) + 0.10 * k;
  vec3 col = vec3(0.0); float a = 0.0;
  if (d > 0.0 && y > -0.12) { a = 1.0;
    col = heat > 0.86 ? vec3(1.08, 0.86, 0.36) : heat > 0.66 ? vec3(1.04, 0.66, 0.17) : heat > 0.42 ? vec3(1.0, 0.48, 0.07) : heat > 0.2 ? vec3(0.98, 0.27, 0.03) : vec3(0.52, 0.075, 0.02); }
  // sparks: a few columns, each with one that rises, sways and dies
  if (vHow.w > 0.0) for (int i = 0; i < 6; i++) {
    float f = float(i) + s, life = fract(t * (0.35 + 0.25 * hash(vec2(f, 1.0))) + hash(vec2(f, 2.0))), b = floor(t * (0.35 + 0.25 * hash(vec2(f, 1.0))) + hash(vec2(f, 2.0)));
    vec2 at = vec2((hash(vec2(f, b)) - 0.5) * 0.5 + 0.22 * life * sin(t * 3.0 + f * 5.0), 0.25 + life * (1.2 + 0.7 * hash(vec2(b, f))));
    vec2 e = abs(q - (floor(at * 26.0) + 0.5) / 26.0); if (max(e.x, e.y) < 0.021 && hash(vec2(b, f + 3.0)) < vHow.w * k) { a = 1.0; col = mix(vec3(1.5, 0.9, 0.25), vec3(0.9, 0.15, 0.03), life); }
  }
  col *= vTint;
  float r = length((vP - vec2(0.0, 0.32)) / vec2(${(W / 2).toFixed(1)}, ${((H - 0.7) / 2).toFixed(2)})), g = pow(max(1.0 - r, 0.0), 2.2) * vHow.z * k * (0.88 + 0.12 * sin(uTime * 11.0 + s));
  vec3 halo = vec3(0.62, 0.23, 0.055) * vTint * g * 0.5;
  float clear = mix(1.0, exp(-vFar / uFogFar), 0.75);                                           // haze takes some of it: a fire carries far
  gl_FragColor = vec4((col * a + halo * (1.0 - a)) * clear, a * smoothstep(0.0, 0.5, clear)) * vNear;     // premultiplied: the flame covers, the glow adds
}`;

class Flames {
  constructor(scene) {
    this.list = []; this.t = 0;
    const g = new THREE.InstancedBufferGeometry(); g.index = new THREE.BufferAttribute(new Uint16Array([0, 1, 2, 0, 2, 3]), 1);
    g.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0], 3));
    const A = (n) => new THREE.InstancedBufferAttribute(new Float32Array(MAX * n), n).setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('aAt', (this.at = A(4))); g.setAttribute('aHow', (this.how = A(4))); g.setAttribute('aTint', (this.tint = A(3))); g.instanceCount = 0;
    const m = new THREE.ShaderMaterial({ vertexShader: VERT.replace('#include <fog_pars_vertex>', ''), fragmentShader: FRAG, uniforms: { uTime: { value: 0 }, uFogFar: { value: 90 } }, transparent: true, depthWrite: false,
      blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendEquation: THREE.AddEquation });
    this.mesh = new THREE.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.renderOrder = 5; this.mesh.name = 'flames'; this.scene = scene; scene.add(this.mesh);
  }
  add({ p = new THREE.Vector3(), size = 0.4, glow = 1, sparks = 0.5, tint = null, k = 1 } = {}) {
    const f = { p: p.clone(), size, glow, sparks, k, seed: (this.list.length * 0.618) % 1, tint: new THREE.Color(tint ?? '#ffffff'), remove: () => { const i = this.list.indexOf(f); if (i >= 0) this.list.splice(i, 1); } };
    this.list.push(f); return f;
  }
  update(dt, cam) {
    this.t += dt; const { at, how, tint } = this, far = this.scene.fog?.far; let n = 0;
    const on = this.list.filter((f) => f.k > 0.01).map((f) => [cam ? cam.position.distanceToSquared(f.p) : 0, f]).sort((a, b) => a[0] - b[0]).slice(0, MAX).reverse();       // the nearest, drawn from the back
    for (const [, f] of on) { at.setXYZW(n, f.p.x, f.p.y, f.p.z, f.size); how.setXYZW(n, Math.min(1, f.k), f.seed, f.glow, f.sparks); tint.setXYZ(n, f.tint.r, f.tint.g, f.tint.b); n++; }
    for (const a of [at, how, tint]) a.needsUpdate = true;
    this.mesh.geometry.instanceCount = n; this.mesh.visible = n > 0; this.mesh.material.uniforms.uTime.value = this.t % 1000; if (far) this.mesh.material.uniforms.uFogFar.value = far;
  }
}
const pools = new WeakMap();
export const flames = (scene) => { if (!pools.has(scene)) pools.set(scene, new Flames(scene)); return pools.get(scene); };
export class FlameSystem {
  phase = 'animate';
  update(game, dt) { const R = game.services.renderer; if (R && pools.has(R.scene)) pools.get(R.scene).update(dt, game.services.camera?.camera ?? R.camera); }
}
