// Talking, headless (npm run test:dialogue): the written trees (every word reachable, no dead ends, only sounds the voices know), the
// talk itself through the real systems and Intent, what it gives, and the crew: where they stand and that nobody can hurt them.
import { HUNTS } from '../src/content/hunts.js';
import { KINDS } from '../src/content/collectibles.js';
import * as THREE from 'three';
import fs from 'node:fs';
import { Game } from '../src/core/Game.js';
import { clearSide } from '../src/camera/CameraSystem.js';
import { PhysicsWorld, HeightfieldCollider, CylinderCollider } from '../src/physics/index.js';
import { PhysicsSystem } from '../src/physics/PhysicsSystem.js';
import { MovementSystem } from '../src/gameplay/systems/MovementSystem.js';
import { CombatSystem } from '../src/gameplay/systems/CombatSystem.js';
import { EquipmentSystem } from '../src/gameplay/systems/EquipmentSystem.js';
import { IntentSystem } from '../src/gameplay/systems/IntentSystem.js';
import { HitReactionSystem } from '../src/gameplay/systems/HitReactionSystem.js';
import { HealthSystem } from '../src/gameplay/systems/HealthSystem.js';
import { HuntSystem, startHunt } from '../src/gameplay/modes/hunt.js';
import { DialogueSystem, CONDITIONS, EFFECTS, holds, BARK } from '../src/gameplay/systems/DialogueSystem.js';
import { DIALOGUE } from '../src/content/dialogue.js';
import { crew } from '../src/content/crew.js';
import { VOICES } from '../src/content/voices.js';
import { score } from '../src/audio/voice/speak.js';
import { SHIP } from '../src/world/island/landing.js';
import { SEA } from '../src/world/island/terrain.js';
import items from '../src/content/items.js';
import characters from '../src/content/characters.js';

const PUBLIC = new URL('../public', import.meta.url).pathname;
globalThis.fetch = async (u) => ({ ok: true, json: async () => JSON.parse(fs.readFileSync(PUBLIC + u, 'utf8')) });
const results = [], check = (name, ok, info = '') => results.push([ok ? 'PASS' : 'FAIL', name, info]);
const L = (x) => (x == null ? [] : Array.isArray(x) ? x : [x]);

// ---- the writing
// what an island's story sets (content/hunts.js; gameplay/systems/QuestSystem.js)
const STORY = new Set([...[1, 2, 3, 4, 5].map((n) => `lamps_${n}`), ...Object.keys(KINDS).map((k) => `found_${k}`), 'freed', 'bridge', ...Object.values(HUNTS).flatMap((h) => (h.story?.beats ?? []).flatMap((b) => [b.do.flag ?? []].flat()))]);
for (const [name, T] of Object.entries(DIALOGUE)) {
  const N = T.nodes, bad = [], seen = new Set(), go = (id) => { if (id == null || seen.has(id)) return; seen.add(id); const n = N[id]; if (!n) { bad.push(`no node ${id}`); return; } go(n.to); for (const o of n.options ?? []) go(o.to); };
  T.start.forEach((e) => go(e.to));
  check(`${name}: every node exists and can be reached`, !bad.length && seen.size === Object.keys(N).length, [...bad, ...Object.keys(N).filter((k) => !seen.has(k))].join(', '));
  // from every node some way of answering (with nothing conditional or spent) ends the talk
  const ends = new Set(); for (let grew = true; grew;) { grew = false; for (const [id, n] of Object.entries(N)) if (!ends.has(id) && ((!n.to && !n.options) || ends.has(n.to) || (n.options ?? []).some((o) => !o.if && !o.once && (!o.to || ends.has(o.to))))) { ends.add(id); grew = true; } }
  check(`${name}: every talk can be ended`, ends.size === Object.keys(N).length, Object.keys(N).filter((k) => !ends.has(k)).join(', '));
  const conds = [...T.start, ...T.barks, ...Object.values(N).flatMap((n) => n.options ?? [])].flatMap((x) => Object.keys(x.if ?? {}));
  const fx = Object.values(N).flatMap((n) => [n, ...(n.options ?? [])]).flatMap((x) => Object.keys(x.do ?? {}));
  check(`${name}: only conditions and effects that exist`, conds.every((c) => c in CONDITIONS) && fx.every((e) => e in EFFECTS), [...conds, ...fx].filter((c) => !(c in CONDITIONS) && !(c in EFFECTS)).join(', '));
  const set = new Set([...STORY, ...Object.values(N).flatMap((n) => [n, ...(n.options ?? [])]).flatMap((x) => L(x.set))]);
  const asked = [...T.start, ...T.barks, ...Object.values(N).flatMap((n) => n.options ?? [])].flatMap((x) => [...L(x.if?.flag), ...L(x.if?.not)]);
  check(`${name}: every flag asked about is set somewhere`, asked.every((f) => set.has(f)), asked.filter((f) => !set.has(f)).join(', '));
  check(`${name}: the talk and the barks always have something to say`, !T.start.at(-1).if && !T.barks.at(-1).if);
  const lines = [...Object.values(N).flatMap((n) => L(n.say)), ...T.barks.flatMap((b) => b.lines), ...T.hurt];
  check(`${name}: lines are plain text of a readable length`, lines.every((l) => /^[\x20-\x7e]+$/.test(l) && l.length <= 135), lines.filter((l) => !/^[\x20-\x7e]+$/.test(l) || l.length > 135).map((l) => `${l.length}: ${l}`).join(' | '));
  check(`${name}: at most six answers at once`, Object.values(N).every((n) => (n.options ?? []).length <= 6));
}
const people = crew();
check('the crew are characters with voices and words', people.length >= 3 && people.every((p) => p.who in VOICES && p.tree in DIALOGUE));
check('each voice can say their words', people.every((p) => score(L(DIALOGUE[p.tree].nodes[DIALOGUE[p.tree].start.at(-1).to].say)[0], VOICES[p.who]).phones.length > 5));
const onMain = (p) => Math.abs(p.position[1] - (SEA + SHIP.main)) < 0.3;
{ const t = SHIP.yaw * Math.PI / 180, local = people.map((p) => { const x = p.position[0] - SHIP.x, z = p.position[2] - SHIP.z; return [x * Math.cos(t) - z * Math.sin(t), x * Math.sin(t) + z * Math.cos(t)]; });
  check('the crew stand on the deck, clear of the gate', local.every(([x, z], i) => Math.abs(x) < SHIP.length / 2 && Math.abs(z) < SHIP.beam - 0.4 && !(onMain(people[i]) && x > -0.95 && x < 0.45 && z > 0.2)), local.map((p) => p.map((v) => v.toFixed(1))).join(' '));
  check('and nobody blocks the stairs', local.every(([x, z]) => SHIP.stairs.every(([, sz, x0, x1]) => Math.abs(z - sz) > 0.65 || x > x0 + 0.4 || x < x1 - 0.4))); }

// ---- a talk, through the systems
const TREE = { t: { name: 'T', role: 'r', start: [{ if: { flag: 'met' }, to: 'again' }, { to: 'one' }], barks: [{ if: { hurt: true }, lines: ['You are hurt'] }, { lines: ['Hey'] }], hurt: ['Ow'],
  nodes: { one: { set: 'met', say: ['first', 'second'], to: 'ask' }, again: { say: 'again', to: 'ask' },
    ask: { say: 'ask', options: [{ text: 'food', to: 'food' }, { text: 'secret', to: 'secret', if: { flag: 'fed' }, once: true }, { text: 'bye' }] },
    food: { set: 'fed', do: { heal: 30, ammo: { pebble: 5 } }, say: 'eat', to: 'ask' }, secret: { say: 'psst', to: 'ask' } } } };
async function setup() {
  const game = new Game(), physics = game.provide('physics', new PhysicsWorld({ gravity: -22 })); physics.add(new HeightfieldCollider(() => 0));
  await game.use(items); await game.use(characters);
  const D = new DialogueSystem(TREE);
  for (const S of [new HealthSystem(), new HuntSystem(), D, new EquipmentSystem(), new CombatSystem(), new HitReactionSystem(), new MovementSystem(), new PhysicsSystem(), new IntentSystem()]) game.addSystem(S);
  const ev = []; game.events.on('*', (t, p) => ev.push([t, p]));
  const pid = await startHunt(game, { start: { at: [0, 0], facing: 0 }, player: { health: 100 }, quarry: { archetype: 'chola_warrior', spots: [[30, 30, 0]] },
    people: [{ who: 'chola_warrior', tree: 't', position: [0, 0, 2], facing: Math.PI }] }, { character: 'chola_warrior' });
  await new Promise((r) => setTimeout(r, 30));
  const W = game.world, I = W.get(pid, 'intent'), id = W.first('talk')[0], S = game.services.dialogue, body = W.get(pid, 'body');
  const run = (sec, fn) => { for (let i = 0; i < Math.round(sec * 60); i++) { fn?.(); game.fixed(1 / 60); } };
  const talk = (x) => { I.talk = x; run(1 / 60); }, press = () => { I.pressed.add('interact'); run(1 / 60); };
  I.aimYaw = 0; run(0.2);
  return { game, W, I, pid, id, S, body, run, talk, press, of: (t) => ev.filter((e) => e[0] === t).map((e) => e[1]) };
}
{ const s = await setup();
  check('someone in front can be spoken to', s.S.focus === s.id); s.I.aimYaw = Math.PI; s.run(0.1); check('but not behind your back', s.S.focus === null); s.I.aimYaw = 0; s.run(0.1);
  s.press(); const A = s.S.active;
  check('interact opens the talk at its start', A?.text === 'first' && A.options === null);
  s.talk('next'); const p2 = s.S.active.text; s.talk('next');
  check('next turns the page, then goes on to the answers', p2 === 'second' && s.S.active.text === 'ask' && s.S.active.options.length === 2, s.S.active.options?.map((o) => o.text).join(', '));
  s.talk('next'); check('next does not answer for you', s.S.active?.text === 'ask'); s.talk({ choose: 9 }); check('an answer that is not there does nothing', s.S.active?.text === 'ask');
  s.W.get(s.pid, 'health').hp = 50; const n0 = s.W.get(s.pid, 'equipment').ammo.pebble; s.talk({ choose: 0 });
  check('a node can heal and give', s.W.get(s.pid, 'health').hp === 80 && s.W.get(s.pid, 'equipment').ammo.pebble === n0 + 5 && s.of('dialogue.effect').length === 2);
  s.talk('next'); const three = s.S.active.options.map((o) => o.text).join(); s.talk({ choose: 1 }); s.talk('next');
  check('what was learnt opens an answer, once', three === 'food,secret,bye' && s.S.active.options.map((o) => o.text).join() === 'food,bye', `${three} then ${s.S.active.options.map((o) => o.text)}`);
  const at = s.body.position.clone(); s.I.move.set(0, 1); s.I.pressed.add('fire'); s.I.pressed.add('jump'); s.run(0.5, () => s.I.move.set(0, 1));
  check('nobody wanders off or swings in the middle of a talk', at.distanceTo(s.body.position) < 0.05 && !s.of('attack.start').length && !s.of('jump.start').length);
  s.talk({ choose: 1 }); check('goodbye ends it', !s.S.active && s.of('dialogue.end').at(-1).reason === 'done');
  s.run(0.1); s.press(); check('next time they know you', s.S.active?.text === 'again');
  s.game.events.emit('damage', { id: s.pid, source: null, amount: 5, dir: { x: 0, z: 1 } }); check('a blow breaks it off', !s.S.active && s.of('dialogue.end').at(-1).reason === 'broken');
}
{ const s = await setup(), E = s.W.get(s.pid, 'equipment'), held = E.held; s.press(); s.run(0.1); const down = E.held; s.talk('leave'); check('you can leave at any time', !s.S.active); s.run(0.1);
  check('the weapon goes down for a talk and comes back', held === 'spear' && down === null && E.held === held); }
{ const s = await setup(), H = s.W.get(s.id, 'health'), hp = H.hp;
  s.I.equip = 'sword'; s.run(0.2); s.I.pressed.add('fire'); s.body.position.set(0, 0, 0.9); s.run(1);
  s.game.events.emit('damage', { id: s.id, source: s.pid, amount: 500, knockback: true, dir: { x: 0, z: 1 } }); s.run(1);
  check('a friend takes no harm and stays put', H.hp === hp && !H.dead && !s.of('death').length && Math.hypot(s.W.get(s.id, 'body').position.x, s.W.get(s.id, 'body').position.z - 2) < 0.1);
  check('but says something about it', s.of('bark').some((b) => b.text === 'Ow')); }
{ const s = await setup();
  s.body.position.set(0, 0, 0); s.run(2.5, () => { s.I.aimYaw = 0; s.I.move.set(0, 1); });
  const o = s.W.get(s.id, 'body').position, d = Math.hypot(s.body.position.x - o.x, s.body.position.z - o.z); check('people take up room', d > 0.5, `${d.toFixed(2)} m apart`); }
{ const s = await setup(); const near = s.of('bark').length;
  s.body.position.set(0, 0, -12); s.run(0.3); s.game.time += BARK.every; s.body.position.set(0, 0, -1); s.W.get(s.pid, 'health').hp = 20; s.run(0.3);
  check('they call out when you come near, about what they see', near === 1 && s.of('bark').at(-1).text === 'You are hurt', `${s.of('bark').map((b) => b.text)}`);
  s.body.position.set(0, 0, -5); s.run(0.2); s.body.position.set(0, 0, -1); s.run(0.3); check('and not again and again', s.of('bark').length === 2); }
{ const P = new PhysicsWorld(), me = { x: 0, y: 0, z: 0 }, other = { position: { x: 0, y: 0, z: 1.7 }, height: 1.7 };   // facing +z the right shoulder is at -x
  const open = [clearSide(P, me, other, 1), clearSide(P, me, other, -1)];
  P.add(new CylinderCollider(new THREE.Vector3(-0.25, 1, 0.5), 0.06, 1.2)); const post = [clearSide(P, me, other, 1), clearSide(P, me, other, -1)];
  check('the camera takes the shoulder that sees past a post', `${open}` === '1,-1' && `${post}` === '-1,-1', `${open} | ${post}`); }
check('conditions: dead players are still in their phase', holds({ phase: 'build' }, { hunt: { phase: 'dead', resume: 'build' }, flags: new Set() }));

for (const r of results) console.log(r[0], r[1].padEnd(64), r[2]);
const fails = results.filter((r) => r[0] === 'FAIL').length; console.log(`${fails} failures of ${results.length}`); process.exit(fails ? 1 : 0);
