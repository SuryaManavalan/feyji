// Dragging and building, headless (npm run test:shrine): what empty hands can take hold of, that a tap still punches, how
// weight slows you, letting go; then the real level: the lingam dragged from the masonry yard, up the temple stairs and
// into the yoni, which finishes the shrine.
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
import { DestructionSystem } from '../src/gameplay/systems/DestructionSystem.js';
import { DragSystem, DRAG } from '../src/gameplay/systems/DragSystem.js';
import { BuildSystem } from '../src/gameplay/systems/BuildSystem.js';
import { spawnCharacter } from '../src/gameplay/spawn.js';
import { Scenery } from '../src/world/Scenery.js';
import { SITES } from '../src/content/sites.js';
import { groundHeight, SEA, YARD, TEMPLE } from '../src/world/island/terrain.js';
import { temple } from '../src/world/island/temple.js';
import { yard } from '../src/world/island/yard.js';
import { camp } from '../src/world/island/camp.js';
import { jungle } from '../src/world/island/jungle.js';
import items from '../src/content/items.js';
import characters from '../src/content/characters.js';

const PUBLIC = new URL('../public', import.meta.url).pathname;
const json = (f) => JSON.parse(fs.readFileSync(PUBLIC + f, 'utf8'));
globalThis.fetch = async (u) => ({ ok: true, json: async () => json(u) });
const results = [];
const check = (name, ok, info = '') => results.push([ok ? 'PASS' : 'FAIL', name, info]);
const V = (...a) => new THREE.Vector3(...a);
const PIECES = json('/models/env/pieces.json');
const KITS = new Map(['rocks', 'ruins', 'trees', 'plants', 'mushrooms', 'camp', 'cannibal_camp', 'ship', 'sacred'].map((k) =>
  [k, new Map(Object.entries(json(`/models/env/${k}.json`).models).map(([n, m]) => [n, { ...m, name: n, parts: [], pieces: PIECES[`${k}/${n}`] ?? null }]))]));

async function setup(place, { ground = () => 0, core = null, player = [0, 0, 0], held = null } = {}) {
  const game = new Game(), physics = game.provide('physics', new PhysicsWorld({ gravity: -22 }));
  physics.add(new HeightfieldCollider(ground));
  const S = new Scenery(ground); S.kits = KITS; const extra = place(S); S.build(new THREE.Scene(), physics); game.provide('scenery', S);
  if (extra?.core) physics.add(new BoxCollider(V(extra.core.at[0], extra.core.y, extra.core.at[1]), V(...extra.core.half)));
  game.provide('water', { level: SEA });
  await game.use(items); await game.use(characters);
  for (const Sys of [EquipmentSystem, DragSystem, BuildSystem, CombatSystem, HitReactionSystem, MovementSystem, StaminaSystem, PhysicsSystem, DestructionSystem, IntentSystem]) game.addSystem(new Sys());
  const ev = []; game.events.on('*', (t, p) => ev.push([t, p]));
  const id = await spawnCharacter(game, 'chola_warrior', { position: V(...player) });
  const I = game.world.get(id, 'intent'), b = game.world.get(id, 'body'), m = game.world.get(id, 'mover');
  I.equip = held; I.aimYaw = 0; I.aimPitch = 0;
  const run = (sec, fn) => { for (let i = 0, n = Math.round(sec * 60); i < n; i++) { fn?.(i); game.fixed(1 / 60); } };
  run(0.1);
  const of = (t) => ev.filter((e) => e[0] === t).map((e) => e[1]);
  const press = () => { I.pressed.add('fire'); I.held.add('fire'); };
  const let_go = () => I.held.delete('fire');
  const thing = (name) => { const t = S.placements().find((x) => x.id === name); return t?.becomes ?? t; };
  return { game, S, physics, id, I, b, m, run, of, press, let_go, thing, d: () => game.world.get(id, 'dragging') };
}
const at = (t) => (t.body?.position ?? t.p);
const one = (id, z = 0.75, o = {}) => (S) => S.place(id, 0, z, o);
const LYING = { y: 0.15, tilt: [90, 90] };

// --- taking hold
{ const W = await setup(one('ruins/block'));
  W.run(0.1); check('a block in front can be dragged', W.d().focus?.thing.id === 'ruins/block' && !W.d().focus.heavy, `${W.d().focus?.mass.toFixed(0)} kg`);
  W.press(); W.run(0.05); W.let_go(); W.run(0.1);
  check('a tap still punches', W.of('attack.start').length === 1 && !W.of('drag.start').length); }
{ const W = await setup(one('ruins/lingam', 0.75, LYING));
  W.press(); W.run(0.05); W.let_go(); W.run(0.25); W.press(); W.run(1.2);
  check('tap, then hold during the punch: one punch, then it is taken hold of', W.of('attack.start').length === 1 && W.of('drag.start').length === 1 && !!W.d().thing, `${W.of('attack.start').length} punches`); }
{ const W = await setup(one('ruins/block'));
  W.press(); W.run(0.4); check('holding takes hold, without a punch', W.of('drag.start').length === 1 && !W.of('attack.start').length);
  const z0 = at(W.thing('ruins/block')).z;
  W.I.move.set(0, -1); W.run(3); const z1 = at(W.thing('ruins/block')).z, moved = z0 - z1, own = -W.b.position.z;
  check('it follows you backwards', moved > 0.8 && !W.of('drag.end').length, `${moved.toFixed(2)} m, player ${own.toFixed(2)} m`);
  W.I.move.set(0, 0); W.let_go(); W.run(2); const z2 = at(W.thing('ruins/block')).z;
  check('letting go drops it; it lies still', W.of('drag.end')[0]?.reason === 'release' && W.thing('ruins/block').body.sleeping && Math.abs(z2 - z1) < 0.4, (z2 - z1).toFixed(2));
  check('and the holder is not slowed or stuck in it', !W.m.load && !W.b.carry); }
{ const W = await setup(one('ruins/block'), { held: 'sword' });
  W.run(0.1); const told = W.d().focus?.needsHands; W.press(); W.run(0.4);
  check('not with a weapon in hand (and it says so)', told && !W.of('drag.start').length && W.of('attack.start').length > 0); }
{ const W = await setup(one('ruins/wall_low', 1.0));
  W.press(); W.run(0.4); check('walls stay where they are: that is a punch', !W.d().focus && !W.of('drag.start').length && W.of('attack.start').length > 0); }
{ const W = await setup(one('ruins/block'));
  await spawnCharacter(W.game, 'chola_warrior', { position: V(0.8, 0, 1.2) });
  W.press(); W.run(0.05); check('with somebody in front a press punches at once', W.of('attack.start').length === 1); }
{ const W = await setup(one('ruins/block'));
  W.press(); W.run(0.4); W.I.equip = 'sword'; W.run(0.1); check('drawing a weapon lets go', W.of('drag.end')[0]?.reason === 'interrupted'); }
{ const W = await setup(one('ruins/block'));
  W.press(); W.run(0.4); W.game.events.emit('damage', { id: W.id, source: null, amount: 5, knockback: true, dir: { x: 0, z: -1 } }); W.run(0.1);
  check('a heavy hit knocks it out of your hands', W.of('drag.end')[0]?.reason === 'interrupted'); }
// --- weight
{ const speed = async (id, o) => { const W = await setup(one(id, 0.75, o)); W.press(); W.run(0.4); W.I.move.set(0, -1); W.run(1.5); const p = W.b.position.clone(); W.run(1.5); return [W.b.position.distanceTo(p) / 1.5, W.d().body?.mass ?? 0]; };
  const [a, ka] = await speed('camp/basket'), [b, kb] = await speed('ruins/lingam', LYING);
  check('heavier is slower', ka > 0 && kb > ka && a > b * 1.5 && b > 0.35, `${ka.toFixed(0)} kg ${a.toFixed(2)} m/s, ${kb.toFixed(0)} kg ${b.toFixed(2)} m/s`); }

// --- the site
const site = (x, z) => (S) => { S.place('ruins/yoni', 0, 3.6); S.place('ruins/lingam', x, z, LYING); };
{ const W = await setup(site(0.5, 0.75)); W.run(0.1);
  const L = W.thing('ruins/lingam'), slot = W.game.service('build').sites.get('shrine').slots[0];
  W.press(); W.run(0.4); W.let_go(); W.run(0.2); check('let go too far away it is not placed', !slot.piece && W.of('drag.start').length === 1, `${W.game.service('build').slotFor(W.thing('ruins/lingam')).dist.toFixed(2)} m`);
  const D = W.game.service('destruction'), blow = { energy: 1e6, kinds: { cut: 1, blunt: 1, pierce: 1 }, dir: V(0, 0, 1), point: V(0, 0.5, 3), push: 0 };
  D.damage(W.thing('ruins/yoni'), blow); D.damage(W.thing('ruins/lingam'), { ...blow }); W.run(0.1);
  check('neither stone can be broken', !W.thing('ruins/yoni').gone && !W.thing('ruins/lingam').gone);
  const t = W.thing('ruins/lingam'); t.body.position.set(3, SEA - 3, 3); W.run(1.5);
  check('lost in the sea, it comes back to where it was', W.of('build.returned').length === 1 && Math.hypot(at(t).x - 0.5, at(t).z - 0.75) < 0.8, at(t).toArray().map((x) => x.toFixed(2)).join(' ')); }
{ const W = await setup(site(0.5, 1.9), { player: [0, 0, 1.1] }); W.game.service('build').sites.get('shrine').locked = 'Not yet';
  W.press(); W.run(0.4); W.let_go(); W.run(1); const s = W.game.service('build').sites.get('shrine');
  check('a locked site takes nothing', W.of('drag.start').length === 1 && !s.slots[0].piece);
  s.locked = null; W.run(0.5); W.press(); W.run(0.4); W.let_go(); W.run(2.2);
  check('unlocked, it is set in and the shrine is complete', s.done && W.of('build.placed').length === 1 && W.of('build.complete')[0]?.site === 'shrine' && W.of('build.complete')[0]?.by === W.id); }

// --- the real level
{ const W = await setup((S) => { const t = temple(S); yard(S); camp(S); jungle(S); return t; }, { ground: groundHeight, player: [18, groundHeight(18, -9), -9] });
  W.run(0.2);
  const L0 = W.thing('ruins/lingam'), p0 = at(L0).clone(), dir = V(p0.x - W.b.position.x, 0, p0.z - W.b.position.z);
  check('the lingam lies in the yard, the yoni stands in the temple', Math.hypot(p0.x - YARD.x, p0.z - YARD.z) < 8 && Math.hypot(at(W.thing('ruins/yoni')).x - TEMPLE.x, at(W.thing('ruins/yoni')).z - TEMPLE.z) < 3);
  // stands by its near end, takes hold and walks the path backwards or forwards, always toward the next point
  W.b.position.set(p0.x - dir.x * 0, 0, p0.z);
  const mid = V(0, 0.54, 0).applyQuaternion(L0.q).add(L0.p), along = V(0, 1, 0).applyQuaternion(L0.q);
  const stand = mid.clone().addScaledVector(along, 1.1); W.b.position.set(stand.x, groundHeight(stand.x, stand.z) + 0.05, stand.z);
  W.I.aimYaw = Math.atan2(-along.x, -along.z); W.m.facing = W.I.aimYaw; W.run(0.3);
  W.press(); W.run(0.4);
  check('it can be taken hold of there', W.of('drag.start').length === 1);
  const way = [[16.1, -7.6], [13.1, -6.3], [10.5, -5.0], [7.9, -2.4], [6, 0.3], [1.5, 0.3], [1.2, 6], [-0.4, 11], [0, 16.5], [0, 20.5], [0, 22.4], [0, 23.3]];
  let time = 0, grabs = 1, worst = '';
  for (const [x, z] of way) {
    let t = 0;
    while (Math.hypot(x - W.b.position.x, z - W.b.position.z) > 0.4 && t < 45) {
      // walk backwards: face the thing behind... until the stairs' top, facing away from the goal
      W.I.aimYaw = Math.atan2(W.b.position.x - x, W.b.position.z - z); W.I.move.set(0, -1);
      if (!W.d().thing) { W.press(); if (W.of('drag.start').length > grabs) grabs++; }
      W.run(1 / 60); t += 1 / 60;
    }
    if (t >= 45) { worst = `stuck before (${x}, ${z}) at ${W.b.position.toArray().map((v) => v.toFixed(1))}`; break; }
    time += t;
  }
  W.I.move.set(0, 0);
  const f = W.game.service('build').slotFor(W.thing('ruins/lingam'));
  check('dragged along the path, up the stairs and into the shrine', !worst && !!f, worst || `${time.toFixed(0)} s, ${W.of('drag.start').length} grabs, ends ${f?.dist.toFixed(2)} m from the socket`);
  W.run(0.3); W.let_go(); W.run(2.2);
  const S = W.game.service('build').sites.get('shrine'), t = W.thing('ruins/lingam');
  check('let go there it finishes the shrine', S.done, `${f?.dist.toFixed(2)} m`);
  const up = V(0, 1, 0).applyQuaternion(t.body.quaternion).y; W.run(1);
  check('the lingam stands upright in the socket for good', S.done && up > 0.999 && !W.physics.rigid.includes(t.body) && W.physics.raycastDown(S.slots[0].p.x, 6, S.slots[0].p.z, 6)?.point.y > S.slots[0].p.y + 0.95);
}

const fail = results.filter((r) => r[0] === 'FAIL');
for (const [s, n, i] of results) console.log(s, n, i ? `(${i})` : '');
// --- the later shrines share the yoni: each level opens its own only
{ const W = await setup((S) => { S.place('ruins/yoni', 0, 4, { yaw: 180 }); for (const [k, x] of [['base', -2], ['middle', 0], ['top', 2]]) S.place(`sacred/lingam_${k}`, x, 0.9); });
  W.run(0.1); const B = W.game.services.build, X = B.sites.get('broken'), T = ['base', 'middle', 'top'].map((k) => W.thing(`sacred/lingam_${k}`)), D = W.game.services.destruction;
  check('only the shrine whose pieces are here opens', [...B.sites.keys()].join() === 'broken', [...B.sites.keys()].join());
  const kg = T.map((t) => D.mass(t)); check('one can drag each piece of the broken lingam', kg.every((k) => k > 40 && k < DRAG.carry), kg.map((k) => k.toFixed(0)).join(' '));
  const set = (i) => { let t = T[i]; if (!t.body) t = T[i] = D.release(t); const p = X.slots[0].p; t.body.position.set(p.x, p.y + 0.4, p.z - 1); W.game.systemOf('BuildSystem').drop(W.game, W.id, t); W.run(2.2); return !!X.slots[i].piece; };
  check('the top waits for what is under it', !set(2) && B.slotFor(T[2]).waits === 'the middle of the lingam', B.slotFor(T[2]).waits);
  const ok = [set(0), set(1), set(2)], tops = X.slots.map((s, i) => s.p.y + T[i].model.max[1]), feet = X.slots.map((s) => s.p.y);
  check('then foot, middle and top make one stone', ok.every(Boolean) && X.done && W.of('build.complete').length === 1 && feet[1] < tops[0] && feet[2] < tops[1] && Math.abs(tops[2] - X.slots[0].p.y - 1.085) < 0.02, `${(tops[2] - feet[0]).toFixed(3)} m`); }
{ const W = await setup(one('sacred/crystal_lingam', 1.2)); W.run(0.1); const D = W.game.services.destruction, t = W.thing('sacred/crystal_lingam'), kg = D.mass(t);
  check('the crystal takes four', kg > DRAG.carry * 3 && kg <= DRAG.carry * 4, `${kg.toFixed(0)} kg`); }

console.log(`${results.length - fail.length}/${results.length} passed`);
process.exit(fail.length ? 1 : 0);
