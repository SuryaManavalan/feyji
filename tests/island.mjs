// The test island, headless (npm run test:island): builds the level's real colliders from the environment kit JSON
// and lets the real character controller walk it. Checks that the spawn is clear, the footpaths and the temple stairs
// can be walked, the masonry yard has the heights the movement course needs, and that nobody falls through or wedges.
import * as THREE from 'three';
import fs from 'node:fs';
import { Game } from '../src/core/Game.js';
import { PhysicsWorld, HeightfieldCollider, BoxCollider } from '../src/physics/index.js';
import { PhysicsSystem } from '../src/physics/PhysicsSystem.js';
import { MovementSystem } from '../src/gameplay/systems/MovementSystem.js';
import { CombatSystem } from '../src/gameplay/systems/CombatSystem.js';
import { EquipmentSystem } from '../src/gameplay/systems/EquipmentSystem.js';
import { IntentSystem } from '../src/gameplay/systems/IntentSystem.js';
import { HitReactionSystem } from '../src/gameplay/systems/HitReactionSystem.js';
import { StaminaSystem } from '../src/gameplay/systems/StaminaSystem.js';
import { spawnCharacter } from '../src/gameplay/spawn.js';
import items from '../src/content/items.js';
import characters from '../src/content/characters.js';
import { Scenery } from '../src/world/Scenery.js';
import { groundHeight, PATHS, TEMPLE, CAMP, YARD, SEA } from '../src/world/island/terrain.js';
import { temple } from '../src/world/island/temple.js';
import { yard } from '../src/world/island/yard.js';
import { camp } from '../src/world/island/camp.js';
import { jungle } from '../src/world/island/jungle.js';
import { landing, SHIP, berth } from '../src/world/island/landing.js';

const PUBLIC = new URL('../public', import.meta.url).pathname;
globalThis.fetch = async (u) => ({ ok: true, json: async () => JSON.parse(fs.readFileSync(PUBLIC + u, 'utf8')) });
const results = [];
const check = (name, ok, info = '') => results.push([ok ? 'PASS' : 'FAIL', name, info]);

const S = new Scenery(groundHeight);
for (const k of ['rocks', 'ruins', 'trees', 'plants', 'mushrooms', 'camp', 'cannibal_camp', 'flora_first', SHIP.model.split('/')[0]]) {
  const meta = JSON.parse(fs.readFileSync(`${PUBLIC}/models/env/${k}.json`, 'utf8'));
  S.kits.set(k, new Map(Object.entries(meta.models).map(([n, m]) => [n, { ...m, name: n, parts: [] }])));
}
const { core } = temple(S); yard(S); camp(S); jungle(S); landing(S);
check('every placed model exists', S.missing.size === 0, [...S.missing].join(' '));

async function world() {
  const game = new Game(), physics = game.provide('physics', new PhysicsWorld({ gravity: -22 }));
  physics.add(new HeightfieldCollider(groundHeight));
  S.build(new THREE.Scene(), physics);
  physics.add(new BoxCollider(new THREE.Vector3(core.at[0], core.y, core.at[1]), new THREE.Vector3(...core.half)));
  await game.use(items); await game.use(characters);
  for (const Sys of [EquipmentSystem, CombatSystem, HitReactionSystem, MovementSystem, StaminaSystem, PhysicsSystem, IntentSystem]) game.addSystem(new Sys());
  const id = await spawnCharacter(game, 'chola_warrior', { position: new THREE.Vector3(0, groundHeight(0, 0), 0) });
  const I = game.world.get(id, 'intent'), b = game.world.get(id, 'body');
  const put = (x, z, y = groundHeight(x, z)) => { b.position.set(x, y, z); b.velocity.set(0, 0, 0); };
  const run = (sec) => { for (let i = 0; i < sec * 60; i++) game.fixed(1 / 60); };
  // walk straight at a point; returns the distance left when time runs out
  const walk = (x, z, sec = 1 + Math.hypot(x - b.position.x, z - b.position.z) / 2) => {
    for (let i = 0; i < sec * 60; i++) {
      const dx = x - b.position.x, dz = z - b.position.z;
      if (Math.hypot(dx, dz) < 0.45) break;
      I.aimYaw = Math.atan2(dx, dz); I.move.set(0, 1); game.fixed(1 / 60);
    }
    I.move.set(0, 0);
    return Math.hypot(x - b.position.x, z - b.position.z);
  };
  return { game, physics, I, b, put, run, walk };
}
const W = await world(), { physics, b, put, run, walk } = W, I0 = W.I, G0 = W.game;
const at = () => `at ${b.position.x.toFixed(1)}, ${b.position.y.toFixed(2)}, ${b.position.z.toFixed(1)}`;

run(0.5);
check('spawn is clear', Math.hypot(b.position.x, b.position.z) < 0.05 && Math.abs(b.position.y - groundHeight(0, 0)) < 0.05, at());

PATHS.forEach((P, k) => {
  for (const [dir, Q] of [['out', P], ['back', [...P].reverse()]]) {
    put(...Q[0]); run(0.3);
    const stuck = [];
    for (const [x, z] of Q.slice(1)) if (walk(x, z) > 0.6) { stuck.push(`(${x}, ${z}) ${at()}`); put(x, z); }
    check(`path ${k} walks ${dir}`, !stuck.length, stuck.join('; '));
  }
});

put(TEMPLE.x, TEMPLE.z - 6.5); run(0.3);
const left = walk(TEMPLE.x, TEMPLE.z - 0.6, 6);
check('temple: up the stairs and through the arch without jumping', left < 0.6 && b.position.y > TEMPLE.h + 0.9, at());

const top = (lx, lz) => { const [x, z] = S.at(YARD.x, YARD.z, -18, YARD.h).world(lx, lz); return (physics.raycastDown(x, 5, z, 8)?.point.y ?? NaN) - groundHeight(x, z); };
for (const [name, lx, lz, want] of [['step', -3.0, 0.4, 0.2], ['jump block', -0.9, 0.25, 0.48], ['ledge', 1.6, 0.3, 0.96], ['vault wall', -2.6, 4.2, 1.0], ['tall mantle', 0.1, -3.62, 1.8]]) {
  const h = top(lx, lz); check(`yard: ${name} is about ${want} m`, Math.abs(h - want) < 0.15, h.toFixed(2));
}

const [cx, cz] = [CAMP.x, CAMP.z];
put(-8, -6); run(0.3); check('camp: can be entered from the path', walk(cx + 3.4, cz + 0.4) < 0.6, at());

// the ship: from the beach path up the plank, over every deck, and back
{
  const ship = S.at(SHIP.x, SHIP.z, SHIP.yaw, SEA), go = (lx, lz, sec) => walk(...ship.world(lx, lz), sec);
  const deck = () => b.position.y - SEA, onDeck = () => deck() > SHIP.main - 0.1;
  const L = SHIP.length / 22, W = SHIP.beam / 3.1;                // the galley's test points, scaled to this ship
  put(...PATHS.at(-1).at(-1)); run(0.3);
  const toFoot = go(8.2, 9.9); const foot = at();
  const up = go(-0.25, SHIP.beam - 0.5, 9);
  check('ship: from the path to the plank, and up it', toFoot < 0.6 && up < 0.6 && onDeck(), `foot ${foot}; top ${at()}`);
  go(-0.2, 0.9); check('ship: onto the main deck', Math.abs(deck() - SHIP.main) < 0.1, at());
  for (const [name, side, x0, end, onto] of SHIP.stairs) {
    const h = SHIP[onto];
    put(...ship.world(x0, side), SEA + SHIP.main + 0.02); run(0.2);
    const l = go(end, side, 5);
    check(`ship: stairs to the ${name}`, l < 0.6 && Math.abs(deck() - h) < 0.12, at());
    go(x0 + Math.sign(x0 - end) * 0.5, side, 5); check(`ship: and down from the ${name}`, Math.abs(deck() - SHIP.main) < 0.12, at());
  }
  // press outward against the rails from all over the decks: nobody falls overboard or through
  let lost = [];
  const spots = [[-9, 0.6, 'aft'], [-7.5, 1.5, 'aft'], [-6, -1.6, 'aft'], [-1.5, -2, 'main'], [3, 2, 'main'], [0.5, 0, 'main'], [6, -1.4, 'fore'], [7.2, 0.3, 'fore']]
    .map(([x, z, d]) => [x * L, z * W, SHIP[d] ?? SHIP.main]);
  for (const [x, z, h] of spots) for (let k = 0; k < 8; k++) {
    put(...ship.world(x, z), SEA + h + 0.05); run(0.2);
    const t = k * Math.PI / 4;
    for (let j = 0; j < 22 && onDeck(); j++) {
      const p = [b.position.x - SHIP.x, b.position.z - SHIP.z], y = SHIP.yaw * Math.PI / 180, lx = p[0] * Math.cos(y) - p[1] * Math.sin(y), lz = p[0] * Math.sin(y) + p[1] * Math.cos(y);
      if (Math.abs(lx + 0.25) < 1 && lz > SHIP.beam - 0.9) break;                                 // out by the gate: as intended
      if (SHIP.hatch && lx > SHIP.hatch[0] - 0.4 && lx < SHIP.hatch[1] && Math.abs(lz) < SHIP.hatch[2] + 0.35) break;   // down the hatch: as intended
      go(lx + Math.cos(t) * 14, lz + Math.sin(t) * 14, 0.1);
      if (!onDeck()) lost.push(`from ${x.toFixed(1)},${z.toFixed(1)} heading ${k * 45}: over at ${lx.toFixed(1)}, ${lz.toFixed(1)}`);
    }
  }
  check('ship: rails and decks hold', !lost.length, lost.join('; '));
  put(...ship.world(-0.2, 0.5), SEA + SHIP.main + 0.05); run(0.2); go(-0.25, SHIP.beam - 0.4, 3);
  check('ship: and back down to the sand', go(8.2, 9.9, 9) < 0.6 && Math.abs(b.position.y - groundHeight(b.position.x, b.position.z)) < 0.1, at());
  // only the plank leads on board: from the sand all round the bow (and the stern), walking and jumping at the hull
  const sneaks = [], I = I0;
  for (const [lx0, lz0] of [[SHIP.length / 2 + 2.5, 0], [SHIP.length / 2 + 1.5, 1.8], [SHIP.length / 2 + 1.5, -1.8], [SHIP.length / 2 - 1, 3.2], [SHIP.length / 2 - 1, -3.2], [SHIP.length / 2 - 3, 3.6]]) {
    const [x0, z0] = ship.world(lx0, lz0);
    if (groundHeight(x0, z0) < SEA - 0.3) continue;                                         // in the sea there
    put(x0, z0); run(0.3);
    for (let i = 0; i < 6 * 60; i++) {
      const [tx, tz] = ship.world(0, 0), dx = tx - b.position.x, dz = tz - b.position.z;
      I.aimYaw = Math.atan2(dx, dz); I.move.set(0, 1); if (i % 20 === 0) I.pressed.add("jump"); G0.fixed(1 / 60);
      const p = [b.position.x - SHIP.x, b.position.z - SHIP.z], y = SHIP.yaw * Math.PI / 180;
      const lx = p[0] * Math.cos(y) - p[1] * Math.sin(y), lz = p[0] * Math.sin(y) + p[1] * Math.cos(y);
      if (Math.abs(lx + 0.25) < 1.2 && lz > SHIP.beam - 1.2 && deck() > SHIP.main - 0.4) break;   // came up the plank to the gate: as intended
      if (b.grounded && onDeck() && Math.abs(lx) < SHIP.length / 2 - 0.5 && Math.abs(lz) < SHIP.beam) {
        sneaks.push(`from ${lx0},${lz0}: on board at ${lx.toFixed(1)}, ${lz.toFixed(1)}, deck ${deck().toFixed(2)}`); break; }
    }
    I.move.set(0, 0);
  }
  check('ship: no way on board but the plank', !sneaks.length, sneaks.join('; '));
  const crowd = S.placements().filter((p) => !p.id.startsWith(SHIP.model.split('/')[0] + '/') && /^(trees|rocks|camp|mushrooms)/.test(p.id) && p.p.y < SEA + 1.8 && berth.some((c) => Math.hypot(c.x - p.p.x, c.z - p.p.z) < c.r));
  check('ship: nothing grows through it', !crowd.length, crowd.map((p) => `${p.id} ${p.p.x.toFixed(1)},${p.p.z.toFixed(1)}`).join(' '));
}

// roaming: from many places, walk in changing directions; never below ground, never wedged for long
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
let under = 0, wedged = [];
for (let k = 0; k < 40; k++) {
  const a = rnd() * 6.283, r = 4 + rnd() * 26; put(Math.cos(a) * r, Math.sin(a) * r, 5); run(0.8);
  const from = b.position.clone(); let far = 0;
  for (let j = 0; j < 8; j++) { const t = rnd() * 6.283; walk(b.position.x + Math.sin(t) * 4, b.position.z + Math.cos(t) * 4, 0.8); far = Math.max(far, b.position.distanceTo(from));
    if (b.position.y < groundHeight(b.position.x, b.position.z) - 0.1) under++; }
  if (far < 1) wedged.push(`${from.x.toFixed(1)}, ${from.y.toFixed(1)}, ${from.z.toFixed(1)}`);
}
check('roaming: never under the ground', under === 0, String(under));
check('roaming: never wedged', wedged.length === 0, wedged.join(' | '));

for (const r of results) console.log(r[0], r[1].padEnd(62), r[2]);
const bad = results.filter((r) => r[0] === 'FAIL').length;
console.log(bad, 'failures of', results.length);
process.exit(bad ? 1 : 0);
