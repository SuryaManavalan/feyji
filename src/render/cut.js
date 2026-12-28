// A mesh cut to a shape (world/destruction/fracture.js), as a BufferGeometry: group 0 = the model's own surface, 1 = the cut faces.
import * as THREE from 'three';
import { cut } from '../world/destruction/fracture.js';

export function cutGeometry(G, shape) {
  const attrs = {};
  for (const [n, a] of Object.entries(G.attributes)) {
    const array = new Float32Array(a.count * a.itemSize);
    for (let i = 0; i < a.count; i++) for (let k = 0; k < a.itemSize; k++) array[i * a.itemSize + k] = a.getComponent(i, k);
    attrs[n] = { array, size: a.itemSize };
  }
  const { attrs: A, outer } = cut({ index: G.index.array, attrs }, shape), out = new THREE.BufferGeometry(), all = A.position.array.length / 3;
  for (const [n, a] of Object.entries(A)) out.setAttribute(n, new THREE.BufferAttribute(a.array, a.size));
  out.addGroup(0, outer, 0); out.addGroup(outer, all - outer, 1);
  return out;
}
