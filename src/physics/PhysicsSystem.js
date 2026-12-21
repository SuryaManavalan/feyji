// Steps the physics world once per fixed step. Requested root motion (attacks, actions) is fed to each
// controller as an external velocity for the step; controller events become game events.
import * as THREE from 'three';

export class PhysicsSystem {
  phase = 'physics';
  update(game, h) {
    const W = game.world, physics = game.service('physics');
    const movers = [...W.query('mover', 'body')];
    for (const [, m, body] of movers) body.external.copy(m.rootMotion).divideScalar(Math.max(h, 1e-3));
    physics.step(h);
    for (const [id, m, body] of movers) {
      body.external.set(0, 0, 0);
      m.rootMotion.set(0, 0, 0);
      for (const e of body.events.splice(0)) game.events.emit(e.type, { id, ...e });
    }
  }
}
