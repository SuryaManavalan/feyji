// Foraging (sim): a melee strike whose tip reaches the ground (content/forage.js, per item) may turn something up,
// e.g. the spear digs out pebbles for the slingshot. Listens to CombatSystem's 'attack.strike' (once per strike;
// a strike that hit a character doesn't count). Emits:
//   'ground.strike' {id, point, item, found}   every strike that reached the ground (dust)
//   'ammo.found'    {id, ammo, count, total, point}
import * as THREE from 'three';
import { FORAGE } from '../../content/forage.js';

const DOWN = new THREE.Vector3(0, -1, 0);

export class ForageSystem {
  phase = 'sim';
  constructor({ table = FORAGE, random = Math.random } = {}) { Object.assign(this, { table, random }); }
  init(game) {
    game.events.on('attack.strike', (e) => this.strike(game, e));
  }
  strike(game, { id, tip, characters }) {
    if (characters || !tip) return;
    const eq = game.world.get(id, 'equipment'), F = eq?.held ? this.table[eq.held] : null;
    if (!F) return;
    // the ground under the tip: the tip is in it, or within reach above it
    const physics = game.services.physics, from = tip.clone().setY(tip.y + 1);
    const hit = physics?.raycast(from, DOWN, 1 + F.reach + 2);
    if (!hit || tip.y > hit.point.y + F.reach) return;
    const point = hit.point.clone();
    const have = (eq.ammo ??= {})[F.ammo] ?? 0;
    const found = have < (F.max ?? Infinity) && this.random() < F.chance;
    game.events.emit('ground.strike', { id, point, item: eq.held, found });
    if (!found) return;
    eq.ammo[F.ammo] = have + 1;
    game.events.emit('ammo.found', { id, ammo: F.ammo, count: 1, total: eq.ammo[F.ammo], point });
  }
}
