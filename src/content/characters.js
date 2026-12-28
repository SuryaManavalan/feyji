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
      guard: { prop: 'shield', arc: 150, mul: 0.15, parry: 0.24, cost: 0.16 },       // GuardSystem
      tuning: {},
    })
    // gaunt albino enemy (assets/characters/cannibal_islander); playable for inspection with ?c=cannibal_islander
    .register('cannibal_islander', islander())
    // the same man behind each mask, with what he likes to carry
    .register('cannibal_smiler', islander({ mask: 'mask_smiler', held: 'jawbone_club' }))
    .register('cannibal_infant', islander({ mask: 'mask_infant', held: 'blowpipe' }))
    .register('cannibal_borrowed', islander({ mask: 'mask_borrowed', held: 'rock' }))
    // those who fight (ai/behaviors/fighter.js). A pack: weak one by one, quick, claws only; whatever sweeps is right for them
    .register('cannibal_swarmer', { ...islander({ held: null }), health: 44,
      brain: { kind: 'fighter', ring: 3.2, windup: 0.42, combo: 1, patience: [0.3, 1.6], crowd: 2, open: 0.6 },
      tuning: { run: 4.6, attack: { unarmed: { reach: 0.8, arc: 80, damage: 11, knockback: false, combo: ['attack', 'attack2'], tolerance: 0.5, recover: 0.2 } } } })
    // the big one: can't be knocked down and shrugs off blades. The club and the maul shove it back and break its swing; after it has swung it stands open
    .register('cannibal_brute', { ...islander({ mask: 'mask_borrowed', held: 'stone_club' }), hotbar: [null, 'stone_club'], health: 330, scale: [1.42, 1.2, 1.36],
      brain: { kind: 'fighter', ring: 3.0, windup: 0.95, combo: 1, patience: [0.4, 1.2], crowd: 2, open: 1.7, back: 0.5, sprint: false, rush: 2.2, reach: 1.3 },
      hurtSlow: { mul: 0.9, time: 0.5, recover: 0.3 },
      toughness: { mul: { mace: 1.35, maul: 1.35, axe: 0.9, other: 0.5 }, open: 1.8, heavy: 'push', push: 1.7 },
      tuning: { run: 3.3, capsule: { radius: 0.42, height: 2.0 } } })
    // of the night (ai/behaviors/shade.js): hardly to be hurt in the dark, and won't come into the light; a flame dazzles it
    .register('cannibal_shade', { ...islander({ mask: 'mask_smiler', held: null }), health: 70,
      brain: { kind: 'shade', ring: 3.2, windup: 0.5, combo: 1, patience: [0.4, 1.5], crowd: 2, open: 0.7 }, toughness: { dark: 0.2, open: 1.5 },
      tuning: { run: 4.4, attack: { unarmed: { reach: 0.85, arc: 80, damage: 14, knockback: false, combo: ['attack', 'attack2'], tolerance: 0.5, recover: 0.2 } } } })
    // goes from lamp to lamp and puts them out: strike it while it is busy, and in the light
    .register('cannibal_snuffer', { ...islander({ mask: 'mask_borrowed', held: 'stone_club' }), hotbar: [null, 'stone_club'], health: 1500, scale: [1.36, 1.3, 1.36], title: 'The one who puts out the lamps',
      brain: { kind: 'shade', bold: true, snuff: { time: 3.4, hurt: 170, angry: 9 }, ring: 3.1, windup: 0.85, combo: 1, patience: [0.4, 1.1], crowd: 2, open: 1.6, back: 0.5, sprint: false, rush: 2.2, reach: 1.35, giveUp: 1e9 },
      hurtSlow: { mul: 0.95, time: 0.4, recover: 0.2 }, toughness: { dark: 0.15, mul: { mace: 1, maul: 1, axe: 0.75, other: 0.55 }, open: 1.7, heavy: 'push', push: 1.3, again: 5 },
      tuning: { run: 3.6, capsule: { radius: 0.42, height: 2.15 } } })
    // behind a shield: blades and stones stop at it. The axe chops it up, the maul breaks it, the club knocks it aside; or parry him, or go round
    .register('cannibal_shield', shields({ ...islander({ mask: 'mask_smiler', held: 'jawbone_club' }), hotbar: [null, 'jawbone_club'], health: 130,
      guard: { prop: 'shield', carried: true, size: 1.35, arc: 140, mul: 0, hp: 2, chop: { axe: 1, maul: 2 }, aside: { mace: 1.4 } },
      brain: { kind: 'fighter', ring: 2.7, windup: 0.55, combo: 1, patience: [1.0, 2.2], crowd: 2, open: 0.7, sprint: false, guard: true }, tuning: { run: 3.9, guardMul: 0.75 } }))
    // up on something, or behind others: darts, one line at a time; soft, and helpless close by. The slingshot's own
    .register('cannibal_darter', { ...islander({ mask: 'mask_infant', held: 'dart_pipe' }), hotbar: [null, 'dart_pipe'], health: 34,
      brain: { kind: 'darter' }, perception: { range: 40 }, tuning: { run: 4.4 } })
    // Kadamban. What the islands taught, one after the other: the big one's swing (shove it, or strike after it); then his people come too; then he runs at you
    .register('cannibal_king', { ...islander({ held: 'stone_club' }), model: BUILT.has('king') ? 'islander_king' : 'cannibal_islander', looks: null, worn: {}, hotbar: [null, 'stone_club'], health: 1700, scale: [1.5, 1.32, 1.45], title: 'Kadamban, the cannibal king',
      outfits: [['crown', 'cape', 'gold', 'locks_L', 'locks_R', 'locks_back', 'necklace', 'flap_front', 'flap_back']],
      brain: { kind: 'fighter', ring: 3.2, windup: 0.85, combo: 1, patience: [0.4, 1.1], crowd: 3, open: 1.5, back: 0.5, sprint: false, rush: 2.2, reach: 1.35, giveUp: 1e9,
        phases: [
          { below: 0.68, windup: 0.75, ring: 4.6, patience: [1.4, 2.6], open: 1.4 },
          { below: 0.34, reel: 2.2, windup: 0.62, ring: 6.5, patience: [0.3, 0.8], sprint: true, rush: 2.6, combo: 2, open: 1.5, toughness: { push: 0.9 } },
        ] },
      hurtSlow: { mul: 0.95, time: 0.4, recover: 0.2 },
      toughness: { mul: { mace: 0.8, maul: 0.8, axe: 0.6, other: 0.5 }, open: 2.2, heavy: 'push', push: 1.4, again: 5 },
      tuning: { run: 3.7, capsule: { radius: 0.44, height: 2.2 } } })
    // the ship's crew (content/crew.js): people to talk to
    .register('ship_master', civilian('ship_master', 1.75, 0.31))
    .register('ship_cook', civilian('ship_cook', 1.60, 0.36))
    .register('oarsman', civilian('oarsman', 1.85, 0.30))
    .register('helmsman', civilian('helmsman', 1.62, 0.27));
}

// someone who doesn't fight: empty hands, a capsule their own size
const civilian = (model, height, radius) => ({ model, hotbar: [null], held: null, tuning: { capsule: { height: height - 0.02, radius } } });

// the island peoples (charkit/tribes.py islander_tribe, assets/characters/islander_<tribe>): the same pale, starved people on every
// island, each tribe with its own paint and gear. By island (hunt) id: the tribe's model, and the outfits its spawns take turns
// in (names of the model's optional pieces; one bake, many looks). An island left out keeps cannibal_islander and its masks.
const TRIBES = {
  second: { model: 'islander_ochre', outfits: [['knot', 'plume', 'nosebone', 'collar'], ['locks_L', 'locks_R', 'locks_back', 'nosebone'],
    ['knot', 'collar', 'flap_front', 'flap_back'], ['locks_L', 'locks_R', 'locks_back', 'plume', 'necklace']] },
  night: { model: 'islander_night', outfits: [['mane', 'strips'], ['scalp', 'hide'], ['locks_L', 'locks_R', 'locks_back', 'strips', 'necklace'],
    ['mane', 'flap_front', 'flap_back']] },
  third: { model: 'islander_tide', outfits: [['visor', 'net', 'locks_L', 'locks_R', 'locks_back'], ['coral', 'shells', 'scalp'],
    ['visor', 'coral', 'flap_front', 'flap_back'], ['net', 'shells', 'necklace', 'locks_L', 'locks_R', 'locks_back']] },
  king: { model: 'islander_king', outfits: [['crest', 'sash', 'gold'], ['mask', 'sash', 'locks_L', 'locks_R', 'locks_back'],
    ['crest', 'mask', 'gold', 'flap_front', 'flap_back'], ['mask', 'cape', 'necklace', 'scalp']] },
};
// what a role wears whatever the outfit (add, per island), or the only pieces it may keep (the nearly bare swarmer)
const ROLES = {
  cannibal_brute: { add: { second: ['pelt', 'necklace'], night: ['hide', 'necklace'], third: ['net', 'coral'], king: ['cape', 'gold'] } },
  cannibal_snuffer: { add: { night: ['hide', 'mane', 'necklace'] } },
  cannibal_darter: { add: { second: ['plume'], night: ['mane'], third: ['visor'], king: ['mask'] } },
  cannibal_swarmer: { only: ['locks_L', 'locks_R', 'locks_back', 'scalp', 'mane', 'knot'] },
};
const SHIELDS = { second: 'turtle_shield', night: 'turtle_shield', third: 'turtle_shield', king: 'turtle_shield' };                                   // island -> the shield prop its shield men carry
const BUILT = new Set(['second', 'night', 'third', 'king']);                            // tribes whose model is exported (the rest keep the first tribe's look meanwhile)
const tribeLook = (island, id) => {
  const t = BUILT.has(island) && TRIBES[island], r = ROLES[id] ?? {};
  if (!t) return null;
  const outfits = t.outfits.map((o) => [...(r.only ? o.filter((p) => r.only.includes(p)) : o), ...(r.add?.[island] ?? [])]);
  return { model: t.model, worn: {}, outfits, ...(SHIELDS[island] && id === 'cannibal_shield' && { shield: SHIELDS[island] }) };
};
const shields = (d) => ({ ...d, looks: (island, id) => { const l = tribeLook(island, id); return l?.shield ? { ...l, guard: { ...d.guard, prop: l.shield } } : l; } });

const islander = ({ mask = null, held = 'rock' } = {}) => ({
  model: 'cannibal_islander',
  looks: tribeLook,
  worn: mask ? { face: mask } : {},
  hotbar: [null, 'rock', 'jawbone_club', 'blowpipe'],
  held,
  // empty-handed: a clawing scratch, then a lunging bite (short reach, so forgiving contact)
  tuning: { attack: { unarmed: { reach: 0.8, arc: 80, damage: 16, knockback: false, combo: ['attack', 'attack2'], tolerance: 0.55, recover: 0.2 } } },
});
