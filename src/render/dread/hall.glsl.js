import { HEAD } from './entity.glsl.js';
import { CELL, STOREY, DROP, SUNK } from './morph.js';
// The hall the world turns into: endless in every direction, really in space (same camera, same metres as the game), so it can be
// walked and flown through. Pillars on the grid the meshes are bent toward (morph.js), flaring into vaults above and floors below, storey on
// storey; the arches between them hold smaller arches for ever. Every pillar is a stack of the entity's faces looking down all four aisles.
// The skin is a net of eyes, each eye's iris another net. Colour runs with depth: blood, ember, bile, then a cold light with no end.
// Cost: one pillar is worked out and space repeats it, the faces only near a pillar's middle: about a quarter of the entity's (entity.glsl.js).
// Baking it into a 3D texture was tried and was no faster (43 against 36 ms, software renderer).
// Out: colour, and in alpha the distance (m), so it can be mixed with the real world by depth.
export const HALL = HEAD + /* glsl */`
uniform mat4 uInvProj, uCamWorld; uniform vec3 uEye; uniform vec4 uStone; uniform vec2 uTurn; uniform vec3 uDeep[4]; uniform vec3 uFar;
vec2 toSite(vec2 v) { return vec2(v.x * uTurn.x - v.y * uTurn.y, v.x * uTurn.y + v.y * uTurn.x); }
const float C = ${CELL}.0, FLOOR = ${STOREY}.0;
float flare(float y) { float c = abs(cos(3.14159265 * y / FLOOR)); c *= c; c *= c; return 1.0 + 4.1 * c * c; }
float gFace;
// one pillar: q from its axis, y up a storey (0..FLOOR)
float pillar(vec2 q, float y) {
  float r = length(q), d = (r - flare(y) - 0.05 * sin(atan(q.y, q.x) * 16.0) * smoothstep(1.2, 3.0, r)) * 0.62;
  gFace = 0.0; vec2 trap = vec2(0.0);
  if (y > 2.2 && y < 12.8 && r < 4.2) {                                           // stacked faces to each side, looking down the aisles
    vec2 u = abs(q.x) > abs(q.y) ? vec2(abs(q.x), q.y) : vec2(abs(q.y), q.x);
    float f = faces(vec3(u.x / 1.55 - 0.50, u.y / 1.55, y / 1.55)) * 1.55 * 0.8; trap = gTrap;
    f = max(f, max(2.7 - y, y - 12.3));
    if (f < d) gFace = 1.0; d = smin(d, f, 0.25);
  }
  gTrap = trap; return d;
}
float breathe(vec3 p) { return 0.08 * sin(uTime * 0.7 + p.y * 0.5 + dot(floor(p.xz / C), vec2(1.7, 2.9))); }
float ground(vec3 p) { return p.y + 0.10 * (0.5 + 0.5 * cos(p.x * TAU / 1.5) * cos(p.z * TAU / 1.5)); }                       // the lowest storey has ground
float hall(vec3 p) { float up = p.y + ${SUNK} * (1.0 - smoothstep(2.0, 7.0, length(p.xz))), d = pillar(mod(p.xz, C) - C * 0.5, mod(up, FLOOR)) - breathe(p); return p.y < 1.0 ? min(d, ground(p)) : d; }
vec3 depthTint(float t) {
  vec3 c = mix(uDeep[0], uDeep[1], smoothstep(8.0, 24.0, t));
  c = mix(c, uDeep[2], smoothstep(22.0, 42.0, t)); return mix(c, uDeep[3], smoothstep(40.0, 68.0, t));
}
// an eye in every mesh of the net: x lid (0..1), y iris rings, z pupil
vec3 net(vec2 u, float seed) {
  vec2 id = floor(u), f = fract(u) - 0.5; float h = hash1(dot(id, vec2(3.1, 7.7)) + seed);
  float blink = 1.0 - 0.94 * smoothstep(0.97, 1.0, sin(uTime * 0.55 + h * 40.0)), a = atan(f.y, f.x), l = length(f * vec2(1.0, 1.0 / max(blink, 0.05)));
  float barb = 0.055 * abs(sin(a * 7.0)); return vec3(smoothstep(0.43 - barb, 0.39 - barb, l), l, smoothstep(0.10, 0.075, l * (1.0 + 0.4 * abs(cos(a)))));
}
void main() {
  vec4 v = uInvProj * vec4(vUv * 2.0 - 1.0, 0.5, 1.0); vec3 rd = normalize(mat3(uCamWorld) * v.xyz / v.w), ro = uEye - vec3(uStone.x, uStone.y - 0.6 - ${DROP}, uStone.z); rd.xz = toSite(rd.xz); ro.xz = toSite(ro.xz);
  float t = 0.05, d = 0.0, glow = 0.0; bool hit = false;
  for (int i = 0; i < 80; i++) {
    d = hall(ro + rd * t); glow += exp(-max(d, 0.0) * 7.0) * 0.012;
    if (d < 0.0018 * t + 0.001) { hit = true; break; }
    t += min(d * 0.9, 3.0); if (t > 85.0) break;
  }
  float face = gFace; vec2 trap = gTrap; vec3 far = uFar * (0.55 + 0.25 * sin(uTime * 0.5)), c = far;
  if (hit) {
    vec3 p = ro + rd * t; vec2 e = vec2(1.0, -1.0) * (0.004 + 0.0014 * t);
    vec3 n = normalize(e.xyy * hall(p + e.xyy) + e.yyx * hall(p + e.yyx) + e.yxy * hall(p + e.yxy) + e.xxx * hall(p + e.xxx));
    // fres fades toward a cell's edge, or a bright line runs where two feet meet
    float ao = clamp(0.18 + 1.5 * hall(p + n * 0.55), 0.18, 1.0), dif = 0.22 + 0.9 * pow(max(dot(n, normalize(vec3(-0.3, 0.55, -0.45))), 0.0), 1.2), fres = pow(1.0 - max(dot(n, -rd), 0.0), 3.0);
    vec2 q = mod(p.xz, C) - C * 0.5; fres *= smoothstep(0.0, 0.7, C * 0.5 - max(abs(q.x), abs(q.y))); float r = length(q), ring = atan(q.y, q.x) / TAU;
    vec2 u = p.y < 0.6 && n.y > 0.6 ? p.xz * 1.1 : vec2(ring * 20.0, (min(mod(p.y, FLOOR), FLOOR - mod(p.y, FLOOR)) * 0.8 - log(max(r, 0.3))) * 20.0 / TAU); u.y -= uTime * 0.10;     // the skin crawls upward
    vec3 k = net(u, 1.0), base = depthTint(t); vec3 iris = mix(vec3(0.012, 0.05, 0.12), vec3(0.34, 0.50, 0.48), smoothstep(0.32, 0.12, k.y));
    vec3 k2 = net(vec2(atan(fract(u.y) - 0.5, fract(u.x) - 0.5) / TAU * 12.0, log(k.y + 0.02) * 3.0 + uTime * 0.3), 5.0);                // nets within the net
    iris *= 0.45 + 0.75 * k2.x * (1.0 - k2.z);
    float vein = 0.55 + 0.6 * step(0.5, fract(k.y * 9.0));
    if (face > 0.5) { k.x = 0.0; vein = 0.55 + 0.45 * smoothstep(0.35, 0.45, fract(trap.x * 5.0 - uTime * 0.05)); }
    c = base * vein; c = mix(c, mix(iris * (0.6 + 0.4 * base / max(max(base.r, base.g), base.b)), vec3(0.0), k.z), k.x * (1.0 - smoothstep(34.0, 60.0, t)));
    c *= dif * ao * 1.75; c += depthTint(t + 16.0) * fres * 1.2; c += vec3(0.5, 0.42, 0.38) * pow(max(dot(reflect(rd, n), normalize(vec3(-0.3, 0.8, -0.3))), 0.0), 24.0) * ao * 0.5;                    // wet
    if (trap.y > 0.5 && face > 0.5) { float g = smoothstep(0.45, 0.6, fract(trap.x)) * smoothstep(1.0, 0.9, fract(trap.x)); c = vec3(1.0, 0.80, 0.40) * g * 1.1 * (2.0 - trap.y); }
    c = mix(c, far, 1.0 - exp(-t * t * 0.00042));
  } else t = 85.0;
  c += depthTint(t) * min(glow, 0.4) * 0.6;
  gl_FragColor = vec4(min(c, vec3(1.1)), t);
}`;
