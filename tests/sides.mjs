// The side goals (npm run test:sides [island]): each played by a bot on its real island with live enemies. That rings can be run in time, bells be hit from
// somewhere, stones be there to drag, and enemies come and can be beaten; and how long each takes, the way there not counted.
import { spawn } from 'node:child_process';
import * as THREE from 'three';
import { openLevel } from './lib/level.mjs';
import { steer, dropAhead } from '../src/gameplay/ai/steer.js';
import { SIDES } from '../src/content/sides.js';
import { watch } from './lib/banners.mjs';

const only = process.argv[2];
if (!only) {
  const all = await Promise.all(Object.keys(SIDES).map((id) => new Promise((done) => { const c = spawn(process.execPath, [new URL(import.meta.url).pathname, id]); let out = ''; c.stdout.on('data', (d) => (out += d)); c.stderr.on('data', (d) => (out += d)); c.on('close', (code) => done({ code, out })); })));
  const lines = all.flatMap((r) => r.out.trim().split('\n')), bad = lines.filter((l) => l.startsWith('FAIL')).length; console.log(lines.join('\n'));
  console.log(`${lines.reduce((s, l) => s + (+(l.match(/\[(\d+) s\]/)?.[1] ?? 0)), 0)} s of side goals`); console.log(`${bad + all.filter((r) => r.code > 1).length} failures of ${lines.filter((l) => /^(ok|FAIL) /.test(l)).length}`); process.exit(all.some((r) => r.code) ? 1 : 0);
}
let fails = 0; const check = (name, ok, info = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${only}: ${name}${info !== '' ? `  (${info})` : ''}`); };
const L = await openLevel(only, { alive: true }), { game, W, I, b, pid } = L, S = game.service('sides'), V = (x, y, z) => new THREE.Vector3(x, y, z), breathe = () => new Promise((r) => setTimeout(r, 0));
const ARM = { cannibal_swarmer: 'sword', cannibal_brute: 'mace', cannibal_shield: 'axe', cannibal_darter: 'sword' };
L.run(0.3); game.service('cutscene').skip?.(); L.run(0.2);
for (const [q] of [...W.query('quarry')]) W.remove(q, 'brain');                      // the island's own stay out of it
const HP = +(process.env.HP ?? 400); W.get(pid, 'health').hp = W.get(pid, 'health').max = HP;      // the bot is a poor player; HP=100: what a player has
const sky = L.L.land.sites ?? []; let brain;
const clear = () => { I.move.set(0, 0); I.held.clear(); I.pressed.clear(); I.aimDir = null; I.aimOrigin = null; };
const fight = (home, r) => {
  const A = S.active, foes = [...A.foes].filter((f) => W.has(f, 'body') && !W.get(f, 'health').dead).map((f) => [W.get(f, 'body').position.distanceTo(b.position), f]).sort((x, y) => x[0] - y[0]); brain.time += 1 / 60; clear();
  const off = home && Math.hypot(b.position.x - home[0], b.position.z - home[1]) > r - 1.2;
  if (off || !foes.length || (home && foes[0][0] > 4)) { if (home) steer(game, pid, V(home[0], b.position.y, home[1]), { brain, arrive: 1 }); if (off || !foes.length) return; if (home) return; }
  const [d, f] = foes[0], p = W.get(f, 'body').position, arm = ARM[W.get(f, 'archetype').id]; if (W.get(pid, 'equipment').held !== arm) I.equip = arm;
  if (d > 3) { steer(game, pid, p, { brain, sprint: true }); return; }
  const cb = W.get(pid, 'combat'), t = foes.find(([dd, i]) => dd < 3.2 && W.get(i, 'brain')?.state === 'attack'), s = t ? W.get(t[1], 'body').position : p, a = t && W.get(t[1], 'combat')?.attack; I.aimYaw = Math.atan2(s.x - b.position.x, s.z - b.position.z); I.aimPitch = 0;
  if (a && !a.hit && a.hitAt - a.t < 0.3) I.held.add('block'); else if (d > 1.5) I.move.set(0, 1); else if (!cb.attack) I.pressed.add('fire');
};
{ const see = watch(L), all = SIDES[only].map((s) => [s, see(s)]), hid = all.filter(([, r]) => r.seen < Math.max(4, r.near * 0.4) || r.far < 25); check('every banner can be seen from the paths', !hid.length, (hid.length ? hid : all).map(([s, r]) => `${s.kind} ${r.seen}/${r.near}`).join(', ')); }
for (const spec of SIDES[only]) {
  brain = { nav: { seed: 5 }, time: 0 }; W.get(pid, 'health').hp = HP; clear(); L.put(...spec.at); L.run(0.2);
  const y = b.position.y, dry = y > -0.6 && b.grounded, near = S.focus?.spec === spec; I.pressed.add('interact'); L.run(1 / 60); const A = S.active;
  if (!near || !A) { check(`${spec.title}: starts at its flag`, false, `y ${y.toFixed(1)} ${b.position.toArray().map((v) => v.toFixed(0))}`); continue; }
  let why = '', n = 0; const lost = game.events.on('side.lost', (e) => { why = e.why; });
  if (spec.kind === 'race') { I.equip = null; for (; S.active === A && n < 60 * 200; n++) { brain.time += 1 / 60; const [x, z] = spec.points[A.i % spec.points.length]; clear(); steer(game, pid, V(x, b.position.y, z), { brain, sprint: true, maxDrop: 6 }); game.fixed(1 / 60); } if (!A.G.done) why += ` at ring ${A.i + 1} of ${A.n}, ${b.position.toArray().map((v) => v.toFixed(0))}`; check(`${spec.title}: the rings can be run`, A.G.done, why || `${A.t.toFixed(0)} s of ${spec.time}, fast ${spec.fast} [${A.t.toFixed(0)} s]`); }
  if (spec.kind === 'bells') {
    const ph = L.physics, no = []; let ways = 0, last = spec.at; I.equip = 'slingshot'; W.get(pid, 'equipment').ammo.pebble = 99; L.run(0.5);
    for (const i of A.at.keys()) {
      let ok = false; for (let k = 0; k < 20 && !ok; k++) { const a = Math.atan2(spec.at[0] - A.at[i].x, spec.at[1] - A.at[i].z) + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 0.35, r = 7 + (k % 3), x = A.at[i].x + Math.sin(a) * r, z = A.at[i].z + Math.cos(a) * r; if (L.g(x, z) < -1.5) continue; /* the lagoon's bed (-1.36) is ankle-deep: one can stand there */ L.put(x, z, L.g(x, z) + 0.05); L.run(0.1); if (Math.abs(b.position.y - L.g(b.position.x, b.position.z)) > 0.6) continue;
        const eye = b.position.clone().setY(b.position.y + 1.5), dir = A.at[i].clone().sub(eye), len = dir.length(); if (ph.raycast(eye, dir.normalize(), len)) continue;
        for (let s = 0; s < 3 && !A.hit.has(i) && S.active === A; s++) for (let q = 0; q < 95; q++) { clear(); I.aimYaw = Math.atan2(dir.x, dir.z); I.aimPitch = THREE.MathUtils.radToDeg(Math.asin(dir.y)); I.aimOrigin = eye.clone(); I.aimDir = dir.clone(); if (q < 50) I.held.add('fire'); game.fixed(1 / 60); A.left = A.left == null ? null : 60; }
        ok = A.hit.has(i) || A.G.done; if (ok) { ways += Math.hypot(x - last[0], z - last[1]); last = [x, z]; } }
      if (!ok) no.push(i + 1);
    }
    const need = ways / 5.5 + spec.bells.length * 2.2; check(`${spec.title}: every bell can be hit, in the time`, A.G.done && need < spec.time, no.length ? `not ${no}` : `about ${need.toFixed(0)} s of ${spec.time} [${Math.round(need)} s]`); if (S.active === A) game.systemOf('SideSystem').end(game); I.equip = null; L.run(0.3);
  }
  if (spec.kind === 'carry') {
    const st = [...L.S.placements()].filter((t) => /^(ruins|basalt)\/block/.test(t.id) && !t.gone).map((t) => [Math.hypot(t.p.x - spec.at[0], t.p.z - spec.at[1]), t]).sort((x, y) => x[0] - y[0]).slice(0, 12); const free = st.filter(([d]) => d > spec.r);
    check(`${spec.title}: there are stones to drag, none there yet`, free.length >= spec.n && st.length === free.length, free.slice(0, spec.n).map(([d]) => d.toFixed(0)).join(', ') + ' m');
    let k = 0; for (const [, t] of free.slice(0, spec.n)) { t.p.set(spec.at[0] + 0.8 * Math.sin(k), t.p.y, spec.at[1] + 0.8 * Math.cos(k++)); } const est = free.slice(0, spec.n).reduce((s, [d]) => s + d / 1.4 + d / 5 + 5, 0); L.run(1); check(`${spec.title}: finished when they lie in the circle`, A.G.done, `about [${est.toFixed(0)} s]`);
  }
  if (spec.kind === 'waves' || spec.kind === 'guard') { let A = S.active; for (; (S.active === A || (!A.G.done && n < 60 * 200 && (W.get(pid, 'health').hp = HP, L.put(...spec.at), A = game.systemOf('SideSystem').start(game, A.G)))) && n < 60 * 400; n++) { fight(spec.kind === 'guard' ? spec.at : null, spec.r); game.fixed(1 / 60); if (n % 15 === 0) await breathe(); } if (!A.G.done) why += ` wave ${A.i + 1}, called ${A.called}, foes ${[...A.foes].map((f) => { const p = W.get(f, 'body')?.position; return W.get(f, 'archetype')?.id.slice(9) + '@' + (p ? p.clone().sub(b.position).length().toFixed(0) + ' ' + p.y.toFixed(1) + W.get(f, 'brain')?.state : ''); })}`; check(`${spec.title}: they come, and can be beaten`, A.G.done, why || `${A.t.toFixed(0)} s, hurt ${(HP - W.get(pid, 'health').hp).toFixed(0)} [${A.t.toFixed(0)} s]`); }
  lost(); if (S.active) game.systemOf('SideSystem').end(game);
}
check('all of them done', S.list.every((g) => g.done)); process.exit(fails ? 1 : 0);
