// The sky dome (one draw): gradient, sun or moon with halo, rays and a rainbow, stars, aurora, high clouds, banks of cloud on the horizon and the
// outlines of far lands. All values are uniforms filled from an island's look (world/atmosphere.js). SKY is shared with the sea, which reflects it.
import * as THREE from 'three';
import { AIR_PARS } from '../../render/air.js';

export const SKY = /* glsl */`
uniform vec3 uZenith, uHorizon, uHaze, uSunDir, uSunColor, uLit, uShade; uniform vec4 uDisc, uSunGlow, uClouds, uBank; uniform float uTime; uniform sampler2D uNoise;
${AIR_PARS}
// the bare sky toward a direction
vec3 skyColor(vec3 d) {
  float h = clamp(d.y, 0.0, 1.0);
  vec3 c = mix(uHorizon, uZenith, pow(smoothstep(0.0, 0.62, h), 0.62));
  float s = max(dot(d, uSunDir), 0.0);
  c += uSunColor * (pow(s, 6.0) * uSunGlow.x + pow(s, 48.0) * uSunGlow.y);
  return mix(c, airHaze(uHaze, d), exp(-h * uSunGlow.w));                              // the haze lies on the horizon
}
vec4 tile(vec2 p) { return textureLod(uNoise, p, 0.0); }
// high clouds: colour and cover
vec4 highClouds(vec3 d, float s) {
  if (d.y < 0.015) return vec4(0.0);
  vec2 p = d.xz / (d.y + 0.14) * uClouds.w * 0.21 + vec2(uTime * uClouds.z, uTime * uClouds.z * 0.4) * 0.16;
  vec4 a = tile(p), b = tile(p * 3.1 + 0.31); float fine = tile(p * 9.7 + 0.13).g * 0.16, n = a.r * 0.50 + b.g * 0.26 + b.r * 0.08 + fine;
  float k = smoothstep(uClouds.x, uClouds.x + uClouds.y, n); if (k < 0.004) return vec4(0.0);
  vec2 q = p + normalize(uSunDir.xz + 1e-4) * 0.026; float up = tile(q).r * 0.50 + tile(q * 3.1 + 0.31).g * 0.26 + b.r * 0.08 + fine;
  float lit = clamp(0.62 + (n - up) * 5.0 - (n - uClouds.x) * 1.3, 0.0, 1.0); lit = mix(lit, floor(lit * 4.0 + 0.5) / 4.0, 0.35);                        // painted: a few values, soft between
  vec3 c = mix(uShade, uLit, lit) + uSunColor * (pow(s, 12.0) * 0.55 * (1.0 - 0.7 * k) + pow(s, 3.0) * 0.12);
  return vec4(c, k * smoothstep(0.015, 0.16, d.y));
}
`;

export const VERT = /* glsl */`varying vec3 vDir; void main() { vDir = position; vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position = p.xyww; }`;
export const FRAG = /* glsl */`varying vec3 vDir;
${SKY}
uniform sampler2D uSkyline; uniform vec4 uStars, uAurora, uFarHaze; uniform vec3 uAurLow, uAurHigh, uFar0, uFar1, uFar2, uDisc2;
float h21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
// one field of stars, cells of a flattened sky
vec3 stars(vec2 q, float size) {
  vec2 i = floor(q), f = fract(q) - 0.5; float a = h21(i), b = h21(i + 7.7), c = h21(i + 3.1); vec2 at = (vec2(b, c) - 0.5) * 0.6;
  float r = length(f - at), k = step(0.62, a) * smoothstep(size * (0.4 + a), 0.0, r) * (0.65 + 0.35 * sin(uTime * (1.0 + 3.0 * b) + c * 40.0));
  return k * (0.3 + 2.6 * pow(c, 5.0)) * mix(vec3(0.62, 0.78, 1.0), vec3(1.0, 0.82, 0.62), step(0.78, b));
}
// a bank of cloud standing on the horizon: x round it (0..1), y the sine of the elevation
vec4 bank(float x, float y, float high, float seed, float s, float side) {
  vec2 p = vec2(x * 5.0 + seed + uTime * uClouds.z * 0.10, y * 2.2 + seed * 0.37); vec4 a = tile(p), b = tile(p * vec2(2.0, 2.3) + 0.17);
  float top = high * (0.25 + 1.5 * tile(vec2(x * 2.0 + seed * 1.3, 0.5)).r) , body = a.g * 0.6 + b.g * 0.3 + a.r * 0.1;
  float f = body * 0.85 + 0.30 - y / max(top, 1e-3) * 0.85, k = smoothstep(0.02, 0.09, f); if (k < 0.004) return vec4(0.0);
  float up = tile(p + vec2(side * 0.018, 0.026)).g * 0.6 + tile((p + vec2(side * 0.018, 0.026)) * vec2(2.0, 2.3) + 0.17).g * 0.3 + a.r * 0.1;
  float lit = clamp(0.50 + (body - up) * 2.6 + 0.35 * smoothstep(0.35, 0.02, f), 0.0, 1.0); lit = mix(lit, floor(lit * 3.0 + 0.5) / 3.0, 0.6);
  vec3 c = mix(uShade, uLit, lit) + uSunColor * (pow(s, 5.0) * 0.30 + pow(s, 24.0) * 0.6 * smoothstep(0.3, 0.03, f));                           // the edges burn near the sun
  return vec4(mix(c, airHaze(uHaze, vec3(0.0)), 0.25 + 0.6 * exp(-y * 16.0)), k);
}
void main() {
  vec3 d = normalize(vDir); float s = max(dot(d, uSunDir), 0.0), az = atan(d.x, d.z) / 6.2831853; vec3 c = skyColor(d);
  float cloudy = 0.0, open = smoothstep(0.02, 0.2, d.y);
  if (uStars.x > 0.0 && d.y > 0.0) {
    vec2 q = d.xz / (1.0 + d.y); float way = pow(max(1.0 - abs(dot(d, normalize(vec3(0.55, 0.35, -0.76)))) * 2.6, 0.0), 1.5), dust = tile(q * 1.6).r;
    c += uStars.x * open * (stars(q * 46.0, 0.10) + stars(q * 88.0 + 5.0, 0.13) * (0.45 + 1.6 * way) + way * smoothstep(0.35, 0.85, dust) * vec3(0.10, 0.15, 0.24) * (0.6 + 1.2 * tile(q * 5.0).g));
  }
  if (uAurora.x > 0.0 && d.y > 0.02) {                                             // curtains: the same fold seen at six heights
    vec3 sum = vec3(0.0); vec2 q = d.xz / (d.y + 0.22);
    for (int i = 0; i < 6; i++) {
      float f = float(i) / 5.0; vec2 p = q * (1.0 + f * 0.34); p = vec2(p.x * uAurora.y - p.y * uAurora.z, p.x * uAurora.z + p.y * uAurora.y);
      float fold = p.y + 0.55 * sin(p.x * 1.1 + uTime * 0.05) + 0.8 * (tile(vec2(p.x * 0.06 + uTime * 0.0022, 0.3)).r - 0.5), up = fold - 0.9, line = exp(-abs(up) * (up < 0.0 ? 16.0 : 5.0 - 1.5 * f)) + 0.45 * exp(-abs(up + 1.5) * 7.0);
      sum += mix(uAurLow, uAurHigh, f) * line * (0.15 + 1.5 * pow(tile(vec2(p.x * 0.42 - uTime * 0.004, 0.71)).r, 2.0) + 0.5 * tile(vec2(p.x * 1.9 + uTime * 0.003, 0.23)).g) * (1.0 - 0.72 * f);
    }
    c += sum * uAurora.x * 0.36 * smoothstep(0.02, 0.22, d.y);
  }
  if (uSunGlow.z > 0.0) {                                                          // rays from behind the clouds
    vec3 u = normalize(cross(vec3(0.0, 1.0, 0.0), uSunDir)), w = cross(uSunDir, u); float a = atan(dot(d, w), dot(d, u)) / 6.2831853;
    c += uSunColor * uSunGlow.z * smoothstep(0.42, 0.78, tile(vec2(a * 3.0, 0.13 + uTime * 0.0012)).r * 0.7 + 0.3 * tile(vec2(a * 9.0, 0.57)).r) * pow(s, 3.0) * smoothstep(0.0, 0.12, d.y);
  }
  // the disc: uDisc = radius, brightness, halo, moon (0 sun .. 1 moon)
  float r = acos(clamp(dot(d, uSunDir), -1.0, 1.0)), R = uDisc.x, in1 = smoothstep(R, R * 0.965, r) * smoothstep(0.0, 1.0, uDisc.y);
  vec3 face = uSunColor * uDisc.y * mix(1.0, 0.72 + 0.28 * smoothstep(-1.0, 0.8, (d.y - uSunDir.y) / R), step(0.04, R));
  face *= 1.0 - uDisc.w * (0.45 * smoothstep(0.45, 0.75, tile((d.xy - uSunDir.xy) * 3.0 / max(R, 0.01) * 0.05).r));
  vec4 hi = highClouds(d, s); float big = step(0.06, R); hi.a *= 1.0 - big * 0.85 * smoothstep(R * 2.4, R, r);
  in1 *= 1.0 - big * 0.85 * smoothstep(0.60, 0.68, tile(vec2(az * 3.0 + uTime * 0.0004, d.y * 2.6)).b * 0.8 + 0.2 * tile(vec2(az * 11.0, d.y * 9.0)).r);      // bars of cloud across a great sun
  c = mix(c, hi.rgb, hi.a * 0.92); cloudy = hi.a;
  c = mix(c, face, in1 * (1.0 - 0.75 * cloudy));
  c += uSunColor * uDisc.z * (exp(-abs(r - R * 2.6 - 0.10) * 60.0) * 0.5 + exp(-max(r - R, 0.0) * 9.0) * 0.45) * (1.0 - in1) * (1.0 - 0.6 * cloudy);
  if (uDisc2.x > 0.0) {                                                            // a rainbow, opposite the sun
    float b = (acos(clamp(dot(d, -uSunDir), -1.0, 1.0)) - 0.715) / 0.038; if (abs(b) < 1.2) c += uDisc2.x * max(1.0 - abs(b), 0.0) * clamp(vec3(1.0 - abs(b - 0.55) * 1.6, 1.0 - abs(b) * 1.6, 1.0 - abs(b + 0.55) * 1.6), 0.0, 1.0) * smoothstep(0.0, 0.2, d.y);
  }
  float side = sign(uSunDir.x * cos(az * 6.2831853) - uSunDir.z * sin(az * 6.2831853) + 1e-4);      // which way along the horizon the sun is
  if (uBank.x > 0.0) { vec4 b = bank(az, d.y, uBank.x, 0.13, s, side); c = mix(c, b.rgb, b.a * uBank.z); }
  // far lands, the farthest first
  if (d.y > -0.02 && d.y < 0.42) {
    vec3 hs = textureLod(uSkyline, vec2(az, 0.5), 0.0).rgb, hn = textureLod(uSkyline, vec2(az + side * 0.0022, 0.5), 0.0).rgb, haze = airHaze(uHaze, d);
    for (int i = 2; i >= 0; i--) {
      float h = i == 0 ? hs.r : i == 1 ? hs.g : hs.b, n = i == 0 ? hn.r : i == 1 ? hn.g : hn.b, far = i == 0 ? uFarHaze.x : i == 1 ? uFarHaze.y : uFarHaze.z; if (h <= 0.0) continue;
      float k = smoothstep(0.0, 0.0022, h - d.y); if (k <= 0.0) continue; vec3 land = i == 0 ? uFar0 : i == 1 ? uFar1 : uFar2;
      float face1 = clamp(0.5 + (h - n) * 26.0, 0.0, 1.0), rock = tile(vec2(az * 34.0, d.y * 5.0 + float(i) * 0.37)).r * 0.6 + tile(vec2(az * 90.0, d.y * 22.0)).g * 0.4;
      land *= 0.62 + 0.75 * floor((face1 * 0.6 + rock * 0.7) * 4.0) / 4.0; land += uSunColor * uFarHaze.w * face1 * (1.0 - far);
      float low = exp(-max(d.y, 0.0) / max(h, 0.02) * 2.4);                       // its feet stand in the haze
      c = mix(c, mix(land, haze, clamp(far + (1.0 - far) * low * 0.85, 0.0, 1.0)), k);
      if (i == 1 && uBank.y > 0.0) { vec4 b = bank(az, d.y, uBank.y, 0.61, s, side); c = mix(c, b.rgb, b.a * uBank.z * 0.9); }
    }
  }
  c = mix(c, airHaze(uHaze, d), smoothstep(0.012, -0.004, d.y));
  gl_FragColor = vec4(c, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
