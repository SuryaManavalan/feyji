// Movement combination audit (npm run test:movement): drives the real simulation headless (no renderer, no
// DOM) with scripted intents at 60 Hz and checks every sequence behaves like the reference (Fortnite-style
// shooter movement). Add a case whenever a movement mechanic or ability changes.
import * as THREE from 'three';
import { Game } from '../src/core/Game.js';
import { PhysicsWorld, HeightfieldCollider, BoxCollider } from '../src/physics/index.js';
import { PhysicsSystem } from '../src/physics/PhysicsSystem.js';
import { MovementSystem } from '../src/gameplay/systems/MovementSystem.js';
import { CombatSystem } from '../src/gameplay/systems/CombatSystem.js';
import { EquipmentSystem } from '../src/gameplay/systems/EquipmentSystem.js';
import { IntentSystem } from '../src/gameplay/systems/IntentSystem.js';
import { spawnCharacter } from '../src/gameplay/spawn.js';
import items from '../src/content/items.js';
import characters from '../src/content/characters.js';
import fs from 'node:fs';
const PUBLIC = new URL('../public', import.meta.url).pathname;
globalThis.fetch = async (u) => ({ ok: true, json: async () => JSON.parse(fs.readFileSync(PUBLIC + u, 'utf8')) });

async function setup({ ground = () => 0, boxes = [] } = {}) {
  const game = new Game();
  const physics = game.provide('physics', new PhysicsWorld({ gravity: -22 }));
  physics.add(new HeightfieldCollider(ground));
  for (const [c, h] of boxes) physics.add(new BoxCollider(new THREE.Vector3(...c), new THREE.Vector3(...h)));
  await game.use(items); await game.use(characters);
  for (const S of [EquipmentSystem, CombatSystem, MovementSystem, PhysicsSystem, IntentSystem]) game.addSystem(new S());
  const ev = []; game.events.on('*', (t) => ev.push(t));
  const id = await spawnCharacter(game, 'chola_warrior', { position: new THREE.Vector3(0, ground(0, 0), 0) });
  const W = game.world, I = W.get(id, 'intent'), m = W.get(id, 'mover'), b = W.get(id, 'body');
  const held = new Set();
  const run = (sec, fn) => { for (let i = 0, n = Math.round(sec * 60); i < n; i++) { fn?.(i); I.held = new Set(held); game.fixed(1 / 60); } };
  const press = (a) => { I.pressed.add(a); run(1 / 60); };
  const hv = () => Math.hypot(b.velocity.x, b.velocity.z);
  const st = () => `z ${b.position.z.toFixed(2)} y ${b.position.y.toFixed(2)} v ${hv().toFixed(2)} g ${b.grounded ? 1 : 0} spr ${m.sprinting ? 1 : 0} cr ${m.crouched ? 1 : 0} sl ${m.sliding ? 1 : 0} q ${m.slideQueued ? 1 : 0} mt ${m.mantling?.name ?? '-'}`;
  return { game, I, m, b, held, run, press, hv, st, ev };
}
const results = [];
function check(name, ok, info) { results.push([ok ? 'PASS' : 'FAIL', name, info]); }
const fwd = (S) => S.I.move.set(0, 1);
async function sprintUp(S, sec = 1.0) { fwd(S); S.held.add('sprint'); S.run(sec); }

// 1 sprint -> jump -> crouch in air -> land => slide
{ const S = await setup(); await sprintUp(S); S.press('jump'); S.run(0.15); S.press('crouch'); let slid = false; S.run(1.0, () => { slid ||= !!S.m.sliding; });
  check('sprint > jump > crouch in air > land = slide', slid, S.st()); }
// 2 sprint -> jump keeps sprint speed in the air
{ const S = await setup(); await sprintUp(S); S.press('jump'); let minV = 99; S.run(0.4, () => { if (!S.b.grounded) minV = Math.min(minV, S.hv()); });
  check('sprint jump keeps speed in air (>=6.3)', minV >= 6.3, `min air v ${minV.toFixed(2)}`); }
// 3 slide -> jump keeps slide momentum
{ const S = await setup(); await sprintUp(S); S.press('crouch'); S.run(0.2); const v0 = S.hv(); S.press('jump'); let minV = 99; S.run(0.4, () => { if (!S.b.grounded) minV = Math.min(minV, S.hv()); });
  check('slide jump keeps momentum', minV >= Math.min(v0, 6.0) - 0.4, `slide v ${v0.toFixed(2)} min air v ${minV.toFixed(2)} | ${S.st()}`);
  S.run(0.6); check('slide jump lands standing (sprint held -> sprinting)', !S.m.crouched && S.m.sprinting, S.st()); }
// 4 slide off a ledge -> resumes on landing
{ const S = await setup({ boxes: [[[0, 0.5, 4], [3, 0.5, 4]]] }); S.b.position.set(0, 1.0, 0.5); S.run(0.2);
  await sprintUp(S, 0.9); S.press('crouch'); S.run(0.05); const was = !!S.m.sliding; let air = false, resumed = false;
  S.run(1.6, () => { air ||= !S.b.grounded; if (air && S.b.grounded && S.m.sliding) resumed = true; });
  check('slide off ledge resumes slide on landing', was && air && resumed, S.st()); }
// 5 slide into a wall stops instead of grinding
{ const S = await setup({ boxes: [[[0, 1, 9], [3, 1, 0.3]]] }); await sprintUp(S, 0.8); S.press('crouch'); S.run(1.5);
  check('slide into wall ends', !S.m.sliding && S.hv() < 1, S.st()); }
// 6 crouched -> jump works
{ const S = await setup(); S.press('crouch'); S.run(0.3); S.press('jump'); let air = false; S.run(0.3, () => { air ||= !S.b.grounded; });
  check('crouch then jump jumps', air, S.st()); }
// 7 crouched -> press sprint stands and sprints
{ const S = await setup(); S.press('crouch'); S.run(0.3); fwd(S); S.held.add('sprint'); S.press('sprint'); S.run(0.8);
  check('crouched + sprint press = sprint', !S.m.crouched && S.m.sprinting && S.hv() > 6.2, S.st()); }
// 8 slide runs out with sprint held -> sprint
{ const S = await setup(); await sprintUp(S); S.press('crouch'); S.run(3.5);
  check('slide ends with sprint held -> sprinting', !S.m.sliding && !S.m.crouched && S.m.sprinting, S.st()); }
// 9 slide ends naturally without sprint -> crouched
{ const S = await setup(); await sprintUp(S); S.press('crouch'); S.held.delete('sprint'); S.run(3.5);
  check('slide ends without sprint -> crouch-walking', !S.m.sliding && S.m.crouched, S.st()); }
// 10 slide -> crouch press stands up
{ const S = await setup(); await sprintUp(S); S.press('crouch'); S.held.delete('sprint'); S.run(0.5); S.press('crouch'); S.run(0.3);
  check('slide + crouch press = stand', !S.m.sliding && !S.m.crouched, S.st()); }
// 11 jump buffer before landing
{ const S = await setup(); S.press('jump'); let land = 0; S.run(0.9, (i) => { if (!S.b.grounded && S.b.velocity.y < 0 && S.b.position.y < 0.25 && !land) { land = 1; S.I.pressed.add('jump'); } });
  const ev = S.ev.filter((e) => e === 'jump.takeoff').length; check('jump buffered before landing re-jumps', ev >= 2, `takeoffs ${ev}`); }
// 12 coyote jump after walking off a ledge
{ const S = await setup({ boxes: [[[0, 0.5, 0], [1, 0.5, 1]]] }); S.b.position.set(0, 1.0, 0); S.run(0.2); fwd(S); let jumped = false;
  S.run(0.6, () => { if (!S.b.grounded && S.b.airTime > 0.03 && S.b.airTime < 0.06 && !jumped) { jumped = true; S.I.pressed.add('jump'); } });
  check('coyote jump just after leaving a ledge', S.ev.includes('jump.takeoff'), S.st()); }
// 13 aim cancels sprint, release resumes
{ const S = await setup(); await sprintUp(S); S.held.add('aim'); S.run(0.4); const a = S.m.sprinting; S.held.delete('aim'); S.run(0.4);
  check('aim cancels sprint, release resumes', !a && S.m.sprinting, S.st()); }
// 14 attack during sprint, sprint resumes after
{ const S = await setup(); await sprintUp(S); S.press('fire'); S.run(0.1); const a = S.m.sprinting; S.run(1.2);
  check('attack interrupts sprint, resumes after', !a && S.m.sprinting, S.st()); }
// 15 slide -> jump at a ledge -> mantle
{ const S = await setup({ boxes: [[[0, 0.45, 9], [2, 0.45, 2]]] }); await sprintUp(S, 0.6); S.press('crouch'); let mt = false;
  S.run(1.2, () => { if (S.b.position.z > 5.9 && !mt) { mt = true; S.I.pressed.add('jump'); } }); S.run(0.3);
  check('slide into jump at ledge mantles', S.ev.includes('mantle.start') && S.b.position.y > 0.8, S.st()); }
// 16 sprint vault then keep sprinting
{ const S = await setup({ boxes: [[[0, 0.45, 5], [2, 0.45, 0.12]]] }); await sprintUp(S, 0.5); let v = false;
  S.run(1.2, () => { if (S.b.position.z > 3.6 && !v) { v = true; S.I.pressed.add('jump'); } });
  check('sprint vault then sprinting on far side', S.ev.includes('mantle.start') && S.b.position.z > 5.5 && S.m.sprinting, S.st()); }
// 17 crouch in air when slow -> crouched on landing, no slide
{ const S = await setup(); S.press('jump'); S.run(0.1); S.press('crouch'); let slid = false; S.run(0.8, () => { slid ||= !!S.m.sliding; });
  check('slow crouch-jump lands crouched, no slide', !slid && S.m.crouched, S.st()); }
// 18 downhill slide gains speed
{ const S = await setup({ ground: (x, z) => -0.25 * z }); await sprintUp(S, 0.6); S.press('crouch'); S.held.delete('sprint'); const v0 = S.hv(); S.run(1.0);
  check('downhill slide gains speed', S.m.sliding && S.hv() > v0, `v0 ${v0.toFixed(2)} -> ${S.st()}`); }
// 19 flat slide distance (feel)
{ const S = await setup(); await sprintUp(S); const z0 = S.b.position.z; S.press('crouch'); S.held.delete('sprint'); let t = 0; S.run(4, () => { if (S.m.sliding) t += 1 / 60; });
  check('flat slide duration (unchanged feel: 2.5 s)', t > 2.3 && t < 2.7, `slide ${t.toFixed(2)} s, ${(S.b.position.z - z0).toFixed(1)} m`); }
// 20 strafe-jump: air steering without braking
{ const S = await setup(); await sprintUp(S); S.press('jump'); S.I.move.set(1, 0); S.run(0.3);
  check('air strafe steers without killing speed', S.hv() > 5.0, S.st()); }

// 21 running (no sprint) + crouch = crouch, not slide
{ const S = await setup(); fwd(S); S.run(1.0); S.press('crouch'); S.run(0.3);
  check('run (no sprint) + crouch = crouch, no slide', !S.m.sliding && S.m.crouched, S.st()); }
// 22 sprint released then crouch while coasting > 0.25 s = no slide
{ const S = await setup(); await sprintUp(S); S.held.delete('sprint'); S.I.move.set(0, 0); S.run(0.4); S.press('crouch'); S.run(0.2);
  check('coasting after sprint (0.4 s) + crouch = no slide', !S.m.sliding, S.st()); }
// 23 chained slide-hops keep speed
{ const S = await setup(); await sprintUp(S); S.press('crouch'); S.run(0.4); let minV = 99;
  for (let k = 0; k < 3; k++) { S.press('jump'); S.run(0.12); S.press('crouch'); S.run(0.7, () => { minV = Math.min(minV, S.hv()); }); }
  check('slide > jump > crouch x3 chain keeps speed', minV > 5 && S.m.sliding, `min v ${minV.toFixed(2)} ${S.st()}`); }
// 24 slide-hop chain without holding sprint
{ const S = await setup(); await sprintUp(S); S.press('crouch'); S.held.delete('sprint'); S.run(0.4); let ok = true;
  for (let k = 0; k < 2; k++) { S.press('jump'); S.run(0.15); S.press('crouch'); S.run(0.6); ok &&= !!S.m.sliding; }
  check('slide-hop chain without sprint held', ok, S.st()); }

for (const r of results) console.log(r[0], r[1].padEnd(52), r[2]);
console.log(results.filter((r) => r[0] === 'FAIL').length, 'failures of', results.length);
process.exit(results.some((r) => r[0] === 'FAIL') ? 1 : 0);
