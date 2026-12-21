// Entity store: entities are integer ids, components are plain data objects keyed by component name.
// Systems query by component names. Kept deliberately small: enough for players, NPCs, projectiles, pickups
// and networked replicas to share one representation.
export class World {
  constructor() {
    this.nextId = 1;
    this.stores = new Map();         // component name -> Map<entity, data>
    this.alive = new Set();
  }
  create() { const id = this.nextId++; this.alive.add(id); return id; }
  destroy(id) {
    for (const s of this.stores.values()) s.delete(id);
    this.alive.delete(id);
  }
  add(id, name, data = {}) {
    if (!this.stores.has(name)) this.stores.set(name, new Map());
    this.stores.get(name).set(id, data);
    return data;
  }
  remove(id, name) { this.stores.get(name)?.delete(id); }
  get(id, name) { return this.stores.get(name)?.get(id); }
  has(id, name) { return this.stores.get(name)?.has(id) ?? false; }
  // iterate entities having every named component: yields [id, c1, c2, ...]
  *query(...names) {
    const [first, ...rest] = names.map((n) => this.stores.get(n) ?? new Map());
    for (const [id, c0] of first) {
      const out = [id, c0];
      let ok = true;
      for (const s of rest) { const c = s.get(id); if (c === undefined) { ok = false; break; } out.push(c); }
      if (ok) yield out;
    }
  }
  first(...names) { for (const r of this.query(...names)) return r; return null; }
}
