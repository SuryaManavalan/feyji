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
import { Foliage } from '../src/world/foliage.js';
import items from '../src/content/items.js';
import characters from '../src/content/characters.js';

const PUBLIC = new URL('../public', import.meta.url).pathname;
globalThis.fetch = async (u) => ({ ok: true, json: async () => JSON.parse(fs.readFileSync(PUBLIC + u, 'utf8')) });
const results = [];
const check = (name, ok, info = '') => results.push([ok ? 'PASS' : 'FAIL', name, info]);
const V = (x, y, z) => new THREE.Vector3(x, y, z);

// boxes: [[centre], [half extents]]; player / npc: {at: [x, z], yaw}; brain: false = no brain (steer by hand)
async function setup({ boxes = [], player = { at: [0, 0], yaw: 0 }, npc = { at: [0, 10], y: 0, yaw: Math.PI }, brain = 'scared', ground = () => 0, water = null, bushes = [], rocks = [] } = {}) {
  const game = new Game(), physics = game.provide('physics', new PhysicsWorld({ gravity: -22 }));
  physics.add(new HeightfieldCollider(ground));
  if (water) game.provide('water', water);
  // bushes: [x, z, radius, height, opacity] leafy volumes; rocks: [x, z, half] solid boxes the cover search knows of
  game.provide('foliage', new Foliage(bushes.map(([x, z, r, h, o]) => Foliage.ellipsoid(V(x, h / 2, z), [r, h / 2, r], o))));
  const placed = rocks.map(([x, z, hx]) => ({ p: V(x, 0, z), colliders: [physics.add(new BoxCollider(V(x, hx, z), V(hx, hx, hx)))], reach: hx * 1.4, gone: false }));
  game.provide('scenery', { placements: () => placed });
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
  check('seen, it scurries off and hides out of sight', states.has('scurry') && S.P().seen < 0.3 && d1 > d0, `${[...states].join('>')}; ${d0.toFixed(1)} -> ${d1.toFixed(1)} m, seen ${S.P().seen}`); }
// 17b fleeing with the sea at its back: it runs along the beach, never into the water
{ const S = await setup({ npc: { at: [0, 3], yaw: Math.PI }, player: { at: [0, -4], yaw: 0 }, ground: SHORE, water: SEA });
  let low = 0; S.run(8, () => { low = Math.min(low, S.nb.position.y); });
  check('fleeing, it keeps out of the sea', low > -1.55, `lowest y ${low.toFixed(2)}, ${S.B().state}`); }
// 18 back turned: it creeps up and strikes the player
{ const S = await setup({ npc: { at: [0, 12], yaw: Math.PI }, brain: { kind: 'scared', courage: 0.5, boldness: 5 } });
  S.look(Math.PI); S.P().awareness = 0.8;
  const states = []; S.run(14, () => { const s = S.B().state; if (states.at(-1) !== s) states.push(s); });
  const hits = S.of('damage').filter((e) => e.source === S.nid && e.id === S.pid).length;
  check('back turned, it sneaks up and attacks', states.includes('stalk') && states.includes('attack') && S.of('attack.start').some((e) => e.id === S.nid), `${states.join('>')}; ${hits} hits`); }
// 19 the player turns round mid-stalk: it breaks off and runs
{ const S = await setup({ npc: { at: [0, 14], yaw: Math.PI }, brain: { kind: 'scared', courage: 0.3, boldness: 5, rush: 3 } });
  S.look(Math.PI); S.P().awareness = 0.8;
  let turned = false, after = null;
  S.run(14, () => { if (!turned && S.B().state === 'stalk' && flat(S.nb.position, S.pb.position) < 10) { turned = true; S.look(yawTo(S.pb.position, S.nb.position)); after = S.B().time; } });
  check('caught stalking, it runs', turned && S.of('npc.state').some((e) => e.id === S.nid && e.from === 'stalk' && e.to === 'scurry'), `turned ${turned}`); }
// 20 hit: it runs
{ const S = await setup({ npc: { at: [0, 12], yaw: 0 } }); S.look(Math.PI); S.run(0.3);
  S.game.events.emit('damage', { id: S.nid, source: S.pid, amount: 10, knockback: false, dir: { x: 0, z: 1 } }); S.run(0.3);
  check('hit, it scurries', S.B().state === 'scurry', S.B().state); }

// ---------------------------------------------------------------- foliage and hiding
// 21 a bush dims a line of sight by how much of it the line crosses
{ const f = new Foliage([Foliage.ellipsoid(V(0, 0.6, 0), [1, 0.6, 1], 0.9)]);
  const mid = f.transmittance(V(-5, 0.6, 0), V(5, 0.6, 0)), edge = f.transmittance(V(-5, 0.6, 0.8), V(5, 0.6, 0.8)), miss = f.transmittance(V(-5, 0.6, 3), V(5, 0.6, 3));
  check('a bush dims sight by how much of it is crossed', mid > 0.03 && mid < 0.15 && edge > mid && edge < 1 && miss === 1, `middle ${mid.toFixed(2)} edge ${edge.toFixed(2)} miss ${miss}`); }
// 22 the NPC barely sees a player crouched in a bush; standing, the head shows over it
{ const S = await setup({ brain: STILL, bushes: [[0, 0, 1.0, 1.3, 0.95]] }); S.run(0.3); const stand = S.P().sees;
  S.W.get(S.pid, 'intent').pressed.add('crouch'); S.run(0.5); const crouch = S.P().sees;
  check('a player crouched in a bush is hard to see', crouch < 0.3 && stand > crouch + 0.2, `standing ${stand.toFixed(2)} crouched ${crouch.toFixed(2)}`); }
// 23 how hidden a character is: about 0 in the open, high crouched in a bush
{ const S = await setup({ brain: STILL, bushes: [[0, 0, 1.0, 1.3, 0.95]], player: { at: [0, 0], yaw: 0 } }); S.run(0.6); const open = S.W.get(S.nid, 'concealment').value;
  S.W.get(S.pid, 'intent').pressed.add('crouch'); S.run(0.8); const bush = S.W.get(S.pid, 'concealment').value;
  check('concealment: open ground vs crouched in a bush', open < 0.05 && bush > 0.6, `open ${open.toFixed(2)} bush ${bush.toFixed(2)}`); }
// 24 spotted, it scurries into the nearest bush and hides there
{ const S = await setup({ npc: { at: [0, 9], yaw: Math.PI }, bushes: [[5, 12, 1.2, 1.4, 0.95]] }); const seen = []; S.run(7, () => seen.push(S.B().state));
  const inBush = flat(S.nb.position, V(5, 0, 12));
  check('spotted, it scurries into (or right behind) a bush', seen.includes('scurry') && S.B().state === 'hide' && inBush < 2.5 && S.P().exposure < 0.4, `${inBush.toFixed(2)} m from the bush, exposure ${S.P().exposure.toFixed(2)}, ${S.B().state}`); }
// 25 no bush, a rock: it hides on the far side of it
{ const S = await setup({ npc: { at: [0, 9], yaw: Math.PI }, rocks: [[-4, 11, 0.8]] }); S.run(7);
  const behind = S.nb.position.z > 11 && Math.abs(S.nb.position.x + 4) < 1.6;
  check('spotted, it hides behind a rock', S.B().state === 'hide' && behind && S.P().exposure < 0.35, `at ${S.nb.position.x.toFixed(1)}, ${S.nb.position.z.toFixed(1)} exposure ${S.P().exposure.toFixed(2)} ${S.B().state}`); }
// 26 not ants: with the player standing there looking about, it spends most of its time still in cover
{ const S = await setup({ npc: { at: [0, 9], yaw: Math.PI }, bushes: [[5, 12, 1.2, 1.4, 0.95], [-6, 14, 1.2, 1.4, 0.95]], rocks: [[2, 17, 0.8]] });
  let moving = 0, n = 0; const yaw0 = 0;
  S.run(20, (i) => { S.look(yaw0 + Math.sin(i / 60 * 0.6) * 1.2); if (Math.hypot(S.nb.velocity.x, S.nb.velocity.z) > 0.6) moving++; n++; });
  check('it mostly hides, it does not run about', moving / n < 0.35, `moving ${(moving / n * 100).toFixed(0)}% of 20 s, now ${S.B().state}`); }

// ---------------------------------------------------------------- it doesn't know the player's screen
// 27 on the player's screen but not looked at (gaze 30 deg off): it doesn't believe it's been spotted
{ const S = await setup({ brain: STILL, npc: { at: [0, 10], yaw: Math.PI } }); S.look(-0.55); S.run(2);
  check('on screen but not looked at, it does not feel seen', S.P().seen > 0.5 && S.P().thinksSeen < 0.3, `really seen ${S.P().seen.toFixed(2)}, thinks ${S.P().thinksSeen.toFixed(2)}`); }
// 28 looked straight at, it believes it, but not instantly
{ const S = await setup({ brain: STILL, npc: { at: [0, 10], yaw: Math.PI } }); S.look(0); S.run(0.25); const early = S.P().thinksSeen; S.run(1.5);
  check('looked at, it feels seen after a moment', early < 0.4 && S.P().thinksSeen > 0.6, `after 0.25 s ${early.toFixed(2)}, after 1.75 s ${S.P().thinksSeen.toFixed(2)}`); }
// 29 looking its way while it faces away: it can't read the gaze, so it doesn't know
{ const S = await setup({ brain: STILL, npc: { at: [0, 10], yaw: 0 } }); S.look(0); S.run(2);
  check('facing away from the player, it cannot tell it is watched', S.P().seen > 0.5 && S.P().thinksSeen < 0.1, `really seen ${S.P().seen.toFixed(2)}, thinks ${S.P().thinksSeen.toFixed(2)}`); }

// ---------------------------------------------------------------- chased, and hitting it in the bushes
// 30 chased through bushes, it keeps running (no ducking into each bush); once the chase stops, it hides
{ const bushes = [[3, 14, 1.1, 1.3, 0.95], [-3, 18, 1.1, 1.3, 0.95], [2, 23, 1.1, 1.3, 0.95], [-2, 28, 1.1, 1.3, 0.95], [4, 33, 1.1, 1.3, 0.95]];
  const S = await setup({ npc: { at: [0, 8], yaw: Math.PI }, bushes }); const I = S.PI;
  let hid = 0, crouched = 0, n = 0;
  let fled = false;
  S.run(7, () => { const d = S.nb.position.clone().sub(S.pb.position); S.look(Math.atan2(d.x, d.z)); I.move.set(0, 1); I.held.add('sprint');
    fled ||= S.B().state === 'scurry'; if (!fled) return;
    if (S.B().state === 'hide' || S.B().state === 'wary') hid++; if (S.W.get(S.nid, 'mover').crouched) crouched++; n++; });
  I.move.set(0, 0); I.held.delete('sprint'); S.look(Math.PI); const states = []; S.run(8, () => states.push(S.B().state));
  check('chased, it keeps running; after, it hides', hid === 0 && crouched / n < 0.05 && states.slice(0, 180).includes('hide'), `while chased: hiding ${hid}, crouched ${(crouched / n * 100).toFixed(0)}%; after: ${[...new Set(states)].join('>')}`); }
// 31 swinging at an NPC beside a bush with the crosshair off to the side: the blow lands on the NPC
async function swing(assist) {
  const S = await setup({ brain: STILL, npc: { at: [0, 1.4], yaw: Math.PI }, bushes: [[0.9, 1.4, 0.8, 1.2, 0.9]] });
  if (assist) { const m = S.W.get(S.pid, 'mover'); m.tuning = { ...m.tuning, attack: { ...m.tuning.attack, assist } }; }
  let hits = 0; S.game.events.on('damage', (e) => { if (e.id === S.nid && e.source === S.pid) hits++; });
  S.look(0.6, -20); S.run(0.2); S.PI.pressed.add('fire'); S.run(1.2); return hits;
}
{ const on = await swing(null), off = await swing({ cone: 1 });
  check('the swing locks on to an enemy near the crosshair', on > 0 && off === 0, `hits with lock ${on}, without ${off}`); }

// 32 hit, it scurries off much slower for a few seconds, then gets its speed back
{ const S = await setup({ npc: { at: [0, 6], yaw: Math.PI } }); S.run(0.5);
  const speed = () => Math.hypot(S.nb.velocity.x, S.nb.velocity.z), peak = (sec) => { let v = 0; S.run(sec, () => { v = Math.max(v, speed()); }); return v; };
  S.game.events.emit('damage', { id: S.nid, source: S.pid, amount: 10, knockback: false, dir: { x: 0, z: 1 } });
  S.run(0.5); const hurt = peak(1.5); S.run(1.2); const healed = peak(1.5);
  check('hit, it is badly slowed for a while', hurt < healed * 0.5 && healed > 4, `hurt ${hurt.toFixed(1)} m/s, after ${healed.toFixed(1)} m/s`); }

for (const r of results) console.log(r[0], r[1].padEnd(52), r[2]);
const fails = results.filter((r) => r[0] === 'FAIL').length;
console.log(`${fails} failures of ${results.length}`);
process.exit(fails ? 1 : 0);
