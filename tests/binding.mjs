// The binding, headless (npm run test:binding): the stone goes in, three blows, the wave, the end; its times fit the stone, the shots
// and the sound, the dread is gone after it, and it can be skipped.
import * as THREE from 'three';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import { Game } from '../src/core/Game.js';
import { BindingSystem } from '../src/gameplay/systems/BindingSystem.js';
import { CutsceneSystem } from '../src/gameplay/systems/CutsceneSystem.js';
import { DreadSystem } from '../src/gameplay/systems/DreadSystem.js';
import { BINDING as B, LAST, at, camera, place } from '../src/content/binding.js';
import { CUTSCENES } from '../src/content/cutscenes.js';
import { surroundings } from '../src/audio/AudioSystem.js';
import { Intent } from '../src/gameplay/components.js';

const results = [], check = (n, ok, i = '') => results.push([ok ? 'PASS' : 'FAIL', n, i]);
function rig(id) {
  const game = new Game(), W = game.world, me = W.create(), seen = [];
  game.provide('hunt', { spec: { id }, phase: 'build', killed: 8, total: 8, startedAt: 0 });
  game.provide('build', { sites: new Map([['shrine', { slots: [{ p: new THREE.Vector3(0, 2, 24.5), piece: {} }] }]]) });
  W.add(me, 'localPlayer'); W.add(me, 'health', { dead: false }); W.add(me, 'intent', Intent()); W.add(me, 'mover', { facing: 0 });
  W.add(me, 'body', { position: new THREE.Vector3(0, 1.5, 22), velocity: new THREE.Vector3(), grounded: true });
  for (const S of [new DreadSystem(), new CutsceneSystem(), new BindingSystem()]) game.addSystem(S);
  for (const e of ['binding.start', 'binding.blow', 'binding.turn', 'binding.end', 'cutscene.end', 'dread.vision', 'spirit.gone']) game.events.on(e, (x) => seen.push([e, game.time, x]));
  const run = (s, f) => { for (let i = 0; i < Math.round(s * 60); i++) { game.fixed(1 / 60); f?.(); } };
  return { game, me, seen, run, of: (e) => seen.filter((x) => x[0] === e), S: game.services.binding, D: game.services.dread };
}
{ const R = rig(); R.run(8); const before = R.D.value; R.game.events.emit('build.start', { site: 'shrine' }); R.run(B.lead); const early = R.of('binding.blow').length; const t0 = R.game.time;
  R.game.services.hunt.phase = 'won'; R.game.events.emit('build.complete', { site: 'shrine' }); const n = R.of('dread.vision').length; let hushed = surroundings(R.game).place;
  R.run(1); const mid = R.D.value; R.run(B.end - 1.05); const last = R.S.t; R.run(0.2);
  const blows = R.of('binding.blow').map((x) => x[1] - t0);
  check('three blows, on time, none before the stone is seated', early === 0 && blows.length === 3 && blows.every((x, i) => Math.abs(x - B.blows[i]) < 0.05), blows.map((x) => x.toFixed(2)).join(' '));
  check('the wave, then the end', Math.abs(R.of('binding.turn')[0][1] - t0 - B.turn) < 0.05 && last != null && R.S.t === null && R.of('binding.end').length === 1 && !R.of('binding.end')[0][2].skipped);
  check('the music makes way', hushed === 'hush' && surroundings(R.game).place === 'shrine');
  check('the dread is at its height, then gone for good', before > 0.5 && mid > 0.7 && R.D.value === 0 && R.of('dread.vision').length === n, `${before.toFixed(2)} ${mid.toFixed(2)} ${R.D.value}`); R.run(300); check('and stays gone', R.D.value === 0 && R.D.vision === 0);
  check('the scene ran out by itself', R.of('cutscene.end')[0]?.[2].skipped === false && !R.game.services.cutscene.active); }
{ const R = rig(); R.game.events.emit('build.start', { site: 'shrine' }); R.run(0.5); R.game.services.cutscene.skip(); R.run(B.lead); R.game.events.emit('build.complete', { site: 'shrine' }); R.run(0.1);
  check('skipped while the stone is in the air: it ends when it lands', R.S.t === null && R.of('binding.end')[0][2].skipped); }
{ const R = rig(); R.game.events.emit('build.start', { site: 'shrine' }); R.run(B.lead); R.game.events.emit('build.complete', { site: 'shrine' }); R.run(3); R.game.services.cutscene.skip(); check('skipped later: at once', R.S.t === null); }
{ const scene = CUTSCENES[B.scene], shots = scene.shots, end = shots.reduce((a, s) => a + s.dur, 0) - B.lead, P = (f) => new THREE.Vector3(...f.at.level); let gap = 0, jerk = 0;
  shots.forEach((s, i) => { const n = shots[i + 1]; if (!n) return; gap = Math.max(gap, P(s.to).distanceTo(P(n.from))); jerk = Math.max(jerk, P(s.to).sub(P(s.from)).divideScalar(s.dur).distanceTo(P(n.to).sub(P(n.from)).divideScalar(n.dur))); });
  check('one unbroken camera move, eased out of the player\'s view', gap < 1e-6 && jerk < 3 && scene.into > 1, `gap ${gap.toFixed(4)} m, jerk ${jerk.toFixed(2)} m/s`);
  check('the hall stands before the stone forms in it, and the stone before the first blow', at('hall', 9.6) === 1 && at('morph', 9.6) === 1 && at('form', 9.6) === 0 && at('form', B.blows[0]) === 1);
  check('the shapes move well before the skin, and the hall comes last', at('morph', 4) > 0.3 && at('hall', 4) === 0 && at('hall', 8) < 0.7 && at('morph', 8) === 1);
  let inside = true; for (let t = B.turn + 3.2; t < end; t += 0.1) { const c = camera(t).at.level; if (Math.hypot(c[0], c[1], c[2]) > at('clear', t) + 1) inside = false; }
  check('it rises only where the wave has already been', inside); check('and sees the wave across the island', at('clear', end) >= 400 && end < B.end - 1, end.toFixed(2)); }
{ const f = place({ x: 0, y: 1.99, z: 24.5 }, 0).shots[0].from.at.level, g = place({ x: 5, y: 1, z: -3 }, Math.PI / 2).shots[40], a = camera(-1.75 + 40 * 0.15).at.level;
  check('laid out from the stone: the first temple as before, another turned with it', Math.hypot(f[0] - 0.9, f[1] - 3, f[2] - 19.8) < 0.02 && Math.hypot(g.from.at.level[0] - 5 - a[2], g.from.at.level[2] + 3 + a[0]) < 1e-6, f.map((x) => x.toFixed(2)).join(' ')); }
{ const R = rig('king'); R.game.events.emit('build.start', { site: 'shrine' }); R.run(LAST.lead); R.game.events.emit('build.complete', { site: 'shrine' }); R.run(LAST.end + 0.2);
  check('the last island: the spirit leaves the world, once, before the end', R.of('spirit.gone').length === 1 && R.of('spirit.gone')[0][1] < R.of('binding.end')[0][1] && !R.of('cutscene.end')[0][2].skipped && R.S.t === null);
  const Q = rig('king'); Q.game.events.emit('build.start', { site: 'shrine' }); Q.run(LAST.lead); Q.game.events.emit('build.complete', { site: 'shrine' }); Q.run(2); Q.game.services.cutscene.skip(); check('also when skipped; on the others it stays, trapped', Q.of('spirit.gone').length === 1 && !rig('second').S.spec.gone);
  let j = 0; for (let t = -1.6; t < 40.4; t += 0.1) { const p = (x) => new THREE.Vector3(...camera(x, LAST).at.level); j = Math.max(j, p(t + 0.1).add(p(t - 0.1)).sub(p(t).multiplyScalar(2)).length()); } check('its camera is one move too', j < 0.35, j.toFixed(2)); }
{ const bad = []; for (const f of ['render/dread/hall.glsl.js', 'render/dread/world.glsl.js', 'render/dread/entity.glsl.js', 'render/dread/morph.js', 'render/crystal.js']) {
    const src = fs.readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8'); for (const [, glsl] of src.matchAll(/`([^`]*)`/g)) if (glsl.includes('\n')) glsl.split('\n').forEach((l) => { const [code, c] = l.split('//'); if (c && code.trim() && /[;{}]\s*$/.test(c)) bad.push(`${f}: ${l.trim().slice(0, 60)}`); }); }
  check('no comment in a shader swallows code', !bad.length, bad.join(' | ')); }
{ const v = ['size', 'seen', 'light', 'warm'].map((k) => { let m = 0; for (let t = -2; t < B.end + 1; t += 1 / 60) m = Math.max(m, Math.abs(at(k, t + 1 / 60) - at(k, t))); return m; }), ups = []; for (let t = -2; t < B.end + 1; t += 1 / 60) if (at('seen', t) < 0.5 && at('seen', t + 1 / 60) >= 0.5) ups.push(t);
  check('safe: nothing snaps, and it comes over the picture once', v.every((x) => x < 0.12) && ups.length === 1, v.map((x) => x.toFixed(3)).join(' ')); }
{ const f = new URL('../public/audio/fx/binding.flac', import.meta.url).pathname; let x = null; try { const b = execFileSync('ffmpeg', ['-v', 'error', '-i', f, '-af', 'lowpass=90', '-ac', '1', '-ar', '1000', '-f', 'f32le', '-'], { maxBuffer: 1 << 26 }); x = new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength)); } catch { /* no ffmpeg */ }
  if (x) { const e = (t, d = 0.12) => { let s = 0; for (let i = Math.max(0, Math.round(t * 1000)); i < (t + d) * 1000; i++) s += x[i] ** 2; return Math.sqrt(s / (d * 1000)); };
    const rises = [0, ...B.blows, B.turn].map((t) => e(t + B.lead + 0.01) / e(t + B.lead - 0.14)); check('the sound strikes with the blows and the turn', rises.every((r) => r > 1.5), rises.map((r) => r.toFixed(1)).join(' ')); check('and lasts as long', x.length / 1000 >= B.end + B.lead, (x.length / 1000).toFixed(1)); } else check('sound file is there', fs.existsSync(f)); }
for (const [s, n, i] of results) console.log(s, n, i ? `(${i})` : '');
const bad = results.filter((r) => r[0] === 'FAIL').length; console.log(`${bad} failures of ${results.length}`); process.exit(bad ? 1 : 0);
