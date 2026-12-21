// Developer toggles (T: toon / PBR shading, O: ink outlines; G: spawn a sparring partner in front of you;
// H / J: take a light / knockback hit from the front) and console / test handles:
//   window.__game            the Game
//   window.__local()         the local player's components {id, body, mover, intent, animator, model, ...}
import * as THREE from 'three';
import { setShading } from '../render/look.js';
import { spawnCharacter } from '../gameplay/spawn.js';

export class DebugSystem {
  phase = 'input';
  init(game) {
    window.__game = game;
    window.__local = () => {
      const r = game.world.first('localPlayer');
      if (!r) return null;
      const id = r[0], out = { id };
      for (const [name, store] of game.world.stores) if (store.has(id)) out[name] = store.get(id);
      return out;
    };
  }
  update(game) {
    const input = game.service('input'), local = game.world.first('localPlayer', 'model');
    if (!local) return;
    const model = local[2];
    if (input.pressed('debugShading')) {
      const u = model.root.userData;
      u.shading = u.shading === 'pbr' ? 'toon' : 'pbr';
      setShading(model.root, u.shading);
    }
    if (input.pressed('debugOutline')) model.root.traverse((o) => { if (o.userData.outline) o.visible = !o.visible; });
    const id = local[0], m = game.world.get(id, 'mover'), body = game.world.get(id, 'body');
    const fwd = { x: Math.sin(m.facing), z: Math.cos(m.facing) };
    if (input.pressed('debugSparring') && !this.spawning) {     // an idle partner 2.2 m ahead, facing you
      this.spawning = true;
      const pos = body.position.clone().add(new THREE.Vector3(fwd.x * 2.2, 0.3, fwd.z * 2.2));
      const facing = m.facing + Math.PI;
      spawnCharacter(game, game.world.get(id, 'archetype').id, { position: pos, facing, tags: { npc: {} } })
        .then((nid) => { game.world.get(nid, 'intent').aimYaw = facing; })
        .finally(() => { this.spawning = false; });
    }
    for (const [action, knockback] of [['debugHitLight', false], ['debugHitHeavy', true]]) {
      if (input.pressed(action)) game.events.emit('damage', { id, source: null, amount: 10, knockback, dir: { x: -fwd.x, z: -fwd.z } });
    }
  }
}
