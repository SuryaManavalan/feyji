// Feyji entry point: compose the game from modules. Each line plugs one subsystem in; nothing here holds logic.
// See ARCHITECTURE.md for the layers, the frame schedule and where new features go.
import { Game } from './core/Game.js';
import { Renderer, RenderSystem } from './render/Renderer.js';
import { PhysicsWorld } from './physics/index.js';
import { PhysicsSystem } from './physics/PhysicsSystem.js';
import { Input } from './input/Input.js';
import { LocalControlSystem } from './input/LocalControlSystem.js';
import { ThirdPersonCamera } from './camera/ThirdPersonCamera.js';
import { CameraSystem } from './camera/CameraSystem.js';
import { MovementSystem } from './gameplay/systems/MovementSystem.js';
import { CombatSystem } from './gameplay/systems/CombatSystem.js';
import { RangedSystem } from './gameplay/systems/RangedSystem.js';
import { ProjectileSystem } from './gameplay/systems/ProjectileSystem.js';
import { ProjectileViewSystem } from './render/ProjectileView.js';
import { RangedViewSystem } from './render/RangedView.js';
import { EquipmentSystem } from './gameplay/systems/EquipmentSystem.js';
import { IntentSystem } from './gameplay/systems/IntentSystem.js';
import { HitReactionSystem } from './gameplay/systems/HitReactionSystem.js';
import { StaminaSystem } from './gameplay/systems/StaminaSystem.js';
import { AnimationSystem } from './animation/AnimationSystem.js';
import { bindEquipmentView } from './render/EquipmentView.js';
import { CharacterViews } from './render/CharacterViews.js';
import { HudSystem } from './ui/Hud.js';
import { DebugSystem } from './debug/DebugSystem.js';
import { spawnCharacter } from './gameplay/spawn.js';
import items from './content/items.js';
import characters from './content/characters.js';
import island from './world/island.js';

const CHARACTER = new URLSearchParams(location.search).get('c') || 'chola_warrior';

const game = new Game({ step: 1 / 60 });

// services
const renderer = game.provide('renderer', new Renderer());
const physics = game.provide('physics', new PhysicsWorld({ gravity: -22 }));
game.provide('input', new Input(renderer.canvas));
game.provide('camera', new ThirdPersonCamera(renderer.camera, physics));
game.provide('views', new CharacterViews(game));

// content
await game.use(items);
await game.use(characters);

// systems, in schedule order within each phase
game.addSystem(new LocalControlSystem());   // input
game.addSystem(new DebugSystem());          // input
game.addSystem(new EquipmentSystem());      // sim
game.addSystem(new RangedSystem());         // sim
game.addSystem(new CombatSystem());         // sim
game.addSystem(new ProjectileSystem());     // sim (after the shooters, before hit reactions)
game.addSystem(new HitReactionSystem());    // sim (reacts to damage events)
game.addSystem(new MovementSystem());       // sim
game.addSystem(new StaminaSystem());        // sim
game.addSystem(new PhysicsSystem());        // physics
game.addSystem(new IntentSystem());         // postSim
game.addSystem(new AnimationSystem());      // animate
game.addSystem(new ProjectileViewSystem()); // animate
game.addSystem(new RangedViewSystem());     // animate (after the pose: reads the drawing hand)
bindEquipmentView(game);
game.addSystem(new CameraSystem());         // camera
game.addSystem(new RenderSystem());         // render
const hud = game.addSystem(new HudSystem()); // ui

// level and local player
const level = island(game);
game.start();
try {
  const facing = 0;
  await spawnCharacter(game, CHARACTER, { position: level.spawn, facing, tags: { localPlayer: {} } });
  game.service('camera').yaw = facing * 180 / Math.PI;
} catch (e) {
  hud.error(`failed to load ${CHARACTER}: ${e.message}`);
  console.error(e);
}
