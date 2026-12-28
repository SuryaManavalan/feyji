// The guide light and the ring (presentation). Both are the same old light (docs/lore/peoples/temple-builders.md, proposed): white-gold, in whole texels, moving in steps.
//   the streak  (event guide.run, GuideSystem): a snake of light that runs over the ground along the way to what has to be done, and is gone after a few seconds
//   the ring    round whatever the current step is about, once the player is near: one look for all of them (the 'quest' service: places with `mark`)
// Two strips each, no lights, no textures; nothing is drawn while there is nothing to show.
import * as THREE from 'three';
import { wind } from './envkit.js';

export const LOOK = { wide: 1.5, high: 0.62, tail: 9, step: 0.3, ring: [19, 12], band: 0.62, curtain: 0.8 };      // m: the ground strip, the curtain over it, how long the snake is, a segment; the ring comes in between these distances; its width, its curtain
const SPEED = 7.5, LINE = 6;                                         // m/s (as GUIDE.speed); points across the ground strip
const COMMON = /* glsl */`
uniform float uTime, uK; varying vec2 vQ;
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
vec3 old(float h) { return h > 0.72 ? vec3(1.12, 1.04, 0.78) : h > 0.44 ? vec3(0.98, 0.72, 0.30) : h > 0.2 ? vec3(0.70, 0.38, 0.09) : vec3(0.36, 0.17, 0.03); }      // four tones, no more
void light(float h) { h *= uK; if (h < 0.05) discard; gl_FragColor = vec4(old(h) * smoothstep(0.0, 0.3, h), smoothstep(0.02, 0.6, h) * 0.55); }                      // premultiplied: it glows, and still shows on pale sand
`;
const SNAKE = /* glsl */`float snake(float s, float t) { return 0.34 * sin(s * 1.75 - t * 5.0) + 0.12 * sin(s * 4.1 + t * 3.0); }`;
const VERT = 'varying vec2 vQ; void main() { vQ = uv; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }';
const VERT_UP = `attribute vec2 aSide; uniform float uTime; varying vec2 vQ; ${SNAKE} void main() { vQ = uv; float t = floor(uTime * 15.0) / 15.0; vec3 p = position; p.xz += aSide * snake(uv.x, t); gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0); }`;
const material = (vertexShader, body, uniforms, flat) => new THREE.ShaderMaterial({ vertexShader, fragmentShader: COMMON + SNAKE + body, uniforms: { uTime: wind.uTime, uK: { value: 1 }, ...uniforms }, transparent: true, depthWrite: false, side: THREE.DoubleSide,
  blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, ...(flat ? { polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 } : {}) });
// how much of the snake is at s: a round head, a long tail that thins out; it starts and ends softly
const BODY = /* glsl */`uniform float uHead, uLen;
float body(float s) { float d = uHead - s; return d < 0.0 ? 0.0 : pow(max(1.0 - d / ${LOOK.tail.toFixed(1)}, 0.0), 0.8) * smoothstep(0.0, 0.5, d) * smoothstep(0.6, 2.4, s) * (1.0 - smoothstep(uLen - 1.6, uLen, s)); }`;

function strip(rows, cols, at) {
  const v = [], q = [], s = [], ix = []; for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) { const [p, uv, side] = at(i, j); v.push(...p); q.push(...uv); s.push(...(side ?? [0, 0])); }
  for (let i = 0; i < rows - 1; i++) for (let j = 0; j < cols - 1; j++) { const a = i * cols + j, b = a + cols; ix.push(a, a + 1, b, a + 1, b + 1, b); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(q, 2)); g.setAttribute('aSide', new THREE.Float32BufferAttribute(s, 2)); g.setIndex(ix); return g;
}

export class GuideView {
  phase = 'animate';
  init(game) {
    this.scene = game.service('renderer').scene; const U = this.U = { uHead: { value: 0 }, uLen: { value: 1 } }, k = this.k = { value: 0 }, r = this.r = { value: 1 };
    const add = (m, order) => { const x = new THREE.Mesh(new THREE.BufferGeometry(), m); x.frustumCulled = false; x.visible = false; x.renderOrder = order; this.scene.add(x); return x; };
    this.run = [
      add(material(VERT, `${BODY} void main() { float t = floor(uTime * 15.0) / 15.0; vec2 q = (floor(vec2(vQ.x, vQ.y) * 13.0) + 0.5) / 13.0; float b = body(q.x), d = abs(q.y - snake(q.x, t)), w = 0.07 + 0.17 * b;
        light(b * (smoothstep(w, w * 0.35, d) + 0.42 * smoothstep(0.62, 0.0, d) * (0.6 + 0.6 * noise(q * vec2(2.2, 4.0) - vec2(t * 3.0, 0.0))))); }`, U, true), 3),
      add(material(VERT_UP, `${BODY} void main() { float t = floor(uTime * 15.0) / 15.0; vec2 q = (floor(vQ * 13.0) + 0.5) / 13.0; float b = body(q.x), h = ${LOOK.high.toFixed(2)} * (0.25 + 0.75 * noise(vec2(q.x * 2.4 - t * 2.0, t * 1.6))) * (0.35 + 0.65 * b), a = max(1.0 - q.y / h, 0.0);
        float spark = step(0.955, hash(floor(vec2(q.x, q.y - t * 0.8) * 13.0))) * step(q.y, ${LOOK.high.toFixed(2)}); light(b * (a * a * 0.85 + spark * 0.8)); }`, U), 4)];
    const RU = { uK: k, uR: r };
    this.ring = [
      add(material(VERT, `uniform float uR; void main() { float t = floor(uTime * 12.0) / 12.0; vec2 q = (floor(vec2(vQ.x * uR, vQ.y) * 15.0) + 0.5) / 15.0; float a = q.x / uR, d = abs(q.y - ${(LOOK.band * 0.55).toFixed(3)});
        float n = floor(uR * 5.0 + 0.5), cut = step(0.16, abs(fract(a / 6.28318 * n + t * 0.05) - 0.5)), run = 0.72 + 0.28 * sin(a * 2.0 - t * 2.4);
        light((smoothstep(0.08, 0.03, d) * cut * 0.95 + 0.24 * smoothstep(${(LOOK.band * 0.55).toFixed(3)}, 0.0, d) * (0.7 + 0.5 * noise(vec2(a * 6.0, q.y * 6.0 - t)))) * run); }`, RU, true), 3),
      add(material(VERT, `uniform float uR; void main() { float t = floor(uTime * 12.0) / 12.0; vec2 q = (floor(vec2(vQ.x * uR, vQ.y) * 15.0) + 0.5) / 15.0; float a = q.x / uR, h = ${LOOK.curtain.toFixed(2)} * (0.3 + 0.7 * noise(vec2(q.x * 1.8 + t * 0.6, t * 0.8))), c = max(1.0 - q.y / h, 0.0);
        float spark = step(0.965, hash(floor(vec2(q.x, q.y - t * 0.45) * 15.0))) * (1.0 - q.y / ${LOOK.curtain.toFixed(2)}); light((c * c * 0.42 + spark * 0.75) * (0.72 + 0.28 * sin(a * 2.0 - t * 2.4))); }`, RU), 4)];
    this.at = null; this.head = -1;
    game.events.on('guide.run', ({ path }) => this.start(game, path)); game.events.on('guide.stop', () => { this.fade = true; });
  }
  shape(mesh, g) { mesh.geometry.dispose(); mesh.geometry = g; }
  // the height of what one walks on there: the ground, or the stone or trunk the way leads over
  floor(game, x, z, y) { const g = game.service('scenery').ground(x, z); return Math.max(Math.abs(g - y) < 0.45 ? g : y, (game.services.water?.level ?? -99) + 0.03); }
  start(game, path) {
    const C = new THREE.CatmullRomCurve3(path), len = C.getLength(), n = Math.max(8, Math.round(len / LOOK.step)), P = C.getSpacedPoints(n), T = P.map((p, i) => { const a = P[Math.max(0, i - 1)], b = P[Math.min(n, i + 1)], l = Math.hypot(b.x - a.x, b.z - a.z) || 1; return [(b.z - a.z) / l, -(b.x - a.x) / l]; });
    this.shape(this.run[0], strip(n + 1, LINE, (i, j) => { const v = (j / (LINE - 1) - 0.5) * LOOK.wide, x = P[i].x + T[i][0] * v, z = P[i].z + T[i][1] * v; return [[x, this.floor(game, x, z, P[i].y) + 0.05, z], [i / n * len, v]]; }));
    this.shape(this.run[1], strip(n + 1, 2, (i, j) => [[P[i].x, this.floor(game, P[i].x, P[i].z, P[i].y) + 0.02 + j * LOOK.high, P[i].z], [i / n * len, j * LOOK.high], T[i]]));
    this.U.uLen.value = len; this.head = 0; this.fade = false; for (const m of this.run) m.material.uniforms.uK.value = 1;
    if (game.services.guide.n % 4 === 1) game.services.sfx?.playAt('temple2', path[Math.min(3, path.length - 1)], { gain: 0.22, ref: 9, range: 40, rate: 1.5 });
  }
  update(game, dt) {
    if (this.head >= 0) {
      this.head += SPEED * dt; this.U.uHead.value = this.head; const K = this.run[0].material.uniforms.uK; if (this.fade) for (const m of this.run) m.material.uniforms.uK.value = Math.max(0, K.value - dt * 2);
      if (this.head > this.U.uLen.value + LOOK.tail || K.value <= 0) this.head = -1;
    }
    for (const m of this.run) m.visible = this.head >= 0;
    const Q = game.services.quest, me = game.world.first('localPlayer', 'body')?.[2].position, x = me && !game.services.cutscene?.active && game.services.binding?.t == null ? Q?.places.find((p) => p.mark) : null, same = x && this.at && (x.id ? x.id === this.id : Math.hypot(x.p.x - this.at.x, x.p.z - this.at.z) < 2);
    const d = x ? Math.hypot(x.p.x - me.x, x.p.z - me.z) : 99, want = x && (same || this.k.value <= 0.01) ? 1 - THREE.MathUtils.smoothstep(d, LOOK.ring[1], LOOK.ring[0]) : 0;
    this.k.value = THREE.MathUtils.damp(this.k.value, want, 5, dt); for (const m of this.ring) m.visible = this.k.value > 0.01;
    if (want > 0 && x && (!this.at || this.id !== x.id || this.r.value !== x.r || Math.hypot(x.p.x - this.at.x, x.p.z - this.at.z) > 0.08)) {
      (this.at ??= new THREE.Vector3()).copy(x.p); this.id = x.id; this.r.value = x.r; const n = 48, on = (R, a) => { const X = x.p.x + Math.sin(a) * R, Z = x.p.z + Math.cos(a) * R; return [X, this.floor(game, X, Z, x.p.y), Z]; };
      this.shape(this.ring[0], strip(n + 1, 3, (i, j) => { const a = i / n * Math.PI * 2, v = j / 2 * LOOK.band, p = on(x.r + v, a); p[1] += 0.05; return [p, [a, v]]; }));
      this.shape(this.ring[1], strip(n + 1, 2, (i, j) => { const a = i / n * Math.PI * 2, p = on(x.r + LOOK.band * 0.55, a); p[1] += 0.02 + j * LOOK.curtain; return [p, [a, j * LOOK.curtain]]; }));
    }
  }
}
