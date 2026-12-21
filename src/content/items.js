// Item definitions (data). An item is what an entity holds; its `prop` is the model shown in the socket.
//   grip:    grip class: picks clip variants (`walk@polearm`) and attack sets
//   holster: [socket, prop] shown on another socket while this item is held (drawn sword -> empty scabbard)
//   melee:   {reach (m from the capsule edge, fallback), arc (deg), damage, knockback (heavy hits stagger the target),
//            combo (attack clips in order; repeated presses / holding fire chain them), contactAt (where along the
//            weapon it connects, 0 grip .. 1 business end; the length comes from the prop's exported meta),
//            tolerance (m: how close the contact must pass to a target's capsule), recover (s after the hit before
//            a queued follow-up may start: the spam cadence)}
// New weapons, consumables, tools: register here; systems read the fields they understand.
import { loadJSON } from '../platform/assets.js';

export default async function items(game) {
  const R = game.registry('item')
    .register('spear', { prop: 'spear', grip: 'polearm', slot: 'hand_R',
      melee: { reach: 1.9, arc: 40, damage: 25, knockback: false, combo: ['attack'], contactAt: 0.95, tolerance: 0.25, recover: 0.22 } })
    .register('sword', { prop: 'sword', grip: 'one_hand', slot: 'hand_R', holster: ['hip_L', 'scabbard'],
      melee: { reach: 1.2, arc: 100, damage: 30, knockback: false, combo: [{ clip: 'attack', from: 0.17 }, 'attack2'],
        contactAt: 0.7, tolerance: 0.4, recover: 0.14 } })
    .register('mace', { prop: 'mace', grip: 'one_hand', slot: 'hand_R',
      melee: { reach: 1.1, arc: 90, damage: 35, knockback: true, combo: [{ clip: 'attack', from: 0.17 }, 'attack2'],
        contactAt: 0.85, tolerance: 0.35, recover: 0.22 } });
  // weapon lengths from the pipeline's prop meta (business end along socket +Y)
  await Promise.all(R.all().filter((d) => d.prop).map(async (d) => {
    d.length = (await loadJSON(`/models/props/${d.prop}.json`)).length ?? 1;
  }));
}
