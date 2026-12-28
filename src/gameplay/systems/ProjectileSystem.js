// Projectiles (slingshot pebbles, later thrown rocks, arrows): entities with a `projectile` component, flown at
// the fixed step under their own gravity (bullet drop) and swept against the world and character capsules
// between steps, so fast shots never tunnel. On contact: 'damage' for a character, 'projectile.hit' always,
// then the projectile is removed. Presentation (render/ProjectileView.js) only reads them.
import * as THREE from 'three';
import { zoneAt, multiplier } from '../combat/zones.js';
import { sweep } from '../combat/ballistics.js';

// spec: {kind, owner, position, velocity, gravity (m/s^2), radius, damage, knockback, life (s)}
export function spawnProjectile(game, spec) {
  const id = game.world.create();
  game.world.add(id, 'projectile', {
    kind: spec.kind ?? 'pebble', owner: spec.owner ?? null,
    pos: spec.position.clone(), prev: spec.position.clone(), vel: spec.velocity.clone(),
    gravity: spec.gravity ?? -9.8, radius: spec.radius ?? 0.04, damage: spec.damage ?? 10, knockback: !!spec.knockback, headshot: spec.headshot ?? null,
    life: spec.life ?? 6, age: 0, weapon: spec.weapon ?? null, slow: spec.slow ?? null,
  });
  game.events.emit('projectile.spawn', { id, kind: spec.kind, owner: spec.owner });
  return id;
}

const _next = new THREE.Vector3();
export class ProjectileSystem {
  phase = 'sim';
  update(game, h) {
    const W = game.world, gone = [];
    for (const [id, P] of W.query('projectile')) {
      P.prev.copy(P.pos);
      P.age += h;
      // exact under constant gravity: x += v h + g h^2 / 2 (then v += g h)
      _next.copy(P.pos).addScaledVector(P.vel, h);
      _next.y += 0.5 * P.gravity * h * h;
      P.vel.y += P.gravity * h;
      const hit = sweep(game, P.pos, _next, P.radius, P.owner);
      if (hit) {
        P.pos.lerpVectors(P.pos, _next, hit.s);
        if (hit.target != null) {
          const d = P.vel.clone().setY(0), n = d.length() || 1, tb = W.get(hit.target, 'body');
          const zone = tb && hit.point ? zoneAt(tb, hit.point.y) : 'body', amount = P.damage * multiplier(zone, 'ranged', P);
          game.events.emit('damage', { id: hit.target, source: P.owner, amount, knockback: P.knockback, dir: { x: d.x / n, z: d.z / n }, kind: P.kind, zone, weapon: P.weapon ?? 'slingshot', slow: P.slow });
        }
        game.events.emit('projectile.hit', { id, kind: P.kind, owner: P.owner, target: hit.target, point: hit.point, normal: hit.normal, speed: P.vel.length() });
        gone.push(id);
        continue;
      }
      P.pos.copy(_next);
      if (P.age > P.life || P.pos.y < -60) gone.push(id);
    }
    for (const id of gone) { game.events.emit('projectile.end', { id }); W.destroy(id); }
  }
}
