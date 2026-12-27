// Props (weapons, worn items) are static GLBs built in socket space (grip at origin, +Y business end, +Z palm
// normal) with a sidecar JSON (grip class, holster, style). Loaded once, cloned per use.
import { loadGLB, loadJSON } from '../platform/assets.js';
import { applyLook } from './look.js';
import { PLACEHOLDERS } from './placeholders.js';

const cache = new Map();
export function loadProp(name) {
  if (!cache.has(name)) {
    cache.set(name, Promise.all([loadGLB(`/models/props/${name}.glb`), loadJSON(`/models/props/${name}.json`)])
      .then(([gltf, meta]) => { applyLook(gltf.scene, meta.style ?? {}); return { scene: gltf.scene, meta }; })
      .catch((e) => {                   // not built yet: a stand-in, if there is one (render/placeholders.js)
        if (!PLACEHOLDERS[name]) throw e;
        console.warn(`prop ${name}: not built yet, showing a stand-in`);
        const scene = PLACEHOLDERS[name]();
        applyLook(scene, {});
        return { scene, meta: { name, placeholder: true } };
      }));
  }
  return cache.get(name).then(({ scene, meta }) => ({ object: cloneWithLook(scene), meta }));
}

// Object3D.clone() JSON-copies userData, which would turn the stored materials into plain objects:
// clone, then re-link the material references from the source tree (shared, not duplicated)
function cloneWithLook(src) {
  const dst = src.clone(true);
  const a = [], b = [];
  src.traverse((o) => a.push(o));
  dst.traverse((o) => b.push(o));
  a.forEach((o, i) => {
    for (const k of ['pbr', 'toon']) if (o.userData[k]) b[i].userData[k] = o.userData[k];
  });
  // moving parts (meta.drives: morph targets, e.g. a slingshot's pouch): each clone has its own pose, and its ink
  // outline shares the mesh's influences so the two always move together
  for (const o of b) if (o.isMesh && !o.userData.outline && o.morphTargetInfluences) {
    const line = b.find((x) => x.userData.outline && x.name === o.name + '_outline');
    if (line) line.morphTargetInfluences = o.morphTargetInfluences;
  }
  return dst;
}
