// Hit-stop (presentation only): as a blow lands, the pose of the one who strikes and of the one struck all but stands still for a moment, then plays
// faster until it has caught up. The simulation never waits, so timing, combos and damage are the same with or without it.
//   hit(id, s)       hold this character's pose for s seconds (a longer hold wins)
//   clear(id)        forget it: a new strike starts, and its animation must run with the simulation's clock
//   step(id, dt)     the time this character's animation advances in a frame of dt
export const STOP = { base: 0.035, perDamage: 0.001, head: 0.02, kill: 0.03, max: 0.09, crawl: 0.06, catchUp: 1 };   // s; crawl: speed while held; catchUp: extra speed after it

// how long a blow holds
export const holdFor = ({ amount = 0, zone, dead }, S = STOP) => Math.min(S.max, S.base + amount * S.perDamage + (zone === 'head' ? S.head : 0) + (dead ? S.kill : 0));

export class HitStop {
  constructor() { this.of = new Map(); }
  hit(id, s) { const e = this.of.get(id); if (e) e.hold = Math.max(e.hold, s); else this.of.set(id, { hold: s, debt: 0 }); }
  clear(id) { this.of.delete(id); }
  step(id, dt, S = STOP) {
    const e = this.of.get(id); if (!e) return dt;
    const held = Math.min(e.hold, dt), free = dt - held; e.hold -= held; e.debt += held * (1 - S.crawl);
    const back = Math.min(e.debt, free * S.catchUp); e.debt -= back;
    if (e.hold <= 1e-9 && e.debt <= 1e-9) this.of.delete(id);
    return held * S.crawl + free + back;
  }
}
