// Sound, headless (npm run test:audio): every file the game asks for is built, and the music picks the right situation.
import * as THREE from 'three';
import fs from 'node:fs';
import { Game } from '../src/core/Game.js';
import { MOODS, moodsFor, airFor, LADDER, DREAD_MUSIC, ENERGY, WORLD_FX, AMBIENCE, MATERIAL_SOUNDS, GROUNDS } from '../src/content/audio.js';
import { MATERIALS } from '../src/content/materials.js';
import { WorldSounds, groundAt } from '../src/audio/WorldSounds.js';
import { levels } from '../src/audio/AmbienceSystem.js';
import { footfall } from '../src/audio/gait.js';
import { surfaceAt, inland, groundHeight, SEA } from '../src/world/island/terrain.js';
import { PhysicsWorld, HeightfieldCollider, BoxCollider } from '../src/physics/index.js';
import { surroundings } from '../src/audio/AudioSystem.js';
import { Music, energyStep, BAR, SLOT } from '../src/audio/Music.js';
const results = [], check = (n, ok, i = '') => results.push([ok ? 'PASS' : 'FAIL', n, i]);
const has = (f) => fs.existsSync(new URL(`../public/audio/${f}`, import.meta.url));
const clips = [...new Set([MOODS, ...['second', 'third', 'king'].map(moodsFor)].flatMap((X) => Object.values(X)).flatMap((m) => Object.values(m).flatMap((p) => p[0] ?? [])))];
const want = [...clips.map((c) => `music/${c}.mp3`), 'music/fill.mp3', 'fx/cascade.flac', 'fx/jackpot.flac', ...Array.from({ length: DREAD_MUSIC.visions }, (_, i) => `fx/vision${i}.flac`), ...WORLD_FX.map((n) => `fx/${n}.flac`), ...[...new Set([AMBIENCE, ...['second', 'third', 'king'].map(airFor)].flatMap((a) => Object.keys(a.beds)))].map((n) => `loops/${n}.mp3`), ...['pop', 'juicy', 'crit'].flatMap((k) => Array.from({ length: LADDER.rungs }, (_, i) => `fx/${k}${i}.flac`))];
check('every sound is built', want.every(has), want.filter((f) => !has(f)).join(' '));

for (const isle of ['second', 'third', 'king']) { const X = moodsFor(isle), all = Object.values(X).flatMap((m) => Object.values(m).flatMap((p) => p[0] ?? [])), tuned = all.filter((c) => /^(veena|calm|flute|bowls|pipe)/.test(c));
  check(`${isle}: every tune is in its own raga, and nothing under it clashes`, tuned.every((c) => c.endsWith(`_${isle}`)) && !all.some((c) => c === 'drone2' || c === 'low2') && Object.keys(X).join() === Object.keys(MOODS).join()); }
check('the first island sounds as it did', moodsFor('island') === MOODS && moodsFor() === MOODS && airFor('island') === AMBIENCE);

// --- energy
const grow = (s, sec, e = 0) => { for (let i = 0; i < sec * 60; i++) e = energyStep(e, 1 / 60, s); return e; };
check('a blow or two is not the action music', energyStep(0, 0, { blows: 2 }) < ENERGY.enter);
check('a good run is', grow({ sprinting: true }, 6) < ENERGY.enter && grow({ sprinting: true }, 11) >= ENERGY.enter, grow({ sprinting: true }, 8).toFixed(2));
check('standing near islanders alone is not', grow({ near: true }, 120) < ENERGY.enter && grow({ near: true }, 30) > ENERGY.travel, grow({ near: true }, 120).toFixed(2));

// --- the player on a pretend clock: what starts when
function rig(seed = 1) {
  let r = seed; const random = () => (r = (r * 16807) % 2147483647) / 2147483647, log = [];
  const ctx = { currentTime: 0, createGain: () => ({ gain: { setValueAtTime() {}, linearRampToValueAtTime() {}, setTargetAtTime() {} }, connect: (x) => x }),
    createBufferSource: () => ({ connect: (g) => g, start(at, off = 0) { log.push({ name: this.buffer.name, at, off }); }, stop(at) { const l = log.findLast((x) => x.name === this.buffer.name); if (l) l.stop = at; } }) };
  const M = new Music(ctx, {}, { random, load: async (name) => ({ name, duration: SLOT + 2.2 }) });
  const run = async (sec, s = {}) => { for (let i = 0; i < sec * 20; i++) { ctx.currentTime += 0.05; M.update(0.05, { place: 'calm', ...s }); if (i % 2) await null, await null, await null; } };
  return { ctx, M, log, run, bars: (l) => (l.at - M.t0) / BAR, part: (p) => log.filter((l) => l.name.startsWith(p)) };
}
const whole = (x, n) => Math.abs(x / n - Math.round(x / n)) < 1e-6;
{ const R = rig(); await R.run(SLOT * 16);
  const lead = R.log.filter((l) => /^(calm|flute|bowls)/.test(l.name)), slots = new Set(lead.map((l) => Math.round(R.bars(l) / 8)));
  check('calm: no action drums, melodies come and go', !R.part('kuthu').length && slots.size >= 8 && slots.size < 17 && new Set(lead.map((l) => l.name)).size >= 6, `${slots.size} of 17 stretches, ${new Set(lead.map((l) => l.name)).size} melodies`);
  check('calm: never two stretches in a row without one', Array.from({ length: 15 }, (_, k) => slots.has(k) || slots.has(k + 1)).every(Boolean)); }
{ const R = rig(3); await R.run(20); await R.run(12, { sprinting: true }); const k = R.part('kuthu')[0], l = R.part('low')[0], p = R.part('pipe')[0], f = R.part('fill')[0];
  check('running brings the action in, on a two-bar line', !!k && whole(R.bars(k), 2), k && R.bars(k).toFixed(2));
  check('a fill leads into it', !!f && Math.abs(k.at - f.at - BAR) < 1e-6);
  await R.run(10); const p2 = R.part('pipe')[0] ?? p; check('bass, then the pipe, join after the drums', l && p2 && l.at - k.at > 1.9 * BAR && p2.at - l.at > 1.9 * BAR, `${((l.at - k.at) / BAR).toFixed(1)}, ${((p2.at - k.at) / BAR).toFixed(1)} bars`);
  await R.run(150); const out = R.part('kuthu').at(-1), last = out.stop - k.at;
  check('it rides for tens of seconds, then winds down', !R.M.action && out.name === 'kuthu4' && whole(R.bars(out), 8) && last > ENERGY.ride && last < 110, `${last.toFixed(0)} s`);
  const n = R.log.length; await R.run(60); check('and calm returns', R.M.mood === 'calm' && !R.log.slice(n).some((l) => l.name.startsWith('kuthu'))); }
{ const R = rig(5); await R.run(10); await R.run(240, { sprinting: true }); const seq = R.part('kuthu').map((l) => l.name), pipes = R.part('pipe').map((l) => l.name);
  check('a long chase keeps changing', seq.every((c, i) => !i || c !== seq[i - 1]) && pipes.every((c, i) => !i || c !== pipes[i - 1]) && new Set(pipes).size >= 4, seq.map((s) => s.slice(5)).join('') + ' / ' + pipes.map((s) => s.slice(4)).join(''));
  R.M.update(0.05, { place: 'dead' }); check('dying stops it', !R.M.action && R.M.playing.filter((v) => v.part !== 'drone').every((v) => v.end < R.ctx.currentTime + 4.1)); }

const game = new Game(), W = game.world, body = (x) => ({ position: new THREE.Vector3(x, 0, 0) });
const me = W.create(); W.add(me, 'localPlayer'); W.add(me, 'body', body(0)); W.add(me, 'health', { dead: false });
const foe = W.create(), brain = W.add(foe, 'brain', { state: 'calm' }), fb = W.add(foe, 'body', body(60)); W.add(foe, 'health', { dead: false });
const H = game.provide('hunt', { phase: 'hunting' }), mv = W.add(me, 'mover', { sprinting: false });
const at = () => surroundings(game);
check('nobody about', at().place === 'calm' && !at().near); fb.position.x = 15; check('an islander near', at().near && !at().charge);
brain.state = 'attack'; fb.position.x = 8; check('one coming at you', at().charge); mv.sprinting = true; check('sprinting', at().sprinting);
W.get(foe, 'health').dead = true; H.phase = 'build'; check('all dead: the shrine', at().place === 'shrine' && !at().near); H.phase = 'dead'; check('you died', at().place === 'dead');
// --- the world: steps, materials, ambience
{ const steps = (hz, speed, fps) => { const n = [0, 0]; let p = 0.3; for (let i = 0; i < fps * 10; i++) { const q = (p + hz / fps) % 1, f = footfall(p, q, speed); if (f >= 0) n[f]++; p = q; } return n.join(); };
  check('every step is heard once, at any speed and frame rate', [[1.15, 5.5, 60], [1.25, 6.5, 24], [0.9, 1.4, 144]].every(([h, v, f]) => steps(h, v, f).split(',').every((n) => Math.abs(n - h * 10) <= 1)) && footfall(0.2, 0.2, 0) === -1, [steps(1.15, 5.5, 60), steps(1.25, 6.5, 24), steps(0.9, 1.4, 144)].join(' ')); }
check('every material has a sound and a footing', Object.keys(MATERIALS).every((m) => MATERIAL_SOUNDS[m] && GROUNDS.includes(MATERIAL_SOUNDS[m][2])));
{ const seen = {}; for (let x = -44; x < 44; x++) for (let z = -44; z < 44; z++) seen[surfaceAt(x, z)] = (seen[surfaceAt(x, z)] ?? 0) + 1;
  check('the island has all its grounds', ['sand', 'dirt', 'grass', 'leaves'].every((g) => seen[g] > 200) && Object.keys(seen).every((g) => GROUNDS.includes(g)) && surfaceAt(0, 11) === 'dirt', JSON.stringify(seen)); }
{ const g = new Game(), P = g.provide('physics', new PhysicsWorld()); P.add(new HeightfieldCollider(groundHeight)); g.provide('land', { surface: surfaceAt, inland }); g.provide('water', { level: SEA });
  const box = (x, y, thing) => Object.assign(P.add(new BoxCollider(new THREE.Vector3(x, y, 0), new THREE.Vector3(1, 0.5, 1))), thing ? { thing } : {}); box(10, 3, { id: 'camp/pallet' }); box(20, 3, { id: 'ruins/block_a' }); box(30, 3);
  const on = (x, y, z = 0) => groundAt(g, new THREE.Vector3(x, y, z));
  check('steps know what is underfoot', on(10, 3.5) === 'wood' && on(20, 3.5) === 'stone' && on(30, 3.5) === 'stone' && on(0, groundHeight(0, 0)) === 'dirt' && on(60, -3) === 'water', [on(10, 3.5), on(20, 3.5), on(30, 3.5), on(0, groundHeight(0, 0)), on(60, -3)].join(' '));
  const log = []; g.provide('sfx', { ok: () => true, distance: () => 1, play: (n) => log.push(n), playAt: (n, p, o) => log.push(n, o.gain) }); g.addSystem(new WorldSounds());
  const at = new THREE.Vector3(); log.length = 0; g.events.emit('scenery.hit', { mat: 'clay', point: at, power: 1 }); g.events.emit('scenery.burst', { mat: 'bone', point: at, size: 0.4 }); const L = log.filter((x) => typeof x === 'string').join(' ');
  check('blows and breaking sound of their material', /hit_clay\d.*break_bone\d/.test(L), L); }
{ const p = new THREE.Vector3(), a = levels(p, { inland: 30, fires: [new THREE.Vector3(50, 0, 0)] }), b = levels(p, { inland: -2, fires: [new THREE.Vector3(2, 0, 0)] });
  check('the sea at the shore, the fire by the fire', a.waves < 0.02 && a.fire === 0 && a.jungle === 1 && b.waves > 0.9 && b.fire > 0.5 && b.jungle < 0.6, `${JSON.stringify(a)} ${JSON.stringify(b)}`); }
for (const [s, n, i] of results) console.log(s, n, i ? `(${i})` : '');
const bad = results.filter((r) => r[0] === 'FAIL').length; console.log(`${bad} failures of ${results.length}`); process.exit(bad ? 1 : 0);
