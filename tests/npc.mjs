// NPC perception, movement and the scared behaviour, headless (npm run test:npc). The NPC is a warrior body
// driven by a brain: the same movement code as the player.
import * as THREE from 'three';
import fs from 'node:fs';
import { Game } from '../src/core/Game.js';
import { PhysicsWorld, HeightfieldCollider, BoxCollider } from '../src/physics/index.js';
import { PhysicsSystem } from '../src/physics/PhysicsSystem.js';
import { MovementSystem } from '../src/gameplay/systems/MovementSystem.js';
import { CombatSystem } from '../src/gameplay/systems/CombatSystem.js';
import { RangedSystem } from '../src/gameplay/systems/RangedSystem.js';
import { ProjectileSystem } from '../src/gameplay/systems/ProjectileSystem.js';
import { EquipmentSystem } from '../src/gameplay/systems/EquipmentSystem.js';
import { IntentSystem } from '../src/gameplay/systems/IntentSystem.js';
import { HitReactionSystem } from '../src/gameplay/systems/HitReactionSystem.js';
import { StaminaSystem } from '../src/gameplay/systems/StaminaSystem.js';
import { PerceptionSystem } from '../src/gameplay/systems/PerceptionSystem.js';
import { NpcBrainSystem } from '../src/gameplay/systems/NpcBrainSystem.js';
import { spawnCharacter } from '../src/gameplay/spawn.js';
import { spawnNpc } from '../src/gameplay/ai/index.js';
import { steer } from '../src/gameplay/ai/steer.js';
import items from '../src/content/items.js';
import characters from '../src/content/characters.js';

const PUBLIC = new URL('../public', import.meta.url).pathname;
globalThis.fetch = async (u) => ({ ok: true, json: async () => JSON.parse(fs.readFileSync(PUBLIC + u, 'utf8')) });
const results = [];
const check = (name, ok, info = '') => results.push([ok ? 'PASS' : 'FAIL', name, info]);
const V = (x, y, z) => new THREE.Vector3(x, y, z);

// boxes: [[centre], [half extents]]; player / npc: {at: [x, z], yaw}; brain: false = no brain (steer by hand)
async function setup({ boxes = [], player = { at: [0, 0], yaw: 0 }, npc = { at: [0, 10], y: 0, yaw: Math.PI }, brain = 'scared', ground = () => 0, water = null } = {}) {
  const game = new Game(), physics = game.provide('physics', new PhysicsWorld({ gravity: -22 }));
  physics.add(new HeightfieldCollider(ground));
  if (water) game.provide('water', water);
  for (const [c, h] of boxes) physics.add(new BoxCollider(V(...c), V(...h)));
  await game.use(items); await game.use(characters);
  for (const S of [PerceptionSystem, NpcBrainSystem, EquipmentSystem, RangedSystem, CombatSystem, ProjectileSystem, HitReactionSystem, MovementSystem, StaminaSystem, PhysicsSystem, IntentSystem]) game.addSystem(new S());
  const ev = []; game.events.on('*', (t, p) => ev.push([t, p]));
  const pid = await spawnCharacter(game, 'chola_warrior', { position: V(player.at[0], 0, player.at[1]), facing: player.yaw, tags: { localPlayer: {} } });
  const nid = brain === false
    ? await spawnCharacter(game, 'chola_warrior', { position: V(npc.at[0], npc.y ?? 0, npc.at[1]), facing: npc.yaw, tags: { brain: { kind: 'none', nav: {}, time: 0, mem: {} } } })
    : await spawnNpc(game, 'chola_warrior', { position: V(npc.at[0], 0, npc.at[1]), facing: npc.yaw, brain });
  const W = game.world, PI = W.get(pid, 'intent'), pb = W.get(pid, 'body'), nb = W.get(nid, 'body');
  // the player's camera: behind and above its head, looking along yaw / pitch (deg)
  const look = (yaw, pitch = -5) => {
    const p = THREE.MathUtils.degToRad(pitch), d = V(Math.sin(yaw) * Math.cos(p), Math.sin(p), Math.cos(yaw) * Math.cos(p));
    PI.aimYaw = yaw; PI.aimPitch = pitch; PI.aimDir = d;
    PI.aimOrigin = pb.position.clone().add(V(0, 1.75, 0)).addScaledVector(d, -2.4);
  };
  look(player.yaw);
  const run = (sec, fn) => { for (let i = 0, n = Math.round(sec * 60); i < n; i++) { fn?.(i); if (PI.aimDir) look(PI.aimYaw, PI.aimPitch); W.game = game; game.fixed(1 / 60); } };
  const of = (t) => ev.filter((e) => e[0] === t).map((e) => e[1]);
  return { game, W, pid, nid, PI, pb, nb, look, run, of, P: () => W.get(nid, 'perception'), B: () => W.get(nid, 'brain') };
}
const yawTo = (a, b) => Math.atan2(b.x - a.x, b.z - a.z);
const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

// ---------------------------------------------------------------- perception: what the NPC sees
// 1 face to face in the open: sees all of the player
const STILL = { kind: 'scared', notice: 2, wander: 0 };      // a brain that never reacts: perception tests sample a still NPC
{ const S = await setup({ brain: STILL }); S.run(0.3);
  check('npc sees the player in front of it', S.P().sees === 1, `sees ${S.P().sees}`); }
// 2 a wall between them: sees nothing
{ const S = await setup({ boxes: [[[0, 1.5, 5], [3, 1.5, 0.2]]] }); S.run(0.3);
  check('a wall blocks its sight', S.P().sees === 0, `sees ${S.P().sees}`); }
// 3 the player behind it, outside its cone: unseen (and unheard when still)
{ const S = await setup({ npc: { at: [0, 6], yaw: 0 } }); S.run(0.3);
  check('it does not see behind itself', S.P().sees === 0 && !S.P().heard, `sees ${S.P().sees} heard ${S.P().heard}`); }
// 4 out of range
{ const S = await setup({ npc: { at: [0, 40], yaw: Math.PI } }); S.run(0.3);
  check('it does not see past its range', S.P().sees === 0, `dist ${S.P().dist.toFixed(1)}`); }
// 5 a half wall: sees the head over it, not the legs
{ const S = await setup({ boxes: [[[0, 0.6, 5], [3, 0.6, 0.2]]], brain: STILL }); S.run(0.3);
  check('a low wall hides only part of the player', S.P().sees > 0 && S.P().sees < 1, `sees ${S.P().sees.toFixed(2)}`); }
// 6 awareness builds faster up close
{ const near = await setup({ npc: { at: [0, 7], yaw: Math.PI }, brain: { kind: 'scared', notice: 2 } });
  const far = await setup({ npc: { at: [0, 30], yaw: Math.PI }, brain: { kind: 'scared', notice: 2 } });
  near.run(0.4); far.run(0.4);
  check('awareness builds faster up close', near.P().awareness > far.P().awareness * 1.8, `7 m ${near.P().awareness.toFixed(2)} / 30 m ${far.P().awareness.toFixed(2)}`); }
// 7 hearing: a sprinting player behind it, through a wall, is heard; a crouched one isn't
{ const S = await setup({ npc: { at: [0, 6], yaw: 0 }, boxes: [[[0, 1.5, 3], [3, 1.5, 0.2]]], brain: { kind: 'scared', notice: 2 } });
  let heard = false;   // perception runs first in the step: it reads the velocity set here
  S.run(0.6, () => { S.W.get(S.pid, 'mover').sprinting = true; S.pb.velocity.set(7, 0, 0); if (S.P().heard) heard = true; });
  check('it hears a sprinting player through a wall', heard && S.P().awareness > 0, `awareness ${S.P().awareness.toFixed(2)}`); }

// ---------------------------------------------------------------- perception: whether the player sees it
// 8 the player looks straight at it: seen and watched
{ const S = await setup(); S.run(0.3);
  check('it knows when the player looks at it', S.P().seen === 1 && S.P().watched > 0.8 && !S.P().facingAway, `seen ${S.P().seen} watched ${S.P().watched.toFixed(2)}`); }
// 9 at the edge of the screen: seen, barely watched
{ const S = await setup(); S.look(THREE.MathUtils.degToRad(-39)); S.run(0.3);
  check('at the screen edge it is seen but not looked at', S.P().seen > 0 && S.P().watched < 0.25, `seen ${S.P().seen} watched ${S.P().watched.toFixed(2)}`); }
// 10 the player looks away: unseen, back turned
{ const S = await setup(); S.look(Math.PI); S.run(0.3);
  check('it knows when the player looks away', S.P().seen === 0 && S.P().facingAway, `seen ${S.P().seen} back ${S.P().facingAway}`); }
// 11 behind a wall it is unseen even though the player faces it
{ const S = await setup({ boxes: [[[0, 1.5, 5], [3, 1.5, 0.2]]] }); S.run(0.3);
  check('behind a wall it is unseen', S.P().seen === 0 && !S.P().facingAway, `seen ${S.P().seen}`); }

// ---------------------------------------------------------------- movement: the player's moveset
const steerTest = async (name, boxes, goal, ok, y = 0, more = {}) => {
  const S = await setup({ boxes, brain: false, player: { at: [30, 30], yaw: 0 }, npc: { at: [0, 0], y, yaw: 0 }, ...more });
  let r; S.run(6, () => { S.B().time += 1 / 60; r = steer(S.game, S.nid, goal, { speed: 1 }); S.W.get(S.nid, 'intent').aimDir = null; });
  const res = ok(S, r);
  check(name, res.pass, res.info);
};
// 12 a 1.2 m wall across the way: climbs it (mantle) and carries on to the goal beyond
await steerTest('climbs a wall in the way (mantle)', [[[0, 0.6, 4], [8, 0.6, 1.5]]], V(0, 0, 9),
  (S, r) => ({ pass: S.of('mantle.start').length > 0 && flat(S.nb.position, V(0, 0, 9)) < 0.8, info: `${S.of('mantle.start').map((e) => e.name).join(',')} -> ${flat(S.nb.position, V(0, 0, 9)).toFixed(2)} m from goal` }));
// 13 onto a high block: climbs up and stands on it
await steerTest('climbs onto a 1.8 m block', [[[0, 0.9, 6], [2, 0.9, 2]]], V(0, 1.8, 6),
  (S) => ({ pass: S.nb.position.y > 1.7 && S.nb.grounded, info: `y ${S.nb.position.y.toFixed(2)}` }));
// 14 a 4 m wall it can't climb: goes round it
await steerTest('goes round a wall it cannot climb', [[[0, 2, 4], [2.5, 2, 0.3]]], V(0, 0, 9),
  (S) => ({ pass: flat(S.nb.position, V(0, 0, 9)) < 0.8 && !S.of('mantle.start').length, info: `${flat(S.nb.position, V(0, 0, 9)).toFixed(2)} m from goal` }));
// 15 a 0.4 m log: hops it
await steerTest('hops a log too high to step over', [[[0, 0.2, 3], [6, 0.2, 0.25]]], V(0, 0, 7),
  (S) => ({ pass: flat(S.nb.position, V(0, 0, 7)) < 0.8, info: `${flat(S.nb.position, V(0, 0, 7)).toFixed(2)} m from goal, ${S.of('jump.start').length} jumps` }));
// 16 a cliff edge: won't run off a 6 m drop (goal past the edge of a high platform)
await steerTest('does not run off a long drop', [[[0, 3, 0], [3, 3, 3]]], V(0, 0, 12),
  (S) => ({ pass: S.nb.position.y > 5.9, info: `y ${S.nb.position.y.toFixed(2)}` }), 6);
// the sea: a beach sloping under the water past z 4 (sea level -1.2)
const SHORE = (x, z) => (z < 4 ? 0 : -(z - 4) * 0.6), SEA = { level: -1.2 };
// 16b told to walk into the sea, it stops at the water's edge
await steerTest('does not walk into the sea', [], V(0, 0, 14),
  (S) => ({ pass: S.nb.position.y > -1.2 - 0.3 - 0.05, info: `y ${S.nb.position.y.toFixed(2)} at z ${S.nb.position.z.toFixed(1)}` }), 0, { ground: SHORE, water: SEA });

// ---------------------------------------------------------------- the scared behaviour
// 17 seen by the player: runs, ends somewhere the player can't see it
{ const S = await setup({ boxes: [[[-6, 1.5, 16], [2, 1.5, 0.3]], [[7, 1.5, 15], [0.3, 1.5, 2]]] });
  const d0 = flat(S.nb.position, S.pb.position); const states = new Set();
  S.run(8, () => { states.add(S.B().state); });
  const d1 = flat(S.nb.position, S.pb.position);
  check('seen, it runs and hides out of sight', states.has('flee') && S.P().seen === 0 && d1 > d0, `${[...states].join('>')}; ${d0.toFixed(1)} -> ${d1.toFixed(1)} m, seen ${S.P().seen}`); }
// 17b fleeing with the sea at its back: it runs along the beach, never into the water
{ const S = await setup({ npc: { at: [0, 3], yaw: Math.PI }, player: { at: [0, -4], yaw: 0 }, ground: SHORE, water: SEA });
  let low = 0; S.run(8, () => { low = Math.min(low, S.nb.position.y); });
  check('fleeing, it keeps out of the sea', low > -1.55, `lowest y ${low.toFixed(2)}, ${S.B().state}`); }
// 18 back turned: it creeps up and strikes the player
{ const S = await setup({ npc: { at: [0, 12], yaw: Math.PI }, brain: { kind: 'scared', courage: 0.5 } });
  S.look(Math.PI); S.P().awareness = 0.8;
  const states = []; S.run(9, () => { const s = S.B().state; if (states.at(-1) !== s) states.push(s); });
  const hits = S.of('damage').filter((e) => e.source === S.nid && e.id === S.pid).length;
  check('back turned, it sneaks up and strikes', states.includes('stalk') && states.includes('strike') && S.of('attack.start').some((e) => e.id === S.nid), `${states.join('>')}; ${hits} hits`); }
// 19 the player turns round mid-stalk: it breaks off and runs
{ const S = await setup({ npc: { at: [0, 14], yaw: Math.PI }, brain: { kind: 'scared', courage: 0.3 } });
  S.look(Math.PI); S.P().awareness = 0.8;
  let turned = false, after = null;
  S.run(8, () => { if (!turned && S.B().state === 'stalk' && flat(S.nb.position, S.pb.position) < 8) { turned = true; S.look(yawTo(S.pb.position, S.nb.position)); after = S.B().time; } });
  check('caught stalking, it runs', turned && S.of('npc.state').some((e) => e.id === S.nid && e.from === 'stalk' && e.to === 'flee'), `turned ${turned}`); }
// 20 hit: it runs
{ const S = await setup({ npc: { at: [0, 12], yaw: 0 } }); S.look(Math.PI); S.run(0.3);
  S.game.events.emit('damage', { id: S.nid, source: S.pid, amount: 10, knockback: false, dir: { x: 0, z: 1 } }); S.run(0.3);
  check('hit, it runs', S.B().state === 'flee', S.B().state); }

for (const r of results) console.log(r[0], r[1].padEnd(52), r[2]);
const fails = results.filter((r) => r[0] === 'FAIL').length;
console.log(`${fails} failures of ${results.length}`);
process.exit(fails ? 1 : 0);
