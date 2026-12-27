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

export function applyQuality(game, level = 'medium') {
  const Q = QUALITY[level] ?? QUALITY.medium, R = game.services.renderer;
  if (!R) return;
  const r = R.renderer;
  r.setPixelRatio(Math.min(devicePixelRatio, Q.ratio));
  r.setSize(innerWidth, innerHeight);
  R.composer?.setPixelRatio?.(Math.min(devicePixelRatio, Q.ratio));
  R.composer?.setSize(innerWidth, innerHeight);
  for (const p of R.composer?.passes ?? []) if (p instanceof UnrealBloomPass) p.enabled = Q.bloom;
  if (R.dreadPass) R.dreadPass.detail = Q.dread;                               // how finely visions are drawn (dread/DreadView.js)
  R.scene.traverse((o) => {
    if (o.isDirectionalLight && o.castShadow && o.shadow.mapSize.x !== Q.shadow) {
      o.shadow.mapSize.set(Q.shadow, Q.shadow); o.shadow.map?.dispose(); o.shadow.map = null;
    }
    if (o.name === 'motes') o.visible = Q.motes;
  });
}
