// Directional gait blending: pick the two clips of a gait set nearest the travel angle (each clip's angle is
// measured by the pipeline), and the stride used to advance the shared gait phase by distance travelled.
import * as THREE from 'three';

export const wrapAngle = (a) => Math.atan2(Math.sin(a), Math.cos(a));
export const smooth = (x) => { x = THREE.MathUtils.clamp(x, 0, 1); return x * x * (3 - 2 * x); };

const TAU = Math.PI * 2, pos = (x) => ((x % TAU) + TAU) % TAU;
export const MAX_BLEND_SPAN = THREE.MathUtils.degToRad(130);

// -> { parts: [{clip, w, c}], residual (rad not covered by the clips: left to orientation warping) } | null
export function dirBlend(list, th) {
  if (!list?.length) return null;
  if (list.length === 1) return { parts: [{ clip: list[0].clip, w: 1, c: list[0] }], residual: wrapAngle(th - list[0].angle) };
  let lo = null, hi = null, dlo = Infinity, dhi = Infinity;
  for (const c of list) {
    const dl = pos(th - c.angle), dh = pos(c.angle - th);
    if (dl < dlo) { dlo = dl; lo = c; }
    if (dh < dhi) { dhi = dh; hi = c; }
  }
  const span = dlo + dhi;
  if (lo === hi || span < 1e-4) return { parts: [{ clip: lo.clip, w: 1, c: lo }], residual: 0 };
  if (span > MAX_BLEND_SPAN) {               // too far apart to blend: snap to the nearer, warp the rest
    const near = dlo <= dhi ? lo : hi;
    return { parts: [{ clip: near.clip, w: 1, c: near }], residual: wrapAngle(th - near.angle) };
  }
  const f = dlo / span;
  return { parts: [{ clip: lo.clip, w: 1 - f, c: lo }, { clip: hi.clip, w: f, c: hi }], residual: 0 };
}

// metres per gait cycle for a set at a travel angle (weighted over the blended clips)
export function strideOf(motion, set, th) {
  const bl = dirBlend(motion.sets[set], th);
  if (!bl) return motion.gaitSpeed(set) * motion.duration(set);
  return bl.parts.reduce((acc, p) => acc + p.w * (p.c.speed || 1) * motion.duration(p.clip), 0);
}
