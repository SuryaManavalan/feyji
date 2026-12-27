// Character archetypes (data): which pipeline model, what they carry, how they move. Players, NPCs and remote
// players all spawn from these. `tuning` overrides gameplay/tuning.js per archetype.
export default function characters(game) {
  game.registry('character')
    .register('chola_warrior', {
      model: 'chola_warrior',
      // worn props per socket (shown when the socket isn't overridden by a held item's holster)
      worn: { hip_L: 'sword_sheathed', back: 'shield' },
      // hotbar: index 0 = empty hands; the rest are item ids
      hotbar: [null, 'spear', 'sword', 'mace', 'slingshot'],
      held: 'spear',
      ammo: { pebble: 30 },
      tuning: {},
    })
    // the ship's crew (content/crew.js): people to talk to
    .register('ship_master', civilian('ship_master', 1.75, 0.31))
    .register('ship_cook', civilian('ship_cook', 1.60, 0.36))
    .register('oarsman', civilian('oarsman', 1.85, 0.30))
    .register('helmsman', civilian('helmsman', 1.62, 0.27));
}

// someone who doesn't fight: empty hands, a capsule their own size
const civilian = (model, height, radius) => ({ model, hotbar: [null], held: null, tuning: { capsule: { height: height - 0.02, radius } } });
