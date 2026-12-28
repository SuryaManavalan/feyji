// Item definitions (data). An item is what an entity holds; its `prop` is the model shown in the socket.
//   grip:    grip class: picks clip variants (`walk@polearm`) and attack sets
//   holster: [socket, prop] shown on another socket while this item is held (drawn sword -> empty scabbard)
//   melee:   {reach (m from the capsule edge, fallback), arc (deg), damage, knockback (heavy hits stagger the target),
//            combo (attack clips in order; repeated presses / holding fire chain them), contactAt (where along the
//            weapon it connects, 0 grip .. 1 business end; the length comes from the prop's exported meta),
//            tolerance (m: how close the contact must pass to a target's capsule), recover (s after the hit before
//            a queued follow-up may start: the spam cadence)}
//   melee.sweep {arc (deg), reach (m), mul}: once it lands, everybody else in front takes mul x the damage
//   impact:  what a blow does to the world (content/materials.js): {mass (kg) and speed (m/s) of the business end, and how
//            well it works as an edge / a point / a hammer (cut, pierce, blunt: 0..1)}; for `ranged`, mass is the shot's
// New weapons, consumables, tools: register here; systems read the fields they understand.
import { loadJSON } from '../platform/assets.js';

export default async function items(game) {
  const R = game.registry('item')
    .register('spear', { prop: 'spear', grip: 'polearm', slot: 'hand_R',
      melee: { reach: 1.9, arc: 40, damage: 25, knockback: false, combo: ['attack'], contactAt: 0.95, tolerance: 0.25, recover: 0.22 },
      impact: { mass: 1.6, speed: 10, pierce: 1, cut: 0.2 } })
    .register('sword', { prop: 'sword', grip: 'one_hand', slot: 'hand_R', holster: ['hip_L', 'scabbard'],
      melee: { reach: 1.2, arc: 100, damage: 30, knockback: false, combo: [{ clip: 'attack', from: 0.17 }, 'attack2'],
        contactAt: 0.7, tolerance: 0.4, recover: 0.14, sweep: { arc: 150, reach: 1.5, mul: 0.8 } },
      impact: { mass: 1.1, speed: 15, cut: 0.55, pierce: 0.4 } })
    // the big cannibals' own: a stone on a pole, slow, and it throws you
    .register('stone_club', { prop: 'maul', grip: 'one_hand', slot: 'hand_R',
      melee: { reach: 1.2, arc: 80, damage: 30, knockback: true, combo: [{ clip: 'attack', from: 0.17 }], contactAt: 0.9, tolerance: 0.5, recover: 0.6 },
      impact: { mass: 5, speed: 9, blunt: 1 } })
    // the darters' blowpipe: held to the mouth while it is drawn (render/RangedView.js, `mouth`)
    .register('dart_pipe', { prop: 'blowpipe', grip: 'one_hand', slot: 'hand_R',
      ranged: { ammo: 'dart', endless: true, flinch: true, drawTime: 0.5, minDraw: 0.3, speed: [24, 24], damage: [13, 13], gravity: -2.5, radius: 0.03, cooldown: 0.3, moveMul: 0.4,
        muzzle: [0, 1.5, 1.0], slow: { mul: 0.6, time: 2, recover: 0.8 }, mouth: { bone: 'Head', off: [0, 0.03, 0.11], left: 0.34, right: 0.12 } },
      impact: { mass: 0.01, pierce: 1 } })
    .register('mace', { prop: 'mace', grip: 'one_hand', slot: 'hand_R',
      melee: { reach: 1.1, arc: 90, damage: 35, knockback: true, combo: [{ clip: 'attack', from: 0.17 }, 'attack2'],
        contactAt: 0.85, tolerance: 0.35, recover: 0.22 },
      impact: { mass: 1.9, speed: 13, blunt: 1 } })
    // hand stone (cannibal islanders): a short, heavy bash; also found lying around and thrown (not implemented yet)
    .register('rock', { prop: 'rock', grip: 'one_hand', slot: 'hand_R',
      melee: { reach: 0.85, arc: 80, damage: 28, knockback: true, combo: [{ clip: 'attack', from: 0.17 }, 'attack2'],
        contactAt: 0.9, tolerance: 0.3, recover: 0.2 },
      impact: { mass: 1.1, speed: 10, blunt: 1 } })
    // islander weapons: half a jaw tied to a branch (long, tearing), and a blowpipe, for now only good for jabbing
    // (its darts need a blowing clip and an entry for the ranged system; the prop's meta has `mouth` and `muzzle`)
    .register('jawbone_club', { prop: 'jawbone_club', grip: 'one_hand', slot: 'hand_R',
      melee: { reach: 1.1, arc: 90, damage: 32, knockback: false, combo: [{ clip: 'attack', from: 0.17 }, 'attack2'],
        contactAt: 0.75, tolerance: 0.35, recover: 0.2 },
      impact: { mass: 0.9, speed: 12, cut: 0.4, blunt: 0.6 } })
    .register('blowpipe', { prop: 'blowpipe', grip: 'one_hand', slot: 'hand_R',
      melee: { reach: 1.2, arc: 60, damage: 10, knockback: false, combo: [{ clip: 'attack', from: 0.17 }], contactAt: 0.7, tolerance: 0.3, recover: 0.3 },
      impact: { mass: 0.4, speed: 8, blunt: 0.5 } })
    // slingshot: hold fire to pull back, release to shoot; pebbles drop (gravity), more draw = faster and harder.
    // The fork goes in the left hand (hand_L socket) and the right hand draws, with the bow clips (ranged_*); the
    // pouch follows the drawing hand (render/RangedView.js). muzzle: the fork, in the drawn pose
    .register('slingshot', { prop: 'slingshot', grip: 'slingshot', slot: 'hand_L',
      fingers: { clip: 'ranged_aim', t: 0, bones: ['LeftHandFingers', 'LeftHandThumb'] },    // the bow grip's closed fist
      ranged: { ammo: 'pebble', drawTime: 0.7, minDraw: 0.12, speed: [16, 44], damage: [8, 32], gravity: -9.8, radius: 0.035, lob: { zero: 12 },
        cooldown: 0.25, moveMul: 0.6, muzzle: [0.31, 1.52, 0.65], knockback: false,
        sight: { from: 'Head', eye: [-0.07, 1.42, 0.17], reach: 0.75 } },
      impact: { mass: 0.02, blunt: 1 } })
    // tools: what trees and masonry need (materials.js). One-handed, swung with the mace's strikes; slow and heavy
    .register('axe', { prop: 'axe', grip: 'one_hand', slot: 'hand_R',
      melee: { reach: 1.1, arc: 80, damage: 38, knockback: false, combo: [{ clip: 'attack', from: 0.17 }, 'attack2'],
        contactAt: 0.88, tolerance: 0.35, recover: 0.26, sweep: { arc: 110, reach: 1.3, mul: 0.6 } },
      impact: { mass: 2.0, speed: 13.5, cut: 1, blunt: 0.35 } })
    .register('maul', { prop: 'maul', grip: 'one_hand', slot: 'hand_R',
      melee: { reach: 1.15, arc: 80, damage: 45, knockback: true, combo: [{ clip: 'attack', from: 0.17 }, 'attack2'],
        contactAt: 0.9, tolerance: 0.35, recover: 0.42 },
      impact: { mass: 5.5, speed: 11, blunt: 1 } });
  // weapon lengths from the pipeline's prop meta (business end along socket +Y)
  // (a prop not built yet keeps length 1: its stand-in is shown)
  await Promise.all(R.all().filter((d) => d.prop).map(async (d) => {
    try { d.length = (await loadJSON(`/models/props/${d.prop}.json`)).length ?? 1; } catch { d.length = 1; }
  }));
}
