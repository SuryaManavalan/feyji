// The crew who come along (npm run test:crew): every clip the game can ask of them is in their model, no pose ever has a part of the bind pose in it,
// they follow with room, hide from a fight, and carry a stone as one with the player.
import * as THREE from 'three';
import fs from 'node:fs';
import { openLevel } from './lib/level.mjs';
import { Animator } from '../src/animation/Animator.js';
import { AnimationSystem } from '../src/animation/AnimationSystem.js';
import { MotionData } from '../src/animation/MotionData.js';
import { whole, nearest } from '../src/animation/fallback.js';
import { CUTSCENES } from '../src/content/cutscenes.js';
import { DIALOGUE } from '../src/content/dialogue.js';
import { at } from '../src/world/levels/axis.js';
import { extents, pace } from '../src/gameplay/carry.js';
import { BoxCollider } from '../src/physics/index.js';

const results = [], check = (n, ok, i = '') => results.push([ok ? 'ok  ' : 'FAIL', n, i]);
const CREW = ['ship_master', 'ship_cook', 'oarsman', 'helmsman'], meta = Object.fromEntries(CREW.map((c) => [c, JSON.parse(fs.readFileSync(new URL(`../public/models/${c}.json`, import.meta.url)))]));
const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

// --- clips. What each state shows: the animator with a model that has nothing but clip names, driven by the real AnimationSystem
class Mixer {
  constructor(durations) { this.d = durations; this.short = 0; this.nan = 0; }
  has(c) { return c in this.d; } duration(c) { return this.d[c] ?? 0; } sampleQuat() { return null; }
  apply(S) { const sum = { up: 0, lo: 0 }; for (const s of S) { if (!Number.isFinite(s.t) || !Number.isFinite(s.w)) this.nan++; if (!this.has(s.clip)) continue; if (s.layer !== 'lo') sum.up += s.w; if (s.layer !== 'up') sum.lo += s.w; } if (Math.min(sum.up, sum.lo) < 0.98) this.short++; this.last = S; }
}
const dress = (L, id, m) => { const mixer = new Mixer(m.durations), root = new THREE.Group(), a = new Animator({ root, bones: {}, attached: {} }, mixer, new MotionData(m)); L.W.add(id, 'model', { root, bones: {}, attached: {} }); L.W.add(id, 'animator', a); return a; };
{
  const has = (l) => (c) => l.includes(c);
  check('a missing clip falls back to its nearest', nearest('run_l', has(['idle', 'walk'])) === 'walk' && nearest('crouch_idle', has(['idle'])) === 'idle' && nearest('walk@polearm', has(['idle', 'walk'])) === 'walk');
  const S = whole([{ clip: 'run', t: 0, w: 1, layer: 'both' }], has(['idle']), { clip: 'idle', t: 0 }); check('and never leaves a part of the bind pose', S.length === 2 && S.every((s) => s.clip === 'idle' && s.w === 1));
  const poor = new Animator({ root: new THREE.Group(), bones: {} }, new Mixer({ idle: 1, walk: 1 }), new MotionData({ durations: { idle: 1, walk: 1 }, locomotion: { walk: { angle: 0, speed: 1, set: 'walk' } } }));
  for (const o of [{ speed: 5 }, { speed: 5, moveAngle: 3 }, { speed: 0, crouched: true }, { speed: 2, crouched: true }, { speed: 0, grounded: false, vy: -9, airTime: 2 }]) for (let i = 0; i < 30; i++) poor.update(1 / 60, { walk: 1.5, run: 5.5, crouch: 3, vy: 0, grounded: true, moveAngle: 0, ...o });
  check('someone who can only stand and walk is whole while they run, crouch and fall', !poor.mixer.short && !poor.mixer.nan, `${poor.mixer.short} ${poor.mixer.nan}`);
}
{ // everything the systems can ask of whoever comes along: found in the sources, so a new state is noticed here
  const src = (f) => fs.readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8'), names = new Set();
  for (const f of ['animation/AnimationSystem.js', 'animation/Animator.js', 'gameplay/abilities/mantle.js', 'gameplay/abilities/turnInPlace.js', 'gameplay/systems/HitReactionSystem.js']) for (const [, n] of src(f).matchAll(/'([a-z]+(?:_[a-z0-9]+)*)'/g)) if (n in player().durations) names.add(n);
  for (const s of ['walk', 'run', 'crouch']) for (const d of ['', '_b', '_l', '_r']) names.add(s + d);
  const theirs = [...names].filter((n) => !/^(attack|draw|ranged|throw)/.test(n));               // they never fight
  for (const c of CREW) { const no = theirs.filter((n) => !(n in meta[c].durations)); check(`${c} has every clip that can be asked of them`, theirs.length > 25 && !no.length, no.join(' ') || theirs.length); }
  const acts = []; const dig = (o) => { if (!o || typeof o !== 'object') return; if (o.act?.clip) acts.push([o.act.who, o.act.clip]); if (typeof o.clip === 'string' && o.who) acts.push([o.who, o.clip]); Object.values(o).forEach(dig); }; dig(CUTSCENES); dig(DIALOGUE);
  const gone = acts.filter(([w, c]) => meta[w] && !(c in meta[w].durations)); check('and every clip a scene asks for', acts.length > 3 && !gone.length, gone.join(' ') || acts.length);
}
function player() { return JSON.parse(fs.readFileSync(new URL('../public/models/chola_warrior.json', import.meta.url))); }

// --- the last island with all four
const only = process.argv[2], L = await openLevel('king'), { W } = L, A = new AnimationSystem(); A.init(L.game);
{ const hp = W.get(L.pid, 'health'); hp.hp = hp.max = 1e6; for (const [id] of W.query('quarry')) L.game.events.emit('damage', { id, source: L.pid, amount: 1e4 }); }
L.run(0.2);
const crew = CREW.map((c) => L.named(c)), anims = crew.map((id, i) => dress(L, id, meta[CREW[i]])), bodies = crew.map((id) => W.get(id, 'body')); dress(L, L.pid, player());
const C = (i) => W.get(crew[i], 'companion'), join = (n) => crew.forEach((id, i) => { if (i < n) { if (!W.has(id, 'companion')) W.add(id, 'companion', { nav: {}, time: 0, helping: null }); } else W.remove(id, 'companion'); });
const skip = () => { while (L.game.services.cutscene.active) { L.game.services.cutscene.skip(); L.game.fixed(1 / 60); } };
const run = (sec, fn) => L.run(sec, (i) => { fn?.(i); A.update(L.game, 1 / 60, 1); });
const gather = (x, z) => { L.put(x, z); bodies.forEach((b, i) => { const g = L.physics.raycastDown(x, L.b.position.y + 3, z, 9); b.position.set(x - 1.5 + i, (g?.point.y ?? L.b.position.y) + 0.1, z - 2); b.velocity.set(0, 0, 0); }); };
skip(); join(4); const ROAD = [at(48, 0), at(60, 0)], dirTo = (a, b) => Math.atan2(b[0] - a[0], b[1] - a[1]);
W.get(L.pid, 'health').hp = 1e6;

// following
{ gather(...ROAD[0]); L.I.aimYaw = dirTo(...ROAD); run(3); let near = 9, close = 0, front = 0, n = 0;
  run(2.0, () => { L.I.move.set(0, 1); }); run(1, () => L.I.move.set(0, 0)); run(3, () => bodies.forEach((b) => { const d = flat(b.position, L.b.position); near = Math.min(near, d); n++; if (d < 1.6) close++; }));
  const D = bodies.map((b) => flat(b.position, L.b.position)), rel = bodies.map((b) => wrap(Math.atan2(b.position.x - L.b.position.x, b.position.z - L.b.position.z) - L.b.position.y * 0 - W.get(L.pid, 'mover').facing));
  check('they follow with room between', close === 0 && Math.max(...D) < 11, D.map((d) => d.toFixed(1)).join(' '));
  let gap = 9; for (let i = 0; i < 4; i++) for (let k = i + 1; k < 4; k++) gap = Math.min(gap, flat(bodies[i].position, bodies[k].position)); check('not in a heap', gap > 0.75, gap.toFixed(2));
  // walking at them: they make way
  const t = bodies[0].position.clone(); L.I.aimYaw = Math.atan2(t.x - L.b.position.x, t.z - L.b.position.z); let hit = 9; run(1.3, () => { L.I.move.set(0, 0.7); hit = Math.min(hit, flat(bodies[0].position, L.b.position)); }); L.I.move.set(0, 0); check('and make way for the player', hit > 0.55, hit.toFixed(2)); }
// a fight
{ gather(...ROAD[0]); run(1); const foe = [...W.query('quarry', 'health')].find(([, , h]) => !h.dead)?.[0] ?? (await (async () => { const { spawnCharacter } = await import('../src/gameplay/spawn.js'); return spawnCharacter(L.game, 'cannibal_brute', { position: L.b.position.clone(), tags: { npc: {} } }); })()), fb = W.get(foe, 'body'), fh = W.get(foe, 'health'); fh.dead = false; fh.hp = fh.max = 1e6;
  fb.position.copy(L.b.position); fb.position.x += Math.sin(L.I.aimYaw) * 3; fb.position.z += Math.cos(L.I.aimYaw) * 3; const hold = fb.position.clone();
  let front = 0; run(7, (i) => { fb.position.copy(hold); if (i % 60 === 0) L.game.events.emit('damage', { id: foe, source: L.pid, amount: 1, dir: { x: 0, z: 1 } }); if (i > 180) bodies.forEach((b) => { if (flat(b.position, L.b.position) < 3) front++; }); });
  check('in a fight they get out of it', !front && bodies.every((b) => flat(b.position, hold) > 4.5), bodies.map((b) => flat(b.position, hold).toFixed(1)).join(' '));
  check('and crouch in hiding', crew.filter((id) => W.get(id, 'mover').crouched).length >= 2, crew.map((id, i) => `${C(i).state}${W.get(id, 'mover').crouched ? '*' : ''}`).join(' '));
  let up = 0, down = 0; run(8, (i) => { fb.position.copy(hold); if (i % 60 === 0) L.game.events.emit('damage', { id: foe, source: L.pid, amount: 1, dir: { x: 0, z: 1 } }); if (W.get(crew[1], 'mover').crouched) down++; else up++; }); check('one looks out now and then', up > 20 && down > up, `${(up / 60).toFixed(1)} s up, ${(down / 60).toFixed(1)} s down`);
  L.game.events.emit('damage', { id: foe, source: L.pid, amount: 1e7 }); fb.position.y -= 50; L.game.events.emit('despawn', { id: foe }); W.destroy(foe); L.physics.remove(fb);
  run(14); check('when it is calm they come back', bodies.every((b) => flat(b.position, L.b.position) < 11) && crew.every((id) => !W.get(id, 'mover').crouched), bodies.map((b) => flat(b.position, L.b.position).toFixed(1)).join(' ')); }
// a hard blow, a fall, a climb: only to see their clips
{ L.game.events.emit('damage', { id: crew[0], source: null, amount: 1, dir: { x: 0, z: 1 } }); bodies[1].position.y += 7; bodies[1].grounded = false; run(2);
  for (const id of crew) W.get(id, 'intent').pressed.add('jump'); run(1.5); }

// --- carrying: the crystal, with nobody to four of them, on flat ground, turning
skip(); const crystal = () => { const t = L.S.placements().find((x) => x.id === 'sacred/crystal_lingam') ?? L.S.placements().find((x) => x.id === 'ruins/lingam'); return t.becomes ?? t; };
const speeds = [], site = [...L.game.service('build').sites.values()][0]; if (site) site.locked = 'later'; const D = () => W.get(L.pid, 'dragging');
const home = at(56, 0), along = dirTo(...ROAD);
const weigh = (b, kg) => { b.invInertia.multiplyScalar(b.mass / kg); b.mass = kg; b.invMass = 1 / kg; };
async function haul(kind, helpers, kg, { sec = 2.2, turn = true, pin = false } = {}) {
  join(helpers); const t = kind(); if (!t.body) L.game.service('destruction').release(t); const T = kind(), b = T.body, half = extents(b).half; weigh(b, kg);
  b.position.set(home[0], L.g(...home) + 1.2, home[1]); b.quaternion.setFromEuler(new THREE.Euler(Math.PI / 2, 0, -along, 'YXZ')); b.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(Math.sin(along), 0, Math.cos(along))); b.velocity.set(0, 0, 0); b.angular.set(0, 0, 0); b.wake(); b.sync(); run(1.5);
  const reach = half.y + 0.7, x = b.position.x + Math.sin(along) * reach, z = b.position.z + Math.cos(along) * reach; L.put(x, z); L.I.equip = null; bodies.forEach((q, i) => { q.position.set(x + Math.cos(along) * (i - 1.5) + Math.sin(along) * 3, L.b.position.y + 0.1, z - Math.sin(along) * (i - 1.5) + Math.cos(along) * 3); });
  L.I.aimYaw = along + Math.PI; L.I.aimPitch = 0; run(0.6); L.I.pressed.add('fire'); L.I.held.add('fire'); let held = null; run(5.5, () => { if (!pin) return; if (!held) { const i = crew.slice(0, helpers).findIndex((_, i) => C(i).goal?.kind === 'far'); if (i >= 0) held = [bodies[i], bodies[i].position.clone()]; } else held[0].position.copy(held[1]); });      // pin: whoever goes for the far end can't get there
  const R = { held: !!D().thing, holders: b.holders?.size ?? 0, lift: D().lift?.up ?? 0, low: 9, slip: 0, hands: 0, bump: 9, tilt: 0 };
  const p0 = L.b.position.clone(); let time = 0; run(sec, () => { L.I.move.set(0, -1); time += 1 / 60; if (D().lift) { crew.slice(0, helpers).forEach((id, i) => { const c = C(i); if (!c.slot) return; R.slip = Math.max(R.slip, Math.abs(Math.hypot(bodies[i].velocity.x, bodies[i].velocity.z) - Math.hypot(b.velocity.x, b.velocity.z))); const h = c.hands[0].clone().applyQuaternion(b.quaternion).add(b.position); R.hands = Math.max(R.hands, flat(h, bodies[i].position)); R.bump = Math.min(R.bump, flat(bodies[i].position, L.b.position)); }); R.low = Math.min(R.low, b.position.y - L.g(b.position.x, b.position.z)); } });
  R.speed = flat(p0, L.b.position) / time; const y0 = L.I.aimYaw; R.way = flat(p0, L.b.position); R.rise = L.b.position.y - p0.y; R.lifted = D().lift?.up ?? 0; if (turn) run(2, (i) => { L.I.aimYaw = y0 + Math.min(1.2, i / 60); L.I.move.set(0, -0.6); }); R.turned = crew.slice(0, helpers).filter((_, i) => C(i).slot).length; R.after = b.holders?.size ?? 0;
  L.I.move.set(0, 0); L.I.held.delete('fire'); run(0.15); const v = b.velocity.y; run(2.6); R.down = b.position.y - L.g(b.position.x, b.position.z); R.drop = v; R.free = !b.holders?.size && crew.slice(0, helpers).every((_, i) => !C(i).hands); R.away = Math.min(9, ...bodies.slice(0, helpers).map((q) => flat(q.position, b.position))); return R;
}
const show = (R) => Object.entries(R).map(([k, v]) => `${k} ${typeof v === 'number' ? v.toFixed(2) : v}`).join(', ');
if (site) { const R = await haul(crystal, 2, 1700); check('two are not enough for the crystal', !R.held && !R.lift, show(R));
  const P = await haul(crystal, 2, 176, { pin: true, turn: false }); check('if the one for the far end can\'t get there, another takes it', P.held && P.holders === 2 && P.lift > 0.9, show(P));
  const three = await haul(crystal, 3, 1700), four = await haul(crystal, 4, 1700);
  check('with three it leaves the ground, with four it goes faster', three.lift === 1 && three.low > 0.6 && four.speed > three.speed * 1.05 && three.speed > 1.2, `${three.speed.toFixed(2)} ${four.speed.toFixed(2)} m/s`);
  check('their hands stay on it and their feet keep its pace', four.hands < 0.85 && four.slip < 1.2 && four.holders === 5, show(four));
  check('nobody walks into the player', four.bump > 0.75 && three.bump > 0.75, `${three.bump.toFixed(2)} ${four.bump.toFixed(2)}`);
  check('it turns with them', four.turned >= 3, four.turned);
  check('let go it is set down and they step away', four.free && four.down < 0.8 && four.drop > -2.2 && four.away > 0.6, show(four)); }
// a gate hardly wider than the stone, then five steps up, with one to four of them
if (site) { const f = [Math.sin(along), Math.cos(along)], q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), along), put = (d, l, y, hx, hy, hz) => { const x = home[0] + f[0] * d + f[1] * l, z = home[1] + f[1] * d - f[0] * l, c = new BoxCollider(new THREE.Vector3(x, L.g(...home) + y, z), new THREE.Vector3(hx, hy, hz), q); L.physics.add(c); return c; };
  const reach = 2.6, posts = [put(reach + 3, 1.3, 1.2, 0.5, 1.6, 0.4), put(reach + 3, -1.3, 1.2, 0.5, 1.6, 0.4)], got = [];
  for (const [n, kg] of [[1, 176], [2, 700], [3, 1700], [4, 1700]]) { const R = await haul(crystal, n, kg, { sec: 7, turn: false }); if (process.env.V) console.log(n, show(R), L.of('drag.end').slice(-1)[0]?.reason, D().focus && { heavy: D().focus.heavy, id: D().focus.thing.id }); got.push([n, R.way, R.held, R.lifted, R.after]); }
  check('through a narrow gate, one to four helpers', got.every(([, way, held, up]) => way > 7 && held && up > 0.9), got.map((g) => g.map((v) => (typeof v === 'number' ? +v.toFixed(1) : v)).join('/')).join(' '));
  for (const c of posts) L.physics.remove(c); const steps = [0, 1, 2, 3, 4].map((i) => put(reach + 3 + i * 0.45 + 5, 0, (i + 1) * 0.22 - 1, 2.5, 1, 5)), up = [];
  for (const [n, kg] of [[1, 176], [4, 1700]]) { const R = await haul(crystal, n, kg, { sec: 5, turn: false }); up.push([n, R.way, R.rise, R.held, R.lifted, R.after]); }
  check('and up steps', up.every(([, way, rise, held, l]) => way > 5 && rise > 0.8 && held && l > 0.9), up.map((g) => g.map((v) => (typeof v === 'number' ? +v.toFixed(1) : v)).join('/')).join(' ')); for (const c of steps) L.physics.remove(c); }
{ const v = [0, 1, 2, 3, 4].map((n) => pace(176, 1, n)); check('every helper makes a lingam clearly faster', v.every((x, i) => !i || x > v[i - 1] * 1.05) && v[1] > v[0] * 1.25, v.map((x) => (x * 5.5 * 0.75).toFixed(1)).join(' ') + ' m/s'); }

// --- and through all of it
for (const [i, a] of anims.entries()) check(`${CREW[i]} was never without a clip, nor a pose without a part`, !a.missing.size && !a.mixer.short && !a.mixer.nan, `${[...a.missing].join(' ')} ${a.mixer.short} ${a.mixer.nan}`);
for (const r of results) console.log(...r.slice(0, 2), r[2] !== '' ? `(${r[2]})` : '');
const bad = results.filter((r) => r[0] === 'FAIL').length; console.log(`${results.length - bad}/${results.length} passed`); process.exit(bad ? 1 : 0);
