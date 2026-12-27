// What the dread does to the world itself. For every pixel the point on the surface is worked out from the depth buffer, its plane is
// folded like a kaleidoscope (mirrored hexagons: the wallpaper group p6m), and the picture is read again at the folded place. So the
// repeating pattern is the surface's own sand, bark and leaves, it lies on the ground as you walk, and it looks as fine from any
// distance (cells double in size as they recede). On top: a folded line fractal in the same cells, colours cycling through it.
// The vision (entity.glsl.js) comes through where the pattern gives way.
export const WORLD = /* glsl */`
uniform sampler2D tDiffuse, tDepth, tEntity;
uniform mat4 uInvProj, uCamWorld, uViewProj; uniform vec3 uEye, uSelf;
uniform vec4 uBeacon; uniform vec3 uHint; uniform float uTrip, uVision, uEdge, uTime, uAspect, uSky; varying vec2 vUv;
#define TAU 6.2831853
mat2 rot(float a) { float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
vec3 palette(float t) { return 0.5 + 0.5 * cos(TAU * (t + vec3(0.0, 0.35, 0.62))); }
float luma(vec3 c) { return dot(c, vec3(0.2126, 0.7152, 0.0722)); }
vec3 worldAt(vec2 uv, float d) { vec4 v = uInvProj * vec4(vec3(uv, d) * 2.0 - 1.0, 1.0); return (uCamWorld * vec4(v.xyz / v.w, 1.0)).xyz; }

// centre of the hexagon q is in
vec2 hexCentre(vec2 q) { const vec2 s = vec2(1.7320508, 1.0) * 1.0; vec2 a = floor(q / s) + 0.5, b = floor((q - s * 0.5) / s) + 1.0;
  return dot(q - a * s, q - a * s) < dot(q - b * s, q - b * s) ? a * s : b * s; }
// into the hexagon's twelfth: mirrors every 30 degrees, so neighbouring cells meet without a seam in the lace
vec2 wedge(vec2 r) { r = abs(r); const vec2 a = vec2(-0.5, 0.8660254), b = vec2(-0.8660254, 0.5); r -= 2.0 * min(dot(a, r), 0.0) * a; r -= 2.0 * min(dot(b, r), 0.0) * b; return r; }

// lines of a 2D fold fractal; returns (line, trap)
vec2 lace(vec2 r) {
  float s = 1.0, line = 1e3, trap = 1e3;
  for (int i = 0; i < 6; i++) {
    r = abs(r) - vec2(0.27, 0.16) * (1.0 + 0.12 * sin(uTime * 0.21 + float(i)));
    r = rot(0.72 + 0.10 * sin(uTime * 0.13)) * r * 1.55; s *= 1.55;
    line = min(line, abs(r.x) / s * (1.0 + 0.35 * float(i))); trap = min(trap, dot(r, r) + 0.09 * float(i));
  }
  return vec2(line, trap);
}

// the picture at the place where p's plane folds onto itself, cells of size s; ax: which axis the surface faces
vec3 repeated(vec3 p, int ax, float s, float zEye, vec3 own, out vec2 r) {
  vec2 q = (ax == 0 ? p.zy : ax == 1 ? p.xz : p.xy) / s, c = hexCentre(q); r = q - c;
  vec2 f = rot(0.35 * sin(uTime * 0.17)) * wedge(r) * (1.0 + 0.10 * sin(uTime * 0.6));       // slowly turning, breathing
  vec2 g = (c + f) * s; vec3 w = ax == 0 ? vec3(p.x, g.y, g.x) : ax == 1 ? vec3(g.x, p.y, g.y) : vec3(g, p.z);
  vec4 v = uViewProj * vec4(w, 1.0); vec2 uv = v.xy / v.w * 0.5 + 0.5; r = f;
  if (v.w <= 0.0) return own;
  uv = 1.0 - abs(1.0 - abs(uv)); uv = clamp(uv, 0.001, 0.999);
  vec3 b = worldAt(uv, texture2D(tDepth, uv).r);
  return distance(b, uEye) < zEye * 0.72 ? own : texture2D(tDiffuse, uv).rgb;                            // something nearer is in the way
}

void main() {
  vec3 own = texture2D(tDiffuse, vUv).rgb, c = own;
  float d = texture2D(tDepth, vUv).r; vec2 sp = (vUv - 0.5) * 2.0; float rad = length(sp * vec2(0.86, 0.92));
  bool sky = d > 0.999995; vec3 p = worldAt(vUv, d); float z = distance(p, uEye);
  vec3 nx = dFdx(p), ny = dFdy(p), n = abs(normalize(cross(nx, ny) + 1e-9));
  float line, open = 0.0; vec2 L;
  // the corner of the eye goes first; straight ahead only when it is strong
  float w = uTrip * mix(smoothstep(0.25, 1.05, rad), 1.0, uTrip * uTrip * 0.85);
  // the hero stays himself, mostly: something has to
  if (!sky && p.y > uSelf.y + 0.1 && p.y < uSelf.y + 2.4) w *= mix(0.3, 1.0, smoothstep(0.7, 1.1, length(p.xz - uSelf.xz)));
  // the stone is what holds the thing: round it the world stays itself
  float real = sky ? 0.0 : uBeacon.w * (1.0 - smoothstep(1.3, 2.8, distance(p, uBeacon.xyz))); w *= 1.0 - real;
  if (uTrip > 0.002) {
    if (!sky) {
      int ax = n.x > n.y && n.x > n.z ? 0 : n.y > n.z ? 1 : 2;
      float lod = log2(max(z, 1.5) / 2.2), k = fract(lod), s = 0.55 * exp2(floor(lod)); vec2 r1, r2;
      vec3 a = repeated(p, ax, s, z, own, r1), b = repeated(p, ax, s * 2.0, z, own, r2); float m = smoothstep(0.25, 0.75, k);
      vec3 rep = mix(a, b, m); vec2 la = lace(r1), lb = lace(r2); L = mix(la, lb, m);
      float g = luma(rep) + 0.02;
      float fine = 1.0 - smoothstep(0.012, 0.05, L.x), cyc = L.y * 1.1 + z * 0.035 - uTime * 0.06;
      vec3 tint = palette(cyc) * g * 1.9;
      c = mix(own, rep, min(1.0, w * 1.7));
      c = mix(c, tint, w * w * 0.62);                                              // colours cycle through it
      c = mix(c, palette(cyc + 0.45) * (0.10 + g * 1.5), fine * w * 0.75);             // and the lace on top
      open = 0.55 * (1.0 - smoothstep(0.0, 0.5, L.y)) + 0.45 * fine;
    } else {
      vec3 dir = normalize(p - uEye); vec2 q = dir.xz / (abs(dir.y) + 0.22) * 1.3; vec2 h = hexCentre(q); L = lace(rot(0.35 * sin(uTime * 0.11)) * wedge(q - h));
      float fine = 1.0 - smoothstep(0.010, 0.045, L.x);
      c = mix(own, own * (0.55 + 0.9 * palette(L.y * 0.9 - uTime * 0.05)), w * 0.7); c = mix(c, own * 0.35, fine * w * 0.55);
      open = 0.35 + 0.4 * fine;
    }
  }
  // the rim: colour drains and darkens inward, uneven
  if (uEdge > 0.002) {
    vec2 q = sp * vec2(uAspect, 1.0) * 1.7, in1 = normalize(sp + 1e-4) * uTime * 0.07;
    float f = noise(q + in1) * 0.65 + noise(q * 2.6 + in1 * 1.8 + 7.0) * 0.35, k = uEdge * smoothstep(0.42, 1.06, rad + (f - 0.5) * 0.7);
    c = mix(c, luma(c) * vec3(0.92, 0.97, 1.04), min(1.0, k * 1.25) * (1.0 - 0.6 * uTrip)) * (1.0 - 0.8 * k);
  }
  // it comes through: first behind the sky, then where the pattern opens, last everywhere
  if (uVision > 0.002 || uSky > 0.002) {
    vec3 e = texture2D(tEntity, vUv).rgb;
    float gate = open * 0.5 + 0.3 * noise(sp * 2.3 + uTime * 0.1) + 0.35 * (1.0 - smoothstep(0.0, 0.9, rad)) + (sky ? 0.25 : 0.0);
    float k = smoothstep(1.02 - uVision * 1.12, 1.32 - uVision * 1.12, gate);
    if (sky) k = max(k, uSky);
    c = mix(c, e + c * 0.10, clamp(k, 0.0, 0.96) * (1.0 - 0.85 * real));
  }
  // its light, over everything: a beam standing on it, dimmer behind things, thin when you are beside it
  if (uBeacon.w > 0.002) {
    vec3 r = normalize(worldAt(vUv, 0.5) - uEye); vec2 to = uBeacon.xz - uEye.xz; float t = dot(r.xz, to) / max(dot(r.xz, r.xz), 1e-5), far = length(to);
    vec3 q = uEye + r * t; float off = length(q.xz - uBeacon.xz), y = q.y - uBeacon.y, wide = max(0.12, 0.010 * far);
    float up = t > 0.0 ? smoothstep(-0.1, 0.5, y) * exp(-max(y, 0.0) / (9.0 + 0.5 * far)) : 0.0, behind = !sky && z < t - 0.8 ? 0.8 : 1.0;
    float beam = (exp(-off * off / (wide * wide)) * 0.95 + exp(-off * off / (wide * wide * 16.0)) * 0.30) * up * behind * (0.88 + 0.12 * sin(uTime * 1.6 - y * 1.2)) * mix(0.3, 1.0, smoothstep(2.0, 7.0, far));
    vec2 h = (sp - uHint.xy) * vec2(5.0, 1.3); beam += uHint.z * exp(-dot(h, h) * 2.2) * (0.5 + 0.12 * sin(uTime * 2.0));
    c = mix(c, c * 0.35, min(1.0, beam * 0.9)) + vec3(1.0, 0.70, 0.24) * beam * uBeacon.w * 1.25 + vec3(1.0, 0.72, 0.3) * real * 0.05;
  }
  gl_FragColor = vec4(c, 1.0);
}`;
