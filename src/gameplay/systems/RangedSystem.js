// Ranged weapons (item.ranged): hold fire to draw, release to shoot. Draw power (0..1 over drawTime, eased) sets
// the launch speed and damage; a tap still fires, at minimum power, once minDraw has passed. The shot leaves the
// weapon's muzzle aimed at the point the crosshair ray hits (camera trace, then muzzle trace, as third-person
// shooters do), so up close it lands on the crosshair and at range it drops below it (ProjectileSystem gravity).
// Ammo: equipment.ammo[ranged.ammo]; one per shot. Drawing slows movement, blocks sprint and faces the aim.
//
//   ranged: {ammo, drawTime (s to full), minDraw (s), speed [min, max] (m/s), damage [min, max], gravity (m/s^2),
//            radius (m), cooldown (s after a shot), moveMul (speed while drawing), muzzle [x left, y, z fwd] (m,
//            character space: where the shot leaves while drawn), knockback}
import * as THREE from 'three';
import { toWorld, aimDir } from '../combat/aim.js';
import { aimPoint } from '../combat/ballistics.js';
import { spawnProjectile } from './ProjectileSystem.js';

const ease = (x) => x * x * (3 - 2 * x);

export class RangedSystem {
  phase = 'sim';
  init(game) { this.items = game.registry('item'); }
  ranged(game, id) {
    const eq = game.world.get(id, 'equipment');
    return eq?.held ? this.items.get(eq.held)?.ranged ?? null : null;
  }
  // draw power 0..1 for a draw that has run t seconds
  power(R, t) { return ease(THREE.MathUtils.clamp(t / R.drawTime, 0, 1)); }
  cancel(game, id, cb) {
    if (!cb.draw) return;
    cb.draw = null;
    game.events.emit('draw.cancel', { id });
  }
  update(game, h) {
    const W = game.world;
    for (const [id, I, cb] of W.query('intent', 'combat')) {
      const R = this.ranged(game, id);
      cb.cooldown = Math.max(0, (cb.cooldown ?? 0) - h);
      if (!R) { this.cancel(game, id, cb); continue; }
      const m = W.get(id, 'mover'), eq = W.get(id, 'equipment');
      const ammo = eq.ammo?.[R.ammo] ?? 0;
      if (m?.mantling || m?.stagger || m?.sliding) { this.cancel(game, id, cb); continue; }
      const holding = I.held?.has('fire'), pressed = I.pressed.has('fire');
      if (!cb.draw) {
        if ((pressed || holding) && cb.cooldown <= 0 && ammo > 0) {
          cb.draw = { t: 0, release: false };
          if (m) { m.sprinting = false; m.sprintLatched = false; }
          game.events.emit('draw.start', { id, item: eq.held });
        } else if (pressed && ammo <= 0) game.events.emit('ranged.empty', { id, ammo: R.ammo });
        if (!cb.draw) continue;
      }
      const D = cb.draw;
      D.t += h;
      if (!holding && !pressed) D.release = true;     // let go (or a tap): shoot as soon as the minimum draw is in
      if (D.release && D.t >= R.minDraw) this.fire(game, id, R, cb, eq);
    }
  }
  fire(game, id, R, cb, eq) {
    const W = game.world, I = W.get(id, 'intent'), body = W.get(id, 'body'), m = W.get(id, 'mover');
    const p = this.power(R, cb.draw.t);
    const facing = m?.facing ?? I.aimYaw;
    const muzzle = toWorld({ x: R.muzzle[0], y: R.muzzle[1], z: R.muzzle[2] }, body.position, facing);
    // aim ray: the camera for players, else from the chest along aimYaw / aimPitch
    const O = I.aimOrigin ? I.aimOrigin.clone() : body.position.clone().add(new THREE.Vector3(0, 1.45, 0));
    const Dr = I.aimDir ? I.aimDir.clone().normalize() : aimDir(I.aimYaw, I.aimPitch ?? 0);
    // skip the stretch of the ray behind the muzzle (the camera sits behind the character)
    const ahead = Math.max(0, muzzle.clone().sub(O).dot(Dr));
    const target = aimPoint(game, O.addScaledVector(Dr, ahead), Dr, id);
    const dir = target.sub(muzzle).normalize();
    const speed = THREE.MathUtils.lerp(R.speed[0], R.speed[1], p);
    const damage = Math.round(THREE.MathUtils.lerp(R.damage[0], R.damage[1], p));
    const pid = spawnProjectile(game, { kind: R.ammo, owner: id, position: muzzle, velocity: dir.multiplyScalar(speed),
      gravity: R.gravity, radius: R.radius, damage, knockback: !!R.knockback && p >= 0.99 });
    eq.ammo[R.ammo] -= 1;
    cb.draw = null; cb.cooldown = R.cooldown;
    game.events.emit('ranged.fire', { id, projectile: pid, power: p, speed, damage, ammo: eq.ammo[R.ammo] });
  }
}
