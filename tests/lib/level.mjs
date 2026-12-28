// A whole island headless: its real colliders, the player and the systems that matter for getting about (tests/islands.mjs).
import * as THREE from 'three';
import fs from 'node:fs';
import { Game } from '../../src/core/Game.js';
import { PhysicsWorld, HeightfieldCollider, BoxCollider } from '../../src/physics/index.js';
import { PhysicsSystem } from '../../src/physics/PhysicsSystem.js';
import { MovementSystem } from '../../src/gameplay/systems/MovementSystem.js';
import { CombatSystem } from '../../src/gameplay/systems/CombatSystem.js';
import { EquipmentSystem } from '../../src/gameplay/systems/EquipmentSystem.js';
import { IntentSystem } from '../../src/gameplay/systems/IntentSystem.js';
import { HealthSystem } from '../../src/gameplay/systems/HealthSystem.js';
import { HitReactionSystem } from '../../src/gameplay/systems/HitReactionSystem.js';
import { StaminaSystem } from '../../src/gameplay/systems/StaminaSystem.js';
import { DragSystem } from '../../src/gameplay/systems/DragSystem.js';
import { BuildSystem } from '../../src/gameplay/systems/BuildSystem.js';
import { DestructionSystem } from '../../src/gameplay/systems/DestructionSystem.js';
import { DialogueSystem } from '../../src/gameplay/systems/DialogueSystem.js';
import { CutsceneSystem } from '../../src/gameplay/systems/CutsceneSystem.js';
import { QuestSystem, CaptiveSystem } from '../../src/gameplay/systems/QuestSystem.js';
import { CompanionSystem } from '../../src/gameplay/systems/CompanionSystem.js';
import { GuideSystem } from '../../src/gameplay/systems/GuideSystem.js';
import { SideSystem } from '../../src/gameplay/systems/SideSystem.js';
import { FireSystem } from '../../src/gameplay/systems/FireSystem.js';
import { GuardSystem } from '../../src/gameplay/systems/GuardSystem.js';
import { PerceptionSystem } from '../../src/gameplay/systems/PerceptionSystem.js';
import { NpcBrainSystem } from '../../src/gameplay/systems/NpcBrainSystem.js';
import { RangedSystem } from '../../src/gameplay/systems/RangedSystem.js';
import { ProjectileSystem } from '../../src/gameplay/systems/ProjectileSystem.js';
import { HuntSystem, startHunt } from '../../src/gameplay/modes/hunt.js';
import items from '../../src/content/items.js';
import characters from '../../src/content/characters.js';
import { HUNTS } from '../../src/content/hunts.js';
import { Scenery } from '../../src/world/Scenery.js';
import { LEVELS } from '../../src/world/levels/index.js';
import { landing } from '../../src/world/island/landing.js';
import { SEA } from '../../src/world/island/terrain.js';

const PUBLIC = new URL('../../public', import.meta.url).pathname;
const json = (f) => JSON.parse(fs.readFileSync(PUBLIC + f, 'utf8'));
globalThis.fetch = async (u) => ({ ok: true, json: async () => json(u) });
const PIECES = json('/models/env/pieces.json');
const KITS = fs.readdirSync(PUBLIC + '/models/env').filter((f) => f.endsWith('.json') && f !== 'pieces.json').map((f) => f.slice(0, -5));

// alive: the enemies think and shoot too (tests/playthrough.mjs); else they stand where they are
export async function openLevel(id, { alive = false } = {}) {
  const L = LEVELS[id], g = L.land.groundHeight, S = new Scenery(g);
  for (const k of KITS) S.kits.set(k, new Map(Object.entries(json(`/models/env/${k}.json`).models).map(([n, m]) => [n, { ...m, name: n, parts: [], pieces: PIECES[`${k}/${n}`] ?? null }])));
  const { core, ...marks } = L.compose(S); landing(S);
  const game = new Game(), physics = game.provide('physics', new PhysicsWorld({ gravity: -22 }));
  physics.add(new HeightfieldCollider(g)); S.build(new THREE.Scene(), physics);
  for (const c of [core].flat()) physics.add(new BoxCollider(new THREE.Vector3(c.at[0], c.y, c.at[1]), new THREE.Vector3(...c.half), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), (c.yaw ?? 0) * Math.PI / 180)));
  game.provide('scenery', S); game.provide('water', { level: SEA }); game.provide('level', { id, paths: L.land.spec?.paths, ...marks });
  await game.use(items); await game.use(characters);
  for (const Sys of [GuardSystem, HealthSystem, HuntSystem, FireSystem, DialogueSystem, QuestSystem, SideSystem, GuideSystem, CompanionSystem, CutsceneSystem, ...(alive ? [PerceptionSystem, NpcBrainSystem] : []), EquipmentSystem, ...(alive ? [RangedSystem] : []), DragSystem, BuildSystem, CombatSystem, ...(alive ? [ProjectileSystem] : []), HitReactionSystem, MovementSystem, StaminaSystem, PhysicsSystem, CaptiveSystem, DestructionSystem, IntentSystem]) game.addSystem(new Sys());
  const ev = []; game.events.on('*', (t, p) => ev.push([t, p]));
  const pid = await startHunt(game, HUNTS[L.hunt ?? id], { character: 'chola_warrior' });
  const W = game.world, I = W.get(pid, 'intent'), b = W.get(pid, 'body');
  const run = (sec, fn) => { for (let i = 0, n = Math.round(sec * 60); i < n; i++) { fn?.(i); game.fixed(1 / 60); } };
  const put = (x, z, y = (physics.raycastDown(x, 12, z, 30)?.point.y ?? g(x, z)) + 0.05) => { b.position.set(x, y, z); b.velocity.set(0, 0, 0); };
  // straight at a point; what is left of the way when time runs out
  const walk = (x, z, { sec = 1.5 + Math.hypot(x - b.position.x, z - b.position.z) / 2, jump = false, sprint = false } = {}) => {
    for (let i = 0; i < sec * 60; i++) {
      const dx = x - b.position.x, dz = z - b.position.z; if (Math.hypot(dx, dz) < 0.6) break;
      I.aimYaw = Math.atan2(dx, dz); I.move.set(0, 1); if (jump && i % 30 === 0) I.pressed.add('jump'); if (sprint) I.held.add('sprint'); game.fixed(1 / 60);
    }
    I.move.set(0, 0); I.held.delete('sprint'); return Math.hypot(x - b.position.x, z - b.position.z);
  };
  const blow = (t, dir = [1, 0, 0]) => game.service('destruction').damage(t, { energy: 1e6, kinds: { cut: 1, blunt: 1, pierce: 1 }, dir: new THREE.Vector3(...dir), point: t.p.clone().setY(t.p.y + 0.9), push: 0 });
  return { id, L, g, S, game, physics, W, pid, I, b, run, put, walk, blow, ev, quest: game.services.quest, of: (t) => ev.filter((e) => e[0] === t).map((e) => e[1]), hunt: game.services.hunt,
    named: (who) => [...W.query('archetype', 'body')].find(([, a]) => a.id === who)?.[0] };
}
