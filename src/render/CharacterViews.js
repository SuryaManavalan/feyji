// Presentation for character entities: loads the model, builds its layered animator, adds it to the scene.
// Provided as the 'views' service; gameplay/spawn.js calls it when present (absent on a headless sim).
import { CharacterModel } from './CharacterModel.js';
import { LayeredMixer } from '../animation/LayeredMixer.js';
import { dressHero } from './WornView.js';
import { Animator } from '../animation/Animator.js';
import { showPieces } from './look.js';

export class CharacterViews {
  constructor(game) { this.game = game; }
  async attach(id, def) {
    const W = this.game.world;
    const model = await CharacterModel.load(def.model);
    W.add(id, 'model', model);
    W.add(id, 'animator', new Animator(model, new LayeredMixer(model.root, model.clips), W.get(id, 'motion')));
    if (def.scale) model.root.scale.set(...def.scale);
    if (def.dress) dressHero(model, def.dress);
    // one of the look's outfits (content/characters.js): which of the model's optional pieces this one wears
    if (model.meta.optional) showPieces(model.root, model.meta.optional, def.outfits?.length ? def.outfits[id % def.outfits.length] : null);
    model.root.rotation.y = W.get(id, 'mover')?.facing ?? 0;
    this.game.service('renderer').scene.add(model.root);
  }
  detach(id) {
    this.game.world.get(id, 'model')?.root.removeFromParent();
  }
}
