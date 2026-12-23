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
    });
}
