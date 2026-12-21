// Stamina regeneration: after `regenDelay` seconds without use, refills from empty in `refill` seconds.
// Consumers (sprint in abilities/stance.js; later melee specials, climbing) drain `value` and reset `regenIn`.
export class StaminaSystem {
  phase = 'sim';
  update(game, h) {
    for (const [, st, m] of game.world.query('stamina', 'mover')) {
      const S = m.tuning.stamina;
      if (st.regenIn > 0) { st.regenIn -= h; continue; }
      st.value = Math.min(1, st.value + h / S.refill);
    }
  }
}
