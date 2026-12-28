// What the dread does to the world itself. For every pixel the point on the surface is worked out from the depth buffer, its plane is
// folded like a kaleidoscope (mirrored hexagons: the wallpaper group p6m), and the picture is read again at the folded place. So the
// repeating pattern is the surface's own sand, bark and leaves, it lies on the ground as you walk, and it looks as fine from any
// distance (cells double in size as they recede). On top: a folded line fractal in the same cells, colours cycling through it.
// The vision (entity.glsl.js) comes through where the pattern gives way.
export const WORLD = /* glsl */`
uniform sampler2D tDiffuse, tDepth, tEntity, tHall; uniform vec2 uHall;
uniform mat4 uInvProj, uCamWorld, uViewProj; uniform vec3 uEye, uSelf;
uniform vec4 uBeacon, uStone, uBind; uniform vec3 uRings; uniform vec2 uStoneAt; uniform vec3 uHint; uniform vec4 uIdol, uAct, uSeat, uFolk[3]; uniform vec3 uSelfAt; uniform float uTrip, uVision, uEdge, uTime, uAspect, uSky; varying vec2 vUv;
#define TAU 6.2831853
mat2 rot(float a) { float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
vec3 palette(float t) { return 0.5 + 0.5 * cos(TAU * (t + vec3(0.0, 0.35, 0.62))); }
float gauss(float x) { return exp(-x * x); }                                    // not pow(x, 2.0): undefined for x < 0 on some GPUs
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

// the seat's own outline, the spout with it (uSeat: half its width, the spout's end, cos, sin of the site's yaw)
float seatAt(vec2 o) { vec2 q = vec2(o.x * uSeat.z - o.y * uSeat.w, o.x * uSeat.w + o.y * uSeat.z); float e = max(abs(q.x), abs(q.y)) - uSeat.x, m = max(max(q.x - uSeat.y, -q.x), abs(q.y) - 0.3 * uSeat.x); return 1.0 - smoothstep(0.0, 0.04, min(e, m)); }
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
  float real = sky || uBind.x > 0.5 ? 0.0 : uBeacon.w * (1.0 - smoothstep(1.3, 2.8, distance(p, uBeacon.xyz))); w *= 1.0 - real;
  // the stone and its seat (uIdol: its radius, height, the seat's radius, how far down that goes): nothing ever folds, covers or dyes them. That is the point of them
  float stone = 0.0, shrine = 0.0, person = 0.0; vec3 foot = uStone.xyz - vec3(0.0, 0.6, 0.0);
  if (uBind.x > 0.5 && !sky) {
    float r = length(p.xz - foot.xz), y = p.y - foot.y;
    stone = (1.0 - smoothstep(uIdol.x, uIdol.x + 0.03, r)) * step(-0.03, y) * step(y, uIdol.y + 0.06);
    shrine = max(stone, seatAt(p.xz - foot.xz) * smoothstep(-uIdol.w - 0.02, -uIdol.w + 0.05, y) * step(y, uIdol.z > 2.0 ? 0.64 : 0.21)); w *= 1.0 - shrine;
    person = p.y > uSelf.y + 0.04 && p.y < uSelf.y + 2.2 ? 1.0 - smoothstep(0.55, 0.75, length(p.xz - uSelf.xz)) : 0.0;
    for (int i = 0; i < 3; i++) if (uFolk[i].w > 0.5 && p.y > uFolk[i].y + 0.04 && p.y < uFolk[i].y + 2.2) person = max(person, 1.0 - smoothstep(0.5, 0.7, length(p.xz - uFolk[i].xz)));
  }
  // the binding: how far this place is from the stone (the sky lies beyond the island, its height last), and whether the wave has passed
  float dw = 1e4, front = 0.0, inn = 0.0;
  if (uBind.x > 0.5) {
    vec3 dir = normalize(p - uEye); dw = sky ? 150.0 + 230.0 * max(dir.y, 0.0) : min(distance(p, uStone.xyz), 170.0);
    float R = uStone.w; dw += (noise(p.xz * 0.45 + p.y * 0.3) - 0.5) * min(3.0, 0.25 * R) * (sky ? 0.0 : 1.0) + (sky ? 26.0 * (noise(dir.xz * 7.0) - 0.5) : 0.0);
    float soft = (sky ? 14.0 : 0.5) + 0.03 * R; inn = R > 0.01 ? 1.0 - smoothstep(R - soft, R, dw) : 0.0; w *= 1.0 - inn;
    front = R > 0.01 ? gauss((dw - R + soft * 0.5) / (soft * 0.75)) : 0.0;
  }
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
    float f = noise(q + in1) * 0.65 + noise(q * 2.6 + in1 * 1.8 + 7.0) * 0.35, k = (1.0 - inn) * uEdge * smoothstep(0.42, 1.06, rad + (f - 0.5) * 0.7);
    c = mix(c, luma(c) * vec3(0.92, 0.97, 1.04), min(1.0, k * 1.25) * (1.0 - 0.6 * uTrip)) * (1.0 - 0.8 * k);
  }
  // the hall (hall.glsl.js), mixed in by depth: the bent meshes melt into it where they come near it, then it is everywhere. What stays: the
  // hero, a small thing in it, and the stone once it forms (uHall.y), eaten out of the pattern from its middle
  float shown = 0.0;
  if (uHall.x > 0.002) {
    vec4 hh = texture2D(tHall, vUv); vec3 hp = uEye + normalize(worldAt(vUv, 0.5) - uEye) * hh.a; float zz = sky ? 400.0 : z;
    // the skin climbs the bent meshes themselves from their feet (they stand where the hall's surface is), then the faces push out of them,
    // and last the hall fills what is left between
    float grain = noise(hp.xz * 0.8 + hp.y * 0.7) * 0.7 + noise(hp.xz * 2.7 - hp.y * 2.1) * 0.3, high = hp.y - uStone.y + 1.1 + 0.10 * length(hp.xz - uStone.xz);
    float climb = uHall.x * 46.0 - high - 9.0 * grain, k = max(smoothstep(0.0, 0.8, climb), smoothstep(0.86, 1.0, uHall.x)), on = smoothstep(1.6, 0.5, abs(zz - hh.a));
    k *= max(on, smoothstep(0.42, 0.95, uHall.x + 0.3 * (grain - 0.5) + (hh.a < zz ? 0.12 : 0.0)));
    c += vec3(0.42, 0.07, 0.02) * on * exp(-climb * climb * 5.0) * (1.0 - smoothstep(0.8, 0.95, uHall.x));                     // its edge smoulders
    if (uBind.x > 0.5 && uStone.w > 0.01) { float s = 0.6 + 0.05 * uStone.w; k *= max(smoothstep(uStone.w - s, uStone.w, min(distance(hp, uStone.xyz), dw)), 0.0); }
    // round the stone and the hero the ground stays the ground, with no border: the skin takes over in patches further out
    vec2 o = p.xz - uStone.xz; float edge = length(o) + 0.8 * uAct.x * (noise(p.xz * 1.9 + p.y * 1.3) * 0.65 + noise(p.xz * 6.1 - p.y * 4.0) * 0.35 - 0.5), home = sky ? 0.0 : (1.0 - smoothstep(uAct.x * 0.72, uAct.x * 1.28, edge)) * (1.0 - smoothstep(0.4, 1.4, zz - hh.a));
    float all = k; k *= 1.0 - home; float idol = shrine, born = uHall.y;
    float self = sky || p.y < uSelf.y + 0.04 || p.y > uSelf.y + 2.3 ? 0.0 : 1.0 - smoothstep(0.5, 0.7, length(p.xz - uSelf.xz));
    shown = idol * born; float keep = max(idol, self) * (zz < hh.a + 1.5 ? 1.0 : 0.0);
    // what stays stands in the hall's light, all but the shrine: dark, quiet, itself
    float lit = all * max(home, keep) * (1.0 - shrine); c = mix(c, (0.35 * vec3(luma(c)) + 0.65 * c) * vec3(1.12, 0.66, 0.52), 0.75 * lit);
    c = mix(c, hh.rgb, k * (1.0 - keep));
    // where the hall presses against what the stone holds: embers, and gold once the stone pushes back
    c += mix(vec3(0.55, 0.09, 0.02), vec3(1.0, 0.60, 0.18), born) * all * (sky ? 0.0 : 1.0) * gauss((edge - uAct.x * 1.05) / 0.22) * (1.0 - keep) * (1.0 - smoothstep(0.4, 1.4, zz - hh.a)) * (0.35 + 0.5 * born);
  }
  // where the wave has been: gold in the veins of the ground, sinking in; and the rings of the three blows
  const vec3 gold = vec3(1.0, 0.56, 0.13);
  if (uBind.x > 0.5) {
    float R = uStone.w, lines = 0.0;
    if (!sky) {
      float s = 1.7 * exp2(floor(log2(max(z, 4.0) / 4.0))); vec2 q = (n.x > n.y && n.x > n.z ? p.zy : n.y > n.z ? p.xz : p.xy) / s;
      lines = (1.0 - smoothstep(0.0015, 0.009, lace(wedge(q - hexCentre(q))).x)) * inn * exp(-max(R - dw, 0.0) / (2.0 + 0.30 * R)) * (R > 200.0 ? exp(-(R - 200.0) / 90.0) : 1.0);
      lines *= (0.3 + 0.7 * smoothstep(3.0, 14.0, dw)) * smoothstep(1.5, 7.0, z);
      for (int i = 0; i < 3; i++) { float r = uRings[i]; if (r > 0.0) front += 0.7 * gauss((dw - r) / (0.25 + 0.012 * r)) * exp(-r / 50.0); }
    }
    front *= sky ? 1.0 : smoothstep(0.8, 5.0, z); float bare = 1.0 - max(shrine, 0.85 * person);
    c = mix(c, c * vec3(1.10, 1.01, 0.84), uBind.z * inn);
    c += gold * (min(front, 1.2) * (sky ? 0.25 : 0.7 * smoothstep(1.0, 12.0, R) + 0.2) + lines * 0.8) * bare;
  }
  // it comes through: first behind the sky, then where the pattern opens, last everywhere
  if (uVision > 0.002 || uSky > 0.002) {
    vec2 uv = vUv; float held = 1.0;
    if (uBind.x > 0.5) {                                                          // it hangs on the stone, and is wound down into it
      vec2 a = vec2(uAspect, 1.0), q = (sp - uStoneAt) * a; float size = max(uBind.y, 0.004), l = length(q) / size;
      q.y /= mix(1.0, 0.40, uAct.w * smoothstep(0.95, 0.5, uBind.y));                     // flat on the floor as it goes under
      l = length(q) / size; q = rot((1.0 - min(uBind.y, 1.0)) * 2.6 / (0.35 + l)) * q / size; uv = q / a * 0.5 + 0.5; uv = 1.0 - abs(1.0 - mod(uv, 2.0));
      float rim = mix(1.0, 2.6, smoothstep(0.86, 1.0, uBind.y)); held = 1.0 - smoothstep(rim * 0.72, rim, l);
    }
    vec3 e = texture2D(tEntity, uv).rgb;
    float gate = open * 0.5 + 0.3 * noise(sp * 2.3 + uTime * 0.1) + 0.35 * (1.0 - smoothstep(0.0, 0.9, rad)) + (sky ? 0.25 : 0.0);
    float k = smoothstep(1.02 - uVision * 1.12, 1.32 - uVision * 1.12, gate);
    if (sky) k = max(k, uSky);
    c = mix(c, e + c * 0.10, clamp(k, 0.0, 0.96) * held * (1.0 - 0.85 * real) * (1.0 - max(shrine, 0.9 * person)));                     // behind the stone and the hero, always
  }
  // what had got into the hero goes out of them, three dark threads, down under the stone
  if (uAct.z > 0.002 && uBind.x > 0.5) {
    vec2 a = vec2(uAspect, 1.0), A = uSelfAt.xy * a, B = uStoneAt * a, ab = B - A, q = sp * a - A; float len = max(length(ab), 1e-3), t = dot(q, ab) / (len * len), o = dot(q, vec2(-ab.y, ab.x)) / len;
    float on = smoothstep(0.0, 0.10, t) * smoothstep(1.02, 0.9, t) * step(t, uAct.z * 1.15), dark = 0.0, hot = 0.0;
    for (int i = 0; i < 3; i++) { float f = float(i), at = len * sin(3.14159 * clamp(t, 0.0, 1.0)) * (0.16 * sin(t * 6.0 - uTime * 3.1 + f * 2.1) + 0.05 * sin(t * 17.0 - uTime * 6.0 + f)), g = (0.016 + 0.012 * sin(t * 9.0 - uTime * 5.0 + f * 1.7)) * uSelfAt.z; g *= 0.55 + 0.75 * noise(vec2(t * 14.0 - uTime * 4.0, f * 7.0)); dark = max(dark, 0.8 * gauss((o - at) / (g * 2.4))); hot = max(hot, gauss((o - at) / (g * 0.35)) * smoothstep(0.35, 0.8, noise(vec2(t * 9.0 - uTime * 5.0, f * 3.0 + 4.0)))); }
    float k = on * min(1.0, uAct.z * 2.0) * (1.0 - stone); c = mix(c, vec3(0.045, 0.0, 0.02), dark * k) + vec3(0.42, 0.03, 0.05) * hot * k;
  }
  // its light, over everything: a beam standing on it, dimmer behind things, thin when you are beside it
  if (uBeacon.w > 0.002) {
    vec3 r = normalize(worldAt(vUv, 0.5) - uEye); vec2 to = uBeacon.xz - uEye.xz; float t = dot(r.xz, to) / max(dot(r.xz, r.xz), 1e-5), far = length(to);
    vec3 q = uEye + r * t; float off = length(q.xz - uBeacon.xz), y = q.y - uBeacon.y, wide = max(0.12, 0.010 * far) * (1.0 + 0.9 * uBind.w) * (1.0 + 4.5 * uAct.y);
    float up = t > 0.0 ? smoothstep(-0.1, 0.5, y) * exp(-max(y, 0.0) / (9.0 + 0.5 * far + 160.0 * uBind.w * uBind.w)) : 0.0; up = t > 0.0 ? max(up, uAct.y * exp(-max(-y, 0.0) / 14.0)) : 0.0; float behind = (!sky && z < t - 0.8 ? 0.8 : 1.0) * (1.0 - 0.93 * shrine) * (1.0 - 0.8 * person);
    float beam = (exp(-off * off / (wide * wide)) * 0.95 + exp(-off * off / (wide * wide * 16.0)) * 0.30) * up * behind * (0.88 + 0.12 * sin(uTime * 1.6 - y * 1.2)) * mix(0.3, 1.0, smoothstep(2.0, 7.0, far));
    vec2 h = (sp - uHint.xy) * vec2(5.0, 1.3); beam += uHint.z * exp(-dot(h, h) * 2.2) * (0.5 + 0.12 * sin(uTime * 2.0));
    c = mix(c, c * 0.35, min(1.0, beam * 0.9)) + vec3(1.0, 0.70, 0.24) * beam * uBeacon.w * 1.25 + vec3(1.0, 0.72, 0.3) * real * 0.05;
  }
  // the stone itself shining
  if (uBind.w > 0.002) { float l = length((sp - uStoneAt) * vec2(uAspect, 1.0)); c += gold * uBind.w * (1.0 - 0.93 * shrine) * (1.0 - 0.6 * person) * (0.55 * exp(-l * l * 30.0) + 0.16 * exp(-l * 2.4)); }
  // and the stone: lit from behind by all that, a clear edge of light round a quiet dark shape, its face warm as a lamp would make it
  if (stone > 0.0) {
    vec3 nn = normalize(cross(nx, ny) + 1e-9), e = normalize(uEye - p); float rim = pow(1.0 - abs(dot(nn, e)), 2.0), k = max(uHall.y * step(0.002, uHall.x), min(1.0, uBind.w * 1.6));
    c += stone * (gold * rim * (0.06 + 0.42 * k) + own * vec3(1.0, 0.86, 0.62) * 0.55 * k);
  }
  gl_FragColor = vec4(c, 1.0);
}`;
