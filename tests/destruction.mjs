// Destructible scenery, headless (npm run test:destruction): rigid bodies (rest, stack, topple, sleep), what each tool
// can and cannot break, felled trees, supports giving way, falling weight doing damage, and the real strikes doing it.
import * as THREE from 'three';
import fs from 'node:fs';
import { Game } from '../src/core/Game.js';
import { PhysicsWorld, HeightfieldCollider, BoxCollider, RigidBody } from '../src/physics/index.js';
import { PhysicsSystem } from '../src/physics/PhysicsSystem.js';
import { MovementSystem } from '../src/gameplay/systems/MovementSystem.js';
import { CombatSystem } from '../src/gameplay/systems/CombatSystem.js';
import { ProjectileSystem, spawnProjectile } from '../src/gameplay/systems/ProjectileSystem.js';
import { EquipmentSystem } from '../src/gameplay/systems/EquipmentSystem.js';
import { IntentSystem } from '../src/gameplay/systems/IntentSystem.js';
import { HitReactionSystem } from '../src/gameplay/systems/HitReactionSystem.js';
import { StaminaSystem } from '../src/gameplay/systems/StaminaSystem.js';
import { DestructionSystem } from '../src/gameplay/systems/DestructionSystem.js';
import { spawnCharacter } from '../src/gameplay/spawn.js';
import { Scenery } from '../src/world/Scenery.js';
import { destructible } from '../src/content/destructibles.js';
import { MATERIALS } from '../src/content/materials.js';
import items from '../src/content/items.js';
import characters from '../src/content/characters.js';

const PUBLIC = new URL('../public', import.meta.url).pathname;
const json = (f) => JSON.parse(fs.readFileSync(PUBLIC + f, 'utf8'));
globalThis.fetch = async (u) => ({ ok: true, json: async () => json(u) });
const results = [];
const check = (name, ok, info = '') => results.push([ok ? 'PASS' : 'FAIL', name, info]);
const V = (...a) => new THREE.Vector3(...a);
const PIECES = json('/models/env/pieces.json');
const KITS = new Map(['rocks', 'ruins', 'trees', 'plants', 'mushrooms', 'camp', 'cannibal_camp', 'ship'].map((k) =>
  [k, new Map(Object.entries(json(`/models/env/${k}.json`).models).map(([n, m]) => [n, { ...m, name: n, parts: [], pieces: PIECES[`${k}/${n}`] ?? null }]))]));

// --- the contract between the kits and pieces.json
{ const bad = [];
  for (const [k, models] of KITS) for (const [n, m] of models) {
    const id = `${k}/${n}`, d = destructible(id);
    if (!MATERIALS[d.mat]) bad.push(`${id}: no material ${d.mat}`);
    if (m.pieces && m.pieces.tris !== m.tris) bad.push(`${id}: pieces.json is stale`);
    if (d.how === 'shatter' && !m.pieces?.pieces.length) bad.push(`${id}: no pieces`);
    if (d.how === 'fell' && !(m.pieces?.spine?.length > 3)) bad.push(`${id}: no spine`);
  }
  check('every model has a material and what it needs to break', !bad.length, bad.join('; ')); }

// --- rigid bodies alone
const plain = () => { const w = new PhysicsWorld({ gravity: -22 }); w.add(new HeightfieldCollider(() => 0)); return w; };
const block = (w, p, half = [0.4, 0.24, 0.27], mass = 400, o = {}) => w.add(new RigidBody({ position: V(...p), boxes: [{ c: V(), half: V(...half) }], mass, ...o }));
const sim = (w, s) => { for (let i = 0; i < s * 60; i++) w.step(1 / 60); };
const upY = (b) => V(0, 1, 0).applyQuaternion(b.quaternion).y;
{ const w = plain(), b = block(w, [0, 2, 0]); sim(w, 3); check('a dropped block lands flat, rests and sleeps', b.sleeping && Math.abs(b.position.y - 0.24) < 0.02 && upY(b) > 0.99, b.position.y.toFixed(3)); }
{ const w = plain(), B = [0, 1, 2, 3, 4].map((i) => block(w, [0.03 * (i % 2), 0.24 + 0.485 * i, 0])); sim(w, 4); check('five stacked blocks stay stacked', B.every((b) => b.sleeping && upY(b) > 0.99), B.map((b) => b.position.y.toFixed(2)).join(' '));
  B[0].applyImpulse(V(400 * 16, 0, 0)); w.wake(B[1].position, 3); sim(w, 5); check('knocking the bottom one out brings them down', B[4].position.y < 1.9 && B.every((b) => b.position.y > 0.1), B[4].position.y.toFixed(2)); }
{ const w = plain(), b = block(w, [0, 3, 0], [0.2, 3, 0.2], 300); b.angular.set(0, 0, -0.4); let E = 0; for (let i = 0; i < 300; i++) { w.step(1 / 60); for (const k of w.impacts) E = Math.max(E, k.energy); }
  check('a tipped post falls over and hits hard', Math.abs(upY(b)) < 0.1 && E > 1000, `${E.toFixed(0)} J`); }
{ const w = plain(), a = block(w, [0, 0.24, 0], [0.4, 0.24, 0.27], 20), b = block(w, [3, 0.24, 0], [0.4, 0.24, 0.27], 400); a.applyImpulse(V(30, 0, 0)); b.applyImpulse(V(30, 0, 0)); sim(w, 2);
  check('the same shove moves a light thing far, a heavy one hardly', a.position.x > 0.06 && b.position.x - 3 < 0.02, `${a.position.x.toFixed(2)} m, ${(b.position.x - 3).toFixed(3)} m`); }
{ const w = plain(); for (let i = 0; i < 60; i++) block(w, [(i % 4) * 0.3, 0.5 + i * 0.4, (i % 3) * 0.3], [0.15, 0.1, 0.2], 20); sim(w, 8);
  check('a heap of 60 comes to rest above the ground', w.rigid.filter((b) => b.sleeping).length > 55 && w.rigid.every((b) => b.position.y > 0.02), `${w.rigid.filter((b) => b.sleeping).length} asleep`); }

// --- scenery
async function setup(place, { player = null, held = null } = {}) {
  const game = new Game(), physics = game.provide('physics', new PhysicsWorld({ gravity: -22 }));
  physics.add(new HeightfieldCollider(() => 0));
  const S = new Scenery(() => 0); S.kits = KITS; place(S); S.build(new THREE.Scene(), physics); game.provide('scenery', S);
  await game.use(items); await game.use(characters);
  for (const Sys of [EquipmentSystem, CombatSystem, ProjectileSystem, HitReactionSystem, MovementSystem, StaminaSystem, PhysicsSystem, DestructionSystem, IntentSystem]) game.addSystem(new Sys());
  const D = game.systemOf('DestructionSystem'), ev = []; game.events.on('*', (t, p) => ev.push([t, p]));
  const run = (sec, fn) => { for (let i = 0, n = Math.round(sec * 60); i < n; i++) { fn?.(i); game.fixed(1 / 60); } };
  let id, I, b;
  if (player) { id = await spawnCharacter(game, 'chola_warrior', { position: V(...player) }); I = game.world.get(id, 'intent'); b = game.world.get(id, 'body'); I.equip = held; I.aimYaw = 0; I.aimPitch = 0; run(0.1); }
  const of = (t) => ev.filter((e) => e[0] === t).map((e) => e[1]);
  // blows with an item at a point until it breaks: how many, or Infinity
  const hits = (t, item, max = 60, dir = V(0, 0, 1)) => {
    const m = item ? game.registry('item').get(item).impact : { mass: 2.5, speed: 7, blunt: 0.6 };
    const point = V(t.p.x, t.p.y + Math.min(1, t.model.max[1] * 0.6), t.p.z);
    for (let k = 1; k <= max; k++) { const w = t.becomes ?? t; D.damage(w, { energy: 0.5 * m.mass * m.speed ** 2, kinds: m, dir, push: m.mass * m.speed, point }); if ((t.becomes ?? t).gone) return k; run(0.02); }
    return Infinity;
  };
  return { game, physics, S, D, ev, of, run, hits, id, I, b, all: S.placements() };
}
const count = async (model, item) => { const W = await setup((S) => S.place(model, 0, 0)); return W.hits(W.all[0], item); };

const table = {};
for (const [model, want] of Object.entries({
  'ruins/block': { maul: [2, 6], mace: [5, 12], axe: null, sword: null, spear: null, fists: null },
  'ruins/wall': { maul: [10, 22], mace: [20, 45], sword: null, axe: null },
  'rocks/boulder_a': { maul: [8, 20], mace: null, axe: null, rock: null },
  'trees/tree_a': { axe: [4, 8], sword: [8, 20], mace: null, maul: null, fists: null },
  'trees/giant': { axe: [12, 30], maul: null },
  'trees/banana': { sword: [1, 4], axe: [1, 2], fists: null },
  'camp/jar': { fists: [1, 2], rock: [1, 1], mace: [1, 1], spear: [1, 1] },
  'camp/palisade': { axe: [2, 6], mace: [3, 8], rock: [8, 25], fists: null },
  'camp/tent_cone': { sword: [3, 9], axe: [2, 5], fists: null },
  'plants/fern': { sword: [1, 1], fists: [1, 2] },
})) for (const [tool, range] of Object.entries(want)) {
  const n = await count(model, tool === 'fists' ? null : tool);
  (table[model] ??= {})[tool] = n;
  check(`${model} with ${tool}: ${range ? `${range.join('-')} blows` : 'bounces off'}`, range ? n >= range[0] && n <= range[1] : n === Infinity, String(n));
}

{ const W = await setup((S) => S.place('ruins/wall', 0, 0)); const t = W.all[0], n0 = W.physics.colliders.length; W.D.damage(t, { energy: 160, kinds: { cut: 1 }, dir: V(0, 0, 1), point: V(0, 1, 0) });
  check('a tool that is too weak says what is needed', W.of('scenery.hit')[0]?.blocked && /maul/.test(W.of('scenery.hit')[0].needs));
  W.hits(t, 'maul'); W.run(4); const B = W.physics.rigid;
  check('a broken wall becomes a heap of its own stones', B.length >= 6 && B.every((b) => b.position.y > 0 && b.position.y < 1.6) && !W.physics.colliders.some((c) => c.thing === t) && n0 > 0, `${B.length} stones, highest ${Math.max(...B.map((b) => b.position.y)).toFixed(2)} m`);
  const kg = B.reduce((a, b) => a + b.mass, 0); check('no weight is lost', Math.abs(kg / W.D.mass(t) - 1) < 0.1, `${kg.toFixed(0)} of ${W.D.mass(t).toFixed(0)} kg`);
  check('and lies still', B.every((b) => b.sleeping)); W.run(100); check('rubble is cleared away in the end', W.physics.rigid.length === 0 && W.physics.colliders.length === 1, String(W.physics.rigid.length)); }

// a paved floor on solid ground doesn't come up with the wall that stood on it
{ const W = await setup((S) => S.place('ruins/paving', 0, 0, { y: 0.9 }).place('ruins/wall_low', 1.2, 0, { yaw: 90 }).place('ruins/wall_low', -1.2, 0, { yaw: 90 }).place('ruins/wall_low', 0, 1.1).place('ruins/wall', 0, 0, { y: 1.0 }));
  const [floor, side, , , wall] = W.all, core = W.physics.add(new BoxCollider(V(0, 0.4, 0), V(0.9, 0.4, 0.9))); W.hits(wall, 'maul', 60); W.run(3); check('breaking what stands on a floor leaves the floor', wall.gone && !floor.gone); W.physics.remove(core);
  W.hits(side, 'maul'); W.run(3); check('a floor that has lost a side comes down or still stands on the rest', side.gone && (floor.gone || Math.abs(floor.p.y - 0.9) < 1e-9), `floor ${floor.gone ? 'fell' : 'stands'}`); }

// trees fall away from the blow and flatten what they land on
{ const W = await setup((S) => S.place('trees/tree_a', 0, 0).place('camp/fence', 0, 4.5).place('camp/jar', 0.3, 3.4).place('ruins/wall', 0, -4)); const [t, fence, jar, wall] = W.all;
  W.hits(t, 'axe'); const trunk = [...W.D.things].find((x) => x.spine); W.run(4);
  check('a felled tree lies along the blow, its stump stays', trunk && Math.abs(upY(trunk.body)) < 0.45 && trunk.body.position.z > 1.5 && [...W.D.things].some((x) => x.colliders?.length), trunk && `${trunk.body.position.toArray().map((x) => x.toFixed(1))} ${trunk.body.mass.toFixed(0)} kg`);
  check('it smashes the fence and the jar, not the wall behind', fence.gone && jar.gone && !wall.gone, `${fence.gone} ${jar.gone} ${wall.gone}`);
  W.D.damage(trunk, { energy: 1e5, kinds: { cut: 1 }, dir: V(0, 0, 1), point: trunk.body.position.clone() }); W.run(3);
  const logs = [...W.D.things].filter((x) => x.gen === 2 && x.body); check('chopping the trunk leaves logs', logs.length >= 3 && logs.every((l) => l.body.position.y > 0 && l.body.position.y < 1.2), String(logs.length)); }

// support: break the bottom block, the rest comes down; planted neighbours don't move
{ const W = await setup((S) => S.place('ruins/block', 0, 0).place('ruins/block', 0, 0, { y: 0.48 }).place('camp/jar', 0, 0, { y: 0.96 }).place('ruins/pillar', 1.0, 0).place('plants/fern', 0, 0.1, { y: 0.96 }));
  const [low, high, jar, pillar, fern] = W.all; W.hits(low, 'maul'); W.run(4);
  check('what stood on it falls', high.gone && high.becomes?.body.position.y < 0.75, high.becomes && high.becomes.body.position.y.toFixed(2)); check('a jar on top falls and breaks or lies lower', jar.gone && (jar.becomes.gone || jar.becomes.body.position.y < 1.24), jar.becomes?.body.position.y.toFixed(2));
  check('the pillar next to it stands, what grew on it is gone', !pillar.gone && fern.gone, `${pillar.gone} ${fern.gone}`); }

// loose things are shoved, heavy ones not
{ const W = await setup((S) => S.place('camp/basket', 0, 0).place('ruins/block_long', 4, 0)); const [bk, bl] = W.all; const m = { mass: 0.9, speed: 4, blunt: 0.2 };
  for (const t of W.all) W.D.damage(t, { energy: 7, kinds: m, dir: V(1, 0, 0), push: 10, point: t.p.clone().add(V(-0.2, 0.2, 0)) }); W.run(2);
  check('a light basket is knocked away, a stone block stays put', bk.becomes?.body.position.x > 0.15 && !bl.gone, bk.becomes && bk.becomes.body.position.x.toFixed(2)); }

// pebbles
{ const W = await setup((S) => S.place('camp/jar', 0, 5).place('ruins/block', 2, 5)); const shoot = (x, y) => { spawnProjectile(W.game, { kind: 'pebble', position: V(x, y, 0), velocity: V(0, 0, 40), gravity: -9.8, radius: 0.035 }); W.run(0.4); };
  for (let i = 0; i < 4; i++) shoot(0, 0.4); check('slingshot pebbles break a jar', W.all[0].gone); for (let i = 0; i < 4; i++) shoot(2, 0.35); check('but not a stone block', !W.all[1].gone && W.of('scenery.hit').at(-1).blocked); }

// the real thing: a character swinging at it
for (const [model, item, z, y, breaks] of [['trees/tree_b', 'axe', 1.0, 0, true], ['trees/tree_b', 'maul', 1.0, 0, false], ['ruins/wall', 'maul', 1.25, 0, true], ['camp/palisade', 'sword', 1.2, 0, true], ['camp/jar', 'spear', 1.3, 0, true]]) {
  const W = await setup((S) => S.place(model, 0, z, { y }), { player: [0, 0, 0], held: item });
  if (model === 'camp/jar') W.I.aimPitch = -42;
  W.I.held.add('fire'); W.run(20, () => { W.I.held.add('fire'); if (!W.all[0].gone) W.I.pressed.add('fire'); });
  check(`swinging: ${item} at ${model}: ${breaks ? 'breaks it' : 'does not'}`, W.all[0].gone === breaks && W.of('scenery.hit').length > 0, `${W.of('attack.strike').length} strikes, ${W.of('scenery.hit').length} hits`);
}
// standing under it hurts
{ const W = await setup((S) => S.place('trees/tree_a', 0, 0), { player: [0, 0, 3] }); W.hits(W.all[0], 'axe'); W.run(3); const d = W.of('damage').filter((x) => x.kind === 'debris');
  check('a falling tree hurts whoever stands there', d.length > 0 && d[0].amount > 20 && Number.isFinite(W.b.position.y), JSON.stringify(d[0]?.amount)); }

// on a slope, rubble comes to rest too, and stays cheap
{ const W = await setup((S) => { S.ground = (x) => x * 0.25; S.place('ruins/wall', 0, 0); }); W.physics.colliders = W.physics.colliders.filter((c) => c.bound !== undefined); W.physics.add(new HeightfieldCollider((x) => x * 0.25));
  W.hits(W.all[0], 'maul'); W.run(5); const B = W.physics.rigid; check('rubble comes to rest on a slope', B.length > 5 && B.every((b) => b.sleeping && b.position.y > b.position.x * 0.25), `${B.filter((b) => b.sleeping).length} of ${B.length}`); }

for (const r of results) console.log(r[0], r[1].padEnd(66), r[2]);
console.log(Object.entries(table).map(([k, v]) => `${k}: ${Object.entries(v).map(([a, b]) => `${a} ${b}`).join(', ')}`).join('\n'));
const bad = results.filter((r) => r[0] === 'FAIL').length;
console.log(bad, 'failures of', results.length);
process.exit(bad ? 1 : 0);
