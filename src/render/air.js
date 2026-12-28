// The air between the camera and everything drawn with fog: one replacement of three's fog chunks, so every material gets it for the
// price of a few instructions (no pass, no texture). What it adds to plain distance fog:
//   sun in the haze   the haze takes the sun's colour toward the sun (the sky dome uses the same function: no seam at the horizon)
//   ground mist       thicker below a height, worked out along the whole line of sight; thins out near the camera
//   cloud shadows     slow patches of shade over the land
//   caustics          light nets on everything below the sea's surface
//   wet               flat ground takes a little of the sky (rain)
//   people            skinned figures are fogged less and get a rim of light, so they stand out from any background
// Every value is 0 until an island sets it (world/atmosphere.js, `air`): then it is three's own fog.
// The uniforms are plain objects, which three passes on by reference (as in render/dread/morph.js). Import before anything is drawn.
import * as THREE from 'three';

const v = (x = 0, y = 0, z = 0, w = 0) => ({ x, y, z, w });
export const air = {
  uAirSun: { value: v(0, 1, 0, 0) },       // direction to the sun; how much the haze takes its colour
  uAirGlow: { value: v() },                // that colour
  uAirMist: { value: v(0, 0, 1, 6) },      // height it thins out from, density per metre, softness (m), clear distance (m)
  uAirMistC: { value: v() },
  uAirWx: { value: v() },                  // time, cloud shadows, caustics, wet
  uAirRim: { value: v() },                 // rim light on people: colour, how much less they are fogged
  uAirSea: { value: v(-1e4, 0, 0) },       // the sea's height
};
export const AIR_PARS = /* glsl */`
uniform vec4 uAirSun, uAirMist, uAirWx, uAirRim; uniform vec3 uAirGlow, uAirMistC, uAirSea;
// the haze seen in a direction
vec3 airHaze(vec3 haze, vec3 dir) { float s = max(dot(dir, uAirSun.xyz), 0.0); s *= s; return mix(haze, uAirGlow, uAirSun.w * (0.35 * s + 0.65 * s * s * s)); }
// how much of the mist lies between the camera and a point d metres away at height y
float airMist(float y, float d) {
  float k = 1.0 / uAirMist.z, a = clamp((cameraPosition.y - uAirMist.x) * k, -1.5, 12.0), b = clamp((y - uAirMist.x) * k, -1.5, 12.0), e = b - a;
  float mean = abs(e) < 0.01 ? exp(-a) : (exp(-a) - exp(-b)) / e;
  return 1.0 - exp(-uAirMist.y * max(d - uAirMist.w, 0.0) * mean);
}
`;

const C = THREE.ShaderChunk;
if (!C.fog_pars_fragment.includes('airHaze')) {
  C.fog_pars_vertex = C.fog_pars_vertex.replace('varying float vFogDepth;', 'varying float vFogDepth; varying vec4 vAir;');
  C.fog_vertex = C.fog_vertex.replace('vFogDepth = - mvPosition.z;', `vFogDepth = - mvPosition.z;
  #ifdef USE_SKINNING
    vAir.w = 1.0;
  #else
    vAir.w = 0.0;
  #endif
  vAir.xyz = cameraPosition + mvPosition.xyz * mat3(viewMatrix);`);
  C.fog_pars_fragment = C.fog_pars_fragment.replace('varying float vFogDepth;', `varying float vFogDepth; varying vec4 vAir;\n${AIR_PARS}`);
  C.fog_fragment = C.fog_fragment.replace('gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, fogFactor );', `
  {
    vec3 airP = vAir.xyz, airV = airP - cameraPosition; float airD = length(airV); airV /= max(airD, 1e-4); float who = vAir.w, airT = uAirWx.x;
  #if defined(TOON) || defined(STANDARD)
    if (uAirWx.y > 0.0) {
      float sh = sin(airP.x * 0.061 + airT * 0.10 + 1.7 * sin(airP.z * 0.047 + airT * 0.03)) * sin(airP.z * 0.072 - airT * 0.07 + 1.9 * sin(airP.x * 0.041));
      gl_FragColor.rgb *= 1.0 - uAirWx.y * smoothstep(-0.05, 0.45, sh) * (1.0 - 0.8 * who);
    }
    float deep = uAirSea.x - airP.y;
    if (uAirWx.z > 0.0 && deep > 0.0) {
      vec2 q = airP.xz * 1.9 + 0.5 * sin(airP.zx * 0.9 + airT * 0.6);
      float net = abs(sin(q.x + airT * 0.9 + 1.3 * sin(q.y * 0.8 - airT * 0.5))) + abs(sin(q.y * 1.15 - airT * 0.7 + 1.3 * sin(q.x * 0.9 + airT * 0.4)));
      gl_FragColor.rgb *= 1.0 + uAirWx.z * smoothstep(0.55, 0.05, net) * smoothstep(0.02, 0.35, deep) * (1.0 - smoothstep(1.0, 3.5, deep)) * (1.0 - smoothstep(18.0, 45.0, airD));
    }
    if (uAirWx.w > 0.0 && deep < 0.0) {
      float up = max(dot(normal, viewMatrix[1].xyz), 0.0), graze = 1.0 - max(dot(normal, normalize(vViewPosition)), 0.0); up *= up;
      float pool = 0.5 + 0.5 * sin(airP.x * 1.3 + 2.0 * sin(airP.z * 0.9)) * sin(airP.z * 1.1 + 1.6 * sin(airP.x * 0.7));
      gl_FragColor.rgb = mix(gl_FragColor.rgb * (1.0 - 0.22 * uAirWx.w), fogColor, uAirWx.w * up * up * graze * graze * (0.15 + 0.55 * pool) * (1.0 - who));
    }
    if (who > 0.5) {
      float edge = 1.0 - abs(dot(normal, normalize(vViewPosition)));
      gl_FragColor.rgb += uAirRim.rgb * smoothstep(0.50, 0.78, edge) * (0.55 + 0.45 * dot(normal, viewMatrix[1].xyz)) * smoothstep(1.5, 5.0, airD) * (1.0 - 0.85 * clamp(max(gl_FragColor.r, gl_FragColor.g), 0.0, 1.0));
    }
  #endif
    float less = 1.0 - uAirRim.w * who;
    if (uAirMist.y > 0.0) gl_FragColor.rgb = mix(gl_FragColor.rgb, airHaze(uAirMistC, airV), airMist(airP.y, airD) * less);
    gl_FragColor.rgb = mix(gl_FragColor.rgb, airHaze(fogColor, airV), fogFactor * mix(1.0, less, 1.0 - fogFactor));
  }`);
  for (const k of ['basic', 'lambert', 'phong', 'standard', 'physical', 'toon', 'matcap', 'points', 'dashed', 'sprite']) Object.assign(THREE.ShaderLib[k].uniforms, air);
  Object.assign(THREE.UniformsLib.fog, air);                                        // for ShaderMaterials with fog: true
}
