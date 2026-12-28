// Shows projectiles (ProjectileSystem entities): one small mesh each, interpolated between fixed steps, and a
// brief dust puff where one hits. Reads simulation state only.
import * as THREE from 'three';
import { applyLook } from './look.js';

const _look = new THREE.Vector3();
const LOOKS = {
  // a thin dart with a tuft, along its flight (long: it points the way it flies)
  dart: () => {
    const g = new THREE.Group(), m = (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 1 });
    g.add(new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.1, 10, 5).rotateX(-Math.PI / 2), m(0x3a2a1c)), new THREE.Mesh(new THREE.ConeGeometry(0.9, 2.6, 6).rotateX(Math.PI / 2).translate(0, 0, -5), m(0xd8452a)));
    g.userData.long = true; return g;
  },
  pebble: () => new THREE.Mesh(new THREE.IcosahedronGeometry(1, 0), new THREE.MeshStandardMaterial({ color: 0x8d8a80, roughness: 1 })),
};

export class ProjectileViewSystem {
  phase = 'animate';
  init(game) {
    this.scene = game.service('renderer').scene;
    this.meshes = new Map();
    this.puffs = [];
    game.events.on('projectile.end', ({ id }) => { const o = this.meshes.get(id); if (o) { this.scene.remove(o); this.meshes.delete(id); } });
    game.events.on('projectile.hit', ({ point }) => this.puff(point));
  }
  puff(p) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(1, 8, 6), new THREE.MeshBasicMaterial({ color: 0xd8c9a8, transparent: true, opacity: 0.6, depthWrite: false }));
    m.position.copy(p); m.scale.setScalar(0.05);
    this.scene.add(m); this.puffs.push({ m, t: 0 });
  }
  update(game, dt, alpha) {
    for (const [id, P] of game.world.query('projectile')) {
      let o = this.meshes.get(id);
      if (!o) {
        o = (LOOKS[P.kind] ?? LOOKS.pebble)();
        applyLook(o, {});
        o.scale.setScalar(P.radius * 1.3); o.castShadow = true;
        this.scene.add(o); this.meshes.set(id, o);
      }
      o.position.lerpVectors(P.prev, P.pos, alpha ?? 1);
      if (o.userData.long) o.lookAt(_look.copy(o.position).add(P.vel)); else { o.rotation.x += dt * 12; o.rotation.z += dt * 7; }
    }
    for (let i = this.puffs.length - 1; i >= 0; i--) {
      const p = this.puffs[i]; p.t += dt;
      p.m.scale.setScalar(0.05 + p.t * 0.6); p.m.material.opacity = Math.max(0, 0.6 * (1 - p.t / 0.35));
      if (p.t > 0.35) { this.scene.remove(p.m); p.m.geometry.dispose(); p.m.material.dispose(); this.puffs.splice(i, 1); }
    }
  }
}
