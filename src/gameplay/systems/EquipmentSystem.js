// Held items: hotbar requests (intent.equip) -> equipment.held / grip; emits 'equip' for presentation.
// Grip classes come from item definitions (content/items.js). Room for: inventory, pickups, ammo, consumables.
// Quick draw: holding aim with a weapon that isn't ranged takes out the first ranged item on the hotbar (the
// slingshot) for as long as aim is held, then puts back what was held (equipment.quick = {from}). Choosing an
// item by hand meanwhile keeps that choice instead.
export class EquipmentSystem {
  phase = 'sim';
  init(game) { this.items = game.registry('item'); }
  ranged(item) { return !!(item && this.items.has(item) && this.items.get(item).ranged); }
  quick(I, eq) {
    const aim = I.held?.has('aim');
    if (eq.quick && I.equip !== undefined) { eq.quick = null; return; }          // a choice by hand wins
    if (aim && !eq.quick && !this.ranged(eq.held)) {
      const item = (eq.hotbar ?? []).find((x) => this.ranged(x));
      if (item) { eq.quick = { from: eq.held }; I.equip = item; }
    } else if (!aim && eq.quick) {
      if (this.ranged(eq.held)) I.equip = eq.quick.from;
      eq.quick = null;
    }
  }
  update(game) {
    for (const [id, I, eq] of game.world.query('intent', 'equipment')) {
      this.quick(I, eq);
      if (I.equip === undefined) continue;
      const want = I.equip;
      I.equip = undefined;
      if (want === eq.held) continue;
      const cb = game.world.get(id, 'combat');
      if (cb?.attack) {                                              // swapping cancels the swing (and its combo)
        cb.attack = null; cb.strikeAim = null; cb.combo = 0; cb.comboUntil = 0;
        game.events.emit('attack.cancel', { id });
      }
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
