// Item definitions (data). An item is what an entity holds; its `prop` is the model shown in the socket.
//   grip:    grip class: picks clip variants (`walk@polearm`) and attack sets
//   holster: [socket, prop] shown on another socket while this item is held (drawn sword -> empty scabbard)
// New weapons, consumables, tools: register here; systems read the fields they understand.
export default function items(game) {
  game.registry('item')
    .register('spear', { prop: 'spear', grip: 'polearm', slot: 'hand_R' })
    .register('sword', { prop: 'sword', grip: 'one_hand', slot: 'hand_R', holster: ['hip_L', 'scabbard'] })
    .register('mace', { prop: 'mace', grip: 'one_hand', slot: 'hand_R' });
}
