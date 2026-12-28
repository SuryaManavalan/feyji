// The world's own meshes bent toward the hall (hall.glsl.js): every vertex has its place on the hall's own surface. The ground swells
// into the flared feet of the pillars, trunks and stones are drawn up onto the shafts, crowns spread along the vaults. One displacement in world space, done in the vertex shader of every built-in
// material: the shared chunk `project_vertex` is replaced and two uniforms are added to the shader library. Their values are plain
// objects, which three passes on by reference (it only copies its own vector types), so `morph` below drives them all.
// Ground is told from things by its material (MeshStandard: only the terrain).
// Import this before anything is drawn. Skinned meshes (people) keep their shape, and so does the stone. There is no edge round them: the pull grows with the distance.
import * as THREE from 'three';

export const STOREY = 15, DROP = 0.48;                       // m: from floor to floor of the hall; the stone's foot above the ground the hero stands on, which is the hall's floor too
export const SUNK = 1.5;
export const CELL = 9;                                      // m between pillars; the stone stands in the middle of a cell
// part: the eye, and how far it goes 0..1. shrine: the stone's foot; wide: m of clear sight round it. In the fragment shader of every built-in material
export const part = { a: { x: 0, y: 0, z: 0, w: 0 }, b: { x: 0, y: -1e4, z: 0, w: 1.5 } };
export const morph = { a: { x: 0, y: 0, z: 0, w: 0 }, b: { x: 0, y: -1e4, z: 0, w: 0 }, c: { x: 1, y: 0, z: 0 } };       // a: stone, amount 0..1; b: hero, radius that is real again; c: cos, sin of the site's yaw, lean 0..1

const GLSL = /* glsl */`
uniform vec4 uMorphA, uMorphB; uniform vec3 uMorphC;
vec2 toSite(vec2 v) { return vec2(v.x * uMorphC.x - v.y * uMorphC.y, v.x * uMorphC.y + v.y * uMorphC.x); }
vec2 toWorld(vec2 v) { return vec2(v.x * uMorphC.x + v.y * uMorphC.y, -v.x * uMorphC.y + v.y * uMorphC.x); }
const float STOREY = ${STOREY}.0;
float flareAt(float y) { float c = abs(cos(3.14159265 * y / STOREY)); c *= c; c *= c; return 1.0 + 4.1 * c * c; }                          // hall.glsl.js flare()
float heightAt(float r) { return STOREY / 3.14159265 * acos(pow(clamp((r - 1.0) / 4.1, 0.0, 1.0), 0.125)); }                          // its inverse: how high the flare stands there
float sunk(float far) { return ${SUNK} * (1.0 - smoothstep(2.0, 7.0, far)); }                                             // round the stone the pillars' feet run out flat into the real ground
// own: where the thing itself stands: it goes to one pillar whole, or a wall would be torn between two
// the dread on later islands: trees and plants (LEANS: envkit.js) grow tall and bend toward the hero; nothing within a few metres, so what is walked into or climbed is where it looks
vec3 lean(vec3 p, vec3 own) {
  vec2 to = uMorphB.xz - own.xz; float d = length(to), h = clamp(p.y - own.y, 0.0, 14.0), k = uMorphC.z * smoothstep(5.0, 14.0, d) * smoothstep(75.0, 40.0, d);
  p.xz += to / max(d, 0.1) * k * min(h * h * 0.022, 0.4 * d); p.y += k * h * 0.28; return p;
}
vec3 toHall(vec3 p, vec3 own) {
  vec2 c = toSite(p.xz - uMorphA.xz); float far = length(c), n = fract(sin(dot(floor(c / ${CELL}.0), vec2(12.9, 78.2))) * 43758.5);
  float m = clamp(uMorphA.w * (1.75 + 0.35 * n) - 0.35 * n - min(far, 80.0) * 0.009, 0.0, 1.0);                                       // from the stone outward, no two pillars together
  m *= uMorphB.w > 0.01 ? smoothstep(uMorphB.w - min(16.0, 0.6 * uMorphB.w), uMorphB.w, far) : 1.0;                   // the wave: the skin goes first, the shape sinks back behind it
  m *= smoothstep(1.5, 6.5, min(far, length(own.xz - uMorphA.xz) + 0.01)) * smoothstep(0.9, 1.8, distance(p, uMorphB.xyz + vec3(0.0, 1.0, 0.0)));
  if (m < 0.0005) return p;
  vec2 at = toSite(own.xz - uMorphA.xz), axis = (floor(at / ${CELL}.0) + 0.5) * ${CELL}.0, d = c - axis; float r = length(d), base = uMorphA.y - ${DROP}, y = max(heightAt(r) - sunk(far), 0.0);
#ifdef STANDARD
  return vec3(p.x, mix(p.y, base + y, m * m * (3.0 - 2.0 * m)), p.z);                                                   // the ground swells into the flared feet of the pillars
#else
  // what stands on it: drawn up first, then gathered in: trunks onto the shaft, crowns out along the vault
  float h = max(p.y - uMorphA.y + 1.4, 0.0), up = smoothstep(0.0, 0.75, m), in1 = smoothstep(0.25, 1.0, m) * smoothstep(0.3, 2.5, h);
  float aisle = smoothstep(2.4, 3.8, length(at - axis)) * (1.0 - smoothstep(3.0, 6.5, h));                                                   // what is low and lies in an aisle sinks into its floor: the stone stays in sight
  y = STOREY * 1.02 * tanh((y + h * 2.4 * (1.0 - aisle)) / STOREY) - 0.5 * aisle;
  float t = 0.35 * in1 * sin(y * 0.4), want = flareAt(y) + 0.06 * r;
  d = mat2(cos(t), -sin(t), sin(t), cos(t)) * d * mix(1.0, want / max(r, 0.35), in1);
  d = toWorld(axis + d); return vec3(uMorphA.x + d.x, mix(p.y, base + y, up), uMorphA.z + d.y);
#endif
}
`;
// A cone of clear sight from the eye to the stone: what is in it crumbles away in grains the size of a texel, soft at the cone's edge. Not the floor, not
// people, nor the stone and its seat. It closes again as `part.a.w` goes to 0.
const CLEAR = /* glsl */`
#define SIGHT
uniform vec4 uPartA, uPartB; varying vec3 vPartP;
void partSight() {
  if (uPartA.w < 0.001) return;
  vec3 s = uPartB.xyz + vec3(0.0, 0.42 * uPartB.w, 0.0) - uPartA.xyz; float len = length(s); s /= len;
  vec3 q = vPartP - uPartA.xyz; float t = dot(q, s), r = length(q - s * t), afar = smoothstep(5.0 * uPartB.w / 1.55, 14.0, len), wide = mix(mix(1.1, 3.4, afar), uPartB.w * mix(1.75, 1.05, afar), clamp(t / len, 0.0, 1.0));         // close by the whole view is cleared, from afar a gateway
  float low = 0.24;
  if (t > len - 0.75 * uPartB.w || vPartP.y < uPartB.y - low * uPartB.w || length(vPartP.xz - uPartB.xz) < 0.75 * uPartB.w) return;
#ifdef FLIP_SIDED
  if (r < wide * 1.25) discard;                             // no ink round what is crumbling: through the holes it would be a black wall
#endif
  if (!gl_FrontFacing && r < wide * 1.25) discard;
  vec3 g = floor(vPartP * 22.0); float grain = fract(sin(dot(g, vec3(12.9898, 78.233, 37.719))) * 43758.5453);
  if (uPartA.w * (1.0 - smoothstep(0.62, 1.0, r / wide)) > grain * 0.98 + 0.01) discard;
}
`;
const C = THREE.ShaderChunk;
if (!C.common.includes('toHall')) {
  C.fog_pars_vertex += '\n#define PARTS\nvarying vec3 vPartP; uniform vec4 uPartA;\n'; C.fog_pars_fragment += CLEAR;
  C.clipping_planes_fragment = '#if defined(SIGHT) && !defined(STANDARD)\n  partSight();\n#endif\n' + C.clipping_planes_fragment;
  C.fog_pars_vertex += `\n#if !defined(USE_SKINNING) && !defined(NO_HALL)\n#define HALL\n${GLSL}\n#endif\n`;
  C.project_vertex = C.project_vertex.replace('mvPosition = modelViewMatrix * mvPosition;', `#ifdef HALL
  #if defined(LEANS) && defined(USE_INSTANCING)
    #define BENDS (uMorphA.w > 0.0 || uMorphC.z > 0.0)
  #else
    #define BENDS (uMorphA.w > 0.0)
  #endif
  if (BENDS) {
    vec3 hallP = (modelMatrix * mvPosition).xyz, hallO = hallP;
  #ifdef USE_INSTANCING
    hallO = (modelMatrix * vec4(instanceMatrix[3].xyz, 1.0)).xyz;
  #endif
  #if defined(LEANS) && defined(USE_INSTANCING)
    if (uMorphC.z > 0.0) hallP = lean(hallP, hallO);
  #endif
    mvPosition = viewMatrix * vec4(uMorphA.w > 0.0 ? toHall(hallP, hallO) : hallP, 1.0);
  } else
#endif
  mvPosition = modelViewMatrix * mvPosition;
#ifdef PARTS
#ifdef HALL
  vPartP = uPartA.w > 0.0 ? (inverse(viewMatrix) * mvPosition).xyz : vec3(0.0);
#else
  vPartP = vec3(1e5);
#endif
#endif`);
  for (const k of ['basic', 'lambert', 'phong', 'standard', 'physical', 'toon']) Object.assign(THREE.ShaderLib[k].uniforms, { uMorphA: { value: morph.a }, uMorphB: { value: morph.b }, uMorphC: { value: morph.c }, uPartA: { value: part.a }, uPartB: { value: part.b } });
}
