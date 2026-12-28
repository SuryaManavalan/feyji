// Graphics quality presets (the options menu's "Graphics" row): what costs the most on a laptop GPU is the
// resolution the scene is drawn at (pixel ratio), the bloom pass, the sun's shadow map and transparent overdraw.
//   low     1x pixels, no bloom, 1024 shadows, no air motes          (integrated GPUs, big screens)
//   medium  up to 1.5x pixels, bloom, 2048 shadows                     (the default)
//   high    up to 2x pixels, bloom, 4096 shadows                       (retina at full sharpness)
// applyQuality(game, level) changes the renderer in place; it can be called any time.
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';

export const QUALITY = {
  low: { ratio: 1, bloom: false, shadow: 1024, motes: false, dread: 0.22 },
  medium: { ratio: 1.5, bloom: true, shadow: 2048, motes: true, dread: 0.36 },
  high: { ratio: 2, bloom: true, shadow: 4096, motes: true, dread: 0.5 },
};

// The sharpness that keeps up: when the graphics chip needs longer than a frame, the picture is drawn coarser; with much time to spare, finer again, never
// beyond the preset. It looks at the chip's own time (a timer query; Chrome and Edge), so a slow processor doesn't blur the picture for nothing. A new size
// costs a stutter of 40-90 ms, so it goes straight to the one that fits, seldom, and remembers it for the next island.
export const SHARP = { over: 14.5, aim: 12, steps: [1, 0.87, 0.75, 0.66], floor: 1, fixed: 0.25, every: 2, down: 6, up: 45 };     // ms, ms, of the preset's ratio, least ratio, part of the time that doesn't depend on size, s, s between
// gpu: ms a frame takes now; at: step; -> the step to go to (pure)
export function sharper(gpu, at, ratio, S = SHARP) {
  const ok = S.steps.map((k, i) => i === 0 || ratio * k >= S.floor - 1e-6), takes = (i) => gpu * (S.fixed + (1 - S.fixed) * (S.steps[i] / S.steps[at]) ** 2);
  if (gpu > S.over) { let i = at; while (i + 1 < S.steps.length && ok[i + 1] && takes(i) > S.aim) i++; return i; }
  if (at > 0 && takes(at - 1) < S.aim - 1) return at - 1;
  return at;
}
const KEPT = 'feyji-sharp';
export class Sharpness {
  phase = 'ui';                                                                // after the picture
  init(game) { if (this.on(game)) try { game.services.renderer.step = Math.min(SHARP.steps.length - 1, +localStorage.getItem(KEPT) || 0); } catch { /* fresh */ } this.ms = []; this.open = []; this.t = 0; this.since = 0; }
  start(game) {
    const R = game.services.renderer, gl = R?.renderer?.getContext?.(), X = gl?.getExtension?.('EXT_disjoint_timer_query_webgl2'); this.gl = X ? gl : null; if (!X) return;
    const draw = R.composer.render; let n = 0;                                 // every fourth picture is timed
    R.composer.render = (...a) => { const q = n++ % 4 === 0 && this.open.length < 4 && this.on(game) ? gl.createQuery() : null; if (q) gl.beginQuery(X.TIME_ELAPSED_EXT, q); try { draw.apply(R.composer, a); } finally { if (q) { gl.endQuery(X.TIME_ELAPSED_EXT); this.open.push(q); } } };
    this.X = X;
  }
  on(game) { return game.settings?.sharp !== false && (!navigator.webdriver || game.settings?.sharp === 'test'); }      // audits measure one size
  update(game, dt) {
    if (this.gl === undefined) this.start(game); if (!this.gl) return; const gl = this.gl, X = this.X, R = game.services.renderer, base = R.ratio, at = R.step ?? 0;
    if (!base) return;
    if (!this.on(game)) { if (at) this.set(R, 0); this.ms.length = 0; return; }
    while (this.open.length && gl.getQueryParameter(this.open[0], gl.QUERY_RESULT_AVAILABLE)) { const q = this.open.shift(); if (!gl.getParameter(X.GPU_DISJOINT_EXT)) this.ms.push(gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6); gl.deleteQuery(q); }
    this.t += dt; this.since += dt; if (this.t < SHARP.every || this.ms.length < 8) return;
    const gpu = this.ms.sort((a, b) => a - b)[this.ms.length >> 1]; this.t = 0; this.ms.length = 0;
    const to = game.loop.paused ? at : sharper(gpu, at, base); if ((to > at && this.since > SHARP.down) || (to < at && this.since > SHARP.up)) this.set(R, to);
  }
  set(R, step) { R.step = step; try { localStorage.setItem(KEPT, step); } catch { /* private mode */ } this.since = 0; this.ms.length = 0; resize(R); }
}
function resize(R) {
  const ratio = R.ratio * SHARP.steps[R.step ?? 0];
  R.renderer.setPixelRatio(ratio); R.renderer.setSize(innerWidth, innerHeight); R.composer?.setPixelRatio?.(ratio); R.composer?.setSize(innerWidth, innerHeight);
}

export function applyQuality(game, level = 'medium') {
  const Q = QUALITY[level] ?? QUALITY.medium, R = game.services.renderer;
  if (!R) return;
  R.ratio = Math.min(devicePixelRatio, Q.ratio); resize(R);
  for (const p of R.composer?.passes ?? []) if (p instanceof UnrealBloomPass) p.enabled = Q.bloom;
  if (R.dreadPass) R.dreadPass.detail = Q.dread;                               // how finely visions are drawn (dread/DreadView.js)
  R.scene.traverse((o) => {
    if (o.isDirectionalLight && o.castShadow && o.shadow.mapSize.x !== Q.shadow) {
      o.shadow.mapSize.set(Q.shadow, Q.shadow); o.shadow.map?.dispose(); o.shadow.map = null;
    }
    if (o.name === 'motes') o.visible = Q.motes;
  });
}
