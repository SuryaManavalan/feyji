// The creeping dread, headless (npm run test:dread): it comes rarely, creeps in and lets go, keeps out of fights, rests higher as the
// killing goes on, and is gone with the shrine; and what the sounds do with it.
import * as THREE from 'three';
import { Game } from '../src/core/Game.js';
import { DreadSystem } from '../src/gameplay/systems/DreadSystem.js';
import { DreadSounds } from '../src/audio/DreadSounds.js';
import { AmbienceSystem } from '../src/audio/AmbienceSystem.js';
import { Music, SLOT } from '../src/audio/Music.js';
import { DREAD as D, felt } from '../src/content/dread.js';
import { DREAD_MUSIC, WORLD_FX } from '../src/content/audio.js';

const results = [], check = (n, ok, i = '') => results.push([ok ? 'PASS' : 'FAIL', n, i]);
const seeded = (r) => () => (r = (r * 16807) % 2147483647) / 2147483647;
function rig(seed = 7, { phase = 'hunting' } = {}) {
  const game = new Game(), W = game.world, me = W.create();
  const hunt = game.provide('hunt', { phase, resume: null, killed: 0, total: 8 });
  W.add(me, 'localPlayer'); const health = W.add(me, 'health', { dead: false });
  const body = W.add(me, 'body', { position: new THREE.Vector3(), velocity: new THREE.Vector3(), grounded: true }), mover = W.add(me, 'mover', { facing: 0, sprinting: false });
  game.addSystem(new DreadSystem({ random: seeded(seed) }));
  const S = game.services.dread, starts = [], values = [];
  const run = (sec, fn) => { for (let i = 0; i < Math.round(sec * 60); i++) { const n = S.n; fn?.(); game.fixed(1 / 60); if (S.n > n) starts.push(game.time); values.push(S.value); } };
  return { game, W, me, hunt, health, body, mover, S, starts, values, run };
}
{ const R = rig(); R.run(3600); const gaps = R.starts.slice(1).map((t, i) => t - R.starts[i]);
  check('it comes now and then, not often', R.starts.length >= 25 && R.starts.length <= 50, `${R.starts.length} in an hour`);
  check('never close together', Math.min(...gaps) >= D.wait.gap && R.starts[0] >= D.wait.first[0], `${Math.min(...gaps).toFixed(0)} to ${Math.max(...gaps).toFixed(0)} s apart`);
  check('and not on a clock', Math.max(...gaps) - Math.min(...gaps) > 40);
  const steepest = R.values.reduce((m, v, i) => Math.max(m, i ? Math.abs(v - R.values[i - 1]) * 60 : 0), 0);
  check('it creeps: no jumps', steepest < 0.3, `${steepest.toFixed(2)} per s at most`);
  check('it lets go completely', R.values.filter((v) => v === 0).length > R.values.length * 0.4 && R.values.every((v) => v <= D.swell.cap), `quiet ${(100 * R.values.filter((v) => v === 0).length / R.values.length).toFixed(0)}% of the time`); }
{ const R = rig(3); R.run(600, () => { R.game.events.emit('health.change', { id: R.me, amount: 1 }); }); check('never in a fight', !R.starts.length); }
{ const R = rig(3); R.mover.sprinting = true; R.run(600); check('nor at a sprint', !R.starts.length); }
{ const R = rig(3), b = R.W.create(); R.game.systems.sim[0].begin(); R.run(9); const v = R.S.value; R.W.add(b, 'brain', { state: 'attack' }); R.W.add(b, 'body', { position: new THREE.Vector3(5, 0, 0) }); R.run(D.fight.fall + 0.1);
  check('a fight ends it quickly', v > 0.45 && R.S.value < 0.01, `${v.toFixed(2)} -> ${R.S.value.toFixed(2)}`); }
{ const R = rig(3); R.game.systems.sim[0].begin(); R.run(1.5); const a = R.S.value; R.game.events.emit('health.change', { id: R.me, amount: 5 }); R.run(1 / 60); check('cut short while rising, it does not jump', Math.abs(R.S.value - a) < 0.02, `${a.toFixed(3)} ${R.S.value.toFixed(3)}`); }
{ const n = (near) => { let sum = 0; for (let s = 1; s < 9; s++) { const R = rig(s * 11); R.game.provide('scenery', { items: new Map([['cannibal_camp/cook_pit', { list: [{ p: new THREE.Vector3(near ? 3 : 90, 0, 0) }] }]]) }); R.run(1200); sum += R.starts.length; } return sum; };
  const a = n(true), b = n(false); check('more often among their things', a > b * 1.2, `${a} against ${b}`); }
{ const R = rig(9); R.hunt.killed = 7; R.run(20); const seven = Math.min(...R.values.slice(-60)); check('killing raises where it rests, but that is not felt yet', seven > 0.15 && felt(seven) === 0, seven.toFixed(2));
  R.hunt.killed = 8; R.hunt.phase = 'build'; R.run(8); check('after the last one it stays', felt(R.S.value) > 0.7, felt(R.S.value).toFixed(2));
  R.hunt.phase = 'won'; R.run(12); check('and the shrine ends it', R.S.value < 0.001);
  R.run(1200); check('for good', R.S.value === 0); }
{ const R = rig(9, { phase: 'build' }); R.run(10); R.health.dead = true; R.hunt.phase = 'dead'; R.hunt.resume = 'build'; R.run(8); const d = R.S.value; R.health.dead = false; R.hunt.phase = 'build'; R.run(8); check('the dead feel nothing; it is there again after', d === 0 && R.S.value > 0.5); }

{ const R = rig(3); R.S.force(); R.run(5, () => R.game.events.emit('health.change', { id: R.me, amount: 1 })); check('the test swell is strong and survives a fight', felt(R.S.value) > 0.95, R.S.value.toFixed(2)); R.run(24); check('and lets go too', R.S.value === 0); }
// --- visions
{ const seen = (killed, sec, seed, phase = 'hunting') => { const R = rig(seed, { phase }), v = [], ev = []; R.hunt.killed = killed; R.game.events.on('dread.vision', (e) => ev.push([R.game.time, e.power])); R.run(sec, () => v.push(R.S.vision)); return { v, ev, R }; };
  const early = seen(0, 1800, 21), late = seen(7, 1800, 21), walk = seen(8, 240, 21, 'build'), gap = (x) => Math.min(...x.ev.slice(1).map((e, i) => e[0] - x.ev[i][0]));
  const flips = ({ v }) => { let worst = 0; const ups = v.map((x, i) => (i && v[i - 1] < 0.1 && x >= 0.1 ? i / 60 : null)).filter((x) => x != null); for (const t of ups) worst = Math.max(worst, ups.filter((u) => u >= t && u < t + 1).length); return worst; };
  const jump = ({ v }) => v.reduce((m, x, i) => Math.max(m, i ? Math.abs(x - v[i - 1]) : 0), 0), top = (x) => Math.max(...x.ev.map((e) => e[1]));
  check('seldom, from the first kill on', early.ev.length >= 2 && early.ev.length <= 6 && top(early) > 0.4, `${early.ev.length} in half an hour, ${top(early).toFixed(2)}`);
  check('stronger near the end, no more often', late.ev.length <= 6 && top(late) > top(early), `${late.ev.length}, ${top(late).toFixed(2)}`); check('and minutes apart', gap(early) >= D.cover.gap && gap(late) >= D.cover.gap, `${gap(early).toFixed(0)}, ${gap(late).toFixed(0)} s`);
  check('never on the way with the stone', !walk.ev.length && Math.max(...walk.v) === 0 && felt(walk.R.S.value) > 0.5, walk.ev.length);
  check('safe: at most one a second, and none snaps on', [early, late, walk].every((x) => flips(x) <= 1 && jump(x) < 0.08), [early, late, walk].map((x) => jump(x).toFixed(3)).join(' ')); }
{ const R = rig(3); R.hunt.killed = 7; R.run(1); R.game.systems.sim[0].begin(); let i = 0; while (R.S.vision < 0.4 && i++ < 900) R.run(1 / 60); const v = R.S.vision; R.game.events.emit('health.change', { id: R.me, amount: 1 }); R.run(D.fight.fall + 0.1); check('a fight ends a vision', v >= 0.4 && R.S.vision < 0.01, v.toFixed(2)); }

// --- kills
{ let ups = 0, tightest = 9, steep = 0, n = 0; const at = [];
  for (let seed = 1; seed < 13; seed++) { const R = rig(seed * 7), ev = []; let last = 0, prev = null; R.game.events.on('dread.vision', () => ev.push(R.game.time));
    for (let k = 1; k <= 8; k++) { R.hunt.killed = k; if (k === 8) R.hunt.phase = 'build'; R.game.events.emit('health.change', { id: 99, source: R.me, amount: 9 }); const n0 = ev.length; R.game.events.emit('hunt.progress', { killed: k, total: 8 });
      R.run(5, () => { steep = Math.max(steep, Math.abs(R.S.vision - last)); last = R.S.vision; }); if (ev.length > n0) at.push(k); }
    n += ev.length; for (const t of ev) { if (prev != null) tightest = Math.min(tightest, t - prev); prev = t; } if (at.at(-1) === 8) ups++; }
  const per = at.filter((k) => k < 8).length / 12;
  check('hardly any kill shows it whole, none in the middle of a run of them', per <= 1, `${per.toFixed(1)} of the first 7`); check('the last one always does', ups === 12);
  check('kills in quick succession stay safe', tightest >= 1 && steep < 0.08, `${tightest.toFixed(2)} s apart at least`); }
{ const R = rig(5), e = [], foe = R.W.create(), ev = []; R.game.events.on('dread.vision', () => ev.push(R.game.time)); R.W.add(foe, 'brain', { state: 'attack' }); R.W.add(foe, 'body', { position: new THREE.Vector3(4, 0, 0) });
  R.hunt.killed = 8; R.game.events.emit('hunt.progress', { killed: 8, total: 8 }); R.run(1.2); const up = R.S.echo, v = R.S.value; R.run(4); const held = ev.length; R.W.get(foe, 'brain').state = 'idle'; R.run(0.5);
  check('a kill stirs the patterns even in a fight, without the music', up > 0.4 && felt(v) === 0, up.toFixed(2)); check('but nothing blinds you while someone attacks', held === 0 && ev.length === 1); R.run(24); check('and the patterns drain away', R.S.echo === 0); }
{ const last = Array.from({ length: 8 }, (_, i) => { const R = rig(5); R.hunt.killed = i + 1; R.game.events.emit('hunt.progress', { killed: i + 1, total: 8 }); let t = 0; R.run(30, () => { if (R.S.echo > 0.1) t += 1 / 60; }); return t; });
  check('each kill holds them longer than the one before', last.every((t, i) => !i || t > last[i - 1] + 0.5) && last[0] < 6 && last[7] > 15, last.map((t) => t.toFixed(0)).join(' ') + ' s'); }

// --- how much of a playthrough it covers: ten minutes an island, a third of it finding things, a kill every 25 s in between, then the drag
{ let cover = 0, all = 0, wrong = 0, n = 0, most = 0, pattern = 0;
  for (const [i, id] of ['island', 'second', 'night', 'third', 'king'].entries()) { const R = rig(31 + i * 17), st = [{ id: 'find', at: [9, 9], done: { flag: 'x' } }, { id: 'kill', done: { left: [null, 0] } }], Q = R.game.provide('quest', { step: 'find', at: [9, 9] });
    Object.assign(R.hunt, { total: 16, spec: { id, story: { steps: st } } }); let since = 0, held = null, busy = 0;
    const look = () => { all++; busy = Q.step === 'find' || held ? busy + 1 / 60 : 0; if (R.S.vision > 0.12) { cover++; since += 1 / 60; if (busy > 0.5) wrong++; } else since = 0; most = Math.max(most, since); if (R.S.echo > 0.1 || felt(R.S.value) > 0.1) pattern++; };
    R.game.events.on('dread.vision', () => n++);
    for (let k = 1; k <= 16; k++) { const find = k % 3 === 1 && k < 16; since = 0; Object.assign(Q, find ? { step: 'find', at: [9, 9] } : { step: 'kill', at: null }); R.run(25, look); R.game.events.emit('health.change', { id: 99, source: R.me, amount: 9 }); R.hunt.killed = k; if (k === 16) R.hunt.phase = 'build'; R.game.events.emit('hunt.progress', { killed: k, total: 16 }); }
    R.run(8, look); held = {}; R.W.add(R.me, 'dragging', { thing: held }); R.run(150, look); }
  check('a vision covers the screen for a hundredth of a playthrough at most', cover / all < 0.01 && n >= 5, `${(100 * cover / all).toFixed(2)} %, ${n} in ${(all / 3600).toFixed(0)} minutes, ${most.toFixed(1)} s the longest`);
  check('never while something has to be found or is being dragged', !wrong, `${wrong} frames`); check('while the patterns come as they did', pattern / all > 0.25, `${(100 * pattern / all).toFixed(0)} %`); }

// --- played as it is played: quiet first, then a kill, then a swell. Every number the picture gets must be a number
{ const R = rig(5), bad = new Set(), look = () => { for (const k of ['value', 'floor', 'trip', 'echo', 'vision', 'seed', 'depth']) if (!Number.isFinite(R.S[k])) bad.add(`${k} at ${R.game.time.toFixed(1)} s`); };
  R.run(5, look); R.hunt.killed = 1; R.game.events.emit('hunt.progress', { killed: 1, total: 8 }); R.run(2, look); const up = R.S.echo; R.run(20, look); R.game.systems.sim[0].begin(); R.run(30, look);
  check('nothing the picture reads is ever not a number', !bad.size, [...bad].slice(0, 3).join(', ')); check('a kill after a quiet start stirs the patterns', up > 0.3, String(up)); }

// --- the extra step
{ const R = rig(3), log = [], out = new DreadSounds({ random: seeded(4) });
  R.game.provide('sfx', { ok: () => true, playAt: (n, p) => log.push([n, p.clone()]) });
  const go = (sec, v) => { R.body.velocity.set(0, 0, v); R.run(sec, () => out.update(R.game, 1 / 60)); };
  go(3, 5); go(2, 0); check('no extra step on an ordinary walk', !log.length);
  R.S.force(); go(9, 5); check('nor while walking on', !log.length); go(0.2, 0); check('nor at once', !log.length); go(1, 0);
  check('one step behind you after you stop', log.length === 1 && log[0][1].z < -1 && WORLD_FX.includes(log[0][0]), log.map((l) => l[0]).join());
  go(2, 5); go(2, 0); check('only once', log.length === 1); }
// --- the birds and the drone
{ const R = rig(3), beds = {}; let calls = 0; const A = new AmbienceSystem();
  R.game.provide('land', { inland: () => 40 }); R.game.provide('sfx', { ctx: {}, bed: (n, g) => { beds[n] = g; }, playAt: () => calls++ });
  A.update(R.game, 1 / 60); const before = beds.jungle; R.S.force(); R.run(8.1); A.wait = 0; for (let i = 0; i < 600; i++) A.update(R.game, 1 / 60);
  check('the jungle falls silent', beds.jungle < before * 0.35 && !calls, `${before.toFixed(2)} -> ${beds.jungle.toFixed(2)}`); R.S.value = 0; for (let i = 0; i < 180; i++) A.update(R.game, 1 / 60); check('and calls again soon after', calls >= 1 && beds.jungle === before); }
{ const log = [], ctx = { currentTime: 0, createGain: () => ({ gain: { setValueAtTime() {}, linearRampToValueAtTime() {}, setTargetAtTime() {} }, connect: (x) => x }),
    createBufferSource() { const s = { detune: { value: 0, setTargetAtTime(v) { this.value = v; } }, connect: (g) => g, start(at) { log.push({ name: s.buffer.name, at, s }); }, stop(at) { s.end = at; } }; return s; } };
  const M = new Music(ctx, {}, { random: seeded(5), load: async (name) => ({ name, duration: SLOT + 2.2 }) });
  const run = async (sec, s) => { for (let i = 0; i < sec * 20; i++) { ctx.currentTime += 0.05; M.update(0.05, { place: 'calm', ...s }); if (i % 2) await null, await null, await null; } };
  const tunes = (l) => l.filter((x) => /^(calm|flute|bowls|veena|hand)/.test(x.name));
  await run(SLOT * 4, {}); const a = log.length; check('without it the drone is in tune', log.every((l) => l.s.detune.value === 0) && tunes(log).length > 0);
  const dread = (l) => l.filter((x) => /^(under|chord|twang|sour)/.test(x.name));
  await run(3, { dread: 0.9 }); check('its own music comes in at once, not at the next stretch', dread(log).some((l) => l.name.startsWith('under')) && dread(log).every((l) => l.at < ctx.currentTime + 2));
  await run(SLOT * 3, { dread: 0.9 }); const during = log.slice(a), drones = during.filter((l) => l.name.startsWith('drone'));
  check('the drone sags, the tunes leave', drones.length >= 2 && drones.at(-1).s.detune.value < -DREAD_MUSIC.sag * 0.8 && !tunes(during).length && tunes(log).every((l) => l.s.end != null || l.at + SLOT + 2.2 < ctx.currentTime));
  check('chords and strings with it', dread(during).some((l) => l.name.startsWith('chord')) && dread(during).some((l) => l.name.startsWith('twang')), [...new Set(dread(during).map((l) => l.name))].join(' '));
  const b = log.length, t = ctx.currentTime; await run(4, { dread: 0 }); check('a tune is back within seconds, in tune', tunes(log.slice(b)).length > 0 && log.filter((l) => l.name.startsWith('drone')).at(-1).s.detune.value === 0);
  await run(8, { dread: 0 }); check('and the rest is gone', dread(log).every((l) => (l.s.end ?? l.at + SLOT + 2.2) < t + 8)); }
{ const log = [], ctx = { currentTime: 0, createGain: () => ({ gain: { setValueAtTime() {}, linearRampToValueAtTime() {}, setTargetAtTime() {} }, connect: (x) => x }),
    createBufferSource() { const s = { connect: (g) => g, start(at) { log.push({ name: s.buffer.name, at, s }); }, stop(at) { s.end = at; } }; return s; } };
  const M = new Music(ctx, {}, { random: seeded(8), load: async (name) => ({ name, duration: SLOT + 2.2 }) }), drums = () => log.filter((l) => /^(kuthu|low|pipe)/.test(l.name));
  const run = async (sec, s) => { for (let i = 0; i < sec * 20; i++) { ctx.currentTime += 0.05; M.update(0.05, { place: 'calm', ...s }); if (i % 2) await null, await null, await null; } };
  await run(10, {}); await run(30, { sprinting: true }); const on = M.action, n = drums().length, t = ctx.currentTime; await run(30, { sprinting: true, dread: 0.9 });
  check('it silences the action music too, even running', on && n > 0 && !M.action && drums().every((l) => l.at < t + 1 && (l.s.end ?? l.at + SLOT + 2.2) < t + 10), `${n} before, ${drums().length} after`);
  await run(40, { sprinting: true }); check('which can come back afterwards', M.action); }
for (const [s, n, i] of results) console.log(s, n, i ? `(${i})` : '');
const bad = results.filter((r) => r[0] === 'FAIL').length; console.log(`${bad} failures of ${results.length}`); process.exit(bad ? 1 : 0);
