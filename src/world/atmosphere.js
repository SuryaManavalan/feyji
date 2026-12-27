// Atmosphere: sky, sea, haze and air, built to be cheap (a few draw calls, no render targets, no extra passes):
//   sky     a dome that follows the camera: horizon -> zenith gradient, sun disk and glow, drifting fbm clouds
//   sea     one shader plane: swell in the vertices, ripples in the normals, depth colour from a baked depth map
//           (shallow turquoise over sand -> deep blue), sky reflection by fresnel, sun glitter, shore foam bands
//   haze    the scene fog takes the sky's horizon colour, so land fades into the sky with no seam
//   air     a few hundred motes (one Points draw) drifting round the camera, lit by the sun
// atmosphere(game, {sun (direction to the sun), sea (level), ground (x, z) => height, look, dry}) -> {sky, sea, motes};
//   dry: up to DRY hulls the sea is kept out of (a ship's hold sits below the waterline): [{x, z, yaw (deg),
//   from, to (ship x), half: [inner half breadth at the waterline, DRY_N samples from `from` to `to`]}]
// the look (LOOK below) is data: palettes, cloud cover, wave sizes.
import * as THREE from 'three';

export const LOOK = {
  zenith: '#2f6fc0', horizon: '#f0d2aa', haze: '#e4c8a3', sunColor: '#ffd9a8',
  fog: [30, 150],
  clouds: { cover: 0.48, soft: 0.28, speed: 0.006, scale: 0.55, lit: '#fff3e3', shade: '#c9a6a0' },
  sea: { deep: '#0a5878', shallow: '#33c4b0', foam: '#fbf6ea', depth: 4.5, swell: 0.12, ripple: 0.28, glitter: 3.2,
    area: 100, map: 256, size: 560, segments: 160 },
  motes: { count: 260, box: 26, size: 0.06, color: '#fff1d0', opacity: 0.55, drift: 0.25 },
};

const NOISE = /* glsl */`
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
float fbm(vec2 p) { float v = 0.0, a = 0.5; for (int i = 0; i < 4; i++) { v += a * noise(p); p = p * 2.03 + 17.1; a *= 0.5; } return v; }
`;
// the sky colour toward a direction (shared by the dome and the sea's reflection)
const SKY = /* glsl */`
uniform vec3 uZenith, uHorizon, uSunDir, uSunColor;
vec3 skyColor(vec3 d) {
  float h = clamp(d.y, 0.0, 1.0);
  vec3 c = mix(uHorizon, uZenith, pow(smoothstep(0.0, 0.42, h), 0.65));
  float s = max(dot(d, uSunDir), 0.0);
  return c + uSunColor * (pow(s, 6.0) * 0.22 + pow(s, 48.0) * 0.45);
}
`;

const col = (c) => new THREE.Color(c);

const DRY = 2, DRY_N = 16;
export function atmosphere(game, { sun, sea: level, ground, look = LOOK, dry = [] }) {
  const { scene } = game.service('renderer');
  const sunDir = sun.clone().normalize();
  const shared = { uZenith: { value: col(look.zenith) }, uHorizon: { value: col(look.horizon) }, uSunDir: { value: sunDir }, uSunColor: { value: col(look.sunColor) }, uTime: { value: 0 } };

  scene.background = null;
  scene.fog = new THREE.Fog(look.haze, ...look.fog);

  // ---------------------------------------------------------------- sky
  const C = look.clouds;
  const sky = new THREE.Mesh(new THREE.SphereGeometry(280, 32, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, depthTest: false, fog: false,
    uniforms: { ...shared, uCover: { value: C.cover }, uSoft: { value: C.soft }, uSpeed: { value: C.speed }, uScale: { value: C.scale },
      uLit: { value: col(C.lit) }, uShade: { value: col(C.shade) } },
    vertexShader: /* glsl */`varying vec3 vDir; void main() { vDir = position; vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position = p.xyww; }`,
    fragmentShader: /* glsl */`varying vec3 vDir; uniform float uTime, uCover, uSoft, uSpeed, uScale; uniform vec3 uLit, uShade;
      ${NOISE}${SKY}
      void main() {
        vec3 d = normalize(vDir);
        vec3 c = skyColor(d);
        float s = max(dot(d, uSunDir), 0.0);
        c += uSunColor * smoothstep(0.9993, 0.9997, s) * 3.0;                   // the disk
        if (d.y > 0.0) {
          vec2 uv = d.xz / (d.y + 0.12) * uScale + vec2(uTime * uSpeed, uTime * uSpeed * 0.4);
          float n = fbm(uv) * 0.7 + fbm(uv * 2.7 + 3.0) * 0.3;
          float k = smoothstep(uCover, uCover + uSoft, n) * smoothstep(0.0, 0.18, d.y);
          float lit = clamp(0.55 + (fbm(uv + uSunDir.xz * 0.12) - n) * 3.0, 0.0, 1.0);   // brighter on the sun's side
          vec3 cloud = mix(uShade, uLit, lit) + uSunColor * pow(s, 10.0) * 0.5;
          c = mix(c, cloud, k * 0.92);
        }
        gl_FragColor = vec4(c, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));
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
    transparent: true, fog: true, depthWrite: false,
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {
      uDeep: { value: col(S.deep) }, uShallow: { value: col(S.shallow) }, uFoam: { value: col(S.foam) },
      uDepthMap: { value: depthMap }, uArea: { value: S.area }, uDepthScale: { value: S.depth },
      uSwell: { value: S.swell }, uRipple: { value: S.ripple }, uGlitter: { value: S.glitter },
      uDryT: { value: Array.from({ length: DRY }, (_, i) => { const d = dry[i]; const a = (d?.yaw ?? 0) * Math.PI / 180; return new THREE.Vector4(d?.x ?? 0, d?.z ?? 0, Math.cos(a), Math.sin(a)); }) },
      uDryR: { value: Array.from({ length: DRY }, (_, i) => new THREE.Vector2(dry[i]?.from ?? 0, dry[i]?.to ?? 0)) },
      uDryW: { value: Array.from({ length: DRY * DRY_N }, (_, k) => dry[Math.floor(k / DRY_N)]?.half[k % DRY_N] ?? 0) } }]),
    vertexShader: /* glsl */`
      uniform float uTime, uSwell, uArea; uniform sampler2D uDepthMap;
      varying vec3 vWorld; varying float vDepth;
      #include <fog_pars_vertex>
      void main() {
        vec4 w = modelMatrix * vec4(position, 1.0);
        vec2 uv = w.xz / (2.0 * uArea) + 0.5;
        float dm = (uv.x < 0.0 || uv.y < 0.0 || uv.x > 1.0 || uv.y > 1.0) ? 1.0 : texture2D(uDepthMap, uv).r;
        vDepth = dm * 8.0;
        float amp = uSwell * smoothstep(0.0, 1.5, vDepth);                     // calm right at the sand
        w.y += amp * (sin(w.x * 0.21 + uTime * 0.9) + 0.6 * sin(w.z * 0.17 - uTime * 0.7) + 0.35 * sin((w.x + w.z) * 0.43 + uTime * 1.6));
        vWorld = w.xyz;
        vec4 mvPosition = viewMatrix * w;
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: /* glsl */`
      uniform float uTime, uRipple, uGlitter, uDepthScale; uniform vec3 uDeep, uShallow, uFoam;
      uniform vec4 uDryT[${DRY}]; uniform vec2 uDryR[${DRY}]; uniform float uDryW[${DRY * DRY_N}];
      varying vec3 vWorld; varying float vDepth;
      ${NOISE}${SKY}
      #include <fog_pars_fragment>
      void main() {
        vec2 p = vWorld.xz;
        for (int i = 0; i < ${DRY}; i++) {                                     // inside a hull: no sea
          vec2 d = p - uDryT[i].xy;
          float lx = d.x * uDryT[i].z - d.y * uDryT[i].w, lz = d.x * uDryT[i].w + d.y * uDryT[i].z;
          float t = (lx - uDryR[i].x) / max(uDryR[i].y - uDryR[i].x, 1e-3) * ${DRY_N - 1}.0;
          if (t <= 0.0 || t >= ${DRY_N - 1}.0) continue;
          int k = int(floor(t));
          float w = mix(uDryW[i * ${DRY_N} + k], uDryW[i * ${DRY_N} + k + 1], fract(t));
          if (abs(lz) < w) discard;
        }
        // ripples: a few travelling sine sets as slopes (no textures)
        vec2 g = vec2(0.0);
        g += vec2(0.9, 0.4) * cos(dot(p, vec2(0.9, 0.4)) * 1.3 + uTime * 1.7) * 0.5;
        g += vec2(-0.3, 1.0) * cos(dot(p, vec2(-0.3, 1.0)) * 2.1 + uTime * 2.3) * 0.35;
        g += vec2(0.7, -0.7) * cos(dot(p, vec2(0.7, -0.7)) * 3.7 - uTime * 2.9) * 0.2;
        g += (vec2(noise(p * 1.7 + uTime * 0.3), noise(p * 1.7 - uTime * 0.3 + 9.0)) - 0.5) * 0.6;
        float dist = length(cameraPosition - vWorld);
        g *= uRipple * mix(1.0, 0.2, smoothstep(12.0, 80.0, dist));
        vec3 n = normalize(vec3(-g.x, 1.0, -g.y));
        vec3 v = normalize(cameraPosition - vWorld);
        float fres = pow(1.0 - max(dot(n, v), 0.0), 5.0) * 0.6 + 0.03;
        float shallow = 1.0 - smoothstep(0.0, uDepthScale, vDepth);
        vec3 water = mix(uDeep, uShallow, shallow * shallow);
        vec3 r = reflect(-v, n); r.y = abs(r.y);
        vec3 c = mix(water, skyColor(r), fres);
        c += uSunColor * pow(max(dot(r, uSunDir), 0.0), 220.0) * uGlitter;     // glitter
        // shore: a wet bright line at the edge and foam bands rolling in
        float edge = 1.0 - smoothstep(0.0, 0.12, vDepth);
        float bands = smoothstep(0.55, 0.95, sin(vDepth * 9.0 - uTime * 1.6) * 0.5 + 0.5) * (1.0 - smoothstep(0.08, 0.55, vDepth));
        float foam = max(edge, bands * (0.4 + 0.6 * noise(p * 3.0 + uTime * 0.5))) ;
        c = mix(c, uFoam, foam * 0.75);
        float alpha = mix(0.35, 0.94, smoothstep(0.0, 1.8, vDepth));            // sand shows through the shallows
        gl_FragColor = vec4(c, max(alpha, foam * 0.9));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
  });
  seaMat.uniforms = { ...seaMat.uniforms, ...shared };
  const seaMesh = new THREE.Mesh(seaGeo, seaMat);
  seaMesh.position.y = level; seaMesh.frustumCulled = false;
  scene.add(seaMesh);

  // ---------------------------------------------------------------- air
  const M = look.motes, pos = new Float32Array(M.count * 3);
  for (let i = 0; i < M.count * 3; i++) pos[i] = Math.random() * M.box;
  const moteGeo = new THREE.BufferGeometry(); moteGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const motes = new THREE.Points(moteGeo, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { ...shared, uCam: { value: new THREE.Vector3() }, uBox: { value: M.box }, uSize: { value: M.size }, uDrift: { value: M.drift },
      uColor: { value: col(M.color) }, uOpacity: { value: M.opacity }, uScale: { value: 400 } },
    vertexShader: /* glsl */`uniform vec3 uCam; uniform float uBox, uSize, uTime, uDrift, uScale; varying float vFade;
      void main() {
        vec3 p = position + vec3(sin(uTime * 0.3 + position.y) , cos(uTime * 0.2 + position.x) * 0.4, cos(uTime * 0.25 + position.z)) * uDrift * 4.0;
        p = mod(p - uCam + uBox * 0.5, uBox) + uCam - uBox * 0.5;             // a box of air that wraps round the camera
        vec4 mv = viewMatrix * vec4(p, 1.0);
        float d = -mv.z;
        vFade = smoothstep(0.5, 2.0, d) * (1.0 - smoothstep(uBox * 0.3, uBox * 0.5, d));
        gl_PointSize = uSize * uScale / max(d, 0.1);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */`uniform vec3 uColor, uSunColor; uniform float uOpacity; varying float vFade;
      void main() { float r = length(gl_PointCoord - 0.5); float a = smoothstep(0.5, 0.1, r) * vFade * uOpacity;
        gl_FragColor = vec4((uColor + uSunColor * 0.3) * a, a); }`,
  }));
  motes.frustumCulled = false; motes.name = 'motes';
  scene.add(motes);

  // follow the camera, run the clock (presentation)
  game.addSystem({
    phase: 'render',
    update(g, dt) {
      const cam = g.services.camera?.camera ?? g.service('renderer').camera;
      shared.uTime.value += dt;
      sky.position.copy(cam.position);
      motes.material.uniforms.uCam.value.copy(cam.position);
      motes.material.uniforms.uScale.value = g.service('renderer').renderer.domElement.height * 0.5 / Math.tan(THREE.MathUtils.degToRad(cam.fov) * 0.5);
      seaMesh.position.x = Math.round(cam.position.x / 20) * 20; seaMesh.position.z = Math.round(cam.position.z / 20) * 20;   // keeps the dense middle under the view
    },
  });
  return { sky, sea: seaMesh, motes };
}
