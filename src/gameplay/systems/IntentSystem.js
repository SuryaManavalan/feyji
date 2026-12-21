// End of a fixed step: one-shot actions have been seen by every sim system, clear them. Runs in postSim.
export class IntentSystem {
  phase = 'postSim';
  update(game) {
    for (const [, I] of game.world.query('intent')) I.pressed.clear();
  }
}
