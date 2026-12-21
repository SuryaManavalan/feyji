// Item definitions (data). An item is what an entity holds; its `prop` is the model shown in the socket.
//   grip:    grip class: picks clip variants (`walk@polearm`) and attack sets
//   holster: [socket, prop] shown on another socket while this item is held (drawn sword -> empty scabbard)
//   melee:   {reach (m from the capsule edge), arc (deg), damage, knockback (heavy hits stagger the target)}
// New weapons, consumables, tools: register here; systems read the fields they understand.
export default function items(game) {
  game.registry('item')
    .register('spear', { prop: 'spear', grip: 'polearm', slot: 'hand_R', melee: { reach: 1.9, arc: 40, damage: 25, knockback: false } })
    .register('sword', { prop: 'sword', grip: 'one_hand', slot: 'hand_R', holster: ['hip_L', 'scabbard'],
      melee: { reach: 1.2, arc: 100, damage: 30, knockback: false } })
    .register('mace', { prop: 'mace', grip: 'one_hand', slot: 'hand_R', melee: { reach: 1.1, arc: 90, damage: 35, knockback: true } });
}
