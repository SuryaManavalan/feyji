// Ragdolls (RagdollSystem): the dead fall limp from their rest skeleton, away from the killer, lie on the ground with
// their limbs whole and come to rest; they can be dragged with empty hands (limbs trailing), shoved by blows, and
// stand up again on revive; the corpse's body goes when the corpse does.
import * as THREE from 'three';
import fs from 'node:fs';
import { Game } from '../src/core/Game.js';
import { PhysicsWorld, HeightfieldCollider } from '../src/physics/index.js';
import { PhysicsSystem } from '../src/physics/PhysicsSystem.js';
import { HealthSystem, revive } from '../src/gameplay/systems/HealthSystem.js';
import { MovementSystem } from '../src/gameplay/systems/MovementSystem.js';
import { CombatSystem } from '../src/gameplay/systems/CombatSystem.js';
import { EquipmentSystem } from '../src/gameplay/systems/EquipmentSystem.js';
import { IntentSystem } from '../src/gameplay/systems/IntentSystem.js';
import { HitReactionSystem } from '../src/gameplay/systems/HitReactionSystem.js';
import { StaminaSystem } from '../src/gameplay/systems/StaminaSystem.js';
import { DestructionSystem } from '../src/gameplay/systems/DestructionSystem.js';
import { DragSystem } from '../src/gameplay/systems/DragSystem.js';
import { RagdollSystem } from '../src/gameplay/systems/RagdollSystem.js';
import { spawnCharacter } from '../src/gameplay/spawn.js';
import { Scenery } from '../src/world/Scenery.js';
import items from '../src/content/items.js';
import characters from '../src/content/characters.js';

const PUBLIC = new URL('../public', import.meta.url).pathname;
globalThis.fetch = async (u) => ({ ok: true, json: async () => JSON.parse(fs.readFileSync(PUBLIC + u, 'utf8')) });
const results = [];
const check = (name, ok, info = '') => results.push([ok ? 'PASS' : 'FAIL', name, info]);
const V = (...a) => new THREE.Vector3(...a);

async function setup({ ground = () => 0 } = {}) {
  const game = new Game(), physics = game.provide('physics', new PhysicsWorld({ gravity: -22 }));
  physics.add(new HeightfieldCollider(ground));
  const S = new Scenery(ground); S.kits = new Map(); S.build(new THREE.Scene(), physics); game.provide('scenery', S);
  await game.use(items); await game.use(characters);
  for (const Sys of [HealthSystem, EquipmentSystem, DragSystem, CombatSystem, HitReactionSystem, MovementSystem, StaminaSystem, PhysicsSystem, RagdollSystem, DestructionSystem, IntentSystem]) game.addSystem(new Sys());
  const ev = []; game.events.on('*', (t, p) => ev.push([t, p]));
  const pid = await spawnCharacter(game, 'chola_warrior', { position: V(0, 0, -1.4) });
  const nid = await spawnCharacter(game, 'cannibal_islander', { position: V(0, 0, 0.4), facing: Math.PI });
  const I = game.world.get(pid, 'intent'); I.aimYaw = 0; I.aimPitch = 0; I.equip = null;   // empty hands
  const run = (sec, fn) => { for (let i = 0, n = Math.round(sec * 60); i < n; i++) { fn?.(i); game.fixed(1 / 60); } };
  run(0.2);
  const of = (t) => ev.filter((e) => e[0] === t).map((e) => e[1]);
  const kill = (id = nid, source = pid) => game.events.emit('damage', { id, source, amount: 999, knockback: true, dir: { x: 0, z: 1 } });
  const R = (id = nid) => game.world.get(id, 'ragdoll');
  return { game, physics, pid, nid, I, run, of, kill, R, b: (id) => game.world.get(id, 'body') };
}
// every link within its range; every point above the ground
const whole = (R, ground = () => 0) => {
  const bad = [];
  const at = (k) => (R.pts[k] ? R.pts[k].p : R.anchors[k].clone().applyQuaternion(R.rb.quaternion).add(R.rb.position));
  for (const L of R.links) { const d = at(L.a).distanceTo(at(L.b)); if (d < L.min * 0.93 - 0.01 || d > L.max * 1.07 + 0.01) bad.push(`${L.a}-${L.b} ${d.toFixed(2)} (${L.min.toFixed(2)}..${L.max.toFixed(2)})`); }
  for (const [k, p] of Object.entries(R.pts)) if (p.p.y < ground(p.p.x, p.p.z) + p.r * 0.5 - 0.02) bad.push(`${k} under ground ${p.p.y.toFixed(2)}`);
  return bad;
};

// --- falling
{ const W = await setup();
  const z0 = W.b(W.nid).position.z;
  W.kill(); W.run(0.05);
  const R = W.R();
  check('a death makes a ragdoll; the capsule leaves the world', !!R && W.physics.rigid.includes(R.rb) && !W.physics.controllers.includes(W.b(W.nid)) && W.of('ragdoll.start').length === 1);
  let worst = [];
  W.run(3, () => { const b = whole(R); if (b.length > worst.length) worst = b; });
  const up = V(0, 1, 0).applyQuaternion(R.rb.quaternion).y;
  check('it falls and lies on the ground', R.rb.position.y < 0.4 && Math.abs(up) < 0.6, `torso at ${R.rb.position.y.toFixed(2)} m, up ${up.toFixed(2)}`);
  check('away from the killer', R.rb.position.z > z0 + 0.3, `${(R.rb.position.z - z0).toFixed(2)} m`);
  check('limbs stay whole and above the ground all the way down', !worst.length, worst.slice(0, 4).join('; '));
  W.run(3);
  const still = Object.values(R.pts).every((p) => p.p.distanceTo(p.prev) < 1e-4);
  check('it comes to rest', R.rb.sleeping && still, `asleep ${R.rb.sleeping}`);
  const b = W.b(W.nid);
  check('the capsule\'s stand-in follows the torso', Math.hypot(b.position.x - R.rb.position.x, b.position.z - R.rb.position.z) < 0.01);
  // --- shoved
  const D = W.game.services.destruction, p0 = R.rb.position.clone();
  const gone = D.damage(R.thing, { energy: 400, kinds: { blunt: 1 }, dir: V(1, 0, 0), push: 60, point: R.rb.position.clone() });
  W.run(1);
  check('a blow shoves the corpse and never breaks it', gone === 0 && !R.thing.gone && R.rb.position.x - p0.x > 0.05, `${(R.rb.position.x - p0.x).toFixed(2)} m`);
  // --- dragged: walk up to it, hold fire on it, back off
  const pb = W.b(W.pid);
  pb.position.set(R.rb.position.x, 0, R.rb.position.z - 1.1); W.I.aimYaw = 0; W.game.world.get(W.pid, 'mover').facing = 0; W.run(0.3);
  const d = W.game.world.get(W.pid, 'dragging');
  check('it can be dragged with empty hands', d.focus?.thing === R.thing && !d.focus.heavy, `${d.focus?.thing?.id ?? 'nothing in reach'}`);
  W.I.pressed.add('fire'); W.I.held.add('fire'); W.run(0.4);
  const c0 = R.rb.position.clone(); worst = [];
  W.I.move.set(0, -1); W.run(3, () => { const b = whole(R); if (b.length > worst.length) worst = b; });
  const moved = c0.z - R.rb.position.z;
  check('it follows you', W.of('drag.start').length === 1 && moved > 1.2 && !W.of('drag.end').length, `${moved.toFixed(2)} m`);
  const feet = (R.pts.footL.p.z + R.pts.footR.p.z) / 2, hands = (R.pts.handL.p.z + R.pts.handR.p.z) / 2;
  check('limbs trail and stay whole while dragged', !worst.length && Math.min(feet, hands) > pb.position.z, worst.slice(0, 4).join('; '));
  W.I.held.delete('fire'); W.I.move.set(0, 0); W.run(0.3);
  check('let go, it is dropped', W.of('drag.end').at(-1)?.reason === 'release');
  // --- the corpse goes
  W.game.events.emit('despawn', { id: W.nid }); W.run(0.1);
  check('when the corpse goes, its body goes', !W.physics.rigid.includes(R.rb) && R.thing.gone && !W.R()); }

// --- revive: up again with the capsule back
{ const W = await setup();
  W.kill(W.pid, W.nid); W.run(1);
  check('the player falls limp too', !!W.R(W.pid));
  revive(W.game, W.pid); W.run(0.5);
  const b = W.b(W.pid);
  check('revive stands them up: no ragdoll, capsule back', !W.R(W.pid) && W.physics.controllers.includes(b) && b.grounded, `grounded ${b.grounded}`); }

// --- on a slope
{ const ground = (x, z) => 0.35 * z;
  const W = await setup({ ground });
  W.b(W.nid).position.y = ground(0, 0.4); W.run(0.3);
  W.kill(); let worst = [];
  W.run(0.05); check("on a slope: ragdoll", !!W.R(), JSON.stringify(W.of("death")));
  if (W.R()) W.run(4, () => { const b = whole(W.R(), ground); if (b.length > worst.length) worst = b; });
  check('on a slope it lands whole, above the ground', !worst.length, worst.slice(0, 4).join('; ')); }

let fails = 0;
for (const [s, n, i] of results) { if (s === 'FAIL') fails++; console.log(`${s} ${n.padEnd(62)} ${i}`); }
console.log(`${fails} failures of ${results.length}`);
process.exit(fails ? 1 : 0);
