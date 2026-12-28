// Coins and collectibles (content/collectibles.js). Services:
//   'purse'    {coins, owned, worn, found, count(kind), earn(n), buy(id), wear(id)}: buy / wear return whether it worked. Kept by `store`
//              {read(), write(purse)} (platform/purse.js), written at every change
//   'pickups'  {things: Map(id -> {id, kind, item, p, n, age, home, from})}: what lies about
// Coins are dropped by the dead and by what is broken (rubble and people drop nothing twice), and come to the player from close by.
// Events: pickup {id, kind, item, n, by, point}, purse.change {purse}.
import * as THREE from 'three';
import { COLLECTIBLES, KINDS, COINS } from '../../content/collectibles.js';
import * as purse from '../../platform/purse.js';

const HOVER = 0.45, PULL = 9;                                       // m above the ground; m/s

export class PickupSystem {
  phase = 'sim';
  constructor({ table = COLLECTIBLES, store = { read: purse.read, write: purse.write, fed: purse.fed }, random = Math.random } = {}) { Object.assign(this, { table, store, random, n: 0, opened: null, spent: new WeakSet() }); }
  init(game) {
    this.P = this.store.read();
    const change = (P) => { if (!P) return false; this.P = P; this.store.write(P); game.events.emit('purse.change', { purse: P }); return true; }, me = this;
    this.change = change;
    game.provide('purse', {
      get coins() { return me.P.coins; }, get owned() { return me.P.owned; }, get worn() { return me.P.worn; }, get found() { return me.P.found; },
      count: (kind) => purse.count(this.P, kind), can: (id) => purse.buyable(this.P, id),
      keep: (id) => change(purse.find(this.P, id)),                    // something else finished for good (SideSystem)
      earn: (n) => change(purse.earn(this.P, n)), buy: (id) => change(purse.buy(this.P, id)), wear: (id) => change(purse.wear(this.P, id)),
    });
    this.S = game.provide('pickups', { things: new Map() });
    game.events.on('death', ({ id }) => { const b = game.world.get(id, 'body'); if (b && game.world.has(id, 'quarry')) this.drop(b.position, this.pick(COINS.dead)); });
    game.events.on('scenery.burst', ({ thing, point }) => {
      const R = thing && !thing.gen && !this.spent.has(thing) && COINS.breaks.find(([m]) => m.test(thing.id)); if (!R) return;
      this.spent.add(thing); if (this.random() < R[1]) this.drop(point, this.pick(R[2]));
    });
    // the whole purse is written again after main.js has recorded the win
    game.events.on('hunt.won', () => queueMicrotask(() => change(purse.earn(this.P, COINS.finish))));
  }
  pick([a, b]) { return a + Math.floor(this.random() * (b - a + 1)); }
  drop(p, n) {
    for (let i = 0; i < n; i++) {
      const a = (i + this.random() * 0.7) / n * Math.PI * 2, r = COINS.spread * (0.4 + 0.6 * this.random()), id = `drop${this.n++}`;
      this.S.things.set(id, { id, kind: 'coin', item: null, n: 1, age: 0, from: p.clone(), p: new THREE.Vector3(p.x + Math.cos(a) * r, p.y, p.z + Math.sin(a) * r), home: null });
    }
  }
  // the island's own things, once it stands; what was found before is not there again
  open(game) {
    const id = game.services.hunt?.spec.id ?? 'island', S = game.services.scenery; if (!S || !game.services.hunt) return false;
    for (const c of this.table[id] ?? []) {
      if (KINDS[c.kind].untilFed ? this.store.fed?.(id) : this.P.found.includes(c.id)) continue;
      const [x, z] = c.at, y = S.ground(x, z) + (c.y ?? 0);
      this.S.things.set(c.id, { id: c.id, kind: c.kind, item: c, n: c.n ?? 1, age: 9, from: null, p: new THREE.Vector3(x, y, z), home: new THREE.Vector3(x, y, z) });
    }
    return true;
  }
  update(game, h) {
    if (!this.opened && !(this.opened = this.open(game))) return;
    const M = game.world.first('localPlayer', 'body'); if (!M) return;
    const [me, , body] = M, still = game.world.get(me, 'health')?.dead || game.services.cutscene?.active;
    for (const t of this.S.things.values()) {
      t.age += h; if (still || t.age < COINS.ready) continue;
      const K = KINDS[t.kind], dx = body.position.x - t.p.x, dz = body.position.z - t.p.z, dy = body.position.y - t.p.y, d = Math.hypot(dx, dz);
      if (Math.abs(dy) > 1.8) continue;
      if (d <= K.reach) { this.take(game, t, me); continue; }
      if (K.pull && d < K.pull) { const s = Math.min(d, PULL * h * (1.2 - d / K.pull)); t.p.x += dx / d * s; t.p.z += dz / d * s; t.p.y += dy * Math.min(1, h * 6); }
    }
  }
  take(game, t, by) {
    this.S.things.delete(t.id);
    let P = this.P; if (t.item && !KINDS[t.kind].untilFed) P = purse.find(P, t.id);
    if (t.kind === 'coin') P = purse.earn(P, t.n); else if (COINS[t.kind]) P = purse.earn(P, COINS[t.kind]);
    this.change(P);
    game.events.emit('pickup', { id: t.id, kind: t.kind, item: t.item, n: t.n, by, point: t.p.clone().setY(t.p.y + HOVER) });
  }
}
