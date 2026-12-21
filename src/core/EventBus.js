// Synchronous publish/subscribe. Simulation code emits facts ('land', 'attack.hit'); presentation code
// (animation, audio, VFX, UI) and future network replication subscribe. Nothing in the simulation depends on
// who is listening.
export class EventBus {
  constructor() { this.handlers = new Map(); }
  on(type, fn) {
    if (!this.handlers.has(type)) this.handlers.set(type, new Set());
    this.handlers.get(type).add(fn);
    return () => this.off(type, fn);
  }
  off(type, fn) { this.handlers.get(type)?.delete(fn); }
  emit(type, payload) {
    for (const fn of this.handlers.get(type) ?? []) fn(payload);
    for (const fn of this.handlers.get('*') ?? []) fn(type, payload);
  }
}
