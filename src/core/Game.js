// The game shell. Owns the entity World, the EventBus, named services (renderer, physics, input, assets...),
// content registries, and the system schedule. Everything else is a module that plugs in through `use()`.
//
// Schedule (see ARCHITECTURE.md):
//   frame:  'input'   sample devices, write Intents (local player; NPC brains; network inputs)
//   fixed:  'sim'     movement, abilities, combat - pure state, emits events, no rendering
//           'physics' integrate bodies / controllers
//           'postSim' reactions that need settled physics (triggers, damage, pickups)
//   frame:  'animate' drive models from state (interpolated), 'camera', 'render', 'ui'
import { EventBus } from './EventBus.js';
import { World } from './World.js';
import { Registry } from './Registry.js';
import { Loop } from './Loop.js';

export const FIXED_PHASES = ['sim', 'physics', 'postSim'];
export const PRE_PHASES = ['input'];
export const FRAME_PHASES = ['animate', 'camera', 'render', 'ui'];

export class Game {
  constructor({ step = 1 / 60 } = {}) {
    this.world = new World();
    this.events = new EventBus();
    this.services = {};
    this.registries = {};
    this.systems = Object.fromEntries([...PRE_PHASES, ...FIXED_PHASES, ...FRAME_PHASES].map((p) => [p, []]));
    this.loop = new Loop({ step });
    this.time = 0;
  }
  // services: shared singletons (renderer, physics, input, assets, camera, net...)
  provide(name, service) { this.services[name] = service; return service; }
  service(name) {
    const s = this.services[name];
    if (!s) throw new Error(`service '${name}' not provided`);
    return s;
  }
  registry(kind) { return (this.registries[kind] ??= new Registry(kind)); }
  // system: { phase, init?(game), update?(game, dt, alpha?) } - order within a phase is registration order;
  // event-driven systems (react in init-registered handlers) may omit update
  addSystem(system) {
    if (!this.systems[system.phase]) throw new Error(`unknown phase '${system.phase}'`);
    this.systems[system.phase].push(system);
    system.init?.(this);
    return system;
  }
  // first registered system of a class (by constructor name), for the rare direct call (spawn -> equipment)
  systemOf(name) {
    for (const list of Object.values(this.systems)) for (const s of list) if (s.constructor.name === name) return s;
    throw new Error(`no system ${name}`);
  }
  // module: a function (game) => void|Promise that registers services, systems, content
  async use(module) { await module(this); return this; }

  pre(dt) { for (const p of PRE_PHASES) for (const s of this.systems[p]) s.update?.(this, dt); }
  fixed(h) {
    for (const p of FIXED_PHASES) for (const s of this.systems[p]) s.update?.(this, h);
    this.time += h;
  }
  frame(dt, alpha) {
    for (const p of FRAME_PHASES) for (const s of this.systems[p]) s.update?.(this, dt, alpha);
  }
  start() {
    this.loop.start((dt) => this.pre(dt), (h) => this.fixed(h), (dt, a) => this.frame(dt, a));
  }
}
