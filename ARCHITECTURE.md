# Feyji architecture

A browser game (Three.js + Vite) with a headless Blender asset pipeline. This file is the map: what lives
where, how a frame runs, and where new things go. Pipeline details: `tools/README.md`.

## Principles

1. **Simulation is separate from presentation.** Gameplay state (positions, velocities, stances, attacks, items)
   is advanced at a fixed 60 Hz by systems that never touch meshes, animators or the DOM. Rendering, animation,
   camera and UI read that state each frame (interpolated) and react to events. This is what lets the same
   simulation run NPCs, remote players and, later, a server or a client-prediction rollback.
2. **Everything is an entity with components.** The local player, an NPC and a co-op partner are the same kind
   of entity built by the same factory (`gameplay/spawn.js`); they differ only in tags and in who writes their
   `intent`.
3. **Intent is the only input to the simulation.** Keyboard/gamepad (`input/LocalControlSystem.js`), an NPC brain
   or a network peer write an `Intent` (move vector, aim, held/pressed actions, equip request). Nothing in
   `gameplay/` reads devices.
4. **Systems talk through events.** Simulation emits facts on `game.events` (`jump.start`, `land`,
   `attack.hit`, `equip`...). Presentation, audio, VFX, UI and replication subscribe. Emitters never know
   who listens.
5. **Content is data.** Characters, items (and later NPC archetypes, abilities, loot) are registered
   definitions in `content/`; code looks them up by id. Tuning tables are plain objects with sources noted.
6. **Small modules, one job each.** No file should grow into a hub. When one starts collecting unrelated
   concerns, split it along the lines below.

## Layout (`src/`)

| folder | job | may import |
|---|---|---|
| `core/` | `Game` (services, registries, system schedule), `Loop` (fixed step + interpolation), `World` (entity/component store), `EventBus`, `Registry` | nothing game-specific |
| `platform/` | browser/IO glue: cached asset loading (`assets.js`) | core |
| `physics/` | `PhysicsWorld`, `CharacterController` (kinematic capsule), `Body` (dynamic spheres), `RigidBody` + `RigidSolver` (boxes with mass and rotation: rubble, felled trees), `colliders/`, `PhysicsSystem` (steps the world, forwards controller events) | three |
| `input/` | devices -> actions (`Input`, `bindings.js` data), `LocalControlSystem` (actions -> local Intent) | core |
| `gameplay/` | the rules: `components.js` (component shapes), `tuning.js`, `systems/` (Movement, Combat, Dread, Destruction, Drag, Build, Equipment, Intent cleanup), `abilities/` (stance, slide, mantle, jump: one module each), `spawn.js` | core, physics, animation/MotionData |
| `animation/` | `MotionData` (clip facts from the pipeline: durations, events, root motion, gait sets; used by simulation too), `LayeredMixer`, `Animator` (blend policy), `locomotion.js` (directional blend math), `procedural.js` (hip warp, chest lock, aim offsets), `AnimationSystem` (state + events -> Animator) | three, core |
| `render/` | `Renderer` + `RenderSystem`, `look.js` (toon / pixel / outline style), `CharacterModel`, `CharacterViews` (the `views` service: model + animator for a spawned entity), `props.js`, `envkit.js` (environment kits: toon + outline parts, wind-swayed leaves), `EquipmentView` (held/worn/holster props) | three, platform, animation |
| `camera/` | `ThirdPersonCamera`, `profiles.js` (data), `CameraSystem` | three |
| `ui/` | HUD (reads state only) | core |
| `world/` | levels: `island.js` (light, terrain, composition) with its parts in `island/`; `Scenery` places environment-kit models (instanced meshes + colliders) | three, physics |
| `content/` | registered definitions (`characters.js`, `items.js`) | nothing |
| `debug/` | dev toggles and console/test handles (`window.__game`, `window.__local()`) | anything |
| `main.js` | composition only: provide services, register content, add systems, load a level, spawn | everything |

`gameplay/` must stay importable without a renderer: it may use `animation/MotionData.js` (plain data) but not the
Animator, mixer or anything in `render/`.

## A frame

`core/Loop.js` runs, per rendered frame:

1. **pre** (`input`): devices sampled, camera look applied, Intents written. Pressed actions accumulate until a
   fixed step has seen them.
2. **fixed**, 0..n times at exactly 1/60 s:
   - `sim`: Equipment -> Combat (hit detection -> `damage`) -> HitReaction (event-driven) -> Movement
     (abilities run inside it in `abilities/index.js` order, then facing / turn in place)
   - `physics`: root motion fed to controllers, world stepped, controller events -> game events
   - `postSim`: Intent one-shots cleared
3. **frame** with interpolation `alpha`: `animate` (models placed at interpolated bodies, Animators driven),
   `camera`, `render`, `ui`.

Systems are objects `{ phase, init?(game), update?(game, dt, alpha?) }` registered with `game.addSystem`
(event-driven systems subscribe in `init` and may omit `update`).
Order within a phase is registration order (see `main.js`).

## Entities and components

Components are plain objects in `game.world` (`World.add(id, name, data)`; query with
`world.query('intent', 'mover', 'body')`). Current set (shapes in `gameplay/components.js`):

| component | owner (writes) | notes |
|---|---|---|
| `intent` | controllers (local input, later AI / net) | consumed by sim systems |
| `mover` | MovementSystem + abilities | stance, facing, slide / mantle / turn-in-place / stagger state, requested root motion |
| `body` | PhysicsWorld | `CharacterController`: position, velocity, grounded |
| `combat` | CombatSystem | current attack timeline (timing from MotionData); melee reach/arc/damage from item defs |
| `equipment` | EquipmentSystem | held item, grip class, hotbar, worn props |
| `motion` | spawn (read-only) | `MotionData` for the character's clips |
| `model`, `animator` | spawn / presentation | absent on a headless sim |
| `localPlayer` (tag) | spawn | camera follows it, local input drives it |

## Where new features go

- **New movement mechanic** (swim, glide, ledge hang, dodge): add its sequences to `tests/movement-combos.mjs`
  (`npm run test:movement`, headless); then a module in `gameplay/abilities/` exporting
  `{name, update(ctx)}`, added to `ABILITIES`; emit events for its animation and subscribe to them in
  `AnimationSystem`. Its tuning goes in `gameplay/tuning.js`.
- **Root motion from clips**: the pipeline exports clip travel (`root_motion`) and turning (`root_yaw`) as tracks
  in `meta.root_motion`; simulation code moves / turns the body along them (`sampleRoot`), and the clip plays in
  place. Used by attacks, mantles, vaults, turn in place and knockback.
- **New combat mechanics** (combos, specials, hitboxes, damage, health): `damage` events already flow
  (CombatSystem -> HitReactionSystem -> `hit.react`); extend `CombatSystem` or split into
  `systems/` siblings (`HitDetectionSystem`, `DamageSystem`, `HealthSystem`) with new components
  (`health`, `hurtbox`, `faction`). Attack timing stays driven by `MotionData` events.
- **Items / inventory / pickups / loot**: definitions in `content/items.js` (grow into `content/items/` when
  large), state in `equipment` (or a new `inventory` component), rules in `systems/`, visuals in
  `render/EquipmentView.js`.
- **New characters**: pipeline spec in `assets/characters/<name>/spec.py` -> `npm run char`; register an
  archetype in `content/characters.js`.
- **NPCs**: a `brain` component and an `ai/` folder with a system in the `input` phase (or `sim` for
  deterministic AI) that writes `intent` for entities tagged `npc`. Spawn with `spawnCharacter(game, archetype,
  { tags: { npc: {...} } })`. Navigation queries go through `game.service('physics').raycast` or a future
  `nav` service.
- **Online co-op**: a `net/` folder providing a `net` service and systems. Clients send their Intent per fixed tick;
  the host simulates and replicates component snapshots for entities tagged `replicated`; remote players are
  entities tagged `remote` whose Intent is written from the network. Events marked for replication are
  forwarded. Prediction / reconciliation re-runs the `sim`/`physics` phases from a corrected snapshot, which
  works because simulation is fixed-step and free of presentation state. Keep new sim state in components (not
  in system instances or closures) so it can be snapshotted.
- **More robust physics**: `PhysicsWorld` is the seam. Its surface (`add`, `remove`, `step`, `raycast`,
  `raycastDown`, `resolveSphere`, `gravity`) is what the rest of the game uses; a heavier engine (e.g. Rapier
  via WASM) can sit behind it, with `CharacterController` keeping its public fields (`position`, `velocity`,
  `wishVelocity`, `grounded`, `groundNormal`, `events`, `jump`, `canJump`, `kinematic`, `traction`).
- **New level**: a module in `world/` like `island.js`: place kit models through `Scenery` (`place('ruins/arch', x, z,
  { yaw, scale, y })`, or `at(x, z, yaw)` for a local frame), add terrain and lights, return spawn points; register level-specific systems through `game.addSystem`.
  Kits or models that aren't built yet are skipped with a console warning, so the level stays playable meanwhile.
- **Audio / VFX**: new `audio/` or `vfx/` folders with systems in the `animate` or `render` phase that subscribe to
  game events and animation clip events. Never call them from gameplay.
- **Menus / settings / rebinding**: `ui/` for screens; bindings and sensitivities are data in `input/bindings.js`,
  camera numbers in `camera/profiles.js`.

## Asset pipeline (`tools/`)

Headless Blender, spec-driven: `assets/characters/<name>/spec.py` and `assets/props/<name>/spec.py` describe
everything; `assets/environment/<kit>/spec.py` does the same for scenery (`tools/blender/build_env.py`);
`tools/charkit` builds SDF meshes; `tools/blender/build_character.py` is a thin CLI over
`tools/blender/stages/` (low, bake, pixel, rig, export, review); animation lives in `tools/blender/lib/anim/`
(procedural cycles, pre-made clip retargeting, holds, dangles, bake). Output: `public/models/`.
