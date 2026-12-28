// Developer toggles (T: toon / PBR shading, O: ink outlines; G: spawn an enemy (cannibal islanders, each press
// the next mask) in front of you;
// H / J: take a light / knockback hit from the front) and console / test handles:
// P: let the dread creep in now, strongly (content/dread.js `test`), with a short note that it was started
//   window.__game            the Game
//   window.__local()         the local player's components {id, body, mover, intent, animator, model, ...}
import * as THREE from 'three';
import { setShading } from '../render/look.js';
import { spawnCharacter } from '../gameplay/spawn.js';

// archetypes spawned with G, one after another (content/characters.js)
const ENEMIES = ['cannibal_islander', 'cannibal_smiler', 'cannibal_infant', 'cannibal_borrowed'];

export class DebugSystem {
  phase = 'input';
  spawned = 0;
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
  note(text) {
    this.el ??= document.body.appendChild(Object.assign(document.createElement('div'), { style: 'position:fixed;left:14px;bottom:14px;font:12px system-ui,sans-serif;color:#fff;opacity:.75;pointer-events:none;text-shadow:0 1px 2px #000' }));
    this.el.textContent = text; clearTimeout(this.timer); this.timer = setTimeout(() => { this.el.textContent = ''; }, 1800);
  }
  // the end of the hunt, now: everyone counts as dead and the stone goes in
  bind(game) {
    const H = game.services.hunt, X = [...(game.services.build?.sites.values() ?? [])].find((x) => x.id === H?.spec.build?.site), all = game.services.scenery?.placements() ?? [], D0 = game.services.destruction;
    const left = X?.slots.filter((s) => !s.piece) ?? [], me = game.world.first('localPlayer', 'body')?.[2].position;
    if (!H || !left.length || !left.every((s) => all.some((x) => x.id === s.spec.accepts))) return this.note('debug: the shrine is not there, or already done');
    const D = game.services.renderer?.dreadPass, P = D ? (D.probe = { ms: [] }) : null;
    if (P) game.events.on('binding.end', () => { if (D.probe !== P) return; D.probe = null; const m = P.ms.sort((a, b) => a - b); this.note(m.length ? `debug: the hall took ${m[m.length >> 1].toFixed(1)} ms a frame on the GPU, at worst ${m.at(-1).toFixed(1)} (${P.size})` : 'debug: this browser gives no GPU times'); });
    H.killed = H.total; H.phase = 'build'; X.locked = null;
    const [me0] = game.world.first('localPlayer'); me?.set(X.slots[0].p.x - 1.6, X.slots[0].p.y - 0.3, X.slots[0].p.z - 1.6);      // where whoever set it would stand
    const set = (slot) => { const src = all.find((x) => x.id === slot.spec.accepts), t = src.becomes ?? (src.body ? src : D0.release(src)); t.body.position.set(slot.p.x, slot.p.y + 0.3, slot.p.z - 1.2); game.systemOf('BuildSystem').drop(game, me0, t); };
    set(left[0]); game.events.on('build.placed', () => { const n = X.slots.find((s) => !s.piece); if (n) queueMicrotask(() => set(n)); });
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
    if (input.pressed('debugSparring') && !this.spawning) {     // an idle enemy 2.2 m ahead, facing you
      this.spawning = true;
      const pos = body.position.clone().add(new THREE.Vector3(fwd.x * 2.2, 0.3, fwd.z * 2.2));
      const facing = m.facing + Math.PI;
      spawnCharacter(game, ENEMIES[this.spawned++ % ENEMIES.length], { position: pos, facing, tags: { npc: {} } })
        .then((nid) => { game.world.get(nid, 'intent').aimYaw = facing; })
        .finally(() => { this.spawning = false; });
    }
    if (input.pressed('debugBinding')) this.bind(game);
    if (input.pressed('debugDread') && game.services.dread) { game.services.dread.force(); this.note('debug: dread swell, about 26 s'); }
    for (const [action, knockback] of [['debugHitLight', false], ['debugHitHeavy', true]]) {
      if (input.pressed(action)) game.events.emit('damage', { id, source: null, amount: 10, knockback, dir: { x: -fwd.x, z: -fwd.z } });
    }
  }
}
