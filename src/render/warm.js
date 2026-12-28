// Everything the graphics card will need, made ready behind the curtain: the first death, the first broken wall or the first vision used to stop the
// game for 0.1 to 1.1 s while their shaders were compiled. await warm(game) once the level and its people are there.
// It draws one small frame with nothing hidden or culled, plus what only appears later: loose copies of kit models (what breaks is drawn alone, not as an
// instance), the fresh inside of broken things, and the passes that are switched off.
import * as THREE from 'three';
import { destructible } from '../content/destructibles.js';
import { RenderSystem } from './Renderer.js';

const CARD = new THREE.PlaneGeometry(1e-4, 1e-4); CARD.deleteAttribute('normal'); CARD.deleteAttribute('uv');      // as bare as the strips the guide light draws
// a hidden thing is shown for the frame, but never a light: another number of lights would be another set of shaders
export function reveal(scene) {
  const undo = [], hidden = [];
  scene.traverse((o) => { if (!o.visible) hidden.push(o); });
  for (const h of hidden) h.traverse((o) => { if (o.isLight && o.visible) { o.visible = false; undo.push(() => { o.visible = true; }); } });
  for (const h of hidden) if (!h.isLight) { h.visible = true; undo.push(() => { h.visible = false; }); }
  scene.traverse((o) => { if (o.frustumCulled) { o.frustumCulled = false; undo.push(() => { o.frustumCulled = true; }); } });
  return () => { while (undo.length) undo.pop()(); };
}
// what has no shape yet gets one: with and without are two shaders
export function shape(scene) {
  const undo = [];
  scene.traverse((o) => { if (o.isMesh && !o.geometry.attributes.position) { const G = o.geometry; o.geometry = CARD; undo.push(() => { o.geometry = G; }); } });
  return () => { while (undo.length) undo.pop()(); };
}
// one loose mesh per material of the level's kits, and per material a broken thing can show
export function loose(game) {
  const g = new THREE.Group(), seen = new Set(), view = game.systems.animate.concat(game.systems.render, game.systems.ui).find((s) => s.innerOf);
  const add = (part) => { const k = `${part.material.uuid}|${part.depth?.uuid ?? ''}`; if (seen.has(k)) return; seen.add(k); const m = new THREE.Mesh(part.geometry, part.material); m.castShadow = m.receiveShadow = !part.outline; if (part.depth) m.customDepthMaterial = part.depth; g.add(m); };
  for (const { model } of game.services.scenery?.items.values() ?? []) { model.parts.forEach(add); }
  if (view) for (const mat of new Set(game.services.scenery?.placements().map((p) => p.mat ?? destructible(p.id).mat).filter(Boolean) ?? [])) add({ geometry: new THREE.OctahedronGeometry(0.01), material: view.innerOf(mat) });
  g.scale.setScalar(1e-3);
  return g;
}

export async function warm(game) {
  const { renderer: r, scene, camera, composer } = game.service('renderer'), t0 = performance.now();
  // let the views make what they make at their first look (the fires' lights above all: shaders are built for a number of lights)
  for (const k of ['animate', 'camera', 'render']) for (const s of game.systems[k]) if (!(s instanceof RenderSystem)) s.update?.(game, 0, 1);
  const extra = loose(game);
  scene.add(extra); if (camera) extra.position.copy(camera.position);
  let bare = null; const back = reveal(scene), target = r.getRenderTarget();
  try {
    r.setRenderTarget(composer.readBuffer);                                    // shaders differ between a buffer and the screen
    const build = () => Promise.race([r.compileAsync(scene, camera), new Promise((done) => setTimeout(done, 8000))]);      // side by side, where the browser can
    await build(); bare = shape(scene); r.setRenderTarget(composer.readBuffer); await build();
    const small = new THREE.WebGLRenderTarget(8, 8, { type: THREE.HalfFloatType }), quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)), flat = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); quad.frustumCulled = false;
    for (const p of composer.passes) for (const m of Object.values(p)) if (m?.isShaderMaterial) { quad.material = m; r.setRenderTarget(small); r.render(quad, flat); }
    r.setRenderTarget(composer.readBuffer); r.render(scene, camera);           // shadows, textures and buffers go up too
    small.dispose(); quad.geometry.dispose();
    for (const s of game.systems.ui) await s.pictures?.();                      // the shop's little pictures
  } finally { bare?.(); back(); scene.remove(extra); r.setRenderTarget(target); }
  return (game.warmed = performance.now() - t0);                                 // ms (tools/audit/perf.mjs waits for it)
}
