// The story as the player is told it (npm run test:story [island]): every island played through its steps, headless, with the real systems (blows, waves, side goals, lamps, stones), in the
// order the screen asks for. Checked at every step: the words, that there is a place, that a way leads to it from where the last one ended; that the counts are right from the start; and that
// nothing on the screen cuts anything else off. LOG=1 prints all that is shown, with times.
import { spawn } from 'node:child_process';
import * as THREE from 'three';
import { openLevel } from './lib/level.mjs';
import { at } from '../src/world/levels/axis.js';
import { HUNTS } from '../src/content/hunts.js';
import { SIDES, foesOf } from '../src/content/sides.js';
import { Ground, Field } from '../src/gameplay/ai/ways.js';
import { SEA } from '../src/world/island/terrain.js';
import { GUIDE } from '../src/gameplay/systems/GuideSystem.js';
import { StepLine, Notes, listen, TICK } from '../src/ui/storyText.js';

let fails = 0, n = 0; const only = process.argv[2], check = (name, ok, info = '') => { n++; if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${only ? `${only}: ` : ''}${name}${info !== '' ? `  (${info})` : ''}`); };
if (!only) {
  // what the screen does with steps and notes, without a game
  { const L = new StepLine(), Q = { step: 'a', text: 'A', progress: null }, seen = []; const run = (s) => { for (let i = 0; i < s * 20; i++) { const x = L.update(Q, 0.05), k = `${x.text}${x.done ? '+' : ''}`; if (seen.at(-1) !== k) seen.push(k); } };
    run(1); Object.assign(Q, { step: 'b', text: 'B' }); run(0.5); Object.assign(Q, { step: 'c', text: 'C' }); run(TICK + 1); Object.assign(Q, { step: null, text: null }); run(TICK + 1); check('a finished step is ticked off before the next one comes; what ended meanwhile is passed over', seen.slice(0, 4).join(' ') === 'A A+ C C+', seen.join(' ')); }
  { const N = new Notes(), seen = []; const run = (s) => { for (let i = 0; i < s * 20; i++) { const c = N.update(0.05)?.title ?? '-'; if (seen.at(-1) !== c) seen.push(c); } };
    N.push('one', 'some words to read'); N.push('hint', '', 'hint'); run(1); N.push('3 left', '', 'small'); N.push('two'); run(9); N.push('2 left', '', 'small'); run(0.3); N.push('three'); run(0.5); N.push('dead', '', 'now', 2); run(2.5); check('notes wait for each other; only what matters more breaks in', seen.join(' ') === 'one two - 2 left three dead three' || seen.join(' ') === 'one two hint - 2 left three dead three', seen.join(' ')); }
  const all = await Promise.all(Object.keys(HUNTS).map((id) => new Promise((done) => { const c = spawn(process.execPath, [new URL(import.meta.url).pathname, id]); let out = ''; c.stdout.on('data', (d) => (out += d)); c.stderr.on('data', (d) => (out += d)); c.on('close', (code) => done({ code, out })); })));
  const lines = all.flatMap((r) => r.out.trim().split('\n')); console.log(lines.join('\n')); const bad = fails + lines.filter((l) => l.startsWith('FAIL')).length; console.log(`${bad} failures of ${n + lines.filter((l) => /^(ok|FAIL) /.test(l)).length}`); process.exit(bad || all.some((r) => r.code) ? 1 : 0);
}

const L = await openLevel(only), { game, W, I, b, pid, quest: Q, hunt } = L, spec = HUNTS[only], story = spec.story, breathe = () => new Promise((r) => setTimeout(r, 15));
W.get(pid, 'health').hp = W.get(pid, 'health').max = 1e6;
const line = new StepLine(), notes = new Notes(), shown = [], said = []; listen(game, notes); notes.push(spec.title); let clock = 0;
const run = (sec) => L.run(sec, () => {
  if (game.services.cutscene.active) { const c = game.services.cutscene.active; if (c.t > 0.5) game.services.cutscene.skip(); return; } clock += 1 / 60;
  const phase = hunt.phase, s = line.update(Q, 1 / 60, phase === 'won' ? spec.end.title : null), k = `${s.done ? '✓ ' : ''}${s.text}`, c = notes.update(1 / 60);
  if (shown.at(-1)?.k !== k) shown.push({ k, t: clock, id: Q.step, done: s.done }); if (c !== said.at(-1)?.c && c) said.push({ c, t: clock }); if (said.length) said.at(-1).last = c ? clock : said.at(-1).last;
});
const settle = async (sec = 0.2) => { run(sec); await breathe(); run(0.1); };
await settle();
const counted = spec.quarry.spots.length + Object.values(spec.quarry.waves ?? {}).flat().length + SIDES[only].filter((s) => s.story).reduce((k, s) => k + foesOf(s), 0);
check('everybody who will come is counted from the start', hunt.total === counted, `${hunt.total}`); const total = hunt.total;
// is there a way from where the player stands to the place of the step
const way = () => { const x = Q.places[0]; if (!x) return null; const F = new Field(new Ground(L.physics, { sea: SEA, paths: L.L.land.spec.paths }), { p: x.p, reach: Math.max(2.6, x.r + 1.4) }); while (!F.ready(b.position)) F.grow(400); return F.from(b.position); };
const beside = (p, r = 1.4) => { for (let k = 0; k < 12; k++) { const a = k * 0.52, x = p.x + Math.sin(a) * r, z = p.z + Math.cos(a) * r, y = L.physics.raycastDown(x, p.y + 1.6, z, 4)?.point.y; if (y != null && Math.abs(y - p.y) < 1) { L.put(x, z, y + 0.05); L.run(0); return; } } L.put(p.x + r, p.z); };
const kill = (id) => game.events.emit('damage', { id, source: pid, amount: 1e4, dir: { x: 0, z: 1 } }), living = () => [...W.query('quarry', 'body', 'health')].filter(([, , , h]) => !h.dead);
const use = async () => { I.pressed.add('interact'); await settle(); };
// really walked: from point to point of the way, as the light shows it
const follow = (w) => { for (let i = 2; i < w.path.length; i += 2) { L.walk(w.path[i].x, w.path[i].z, { sec: 2.5 }); if (game.services.cutscene.active) { while (game.services.cutscene.active) run(0.2); i -= 2; } } const e = w.path.at(-1); L.walk(e.x, e.z, { sec: 2 }); return Math.hypot(e.x - b.position.x, e.z - b.position.z); };
// standing about: after a while the light comes, and leads the way; in a fight it doesn't
{ const st = story.steps[0], after = st.lost ?? GUIDE.after, runs = () => L.of('guide.run'); run(2); game.services.guide.lost = after - 2.5; run(2); const early = runs().length; run(1.5); const r = runs(), p = r.at(-1)?.path, x = Q.places[0];
  check('lost for a while: a light runs along the way', !early && r.length > 0 && p[0].distanceTo(b.position) < 1.5 && Math.hypot(p.at(-1).x - x.p.x, p.at(-1).z - x.p.z) < Math.hypot(p[0].x - x.p.x, p[0].z - x.p.z), `${early} before ${after} s, then ${r.length}, ${r.at(-1)?.len.toFixed(0)} m`);
  const k = runs().length; game.events.emit('health.change', { id: pid, source: null, amount: 1, hp: 1e6 }); run(3); check('not in a fight', runs().length === k); game.services.guide.lost = after; run(14); check('and again', runs().length > k + 1, `${runs().length - k} times`); }
const order = [], bad = [], ways = []; const ids = story.steps.map((s) => s.id); let guard = 0;
while (Q.step && hunt.phase !== 'won' && guard++ < 60) {
  const id = Q.step, st = story.steps.find((s) => s.id === id); if (order.at(-1) !== id) order.push(id);
  if (!Q.text || Q.text.length > 70) bad.push(`${id}: words`); if (!Q.places[0]) { run(1); if (Q.step === id && !Q.places[0]) { bad.push(`${id}: no place`); break; } if (Q.step !== id) continue; }
  const w = way(), x = Q.places[0], d = Math.hypot(x.p.x - b.position.x, x.p.z - b.position.z); if (!w) bad.push(`${id}: no way`); else if (order.at(-1) !== ways.at(-1)?.[0]) { ways.push([id, Math.round(w.dist), Math.round(d)]); const left = follow(w); if (left > 2) bad.push(`${id}: walking the way ends ${left.toFixed(1)} m short, at ${b.position.toArray().map((v) => v.toFixed(1))}`); if (Q.step !== id && /^gate/.test(id)) bad.push(`${id}: ticked off in front of the shut gate`); if (Q.step !== id) { await settle(); continue; } }
  const kind = Object.keys(st.go ?? {})[0];
  if (kind === 'kill') { kill(x.id); await settle(0.4); if (id === 'king' && Q.step !== id) await settle(1); if (!living().length) await settle(4); }
  else if (kind === 'level') { beside(x.p, 2); run(0.3); L.blow(st.go.level === 'bridge' ? game.services.level.bridge.tree : game.services.level.cage); await settle(4); }
  else if (kind === 'lamp') { beside(x.p); game.services.fires.torch = 40; run(0.1); await use(); if (id === 'lamp5') { await settle(4); const F = game.services.fires; game.systemOf('FireSystem').set(game, F.list.filter((f) => f.lamp)[1], false); } }        // the one who puts them out has been at the second
  else if (kind === 'side') {
    L.put(x.p.x, x.p.z); run(0.2); await use(); const S = game.services.sides; if (!S.active) { bad.push(`${id}: does not start`); break; } const before = Q.text; if (before !== st.during) bad.push(`${id}: words while it is on: ${before}`);
    if (id === order.at(-1) && !L.lostOnce) { L.lostOnce = true; await settle(5); const left = hunt.total - hunt.killed, f = [...S.active.foes][0]; kill(f); await settle(); game.systemOf('SideSystem').lose(game, 'test'); await settle(); const here = living().length; L.put(x.p.x, x.p.z); run(0.2); await use();
      check('a lost story goal goes on where it was: the dead stay dead, the living stay', hunt.total === total && hunt.total - hunt.killed === left - 1 && living().length === here && S.active?.called >= 1, `${left} -> ${hunt.total - hunt.killed} left`); }
    for (let k = 0; k < 400 && Q.step === id; k++) { L.put(x.p.x, x.p.z); for (const f of S.active?.foes ?? []) kill(f); await settle(0.4); }
  }
  else if (kind === 'piece') {
    const D = W.get(pid, 'dragging'), slot = game.services.build.sites.get(spec.build.site).slots.find((s) => s.spec.name === st.go.piece); I.equip = null; let t = game.services.build.loose(slot.spec.accepts);
    for (let k = 0; k < 10 && !D.thing; k++) { const p = t.body?.position ?? t.p, a = k * 0.7; L.put(p.x + Math.sin(a) * 1.2, p.z + Math.cos(a) * 1.2, p.y + 0.1); I.aimYaw = a + Math.PI; I.aimPitch = 0; run(0.4); I.pressed.add('fire'); I.held.add('fire'); run(0.5); if (!D.thing) { I.held.delete('fire'); run(0.2); } }
    if (!D.thing) { bad.push(`${id}: cannot be taken hold of`); break; } run(0.1); if (Q.text !== st.bring || !Q.held || Q.places[0].p !== slot.p) bad.push(`${id}: words and place while it is held: ${Q.text}`);
    const hold = D.body;                                  // a falling wall may knock it out of the hands
    for (const t of L.S.placements()) if (!t.gone && /wall/.test(t.id) && Math.hypot(t.p.x - b.position.x, t.p.z - b.position.z) < 3.6 && spec.id === 'third') L.blow(t);       // the last piece is shut in
    run(0.3); const v = way(); if (!v) bad.push(`${id}: no way to the temple`);
    const B = D.body ?? hold; I.held.delete('fire'); B.position.set(slot.p.x + 1.2, slot.p.y + 0.6, slot.p.z); B.prev.copy(B.position); B.velocity.set(0, 0, 0); game.fixed(1 / 60); if (!slot.piece) { B.holders.clear(); B.position.set(slot.p.x + 0.4, slot.p.y + 0.4, slot.p.z); game.systemOf('BuildSystem').drop(game, pid, D.thing ?? game.services.build.loose(slot.spec.accepts)); } await settle(3);
  } else { L.put(x.p.x, x.p.z); if (/gate/.test(id)) { for (const t of L.S.placements()) if (!t.gone && Math.hypot(t.p.x - x.p.x, t.p.z - x.p.z) < 3 && /wall|gate|palisade/.test(t.id)) L.blow(t); run(1); L.put(...at(...(id === 'gate1' ? [26, 2] : [45, -3]))); } await settle(0.5); }
}
run(5);
const skipped = ids.filter((i) => !order.includes(i));
check('the steps come in their order', order.join() === ids.filter((i) => order.includes(i)).join() && !skipped.length, order.join(' ') + (skipped.length ? ` | never seen: ${skipped}` : ''));
check('every step says what to do and has a place that can be walked to', !bad.length, bad.join('; ') || ways.map(([i, w, d]) => `${i} ${w}/${d} m`).join(', '));
check('and it ends well', hunt.phase === 'won' && hunt.killed === hunt.total && hunt.total === total, `${hunt.phase}, ${hunt.killed} of ${hunt.total}, step ${Q.step}`);
const ticks = shown.filter((s) => s.done), short = shown.filter((s, i) => s.done && shown[i + 1] && shown[i + 1].t - s.t < TICK - 0.1);
check('each step is ticked off before the next', ticks.length >= 2 && !short.length, `${ticks.length} ticks`);
const cut = said.filter((s) => s.c.left > 0.1 && s !== said.at(-1) && s.c.kind !== 'small'); check('no note is cut off', !cut.length, cut.map((s) => s.c.title).join(', '));
if (process.env.LOG) for (const e of [...shown.map((s) => [s.t, 'STEP', s.k]), ...said.map((s) => [s.t, 'note', `${s.c.title}${s.c.text ? ` | ${s.c.text}` : ''}`])].sort((x, y) => x[0] - y[0])) console.log(e[0].toFixed(1).padStart(7), e[1], e[2]);
process.exit(fails ? 1 : 0);
