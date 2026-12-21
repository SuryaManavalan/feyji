// Asset loading with caching. Every GLB / JSON fetch goes through here, so loading screens, preloading,
// streaming and (later) asset bundles have one place to hook in.
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const loader = new GLTFLoader();
const glbCache = new Map(), jsonCache = new Map();

// GLBs that are instanced (characters) must not share a scene: pass { shared: false } to always load fresh
export function loadGLB(url, { shared = true } = {}) {
  if (!shared) return loader.loadAsync(url);
  if (!glbCache.has(url)) glbCache.set(url, loader.loadAsync(url));
  return glbCache.get(url);
}
export function loadJSON(url) {
  if (!jsonCache.has(url)) jsonCache.set(url, fetch(url).then((r) => {
    if (!r.ok) throw new Error(`${url}: ${r.status}`);
    return r.json();
  }));
  return jsonCache.get(url);
}
