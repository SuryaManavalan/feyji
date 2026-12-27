// Health, death and the hunt loop, headless (npm run test:hunt): damage takes hp, death stops a character, the
// quarry counts down to a win, a dead player respawns at the start. Warrior bodies on flat ground.
import * as THREE from 'three';
import fs from 'node:fs';
import { Game } from '../src/core/Game.js';
import { PhysicsWorld, HeightfieldCollider } from '../src/physics/index.js';
import { PhysicsSystem } from '../src/physics/PhysicsSystem.js';
import { MovementSystem } from '../src/gameplay/systems/MovementSystem.js';
import { CombatSystem } from '../src/gameplay/systems/CombatSystem.js';
import { EquipmentSystem } from '../src/gameplay/systems/EquipmentSystem.js';
import { IntentSystem } from '../src/gameplay/systems/IntentSystem.js';
import { HitReactionSystem } from '../src/gameplay/systems/HitReactionSystem.js';
import { StaminaSystem } from '../src/gameplay/systems/StaminaSystem.js';
import { PerceptionSystem } from '../src/gameplay/systems/PerceptionSystem.js';
import { NpcBrainSystem } from '../src/gameplay/systems/NpcBrainSystem.js';
import { HealthSystem } from '../src/gameplay/systems/HealthSystem.js';
import { HuntSystem, startHunt } from '../src/gameplay/modes/hunt.js';
import items from '../src/content/items.js';
import characters from '../src/content/characters.js';

const PUBLIC = new URL('../public', import.meta.url).pathname;
globalThis.fetch = async (u) => ({ ok: true, json: async () => JSON.parse(fs.readFileSync(PUBLIC + u, 'utf8')) });
const results = [];
const check = (name, ok, info = '') => results.push([ok ? 'PASS' : 'FAIL', name, info]);
const V = (x, y, z) => new THREE.Vector3(x, y, z);

const SPEC = {
  start: { at: [0, 0], facing: 0 },
  player: { health: 100, regen: { delay: 2, rate: 20 } },
  quarry: { archetype: 'chola_warrior', health: 60, corpse: 3, spots: [[0, 3, Math.PI], [6, 8, 0]] },
  respawn: 1,
};
async function setup(spec = SPEC) {
  const game = new Game(), physics = game.provide('physics', new PhysicsWorld({ gravity: -22 }));
  physics.add(new HeightfieldCollider(() => 0));
  await game.use(items); await game.use(characters);
  for (const S of [HealthSystem, HuntSystem, PerceptionSystem, NpcBrainSystem, EquipmentSystem, CombatSystem, HitReactionSystem, MovementSystem, StaminaSystem, PhysicsSystem, IntentSystem]) game.addSystem(new S());
  const ev = []; game.events.on('*', (t, p) => ev.push([t, p]));
  const pid = await startHunt(game, spec, { character: 'chola_warrior' });
  const W = game.world, quarry = [...W.query('quarry')].map(([id]) => id);
  const run = (sec, fn) => { for (let i = 0, n = Math.round(sec * 60); i < n; i++) { fn?.(i); game.fixed(1 / 60); } };
  const of = (t) => ev.filter((e) => e[0] === t).map((e) => e[1]);
  const hit = (id, amount, source = pid) => game.events.emit('damage', { id, source, amount, knockback: false, dir: { x: 0, z: 1 } });
  return { game, W, pid, quarry, run, of, hit, H: (id) => W.get(id, 'health') };
}

// 1 the hunt spawns the player at the start and every quarry with its health
{ const S = await setup();
  check('the hunt spawns player and quarry', S.quarry.length === 2 && S.game.services.hunt.total === 2 && S.H(S.quarry[0]).max === 60 && S.H(S.pid).max === 100,
    `quarry ${S.quarry.length}, total ${S.game.services.hunt.total}`); }
// 2 damage takes hp; enough kills
{ const S = await setup(); const q = S.quarry[0]; S.hit(q, 25); const after = S.H(q).hp; S.hit(q, 40);
  check('damage takes hp, at 0 it dies', after === 35 && S.H(q).dead && S.of('death').some((e) => e.id === q), `hp after one hit ${after}, dead ${S.H(q).dead}`); }
// 3 the dead stop: no brain, no perception, no movement; later blows don't count
{ const S = await setup(); const q = S.quarry[0]; S.hit(q, 100); S.run(1.5); const b = S.W.get(q, 'body');
  const n = S.of('health.change').filter((e) => e.id === q).length; S.hit(q, 10);
  check('a dead islander stops acting', !S.W.has(q, 'brain') && !S.W.has(q, 'perception') && Math.hypot(b.velocity.x, b.velocity.z) < 0.1 &&
    S.of('health.change').filter((e) => e.id === q).length === n, `speed ${Math.hypot(b.velocity.x, b.velocity.z).toFixed(2)}`); }
// 4 the killing blow knocks it down (stagger), even a light one
{ const S = await setup(); const q = S.quarry[0]; S.hit(q, 100); S.run(0.05);
  check('the killing blow knocks it back', !!S.W.get(q, 'mover').stagger || S.of('hit.react').some((e) => e.id === q && e.name === 'hit_knockback'), ''); }
// 5 a corpse goes after its time
{ const S = await setup(); const q = S.quarry[0]; S.hit(q, 100); S.run(2); const there = S.W.has(q, 'body'); S.run(1.5);
  check('a corpse despawns after a while', there && !S.W.has(q, 'body') && S.of('despawn').some((e) => e.id === q), `at 2 s ${there}`); }
// 6 killing every quarry wins the hunt
{ const S = await setup(); for (const q of S.quarry) S.hit(q, 100);
  check('killing them all wins', S.game.services.hunt.phase === 'won' && S.of('hunt.won').length === 1 && S.of('hunt.progress').at(-1).killed === 2, S.game.services.hunt.phase); }
// 7 the player can die and the dead can't hurt (an islander's blow on a corpse does nothing)
{ const S = await setup(); S.hit(S.pid, 100, S.quarry[0]); const lost = S.game.services.hunt.phase;
  S.run(0.5); const I = S.W.get(S.pid, 'intent'); I.move.set(0, 1); S.run(0.5);
  const b = S.W.get(S.pid, 'body');
  check('the player dies and stops', lost === 'dead' && S.of('hunt.lost').length === 1 && Math.hypot(b.velocity.x, b.velocity.z) < 0.1, lost); }
// 8 ... and respawns at the start, whole, after spec.respawn s; the quarry it killed stay dead
{ const S = await setup(); S.hit(S.quarry[0], 100); S.W.get(S.pid, 'body').position.set(5, 0, 5); S.hit(S.pid, 100, S.quarry[1]);
  S.run(1.3); const p = S.W.get(S.pid, 'body').position;
  check('the player respawns at the start, whole', S.game.services.hunt.phase === 'hunting' && S.H(S.pid).hp === 100 && !S.H(S.pid).dead && Math.hypot(p.x, p.z) < 0.3 &&
    S.game.services.hunt.killed === 1 && S.of('hunt.respawn').length === 1, `at ${p.x.toFixed(1)}, ${p.z.toFixed(1)} hp ${S.H(S.pid).hp}`); }
// 9 the player heals after a while unhurt; islanders don't
{ const S = await setup(); S.hit(S.pid, 50, S.quarry[0]); S.hit(S.quarry[1], 30); S.run(1.5); const early = S.H(S.pid).hp; S.run(2);
  check('the player regenerates after a delay', early === 50 && S.H(S.pid).hp >= 79 && S.H(S.quarry[1]).hp === 30, `at 1.5 s ${early}, at 3.5 s ${S.H(S.pid).hp.toFixed(0)}`); }
// 10 a melee swing from the player hurts the islander in front of it
{ const S = await setup({ ...SPEC, quarry: { ...SPEC.quarry, spots: [[0, 1.4, Math.PI]] } }); const q = S.quarry[0], I = S.W.get(S.pid, 'intent'), pb = S.W.get(S.pid, 'body');
  const d = V(0, -0.1, 1).normalize(); I.aimYaw = 0; I.aimDir = d; I.aimOrigin = pb.position.clone().add(V(0, 1.75, -2.4));
  S.run(0.2); I.pressed.add('fire'); S.run(1.2);
  check('a swing takes the islander\'s hp', S.H(q).hp < 60, `hp ${S.H(q).hp}`); }

for (const r of results) console.log(`${r[0]} ${r[1].padEnd(48)} ${r[2]}`);
const failed = results.filter((r) => r[0] === 'FAIL').length;
console.log(`${failed} failures of ${results.length}`);
process.exit(failed ? 1 : 0);
