// Shows equipment on character models: held item -> hand_R prop, worn props, holsters (a drawn sword leaves
// the empty scabbard on the hip), the grip's animation set and the draw flourish.
export function bindEquipmentView(game) {
  const W = game.world, items = game.registry('item');
  const sync = async (id, { draw = true } = {}) => {
    const model = W.get(id, 'model'), eq = W.get(id, 'equipment'), anim = W.get(id, 'animator');
    if (!model || !eq) return;
    const item = eq.held ? items.get(eq.held) : null;
    anim?.setGrip(eq.grip);
    await model.attach('hand_R', item?.prop ?? null);
    if (draw && item?.holster && anim?.has(`draw@${eq.grip}`)) anim.overlay('draw', { lower: 0, from: 0.35, fadeIn: 0.1, fadeOut: 0.3 });
    for (const [socket, prop] of Object.entries(eq.worn)) {
      if (!model.sockets[socket]) continue;
      const want = item?.holster?.[0] === socket ? item.holster[1] : prop;
      if (model.attached[socket]?.name !== want) await model.attach(socket, want);
    }
    game.events.emit('equip.shown', { id });
  };
  game.events.on('equip', ({ id }) => sync(id));
  return sync;
}
