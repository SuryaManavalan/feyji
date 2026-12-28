// The thing itself: a ray-marched fractal, drawn small and scaled up (DreadPass.js). No image, no model: one distance function.
//   the hall     pillars stacked with faces, repeated for ever round and along a passage whose space twists and flares (negative
//                curvature: more room the further out you look)
//   the web      limbs that fork into limbs: a kaleidoscopic fold (Knighty's KIFS idea) with a jointed limb drawn at every level, so
//                each arm ends in smaller arms; insect joints, no body, no front. In the middle, an eye made of rings
// Colour comes from orbit traps (how near the folding came to its axes). uSeed changes the numbers, so no two visions are alike.
// the uniforms, helpers and the faces (also used by hall.glsl.js)
export const HEAD = /* glsl */`
uniform float uTime, uSeed, uAspect, uPower; uniform vec2 uLook; varying vec2 vUv;
#define TAU 6.2831853
mat2 rot(float a) { float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }
float hash1(float n) { return fract(sin(n * 91.7) * 43758.5453); }
float luma3(vec3 c) { return dot(c, vec3(0.2126, 0.7152, 0.0722)); }
vec3 palette(float t) { return 0.5 + 0.5 * cos(TAU * (vec3(1.0, 1.0, 0.92) * t + vec3(0.02, 0.36, 0.62) + 0.17 * uSeed)); }
float smin(float a, float b, float k) { float h = max(k - abs(a - b), 0.0) / k; return min(a, b) - h * h * k * 0.25; }
// fold the plane into one wedge of n, mirrored
vec2 fold(vec2 p, float n) { float s = TAU / n, a = atan(p.y, p.x); a = abs(mod(a + s * 0.5, s) - s * 0.5); return length(p) * vec2(cos(a), sin(a)); }

vec2 gTrap;                                                                     // x: orbit trap, y: 1 = eye

float faces(vec3 p) {                                                           // p.x toward the passage's middle, p.y across, p.z up the pillar
  const float H = 1.9;
  float cell = floor(p.z / H), v = p.z - (cell + 0.5) * H, h = hash1(cell + 7.0 * uSeed), u = abs(p.y);    // mirrored: any symmetric bumps read as a face
  float d = length(p.xy) - 0.42 - 0.05 * sin(p.z * 16.5);                          // the ringed neck they are threaded on
  vec2 l = rot(-0.85) * vec2(p.x - 0.1, v); float x = l.x; v = l.y;                 // each leans out of the pillar, to look at you
  d = smin(d, (length(vec3(x * 1.15, u * 1.25, v * 0.86)) - 0.72) * 0.8, 0.08);
  float eyes = length(vec3(x - 0.62, u - 0.25, (v - 0.16) * 1.25)); d = max(d, -(eyes - 0.2));                       // sockets
  d = smin(d, length(vec3(x - 0.62, u - 0.27, (v - 0.40) * 2.6 + (u - 0.27) * -1.3)) - 0.19, 0.06);                    // brows, slanted
  d = smin(d, length(vec3(x - 0.66 + 0.3 * (v + 0.05), u * 1.5, (v + 0.02) * 0.5)) - 0.105, 0.08);                     // the ridge between
  d = smin(d, length(vec3(x - 0.48, u - 0.33, v + 0.14)) - 0.15, 0.1);                                             // cheekbones
  float open = 0.04 + 0.13 * (0.5 + 0.5 * sin(uTime * (1.3 + h * 2.0) + cell * 2.4));                            // they are all speaking
  float m = length(vec3((x - 0.62) * 0.7, u * 0.55, (v + 0.40) * 0.16 / open)) - 0.16; d = max(d, -m);
  gTrap = vec2(0.31 * h + 0.5 * length(vec2(u, v)), 0.0);
  float e = length(vec3(x - 0.55, u - 0.25, v - 0.16)) - 0.135, r = length(vec2(u - 0.25, v - 0.16));
  float e2 = length(vec3(x - 0.56, u, v - 0.52)) - 0.085; if (e2 < e) { e = e2; r = length(vec2(u, v - 0.52)) * 1.6; }    // and one more, above
  if (e < d) { gTrap = vec2(r * 22.0 - uTime * 0.35, 1.0 + smoothstep(0.062, 0.05, r)); return e; }
  return d;
}

`;
export const ENTITY = HEAD + /* glsl */`
float web(vec3 p) {
  float n = 6.0 + floor(uSeed * 4.99), t = uTime * 0.23, trap = 1e3;
  p.xy = rot(t * 0.35) * p.xy;
  float core = length(p) - 0.42;
  vec3 q = p; q.xy = fold(q.xy, n);
  q.x -= 0.34;
  float s = 1.0, d = 1e3, L = 1.15;
  for (int i = 0; i < 7; i++) {
    float f = float(i), x = clamp(q.x, 0.0, L);
    float y = x / L, r = 0.022 + 0.055 * y * (1.0 - y) * (1.0 - y) * 4.0 + 0.05 * exp(-22.0 * abs(x - L)) + 0.006 * sin(x * 60.0);        // thin shank, thick thigh, knuckle, rings
    vec3 th = q - vec3(clamp(floor(x * 7.0 + 0.5) / 7.0, 0.1, L), 0.0, 0.0); th.x -= abs(th.y) * 0.55;                             // rows of barbs, swept forward
    d = min(d, max(length(th.xz) - 0.016 * (1.0 - abs(th.y) / 0.2), abs(th.y) - 0.17) / s);
    d = min(d, (length(q - vec3(x, 0.0, 0.0)) - r) / s);
    trap = min(trap, abs(q.y) + 0.25 * abs(q.z) + 0.13 * f);
    q.x -= L;                                                                   // on to the joint, where it forks
    q.y = abs(q.y); if (i > 0) q.z = abs(q.z);
    q.xy = rot(0.62 + 0.16 * sin(t * 2.1 + f * 1.3 + uSeed * 9.0)) * q.xy;
    q.xz = rot(0.2 + 0.24 * sin(t * 1.7 - f * 0.9)) * q.xz;
    q *= 1.38; s *= 1.38;
  }
  gTrap = vec2(trap * 0.9, 0.0);
  if (core < d) { float a = atan(p.y, p.x), r = length(p.xy); gTrap = vec2(r * 11.0 + 0.10 * sin(a * n) * r * 4.0 - uTime * 0.3, 1.0 + smoothstep(0.17, 0.12, r)); return core; }
  return d;
}

float map(vec3 p) {
  vec3 w = p; w.z -= 5.2 - 2.0 * uPower;
  float a = web(w); vec2 ta = gTrap;
  float z = p.z + uTime * 0.55;                                                  // the hall streams past; the web does not
  p.xy = rot(p.z * 0.11 + 0.25 * sin(uTime * 0.13)) * p.xy;
  float n = 5.0 + floor(uSeed * 3.99), s = TAU / n, ang = atan(p.y, p.x), r = length(p.xy); ang = mod(ang + s * 0.5, s) - s * 0.5;
  float b = faces(vec3(2.9 - r * cos(ang), r * sin(ang), z));
  if (b < a) return b; gTrap = ta; return a;
}

void main() {
  vec2 q = (vUv * 2.0 - 1.0) * vec2(uAspect, 1.0);
  q += uLook;
  float flare = 1.0 + 0.22 * dot(q, q);                                          // the rim shows more space than there is
  vec3 ro = vec3(0.16 * sin(uTime * 0.31), 0.12 * cos(uTime * 0.27), 0.0), rd = normalize(vec3(q * flare, 1.35));
  float t = 0.25, d = 0.0, glow = 0.0; vec2 trap = vec2(0.0); float hit = 0.0;
  for (int i = 0; i < 72; i++) {
    d = map(ro + rd * t);
    glow += exp(-d * 9.0) * 0.022;
    if (d < 0.0016 * t) { hit = 1.0; break; }
    t += d * 0.74;                                                              // folds overestimate: step short
    if (t > 24.0) break;
  }
  trap = gTrap;
  vec3 deep = vec3(0.012, 0.004, 0.03), c = deep;
  if (hit > 0.5) {
    vec3 p = ro + rd * t; vec2 e = vec2(1.0, -1.0) * 0.0022 * t;
    vec3 n = normalize(e.xyy * map(p + e.xyy) + e.yyx * map(p + e.yyx) + e.yxy * map(p + e.yxy) + e.xxx * map(p + e.xxx));
    float fres = pow(1.0 - max(dot(n, -rd), 0.0), 2.0), dif = 0.10 + 0.95 * pow(max(dot(n, normalize(vec3(-0.35, 0.65, -0.7))), 0.0), 1.3);
    dif *= clamp(0.25 + 3.2 * map(p + n * 0.22), 0.25, 1.0);                                      // hollows are dark: sockets, mouths, joints
    vec3 skin = palette(trap.x * 1.3 + 0.045 * t - uTime * 0.045);
    skin = mix(skin, vec3(luma3(skin)), 0.15) * (0.72 + 0.28 * step(0.35, fract(trap.x * 6.0)));                        // hard bands: the game's own drawn look
    vec3 g = p * 5.0; g.xy = rot(p.z * 0.11) * g.xy; for (int i = 0; i < 3; i++) { g = abs(fract(g * 0.5) * 2.0 - 1.0) * 1.9; g.xy = rot(0.6) * g.xy; }      // the skin is tiled too
    skin *= 0.45 + 0.75 * smoothstep(0.25, 0.5, abs(fract(length(g) * 1.6 - uTime * 0.12) - 0.5) * 2.0 * 0.7 + 0.1);
    c = skin * dif * 0.85 + palette(trap.x + 0.4 + fres) * fres * 0.45;
    if (trap.y > 0.5) { float ring = smoothstep(0.45, 0.6, fract(trap.x)) * smoothstep(1.0, 0.9, fract(trap.x)); c = mix(vec3(0.004), mix(vec3(0.95, 0.78, 0.42), palette(floor(trap.x) * 0.13), 0.35) * 0.9, ring) * (2.0 - trap.y); }     // rings running inward, to a hole
    c = mix(c, deep, 1.0 - exp(-t * t * 0.011));
  }
  c += palette(uTime * 0.05 + 0.1 * t) * min(glow, 0.55) * 0.55;                   // edges that almost touched shine
  gl_FragColor = vec4(min(c, vec3(1.15)), 1.0);                                    // never blinding
}`;
