// Stand-in props for items whose model isn't built yet, so the mechanics can be played meanwhile. Same socket
// space as real props: grip at the origin, +Y the business end, +Z the palm normal.
import * as THREE from 'three';

const wood = () => new THREE.MeshStandardMaterial({ color: 0x8a5a2b, roughness: 0.9 });
function stick(mat, r, from, to) {
  const a = new THREE.Vector3(...from), b = new THREE.Vector3(...to), m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, a.distanceTo(b), 6), mat);
  m.position.copy(a).lerp(b, 0.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
  return m;
}

export const PLACEHOLDERS = {
  // Y fork: handle along +Y, arms spread along ±Z, a band between the tips
  slingshot() {
    const g = new THREE.Group(), w = wood(), band = new THREE.MeshStandardMaterial({ color: 0x3a2a1a, roughness: 1 });
    g.add(stick(w, 0.014, [0, -0.06, 0], [0, 0.07, 0]));
    g.add(stick(w, 0.011, [0, 0.07, 0], [0, 0.16, 0.05]));
    g.add(stick(w, 0.011, [0, 0.07, 0], [0, 0.16, -0.05]));
    g.add(stick(band, 0.004, [0, 0.16, 0.05], [0, 0.16, -0.05]));
    g.name = 'slingshot_placeholder';
    return g;
  },
};
