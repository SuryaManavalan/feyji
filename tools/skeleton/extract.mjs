// The rest skeleton of a built character, for the simulation (ragdolls): reads public/models/<name>.glb (its skin's
// joints, rest TRS), writes `skeleton: {bone: {p: [x, y, z], parent}}` (model space, metres, y up, feet at 0, facing +z)
// into public/models/<name>.json. No Blender needed; run after `npm run char -- <name> export`.
//   node tools/skeleton/extract.mjs <name> [...]
import fs from 'node:fs';
import * as THREE from 'three';

const ROOT = new URL('../../public/models/', import.meta.url).pathname;

function gltfJson(buf) {
  const len = buf.readUInt32LE(12);
  return JSON.parse(buf.subarray(20, 20 + len).toString('utf8'));
}

export function restSkeleton(file) {
  const g = gltfJson(fs.readFileSync(file)), nodes = g.nodes, skin = g.skins[0];
  const parent = new Map();
  nodes.forEach((n, i) => (n.children ?? []).forEach((c) => parent.set(c, i)));
  const local = (n) => new THREE.Matrix4().compose(new THREE.Vector3(...(n.translation ?? [0, 0, 0])),
    new THREE.Quaternion(...(n.rotation ?? [0, 0, 0, 1])), new THREE.Vector3(...(n.scale ?? [1, 1, 1])));
  const world = (i) => (parent.has(i) ? world(parent.get(i)).multiply(local(nodes[i])) : local(nodes[i]));
  const out = {};
  for (const j of skin.joints) {
    const p = new THREE.Vector3().setFromMatrixPosition(world(j)), pj = parent.get(j);
    out[nodes[j].name] = { p: p.toArray().map((x) => +x.toFixed(4)), parent: pj != null && skin.joints.includes(pj) ? nodes[pj].name : null };
  }
  return out;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  for (const name of process.argv.slice(2)) {
    const meta = `${ROOT}${name}.json`, m = JSON.parse(fs.readFileSync(meta, 'utf8'));
    m.skeleton = restSkeleton(`${ROOT}${name}.glb`);
    fs.writeFileSync(meta, JSON.stringify(m, null, 1));
    const s = m.skeleton;
    console.log(name, Object.keys(s).length, 'bones; head', s.Head?.p, 'left arm', s.LeftArm?.p, 'left foot', s.LeftFoot?.p);
  }
}
