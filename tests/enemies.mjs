// Enemies that fight (npm run test:enemies): the rules (turns, warnings, openings, what each weapon does to whom), and with --table how a simple
// player fares against each of them with every weapon.
import * as THREE from 'three';
import fs from 'node:fs';
import { Game } from '../src/core/Game.js';
import { PhysicsWorld, HeightfieldCollider } from '../src/physics/index.js';
import { PhysicsSystem } from '../src/physics/PhysicsSystem.js';
import { MovementSystem } from '../src/gameplay/systems/MovementSystem.js';
import { CombatSystem } from '../src/gameplay/systems/CombatSystem.js';
import { EquipmentSystem } from '../src/gameplay/systems/EquipmentSystem.js';
import { IntentSystem } from '../src/gameplay/systems/IntentSystem.js';
import { HealthSystem } from '../src/gameplay/systems/HealthSystem.js';
import { HitReactionSystem } from '../src/gameplay/systems/HitReactionSystem.js';
import { GuardSystem } from '../src/gameplay/systems/GuardSystem.js';
import { StaminaSystem } from '../src/gameplay/systems/StaminaSystem.js';
import { PerceptionSystem } from '../src/gameplay/systems/PerceptionSystem.js';
import { NpcBrainSystem } from '../src/gameplay/systems/NpcBrainSystem.js';
import { RangedSystem } from '../src/gameplay/systems/RangedSystem.js';
import { ProjectileSystem } from '../src/gameplay/systems/ProjectileSystem.js';
import { spawnCharacter } from '../src/gameplay/spawn.js';
import { spawnNpc } from '../src/gameplay/ai/index.js';
import items from '../src/content/items.js';
import characters from '../src/content/characters.js';

const PUBLIC = new URL('../public', import.meta.url).pathname;
globalThis.fetch = async (u) => ({ ok: true, json: async () => JSON.parse(fs.readFileSync(PUBLIC + u, 'utf8')) });
let fails = 0, n = 0;
const check = (name, ok, info = '') => { n++; if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${info !== '' ? `  (${info})` : ''}`); };
const V = (...a) => new THREE.Vector3(...a);

async function arena(foes, { held = null, hp = 100, at = null } = {}) {
  const game = new Game(), physics = game.provide('physics', new PhysicsWorld({ gravity: -22 })); physics.add(new HeightfieldCollider(() => 0));
  await game.use(items); await game.use(characters);
  for (const S of [GuardSystem, HealthSystem, PerceptionSystem, NpcBrainSystem, EquipmentSystem, RangedSystem, CombatSystem, ProjectileSystem, HitReactionSystem, MovementSystem, StaminaSystem, PhysicsSystem, IntentSystem]) game.addSystem(new S());
  const ev = []; game.events.on('*', (t, p) => ev.push({ t, at: game.time, ...p }));
  const pid = await spawnCharacter(game, 'chola_warrior', { position: V(0, 0, 0), tags: { localPlayer: {} } }), W = game.world;
  Object.assign(W.get(pid, 'health'), { hp, max: hp });
  const ids = []; for (const [i, k] of foes.entries()) { const a = (i - (foes.length - 1) / 2) * 0.5, p = at ?? [Math.sin(a) * 8, Math.cos(a) * 8]; ids.push(await spawnNpc(game, k, { position: V(p[0], 0, p[1]), facing: Math.atan2(-p[0], -p[1]) })); }
  const I = W.get(pid, 'intent'); I.equip = held;
  const run = (sec, fn) => { for (let i = 0, N = Math.round(sec * 60); i < N; i++) { if (fn?.(i) === false) return; game.fixed(1 / 60); } };
  return { game, W, pid, ids, I, ev, run, b: W.get(pid, 'body'), H: (id = pid) => W.get(id, 'health'), of: (t) => ev.filter((e) => e.t === t), B: (id) => W.get(id, 'brain') };
}
// a plain player: faces the nearest, steps in, strikes; careful: steps back out of a warning, and goes in when it is over
function bot(A, careful = true) {
  const { W, I, b } = A; let warned = -9;
  return () => {
    const live = A.ids.filter((i) => !A.H(i)?.dead); if (!live.length || A.H().dead) return false;
    const by = live.map((i) => [W.get(i, 'body').position.distanceTo(b.position), i]).sort((x, y) => x[0] - y[0]), [d, id] = by[0], p = W.get(id, 'body').position;
    I.aimYaw = Math.atan2(p.x - b.position.x, p.z - b.position.z); I.aimPitch = 0; I.held.clear();
    const threat = careful && by.some(([dd, i]) => dd < 4 && A.B(i)?.state === 'attack'); if (threat) warned = A.game.time;
    const item = A.game.registry('item'), held = W.get(A.pid, 'equipment').held, reach = 0.55 + (held ? item.get(held).melee.reach : 0.75);
    const cb = W.get(A.pid, 'combat');
    I.move.set(0, threat && d < 3 && !cb.attack ? -1 : d > reach ? 1 : 0);
    if (d < reach + 0.25 && !cb.attack && !(threat && d < 1.2 && careful && Math.random() < 0)) I.pressed.add('fire'); else if (d < reach + 0.4) I.held.add('fire');
  };
}

if (process.argv.includes('--table')) {
  for (const [name, foes] of [['4 swarmers', Array(4).fill('cannibal_swarmer')], ['1 brute', ['cannibal_brute']], ['2 shields', ['cannibal_shield', 'cannibal_shield']], ['the king', ['cannibal_king']], ['2 darters', ['cannibal_darter', 'cannibal_darter']]]) for (const w of [null, 'spear', 'sword', 'mace', 'axe', 'maul']) {
    const A = await arena(foes, { held: w, hp: 1000 }); A.run(0.2); A.run(180, bot(A)); const left = A.ids.filter((i) => !A.H(i)?.dead).length;
    console.log(name.padEnd(11), String(w ?? 'fists').padEnd(6), `${A.game.time.toFixed(0)} s`.padStart(5), `took ${(1000 - A.H().hp).toFixed(0)}`.padStart(9), left ? `${left} left` : '', `blows ${A.of('damage').filter((e) => e.source === A.pid).length}`);
  }
  process.exit(0);
}

{ const A = await arena(Array(5).fill('cannibal_swarmer'), { hp: 1e5 }); let most = 0, close = 0, frames = 0;
  A.run(25, () => { const s = A.ids.map((i) => A.B(i)?.state); most = Math.max(most, s.filter((x) => x === 'attack').length); if (A.game.time > 6) { frames++; close += A.ids.filter((i) => A.W.get(i, 'body').position.length() < 1.6).length; } });
  check('a pack comes', A.ids.every((i) => A.B(i).state !== 'calm'));
  check('at most two attack at a time', most <= 2 && most > 0, most);
  check('the others keep off', close / frames < 2.6, (close / frames).toFixed(2));
  const blows = A.of('damage').filter((e) => e.id === A.pid); check('standing still gets you hurt, but not at once', blows.length > 6 && blows.length < 40, `${blows.length} blows in 25 s`);
  const starts = A.of('attack.start').filter((e) => e.id !== A.pid), warned = starts.every((s) => A.of('npc.windup').some((w) => w.id === s.id && s.at - w.at >= 0.4 && s.at - w.at < 3));
  check('every blow is announced', starts.length > 0 && warned, starts.length);
  check('they never hurt each other', !A.of('damage').some((e) => e.source !== A.pid && e.id !== A.pid)); }
{ const A = await arena(['cannibal_swarmer', 'cannibal_swarmer', 'cannibal_swarmer'], { hp: 1e5 }); A.run(0.1); for (const i of A.ids) A.W.remove(i, 'brain');
  for (const i of A.ids) { A.W.get(i, 'intent').move.set(0, 0); A.W.get(i, 'intent').held.clear(); }
  const set = () => A.ids.forEach((i, k) => { const a = (k - 1) * 0.85; A.W.get(i, 'body').position.set(Math.sin(a) * 1.4, 0, Math.cos(a) * 1.4); });
  const hits = (w) => { A.I.equip = w; A.run(0.6); set(); for (const i of A.ids) A.H(i).hp = 1000; const n0 = A.of('damage').length; A.I.aimYaw = 0; A.I.pressed.add('fire'); A.run(1); return new Set(A.of('damage').slice(n0).map((e) => e.id)).size; };
  const sp = hits('spear'), sw = hits('sword'); check('the sword sweeps through a pack, the spear takes one', sw === 3 && sp === 1, `sword ${sw}, spear ${sp}`); }
{ const A = await arena(['cannibal_brute'], { hp: 1e5 }), id = A.ids[0], b = A.W.get(id, 'body'); A.run(0.1);
  const hit = (weapon, knockback) => { const h0 = A.H(id).hp, p0 = b.position.clone(); A.game.events.emit('damage', { id, source: A.pid, amount: 20, knockback, dir: { x: 0, z: 1 }, zone: 'body', weapon }); const down = !!A.W.get(id, 'mover').stagger; A.run(0.35); return { lost: h0 - A.H(id).hp, back: b.position.z - p0.z, down }; };
  const brain = A.B(id); A.W.remove(id, 'brain'); A.W.get(id, 'intent').move.set(0, 0); A.W.get(id, 'intent').held.clear(); A.run(0.5); const m = hit('mace', true), s = hit('sword', false); A.W.stores.get('brain').set(id, brain);
  check('the club shoves the big one back; it never goes down', m.back > 1.2 && !m.down, m.back.toFixed(2)); check('blades do half as much', s.lost === 10 && m.lost > 25, `${s.lost}, ${m.lost}`);
  let seen = false; A.run(20, () => { if (brain.state === 'attack' && brain.time - brain.since > 0.3 && !seen) { seen = true; const n0 = A.of('damage').filter((e) => e.id === A.pid).length; hit('mace', true); A.broke = brain.state !== 'attack' && A.of('damage').filter((e) => e.id === A.pid).length === n0; return false; } });
  check('and breaks its swing', seen && A.broke);
  A.run(20, () => !(brain.openUntil > brain.time + 0.8)); const o = hit('sword', false); check('after a swing it stands open', o.lost === 18, o.lost); }
{ const A = await arena(['cannibal_brute'], { hp: 100 }); A.run(30, () => !A.of('damage').some((e) => e.id === A.pid)); const d = A.of('damage').find((e) => e.id === A.pid);
  check('its blow throws you', d?.knockback && !!A.W.get(A.pid, 'mover').stagger, d?.amount); }
{ const A = await arena(['cannibal_swarmer', 'cannibal_swarmer'], { hp: 40 }); A.run(60, () => !A.H().dead); A.run(6); check('they calm down when you are dead', A.H().dead && A.ids.every((i) => A.B(i).state === 'calm')); }
{ const A = await arena(['cannibal_darter', 'cannibal_darter', 'cannibal_darter'], { hp: 1e5 }); let most = 0, far = 0; const homes = A.ids.map((i) => A.W.get(i, 'body').position.clone());
  A.run(25, () => { most = Math.max(most, A.ids.filter((i) => A.B(i)?.state === 'aim').length); A.ids.forEach((i, k) => { far = Math.max(far, A.W.get(i, 'body').position.distanceTo(homes[k])); }); });
  const shots = A.of('ranged.fire').length, hits = A.of('damage').filter((e) => e.id === A.pid); check('the darters shoot, at most two aiming at once', shots > 5 && most === 2, `${shots} shots, ${most}`);
  check('a player who stands still is hit, and slowed', hits.length > shots * 0.7 && hits.every((e) => e.weapon === 'dart_pipe') && A.ev.length && !!hits[0].slow, `${hits.length} of ${shots}`); check('they stay on their ground', far < 6.5, far.toFixed(1));
  const n0 = A.of('ranged.fire').length, h0 = hits.length; A.I.held.clear(); A.run(25, () => { const w = A.ids.some((i) => A.B(i).state === 'aim' && A.B(i).time - A.B(i).since > 0.75); A.I.move.set(w ? 1 : 0, 0); if (A.b.position.length() > 6) A.b.position.set(0, A.b.position.y, 0); });
  const shots2 = A.of('ranged.fire').length - n0, hits2 = A.of('damage').filter((e) => e.id === A.pid).length - h0; check('a step aside at the last moment dodges most', hits2 < shots2 * 0.45, `${hits2} of ${shots2}`);
  A.run(20, () => !A.ids.some((i) => A.B(i).state === 'aim' && A.B(i).time - A.B(i).since > 0.3)); const id = A.ids.find((i) => A.B(i).state === 'aim'), n1 = A.of('ranged.fire').filter((e) => e.id === id).length; A.game.events.emit('damage', { id, source: A.pid, amount: 5, knockback: false, dir: { x: 0, z: 1 }, weapon: 'slingshot' }); A.run(0.9);
  check('a hit spoils the shot', A.of('ranged.fire').filter((e) => e.id === id).length === n1); }
{ const A = await arena(['cannibal_king'], { hp: 1e5 }), id = A.ids[0]; A.run(20, () => A.B(id).state !== 'circle'); const seen = [A.B(id).cfg.windup];
  for (const share of [0.6, 0.3]) { A.H(id).hp = A.H(id).max * share; A.run(0.1); seen.push(A.B(id).cfg.windup); check(`at ${share * 100}% he reels, open`, A.B(id).state === 'recover' && A.B(id).openUntil > A.B(id).time + 1); A.run(3); }
  check('the king fights in three phases, each faster', seen[0] > seen[1] && seen[1] > seen[2] && A.of('npc.phase').length === 2, seen.join(' ')); let far = 0; A.run(20, () => { if (A.B(id).state === 'attack') far = Math.max(far, A.W.get(id, 'body').position.distanceTo(A.b.position)); });
  check('in the last he comes from afar', far > 5, far.toFixed(1)); }
{ const A = await arena(['cannibal_brute'], { hp: 1000 }), G = A.W.get(A.pid, 'guard'), blow = (o = {}) => { const h0 = A.H().hp; A.game.events.emit('damage', { id: A.pid, source: A.ids[0], amount: 40, knockback: false, dir: { x: 0, z: -1 }, weapon: 'fists', ...o }); return h0 - A.H().hp; };
  A.W.remove(A.ids[0], 'brain'); A.run(0.5); A.H().regen = null; A.I.aimYaw = 0; const guard = (sec) => A.run(sec, () => { A.I.held.add('block'); });
  check('without a guard a blow hurts in full', blow() === 40); guard(0.1); check('a guard just raised parries', blow() === 0 && A.of('guard.parry').length === 1); guard(1); const st = A.W.get(A.pid, 'stamina'), s0 = st.value;
  check('held longer, it blocks: little harm, some stamina', blow() === 6 && st.value < s0, st.value.toFixed(2)); check('from behind it does nothing', blow({ dir: { x: 0, z: 1 } }) === 40);
  A.I.held.clear(); A.run(0.5); guard(0.05); A.I.held.clear(); A.run(0.05); guard(0.05); const n0 = A.of('guard.parry').length; blow(); check('hammering the key does not parry', A.of('guard.parry').length === n0);
  let broke = 0; for (let i = 0; i < 8 && !broke; i++) { blow({ knockback: true }); broke = A.of('guard.break').length; } check('out of stamina, the guard breaks', broke === 1 && !G.up); A.I.held.clear(); }
{ const A = await arena(['cannibal_brute'], { hp: 1000 }), id = A.ids[0]; let parried = false; A.run(30, () => { const a = A.W.get(id, 'combat').attack; A.I.held.clear(); const p = A.W.get(id, 'body').position; A.I.aimYaw = Math.atan2(p.x - A.b.position.x, p.z - A.b.position.z); if (a && !a.hit && a.hitAt - a.t < 0.15) A.I.held.add('block'); if (A.of('guard.parry').length) { parried = true; return false; } });
  check('the big one can be parried; then he stands open long', parried && A.B(id).state === 'recover' && A.H().hp === 1000, A.B(id).state); A.run(0.1); check('longer than after a miss', A.B(id).openUntil - A.B(id).time > 1.7); }
{ const hits = async (weapon, dmg, knockback) => { const A = await arena(['cannibal_shield'], { hp: 1e5 }), id = A.ids[0], H = A.H(id); H.hp = H.max = 1000; A.run(20, () => !(A.B(id).state === 'circle' && A.W.get(id, 'guard').up)); const hit = () => { const p = A.W.get(id, 'body').position.clone().sub(A.b.position).setY(0).normalize(), h0 = H.hp; A.game.events.emit('damage', { id, source: A.pid, amount: dmg, knockback, dir: { x: p.x, z: p.z }, weapon }); return h0 - H.hp; }; const first = hit(); A.run(0.1); return { first, second: hit(), G: A.W.get(id, 'guard') }; };
  const sp = await hits('spear', 25, false), ax = await hits('axe', 38, false), ml = await hits('maul', 45, true), mc = await hits('mace', 35, true);
  check('a shield stops the spear', sp.first === 0 && sp.second === 0 && !sp.G.broken); check('the axe needs two blows for it, the maul one', !!ax.G.broken && ax.first === 0 && ml.G.broken && ml.second > 0, `${ax.second} ${ml.second}`); check('the club knocks it aside for a moment', mc.first === 0 && mc.second > 0 && !mc.G.broken); }
console.log(`${fails} failures of ${n}`); process.exit(fails ? 1 : 0);
