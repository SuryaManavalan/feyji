import * as THREE from 'three';

// Dynamic sphere body (crates, thrown items, loot): integrated by PhysicsWorld.
export class Body {
  get isBody() { return true; }
  constructor({ position, radius = 0.25, mass = 1, restitution = 0.3, friction = 0.4, gravityScale = 1 }) {
    this.position = position.clone(); this.prev = position.clone();
    this.velocity = new THREE.Vector3();
    Object.assign(this, { radius, mass, restitution, friction, gravityScale, sleeping: false });
  }
  applyImpulse(j) { this.velocity.addScaledVector(j, 1 / this.mass); this.sleeping = false; }
}
