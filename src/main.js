// Feyji entry point: compose the game from modules. Each line plugs one subsystem in; nothing here holds logic.
// See ARCHITECTURE.md for the layers, the frame schedule and where new features go.
import * as THREE from 'three';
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
import { spawnNpc } from './gameplay/ai/index.js';
import { PerceptionSystem } from './gameplay/systems/PerceptionSystem.js';
import { NpcBrainSystem } from './gameplay/systems/NpcBrainSystem.js';
import { NpcDebugView } from './debug/NpcDebugView.js';
import { Foliage } from './world/foliage.js';
import { FOLIAGE } from './content/foliage.js';
import { HealthSystem } from './gameplay/systems/HealthSystem.js';
import { HuntSystem, startHunt } from './gameplay/modes/hunt.js';
import { HUNTS } from './content/hunts.js';
import { CombatFeedbackView } from './render/CombatFeedbackView.js';
import { MovementFxView } from './render/MovementFxView.js';
import { ForageSystem } from './gameplay/systems/ForageSystem.js';
import { CombatHud } from './ui/CombatHud.js';
import { EndScreen } from './ui/EndScreen.js';
import { OptionsMenu } from './ui/OptionsMenu.js';
import { Sfx } from './audio/sfx.js';
import items from './content/items.js';
import characters from './content/characters.js';
import island from './world/island.js';

const PARAMS = new URLSearchParams(location.search);
const CHARACTER = PARAMS.get('c') || 'chola_warrior';
// ?mode=hunt (default): the game loop, content/hunts.js; ?mode=sandbox: the clearing with ?npcs=N scared islanders
// round the spawn (default 3, 0 for none); ?debug=ai labels what they think
const MODE = PARAMS.get('mode') || 'hunt';
const NPCS = Number(PARAMS.get('npcs') ?? 3), NPC_ARCHETYPE = PARAMS.get('npc') || 'cannibal_islander';

const game = new Game({ step: 1 / 60 });

// services
const renderer = game.provide('renderer', new Renderer());
const physics = game.provide('physics', new PhysicsWorld({ gravity: -22 }));
game.provide('input', new Input(renderer.canvas));
game.provide('camera', new ThirdPersonCamera(renderer.camera, physics));
game.provide('sfx', new Sfx());
game.provide('views', new CharacterViews(game));

// content
await game.use(items);
await game.use(characters);

// systems, in schedule order within each phase
game.addSystem(new LocalControlSystem());   // input
game.addSystem(new DebugSystem());          // input
game.addSystem(new HealthSystem());         // sim (first: damage -> hp, death; the dead stop acting)
game.addSystem(new HuntSystem());           // sim (the game loop: quarry left, the player's respawn)
game.addSystem(new PerceptionSystem());     // sim (what NPCs see and hear, and whether they're seen)
game.addSystem(new NpcBrainSystem());       // sim (NPC brains write their Intent, like a player's controller)
game.addSystem(new EquipmentSystem());      // sim
game.addSystem(new RangedSystem());         // sim
game.addSystem(new CombatSystem());         // sim
game.addSystem(new ForageSystem());         // sim (a strike on the ground may turn up pebbles)
game.addSystem(new ProjectileSystem());     // sim (after the shooters, before hit reactions)
game.addSystem(new HitReactionSystem());    // sim (reacts to damage events)
game.addSystem(new MovementSystem());       // sim
game.addSystem(new StaminaSystem());        // sim
game.addSystem(new PhysicsSystem());        // physics
game.addSystem(new IntentSystem());         // postSim
game.addSystem(new AnimationSystem());      // animate
game.addSystem(new CombatFeedbackView());   // animate (after the pose: hit bursts, flashes, the dead fall)
game.addSystem(new MovementFxView());      // animate (dust and wind: jumps, slide jumps, landings, slides)
game.addSystem(new ProjectileViewSystem()); // animate
game.addSystem(new RangedViewSystem());     // animate (after the pose: reads the drawing hand)
bindEquipmentView(game);
game.addSystem(new CameraSystem());         // camera
game.addSystem(new RenderSystem());         // render
const hud = game.addSystem(new HudSystem()); // ui
game.addSystem(new CombatHud());            // ui (health bars, hitmarker, damage numbers, the hunt)
game.addSystem(new EndScreen());            // ui (the hunt won: how it went, play again)
game.addSystem(new OptionsMenu());          // ui (Esc: controls, settings, pause, restart)
if (PARAMS.get('debug') === 'ai') game.addSystem(new NpcDebugView());   // ui

// level and local player
const level = island(game);
game.start();
try {
  if (MODE === 'hunt') {
    const H = HUNTS[PARAMS.get('hunt') || 'island'];
    await startHunt(game, H, { character: CHARACTER });
    game.service('camera').yaw = H.start.facing * 180 / Math.PI;
  } else {
    const facing = 0;
    await spawnCharacter(game, CHARACTER, { position: level.spawn, facing, tags: { localPlayer: {} } });
    game.service('camera').yaw = facing * 180 / Math.PI;
  }
} catch (e) {
  hud.error(`failed to load ${CHARACTER}: ${e.message}`);
  console.error(e);
}
// leafy scenery hides (soft cover for perception), once the level's scenery is built
Promise.resolve(level).then(() => { if (game.services.scenery) game.provide('foliage', Foliage.fromScenery(game.service('scenery'), FOLIAGE)); });
// a few enemies in a ring 14-20 m out, standing on whatever is there
if (MODE === 'sandbox' && NPCS > 0 && game.registry('character').has(NPC_ARCHETYPE)) {
  for (let i = 0; i < NPCS; i++) {
    const a = (i / NPCS) * Math.PI * 2 + 0.6, r = 14 + (i % 3) * 3;
    const x = level.spawn.x + Math.sin(a) * r, z = level.spawn.z + Math.cos(a) * r;
    const g = physics.raycastDown(x, level.spawn.y + 40, z, 80);
    spawnNpc(game, NPC_ARCHETYPE, { position: new THREE.Vector3(x, (g?.point.y ?? level.spawn.y) + 0.05, z), facing: a + Math.PI })
      .catch((e) => console.error(`npc ${NPC_ARCHETYPE}:`, e));
  }
}
