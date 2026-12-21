// Developer toggles (T: toon / PBR shading, O: ink outlines) and console / test handles:
//   window.__game            the Game
//   window.__local()         the local player's components {id, body, mover, intent, animator, model, ...}
import { setShading } from '../render/look.js';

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
  }
}
