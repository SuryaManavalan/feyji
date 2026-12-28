// Atmosphere: sky, sea, haze and air, built to be cheap (about six draw calls, no render targets, no extra passes):
//   sky     a dome that follows the camera (sky/dome.js): gradient, sun or moon, clouds, stars, aurora, far lands on the horizon
//   sea     one shader plane: swell in the vertices, ripples in the normals, depth colour from a baked depth map, the sky and its clouds
//           reflected by fresnel, the sun's path, foam that rolls onto the shore, rings of rain
//   haze    render/air.js: distance fog that takes the sun's colour, ground mist, cloud shadows, caustics, wet ground, a rim of light on people
//   air     what drifts, falls and hangs in it (sky/drift.js): motes, leaves, petals, ash, fireflies, rain, banks of mist, shafts of light
//   grade   the picture's colours, inside the output pass (render/grade.js)
// atmosphere(game, {sun (direction to the light), sea (level), ground (x, z) => height, look, dawn (a look it can change to), dawnSun (the light's direction then), dry})
//   -> {sky, sea, shared (uniforms), fog, shafts(trees), set(k) (0 the look .. 1 the dawn)};
//   dry: up to DRY hulls the sea is kept out of (a ship's hold sits below the waterline): [{x, z, yaw (deg),
//   from, to (ship x), half: [inner half breadth at the waterline, DRY_N samples from `from` to `to`]}]
// The look (LOOK below) is data; an island's own is laid over it, group by group (looks()). The islands': world/sky/moods.js.
import * as THREE from 'three';
import { air } from '../render/air.js';
import { grade } from '../render/grade.js';
import { SKY, VERT, FRAG } from './sky/dome.js';
import { noiseMap, skyline } from './sky/paint.js';
import { flock, rain, mist, shafts } from './sky/drift.js';

export const LOOK = {
  zenith: '#2f6fc0', horizon: '#f0d2aa', haze: '#e4c8a3', sunColor: '#ffd9a8',
  fog: [30, 150],                                             // m: where the haze begins, where it is all there is
  hazeSun: 0.55, hazeLow: 11,                                 // how much of the sun is in the haze; how low it lies on the horizon (higher = lower)
  // the sun or moon that is seen; at: direction to it if not where the light comes from; size: radius (rad); glow: wide, near; moon: 0..1
  disc: { at: null, size: 0.024, bright: 3.0, halo: 0.12, glow: [0.22, 0.45], rays: 0, moon: 0, bow: 0 },
  stars: 0, aurora: { k: 0, low: '#3dffc0', high: '#7a6cff', turn: 20 },
  clouds: { cover: 0.50, soft: 0.22, speed: 0.006, scale: 0.55, lit: '#fff3e3', shade: '#c9a6a0', bank: 0.10, mid: 0, thick: 0.9 },     // bank: height of the clouds standing on the horizon; mid: a bank before the farther lands
  far: [],                                                      // up to three lands on the horizon, the nearest first: {kind (sky/paint.js), height (0..0.4), haze 0..1, color, seed}
  farLit: 0.16,                                                 // how much the sun lights their sides
  mist: { color: '#f3e4cc', top: -0.6, density: 0, soft: 1.2, clear: 6, banks: [] },       // banks: [{where, count, size, opacity, lift}] (sky/drift.js)
  weather: { shade: 0, caustics: 0.5, wet: 0, rain: null },      // shade: of drifting clouds; rain: {} or the values of sky/drift.js rain()
  people: { rim: '#ffe2c0', k: 0.10, clear: 0.35 },              // rim of light on people, and how much less they are fogged
  grade: { shadows: '#808080', lights: '#ffffff', sat: 1.04, contrast: 1.04, vignette: 0.18 },       // shadows: what they lean to (grey: nothing)
  air: [{ kind: 'mote', count: 220, box: 26, size: 0.05, colors: ['#fff1d0'], opacity: 0.5 }],          // day: 'only' / 'never': fades with the sunrise
  shafts: null,                                                 // {count, opacity, length, width, color}
  sea: { deep: '#0a5878', shallow: '#33c4b0', foam: '#fbf6ea', depth: 4.5, swell: 0.12, ripple: 0.28, glitter: 3.2, path: 0.25, mirror: 0.6, far: 1.9,
    area: 100, map: 256, size: 560, segments: 160 },
};
const plain = (o) => o && typeof o === 'object' && !Array.isArray(o);
export const looks = (...L) => L.reduce((a, b) => { const r = { ...a }; for (const [k, x] of Object.entries(b ?? {})) r[k] = plain(x) && plain(r[k]) ? { ...r[k], ...x } : x; return r; }, LOOK);

const col = (c) => new THREE.Color(c), V4 = (...a) => new THREE.Vector4(...a), V3 = (...a) => new THREE.Vector3(...a);
export const SWAP = 0.3;                                       // of the sunrise: the moon is down, the light changes sides
const BLACK = '#000000', DRY = 2, DRY_N = 16;

// every number and colour of a look, by uniform
function values(L, sun, sea) {
  const { disc: D, clouds: C, sea: S, mist: M, weather: W, people: P, grade: G, aurora: A } = L, f = (i) => L.far[i] ?? { color: BLACK, haze: 1 }, a = (A.turn * Math.PI) / 180, glow = col(L.sunColor).lerp(col(L.haze), 0.35).multiplyScalar(1.15), rim = col(P.rim).multiplyScalar(P.k * 4);
  const at = (D.at ? V3(...D.at) : sun.clone()).normalize(), low = new THREE.Color().setStyle(G.shadows, THREE.LinearSRGBColorSpace), hi = new THREE.Color().setStyle(G.lights, THREE.LinearSRGBColorSpace);
  return {
    uZenith: col(L.zenith), uHorizon: col(L.horizon), uHaze: col(L.haze), uSunColor: col(L.sunColor), uSunDir: at,
    uDisc: V4(D.size, D.bright, D.halo, D.moon), uDisc2: V3(D.bow, 0, 0), uSunGlow: V4(...D.glow, D.rays, L.hazeLow), uStars: V4(L.stars, 0, 0, 0), uAurora: V4(A.k, Math.cos(a), Math.sin(a), 0), uAurLow: col(A.low), uAurHigh: col(A.high),
    uClouds: V4(C.cover, C.soft, C.speed, C.scale), uBank: V4(C.bank, C.mid, C.thick, 0), uLit: col(C.lit), uShade: col(C.shade), uFar0: col(f(0).color), uFar1: col(f(1).color), uFar2: col(f(2).color), uFarHaze: V4(f(0).haze, f(1).haze, f(2).haze, L.farLit),
    uDeep: col(S.deep), uShallow: col(S.shallow), uFoam: col(S.foam), uWater: V4(S.ripple, S.glitter, S.path, S.mirror), uSeaFog: V3(L.fog[0] * S.far, L.fog[1] * S.far, W.rain ? 1 : 0), fog: V3(...L.fog, 0),
    uShadows: V3(low.r - 0.502, low.g - 0.502, low.b - 0.502), uLights: V3(hi.r, hi.g, hi.b), uGrade: V4(G.sat, G.contrast, G.vignette, 0),
    uAirSun: V4(at.x, at.y, at.z, L.hazeSun), uAirGlow: V3(glow.r, glow.g, glow.b), uAirMist: V4(M.top, M.density, M.soft, M.clear), uAirMistC: V3().setFromColor(col(M.color)), uAirWx: V4(0, W.shade, W.caustics, W.wet), uAirRim: V4(rim.r, rim.g, rim.b, P.clear), uAirSea: V3(sea, 0, 0),
  };
}

export function atmosphere(game, { sun, sea: level, ground, look: given, dawn = null, dawnSun = null, dry = [] }) {
  const R = game.service('renderer'), { scene } = R, look = looks(given);
  const A = values(look, sun, level), B = dawn ? values(looks(look, dawn), dawnSun ?? sun, level) : null;
  scene.background = null; scene.fog = new THREE.Fog(look.haze, ...look.fog);
  // the uniforms everything here shares; the air's and the grade's are filled in place
  const U = { uTime: { value: 0 }, uNoise: { value: noiseMap() }, uCam: { value: V3() }, uScale: { value: 400 } }, graded = grade(R.composer);
  for (const [k, x] of Object.entries(A)) if (k !== 'fog') U[k] = air[k] ?? graded[k] ?? { value: x.clone() };
  U.uHaze.value = scene.fog.color;
  const parts = []; let now = 0;                                             // {o, day}: what drifts in the air
  const setSun = (a, b, k) => {                                      // the moon goes down before the sun comes up
    const D = U.uSunDir.value; if (!b || a.uSunDir.distanceTo(b.uSunDir) < 1e-3) return;
    const up = THREE.MathUtils.smoothstep(k, SWAP, 1), night = k < SWAP; D.copy(night ? a.uSunDir : b.uSunDir); D.y -= night ? k * 0.9 : (1 - up) * (b.uSunDir.y + 0.16); D.normalize();
    U.uDisc.value.copy(night ? a.uDisc : b.uDisc); const f = night ? 1 - k / SWAP : up, G = U.uSunGlow.value, from = night ? a : b; if (night) { U.uDisc.value.y *= f; U.uDisc.value.z *= f; }
    for (const c of ['x', 'y', 'z']) G[c] = from.uSunGlow[c] * f; air.uAirSun.value.w = from.uAirSun.w * f;
    Object.assign(air.uAirSun.value, { x: D.x, y: D.y, z: D.z });
  };
  function set(k) {
    now = k;
    for (const [n, a] of Object.entries(A)) {
      const b = B?.[n] ?? a;
      if (n === 'fog') { scene.fog.near = a.x + (b.x - a.x) * k; scene.fog.far = a.y + (b.y - a.y) * k; continue; }
      const v = U[n].value; if (a.isColor) { v.lerpColors(a, b, k); continue; }
      const t = n === 'uAirWx' ? v.x : null; for (const c of ['x', 'y', 'z', 'w']) if (a[c] !== undefined) v[c] = a[c] + (b[c] - a[c]) * k; if (t !== null) v.x = t;
    }
    setSun(A, B, k);
    for (const p of parts) if (p.day) { const f = p.day === 'only' ? k : 1 - k; p.o.material.uniforms.uFade.value = f; p.o.visible = f > 0.01; }
  }
  set(0);

  // ---------------------------------------------------------------- sky
  const sky = new THREE.Mesh(new THREE.SphereGeometry(280, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, depthTest: false, fog: false, uniforms: { ...air, ...U, uSkyline: { value: skyline(look.far) } }, vertexShader: VERT, fragmentShader: FRAG }));
  sky.renderOrder = -1; sky.frustumCulled = false;
  scene.add(sky);

  // ---------------------------------------------------------------- sea
  const S = look.sea, N = S.map, depthData = new Uint8Array(N * N * 4);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const x = (i / (N - 1) - 0.5) * 2 * S.area, z = (j / (N - 1) - 0.5) * 2 * S.area;
    const d = THREE.MathUtils.clamp((level - ground(x, z)) / 8, 0, 1), o = (j * N + i) * 4;
    depthData[o] = Math.round(d * 255); depthData[o + 3] = 255;
  }
  const depthMap = new THREE.DataTexture(depthData, N, N);
  depthMap.magFilter = depthMap.minFilter = THREE.LinearFilter; depthMap.needsUpdate = true;
  const seaGeo = new THREE.PlaneGeometry(S.size, S.size, S.segments, S.segments).rotateX(-Math.PI / 2);
  const seaMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { ...air, ...U,
      uDepthMap: { value: depthMap }, uArea: { value: S.area }, uDepthScale: { value: S.depth }, uSwell: { value: S.swell },
      uDryT: { value: Array.from({ length: DRY }, (_, i) => { const d = dry[i]; const a = (d?.yaw ?? 0) * Math.PI / 180; return new THREE.Vector4(d?.x ?? 0, d?.z ?? 0, Math.cos(a), Math.sin(a)); }) },
      uDryR: { value: Array.from({ length: DRY }, (_, i) => new THREE.Vector2(dry[i]?.from ?? 0, dry[i]?.to ?? 0)) },
      uDryW: { value: Array.from({ length: DRY * DRY_N }, (_, k) => dry[Math.floor(k / DRY_N)]?.half[k % DRY_N] ?? 0) } },
    vertexShader: /* glsl */`
      uniform float uTime, uSwell, uArea; uniform sampler2D uDepthMap;
      varying vec3 vWorld;
      void main() {
        vec4 w = modelMatrix * vec4(position, 1.0);
        vec2 uv = w.xz / (2.0 * uArea) + 0.5;
        float dm = (uv.x < 0.0 || uv.y < 0.0 || uv.x > 1.0 || uv.y > 1.0) ? 1.0 : texture2D(uDepthMap, uv).r;
        float amp = uSwell * smoothstep(0.0, 1.5, dm * 8.0);                     // calm right at the sand
        w.y += amp * (sin(w.x * 0.21 + uTime * 0.9) + 0.6 * sin(w.z * 0.17 - uTime * 0.7) + 0.35 * sin((w.x + w.z) * 0.43 + uTime * 1.6));
        vWorld = w.xyz;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */`
      uniform float uDepthScale, uArea; uniform sampler2D uDepthMap; uniform vec3 uDeep, uShallow, uFoam, uSeaFog; uniform vec4 uWater;
      uniform vec4 uDryT[${DRY}]; uniform vec2 uDryR[${DRY}]; uniform float uDryW[${DRY * DRY_N}];
      varying vec3 vWorld;
      ${SKY}
      float h21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
      // rings of raindrops: one drop a cell, each with its own beat; (slope, how bright)
      vec3 drop(vec2 p, float t) {
        vec2 i = floor(p); float a = h21(i), n = floor(t + a), T = fract(t + a); vec2 o = (vec2(h21(i + n), h21(i + n + 3.7)) - 0.5) * 0.5, d = fract(p) - 0.5 - o;
        float r = length(d), k = smoothstep(0.07, 0.0, abs(r - T * 0.42)) * (1.0 - T) * step(0.25, h21(i + n * 1.3)); return vec3(d / max(r, 1e-3) * k, k);
      }
      void main() {
        vec2 p = vWorld.xz, at = p / (2.0 * uArea) + 0.5;
        float vDepth = at.x < 0.0 || at.y < 0.0 || at.x > 1.0 || at.y > 1.0 ? 8.0 : textureLod(uDepthMap, at, 0.0).r * 8.0;
        for (int i = 0; i < ${DRY}; i++) {                                     // inside a hull: no sea
          vec2 d = p - uDryT[i].xy;
          float lx = d.x * uDryT[i].z - d.y * uDryT[i].w, lz = d.x * uDryT[i].w + d.y * uDryT[i].z;
          float t = (lx - uDryR[i].x) / max(uDryR[i].y - uDryR[i].x, 1e-3) * ${DRY_N - 1}.0;
          if (t <= 0.0 || t >= ${DRY_N - 1}.0) continue;
          int k = int(floor(t));
          float w = mix(uDryW[i * ${DRY_N} + k], uDryW[i * ${DRY_N} + k + 1], fract(t));
          if (abs(lz) < w) discard;
        }
        // ripples: a few travelling sine sets as slopes, and the noise tile sliding over itself
        float dist = length(cameraPosition - vWorld); vec2 g = vec2(0.0);
        g += vec2(0.9, 0.4) * cos(dot(p, vec2(0.9, 0.4)) * 1.3 + uTime * 1.7) * 0.5;
        g += vec2(-0.3, 1.0) * cos(dot(p, vec2(-0.3, 1.0)) * 2.1 + uTime * 2.3) * 0.35;
        g += vec2(0.7, -0.7) * cos(dot(p, vec2(0.7, -0.7)) * 3.7 - uTime * 2.9) * 0.2;
        vec4 n1 = texture2D(uNoise, p * 0.055 + uTime * 0.008), n2 = texture2D(uNoise, p.yx * 0.083 - uTime * 0.011);
        g += (vec2(n1.r + n2.r, n1.g + n2.g) - 1.0) * 0.8;
        g *= uWater.x * mix(1.0, 0.22, smoothstep(12.0, 90.0, dist)); vec3 ring = vec3(0.0);
        if (uSeaFog.z > 0.0 && dist < 34.0) { ring = (drop(p * 1.7, uTime * 1.1) + drop(p * 2.9 + 4.3, uTime * 1.4 + 0.4)) * uSeaFog.z * (1.0 - smoothstep(14.0, 34.0, dist)); g += ring.xy * 0.5; }
        vec3 n = normalize(vec3(-g.x, 1.0, -g.y)), v = (cameraPosition - vWorld) / dist;
        float fres = pow(1.0 - max(dot(n, v), 0.0), 5.0) * uWater.w + 0.03;
        float shallow = 1.0 - smoothstep(0.0, uDepthScale, vDepth + (n1.r - 0.5) * 0.9 * smoothstep(0.1, 1.0, vDepth)); shallow *= shallow; shallow = mix(shallow, floor(shallow * 5.0 + 0.5) / 5.0, 0.45);      // painted: steps of colour
        vec3 water = mix(uDeep, uShallow, shallow);
        vec3 r = reflect(-v, n); r.y = abs(r.y); r = normalize(r); float s = max(dot(r, uSunDir), 0.0);
        vec3 sky = skyColor(r); vec4 cl = highClouds(normalize(r + vec3(0.0, 0.05, 0.0)), s); sky = mix(sky, cl.rgb, cl.a * 0.55);
        vec3 c = mix(water, sky, clamp(fres, 0.0, 1.0));
        c += uSunColor * (pow(s, 220.0) * uWater.y + pow(s, 26.0) * uWater.z);   // glitter, and the sun's path
        // the shore: a wet bright line, and lace of foam that runs up, holds and slides back
        vec2 e1 = vec2(0.5 / uArea, 0.0); float slope = smoothstep(0.05, 0.11, 8.0 * length(vec2(textureLod(uDepthMap, at + e1.xy, 0.0).r - textureLod(uDepthMap, at - e1.xy, 0.0).r, textureLod(uDepthMap, at + e1.yx, 0.0).r - textureLod(uDepthMap, at - e1.yx, 0.0).r)) * 0.5);      // still water over a flat bottom has no surf
        float lace = texture2D(uNoise, p * 0.19 + n1.r * 0.05).g * 0.55 + texture2D(uNoise, p.yx * 0.31 - uTime * 0.013).g * 0.45, wave = vDepth * 5.2 - uTime * 0.85 + n1.r * 2.4, run = fract(wave / 6.2831853);
        float wash = 0.08 + 0.05 * sin(uTime * 0.8 + p.x * 0.3 + p.y * 0.2), edge = smoothstep(0.40, 0.62, lace + 0.42 * (1.0 - vDepth / wash)) * (1.0 - smoothstep(wash * 0.7, wash * 1.5, vDepth)) * max(slope, 1.0 - smoothstep(0.02, 0.06, vDepth));
        float bands = smoothstep(1.0, 0.72, run) * smoothstep(0.0, 0.62, run) * (1.0 - smoothstep(0.08, 0.60, vDepth)) * slope;
        float foam = max(edge, smoothstep(0.74, 0.90, lace * 0.75 + bands * 0.50) * step(0.02, bands)); foam = mix(foam, floor(foam * 3.0 + 0.5) / 3.0, 0.5);
        float crest = smoothstep(0.80, 0.90, n1.g * 0.5 + lace * 0.5) * smoothstep(2.5, 5.0, vDepth) * (1.0 - smoothstep(30.0, 110.0, dist)) * 0.35;      // white on the open water
        c = mix(c, uFoam, max(foam * 0.78, crest)); c += uFoam * ring.z * 0.16;
        float alpha = mix(0.30, 0.94, smoothstep(0.0, 1.9, vDepth)); alpha = max(max(alpha, foam * 0.9), clamp(fres * 1.1, 0.0, 0.9));            // sand shows through the shallows
        // the air over it: the same mist and haze as on land, but one sees further over water
        vec3 dir = -v; float fog = smoothstep(uSeaFog.x, uSeaFog.y, dist);
        if (uAirMist.y > 0.0) { float m = airMist(vWorld.y, dist); c = mix(c, airHaze(uAirMistC, dir), m); alpha = mix(alpha, 1.0, m); }
        c = mix(c, airHaze(uHaze, dir), fog); alpha = mix(alpha, 1.0, fog);
        gl_FragColor = vec4(c, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const seaMesh = new THREE.Mesh(seaGeo, seaMat);
  seaMesh.position.y = level; seaMesh.frustumCulled = false;
  scene.add(seaMesh);

  // ---------------------------------------------------------------- air
  const add = (o, day) => { if (o) { parts.push({ o, day }); scene.add(o); set(now); } return o; };
  look.air.forEach((s, i) => add(flock({ seed: 7 + i, ...s }, U), s.day));
  if (look.weather.rain) add(rain(look.weather.rain, U));
  if (look.mist.banks.length) add(mist(look.mist, ground, level, U));

  // follow the camera, run the clock (presentation)
  game.addSystem({
    phase: 'render',
    update(g, dt) {
      const cam = g.services.camera?.camera ?? g.service('renderer').camera;
      U.uTime.value += dt; air.uAirWx.value.x = U.uTime.value;
      sky.position.copy(cam.position); U.uCam.value.copy(cam.position);
      U.uScale.value = g.service('renderer').renderer.domElement.height * 0.5 / Math.tan(THREE.MathUtils.degToRad(cam.fov) * 0.5);
      seaMesh.position.x = Math.round(cam.position.x / 20) * 20; seaMesh.position.z = Math.round(cam.position.z / 20) * 20;   // keeps the dense middle under the view
    },
  });
  // light past the crowns of these trees: [{p, reach}]
  const beams = (trees) => (look.shafts ? add(shafts({ color: look.sunColor, ...look.shafts }, trees, look.shafts.day === 'only' && dawnSun ? dawnSun : sun, U), look.shafts.day) : null);
  return { sky, sea: seaMesh, shared: U, fog: scene.fog, set, shafts: beams };
}
