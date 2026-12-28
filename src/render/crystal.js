// The look of the crystal lingam and its seat (kit 'sacred', style.material 'crystal'). One baked material whose roughness says what a texel is:
//   < 0.16 clear crystal: light and flaws at real depths inside it; 0.16-0.32 inlay and gems, which light up; the rest stone, gold and bronze.
// crystalUniforms.uGlow 0..1 is shared: it wakes as the stone nears its seat (render/dread/DreadView.js), and the finale takes it over.
// No transparency pass: the inside is worked out along the refracted view ray in the stone's own space, on the texture's own grid of pixels.
import { toonFrom } from './look.js';

export const crystalUniforms = { uGlow: { value: 0.12 }, uCrystalTime: { value: 0 } };
export function crystal(source, style = {}) {
  const m = toonFrom(source, style.toon_steps ?? 3), before = m.onBeforeCompile, rough = { value: source.roughnessMap }; m.name = 'crystal';
  m.onBeforeCompile = (sh, r) => {
    before?.call(m, sh, r); Object.assign(sh.uniforms, crystalUniforms, { uRough: rough });
    sh.vertexShader = 'varying vec3 vIn, vInEye; varying vec2 vRoughUv;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
  vIn = position; vRoughUv = uv;
  mat4 cM = modelMatrix;
  #ifdef USE_INSTANCING
  cM = cM * instanceMatrix;
  #endif
  vInEye = transpose(mat3(cM)) * ((cM * vec4(position, 1.0)).xyz - cameraPosition);`);
    sh.fragmentShader = `uniform float uGlow, uCrystalTime; uniform sampler2D uRough; varying vec3 vIn, vInEye; varying vec2 vRoughUv;
float cHash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float cNoise(vec3 x) { vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(cHash(i), cHash(i + vec3(1, 0, 0)), f.x), mix(cHash(i + vec3(0, 1, 0)), cHash(i + vec3(1, 1, 0)), f.x), f.y), mix(mix(cHash(i + vec3(0, 0, 1)), cHash(i + vec3(1, 0, 1)), f.x), mix(cHash(i + vec3(0, 1, 1)), cHash(i + vec3(1, 1, 1)), f.x), f.y), f.z); }
` + sh.fragmentShader.replace('#include <opaque_fragment>', `
  float cr = texture2D(uRough, vRoughUv).g; vec3 cn = cross(dFdx(vIn), dFdy(vIn));      // outside the branch: derivatives are undefined at its edge
  vec3 cWarm = mix(vec3(0.42, 0.78, 1.0), vec3(1.0, 0.72, 0.34), smoothstep(0.35, 1.0, uGlow));
  if (cr < 0.16) {
    vec3 ce = normalize(vInEye); cn = normalize(cn + 1e-12); if (dot(cn, ce) > 0.0) cn = -cn;
    vec3 cd = normalize(refract(ce, cn, 0.72)), cp = (floor(vIn * 72.0) + 0.5) / 72.0;
    float inner = 0.0;
    for (int k = 0; k < 3; k++) {
      float fk = float(k); vec3 q = cp + cd * (0.05 + 0.13 * fk); if (max(abs(q.x), abs(q.z)) > 0.33) break;
      float n = cNoise(q * vec3(6.0, 3.2, 6.0) + 7.0 * fk) * 0.65 + cNoise(q * vec3(17.0, 8.0, 17.0) + 3.0) * 0.35;
      float rise = 0.55 + 0.45 * sin(q.y * 5.0 - uCrystalTime * (0.5 + 2.2 * uGlow) + 6.0 * n);
      inner += smoothstep(0.035, 0.0, abs(n - 0.5)) * (1.0 - 0.27 * fk) * mix(0.35, rise, 0.3 + 0.7 * uGlow);
    }
    vec2 ax = cd.xz; float ct = clamp(-dot(cp.xz, ax) / max(dot(ax, ax), 1e-3), 0.0, 1.2); vec3 cc = cp + cd * ct;
    float core = exp(-dot(cc.xz, cc.xz) * mix(130.0, 62.0, uGlow)) * (0.75 + 0.25 * cNoise(vec3(0.0, cc.y * 5.0 - uCrystalTime * (0.4 + uGlow), 0.0)));
    float rim = pow(1.0 - abs(dot(normal, normalize(vViewPosition))), 2.4);
    outgoingLight = outgoingLight * mix(0.80, 0.50, uGlow) + vec3(0.62, 0.86, 1.0) * rim * (0.22 + 0.25 * uGlow);
    outgoingLight += cWarm * (inner * (0.10 + 0.55 * uGlow) + core * (0.10 + 0.80 * uGlow));
  } else if (cr < 0.32) {
    float run = 0.7 + 0.3 * sin(length(vIn.xz) * 9.0 - uCrystalTime * 2.4);
    outgoingLight += diffuseColor.rgb * cWarm * run * uGlow * 1.5;
  }
  #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'crystal';
  return m;
}
