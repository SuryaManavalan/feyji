// Small pictures of kit models for panels: drawn once with the game's own renderer, kept as data URLs. icon(renderer, 'finds', 'bell', {tilt, turn}) -> Promise<url>
import * as THREE from 'three';
import { loadKit } from './envkit.js';

const PX = 72, cache = new Map();
export function icon(renderer, kit, name, o = {}) {
  const key = `${kit}/${name}`; if (!cache.has(key)) cache.set(key, loadKit(kit).then((k) => draw(renderer, k.get(name), o)).catch(() => '')); return cache.get(key);
}
function draw(renderer, model, { tilt = 0.35, turn = 0.6, roll = 0, tight = 1 }) {
  const scene = new THREE.Scene(), g = new THREE.Group(), cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.01, 50);
  for (const p of model.parts) { const m = new THREE.Mesh(p.geometry, p.material); m.frustumCulled = false; g.add(m); }
  g.rotation.set(tilt, turn, roll, 'ZXY'); scene.add(g, new THREE.HemisphereLight('#fff0d8', '#6a5040', 1.7)); const sun = new THREE.DirectionalLight('#ffe2b0', 2.8); sun.position.set(-2, 3, 4); scene.add(sun);
  g.updateMatrixWorld(true); const b = new THREE.Box3().setFromObject(g, true), c = b.getCenter(new THREE.Vector3()), s = b.getSize(new THREE.Vector3()), h = Math.max(s.x, s.y) * 0.54 * tight;
  Object.assign(cam, { left: -h, right: h, top: h, bottom: -h }); cam.position.set(c.x, c.y, c.z + 10); cam.updateProjectionMatrix();
  const T = new THREE.WebGLRenderTarget(PX, PX, { colorSpace: THREE.SRGBColorSpace }), was = renderer.getRenderTarget(), color = renderer.getClearColor(new THREE.Color()), alpha = renderer.getClearAlpha(), auto = renderer.shadowMap.autoUpdate, px = new Uint8Array(PX * PX * 4);
  renderer.shadowMap.autoUpdate = false; renderer.setRenderTarget(T); renderer.setClearColor(0, 0); renderer.clear(); renderer.render(scene, cam); renderer.readRenderTargetPixels(T, 0, 0, PX, PX, px);
  renderer.setRenderTarget(was); renderer.setClearColor(color, alpha); renderer.shadowMap.autoUpdate = auto; T.dispose();
  const v = document.createElement('canvas'); v.width = v.height = PX; const x = v.getContext('2d'), im = x.createImageData(PX, PX);
  for (let j = 0; j < PX; j++) for (let i = 0; i < PX; i++) { const a = ((PX - 1 - j) * PX + i) * 4, d = (j * PX + i) * 4; for (let k = 0; k < 3; k++) im.data[d + k] = px[a + k]; im.data[d + 3] = px[a + 3]; }      // an sRGB target: the card has encoded it already
  x.putImageData(im, 0, 0); return v.toDataURL();
}
