// Held items: hotbar requests (intent.equip) -> equipment.held / grip; emits 'equip' for presentation.
// Grip classes come from item definitions (content/items.js). Room for: inventory, pickups, ammo, consumables.
export class EquipmentSystem {
  phase = 'sim';
  init(game) { this.items = game.registry('item'); }
  update(game) {
    for (const [id, I, eq] of game.world.query('intent', 'equipment')) {
      if (I.equip === undefined) continue;
      const want = I.equip;
      I.equip = undefined;
      if (want === eq.held) continue;
      if (game.world.get(id, 'combat')?.attack) continue;          // finish the swing first
      this.set(game, id, want);
    }
  }
  set(game, id, itemId) {
    const eq = game.world.get(id, 'equipment');
    eq.held = itemId;
    eq.grip = itemId ? this.items.get(itemId).grip ?? null : null;
    game.events.emit('equip', { id, item: itemId });
  }
}
