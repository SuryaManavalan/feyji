// Character archetypes (data): which pipeline model, what they carry, how they move. Players, NPCs and remote
// players all spawn from these. `tuning` overrides gameplay/tuning.js per archetype.
export default function characters(game) {
  game.registry('character')
    .register('chola_warrior', {
      model: 'chola_warrior',
      // worn props per socket (shown when the socket isn't overridden by a held item's holster)
      worn: { hip_L: 'sword_sheathed', back: 'shield' },
      // hotbar: index 0 = empty hands; the rest are item ids
      hotbar: [null, 'spear', 'sword', 'mace', 'slingshot', 'axe', 'maul'],
      held: 'spear',
      ammo: { pebble: 30 },
      tuning: {},
    })
    // gaunt albino enemy (assets/characters/cannibal_islander); playable for inspection with ?c=cannibal_islander
    .register('cannibal_islander', islander())
    // the same man behind each mask, with what he likes to carry
    .register('cannibal_smiler', islander({ mask: 'mask_smiler', held: 'jawbone_club' }))
    .register('cannibal_infant', islander({ mask: 'mask_infant', held: 'blowpipe' }))
    .register('cannibal_borrowed', islander({ mask: 'mask_borrowed', held: 'rock' }))
    // the ship's crew (content/crew.js): people to talk to
    .register('ship_master', civilian('ship_master', 1.75, 0.31))
    .register('ship_cook', civilian('ship_cook', 1.60, 0.36))
    .register('oarsman', civilian('oarsman', 1.85, 0.30))
    .register('helmsman', civilian('helmsman', 1.62, 0.27));
}

// someone who doesn't fight: empty hands, a capsule their own size
const civilian = (model, height, radius) => ({ model, hotbar: [null], held: null, tuning: { capsule: { height: height - 0.02, radius } } });

const islander = ({ mask = null, held = 'rock' } = {}) => ({
  model: 'cannibal_islander',
  worn: mask ? { face: mask } : {},
  hotbar: [null, 'rock', 'jawbone_club', 'blowpipe'],
  held,
  // empty-handed: a clawing scratch, then a lunging bite (short reach, so forgiving contact)
  tuning: { attack: { unarmed: { reach: 0.8, arc: 80, damage: 16, knockback: false, combo: ['attack', 'attack2'], tolerance: 0.55, recover: 0.2 } } },
});
