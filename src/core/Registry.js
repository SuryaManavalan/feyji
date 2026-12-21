// Named data definitions (characters, items, props, abilities, NPC archetypes). Content modules register
// plain objects; gameplay looks them up by id. Keeps content out of code paths.
export class Registry {
  constructor(kind) { this.kind = kind; this.defs = new Map(); }
  register(id, def) {
    if (this.defs.has(id)) throw new Error(`${this.kind} '${id}' registered twice`);
    this.defs.set(id, { id, ...def });
    return this;
  }
  get(id) {
    const d = this.defs.get(id);
    if (!d) throw new Error(`unknown ${this.kind} '${id}'`);
    return d;
  }
  has(id) { return this.defs.has(id); }
  all() { return [...this.defs.values()]; }
}
