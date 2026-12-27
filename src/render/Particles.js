// A pool of small flying bits (one InstancedMesh): bursts of blood, sparks, dust. Presentation only.
//   burst({ point, dir, count, colors, speed: [min, max], spread (0 straight along dir .. 1 every way), up (m/s
//          added upward), life: [min, max] s, size: [min, max] m, gravity (m/s^2), drag (1/s) })
// Each bit flies, falls, shrinks out at the end of its life. Up to `max` live at once (the oldest are reused).
import * as THREE from 'three';

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), _c = new THREE.Color(), _e = new THREE.Euler();
const rnd = (a, b) => a + Math.random() * (b - a);

export class Particles {
  constructor(scene, max = 320) {
    this.mesh = new THREE.InstancedMesh(new THREE.OctahedronGeometry(0.5, 0), new THREE.MeshBasicMaterial({ fog: true }), max);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled = false;
    this.mesh.count = 0;
    for (let i = 0; i < max; i++) this.mesh.setColorAt(i, _c.set(1, 1, 1));
    scene.add(this.mesh);
    this.bits = []; this.max = max; this.next = 0;
  }
  burst({ point, dir = null, count = 10, colors = ['#ffffff'], speed = [2, 5], spread = 0.6, up = 1, life = [0.3, 0.7],
    size = [0.03, 0.07], gravity = -12, drag = 2 }) {
    for (let i = 0; i < count; i++) {
      const v = new THREE.Vector3(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).normalize();
      if (dir) v.lerp(dir, 1 - spread).normalize();
      v.multiplyScalar(rnd(...speed)); v.y += up;
      const b = { p: point.clone(), v, t: 0, life: rnd(...life), size: rnd(...size), gravity, drag,
        rot: new THREE.Vector3(rnd(0, 6), rnd(0, 6), rnd(0, 6)), spin: rnd(-12, 12), color: colors[i % colors.length] };
      if (this.bits.length < this.max) this.bits.push(b); else { this.bits[this.next] = b; this.next = (this.next + 1) % this.max; }
    }
  }
  update(dt) {
    let n = 0;
    this.bits = this.bits.filter((b) => (b.t += dt) < b.life);
    if (this.next >= this.bits.length) this.next = 0;
    for (const b of this.bits) {
      b.v.y += b.gravity * dt; b.v.multiplyScalar(Math.max(0, 1 - b.drag * dt)); b.p.addScaledVector(b.v, dt);
      b.rot.x += b.spin * dt;
      const k = b.t / b.life, s = b.size * (k < 0.7 ? 1 : 1 - (k - 0.7) / 0.3);
      _m.compose(b.p, _q.setFromEuler(_e.set(b.rot.x, b.rot.y, b.rot.z)), _s.set(s, s, s));
      this.mesh.setMatrixAt(n, _m);
      this.mesh.setColorAt(n, _c.set(b.color));
      n++;
    }
    this.mesh.count = n;
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }
}
