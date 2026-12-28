// The islands after the first, played headless (npm run test:islands): everything stands on land, the ways can be walked, and the
// story's steps can be done in order with the real systems.
import { spawn } from 'node:child_process';
import { openLevel } from './lib/level.mjs';
import { LEVELS } from '../src/world/levels/index.js';
import { COLLECTIBLES } from '../src/content/collectibles.js';
import { HUNTS } from '../src/content/hunts.js';
import { SIDES } from '../src/content/sides.js';
import { at } from '../src/world/levels/axis.js';
import { SEA } from '../src/world/island/terrain.js';

let fails = 0, n = 0;
const check = (name, ok, info = '') => { n++; if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${info !== '' ? `  (${info})` : ''}`); };
const only = process.argv[2];
if (!only) {                                                             // each island in its own process, side by side
  const all = await Promise.all(Object.keys(LEVELS).filter((id) => id !== 'island').map((id) => new Promise((done) => {
    const c = spawn(process.execPath, [new URL(import.meta.url).pathname, id]); let out = ''; c.stdout.on('data', (d) => (out += d)); c.stderr.on('data', (d) => (out += d)); c.on('close', (code) => done({ code, out }));
  })));
  const lines = all.flatMap((r) => r.out.trim().split('\n')).filter((l) => !/failures of/.test(l)); console.log(lines.join('\n'));
  const bad = lines.filter((l) => l.startsWith('FAIL')).length; console.log(`${bad} failures of ${lines.filter((l) => /^(ok|FAIL) /.test(l)).length}`);
  process.exit(all.some((r) => r.code) ? 1 : 0);
}

for (const id of Object.keys(LEVELS)) if (id !== 'island' && (!only || only === id)) {
  const L = await openLevel(id), H = HUNTS[id], G = L.L.land;
  check(`${id}: every model exists`, L.S.missing.size === 0, [...L.S.missing].join(' '));
  const spots = [...H.quarry.spots, ...Object.values(H.quarry.waves ?? {}).flat()];
  const bad = spots.filter(([x, z]) => G.groundHeight(x, z) < SEA + 0.4);
  check(`${id}: everyone stands on dry land`, !bad.length, bad.map((s) => s.slice(0, 2).map((v) => v.toFixed(0))).join(' '));
  L.run(0.5);
  const stuck = [...L.W.query('quarry', 'body')].filter(([, , b]) => { const g = L.physics.raycastDown(b.position.x, b.position.y + 0.5, b.position.z, 3); return !g || Math.abs(b.position.y - G.groundHeight(b.position.x, b.position.z)) > 1.3; });
  check(`${id}: nobody spawned on a roof or fell through`, !stuck.length, stuck.map(([, , b]) => b.position.toArray().map((v) => v.toFixed(1)).join(',')).join(' '));
  const lost = (COLLECTIBLES[id] ?? []).filter(({ at: [x, z] }) => { L.put(x, z, G.groundHeight(x, z) + 0.05); L.run(0.3); const b = L.b.position; return G.groundHeight(x, z) < SEA - 0.25 || Math.hypot(b.x - x, b.z - z) > 0.9 || Math.abs(b.y - G.groundHeight(x, z)) > 1.6; });
  check(`${id}: everything to find can be reached`, (COLLECTIBLES[id] ?? []).length >= 9 && !lost.length, lost.map((c) => c.id).join(' '));
  // every stretch of every path, except over a gorge
  const blocked = [];
  for (const P of G.spec.paths) for (let i = 1; i < P.length; i++) { if (id === 'king' && i < 2) for (const t of L.S.placements()) if (/wall_broken|palisade/.test(t.id) && !t.gone) L.blow(t);           // the gates open
    L.put(...P[i - 1]); const left = L.walk(...P[i], { jump: false }); if (process.env.V) console.log(left); if (left > 1.5) blocked.push(`${P[i - 1].map(Math.round)}->${P[i].map(Math.round)}: ${left.toFixed(1)}`); }
  check(`${id}: every path can be walked`, !blocked.length, blocked.join(' | '));
}

const told = (L, id) => { const spec = Object.values(SIDES).flat().find((s) => s.id === id); L.game.events.emit('side.done', { spec, coins: 0 }); };          // played for real in tests/sides.mjs
if (!only || only === 'second') {
  const L = await openLevel('second'), M = L.named('oarsman'), mb = L.W.get(M, 'body');
  L.W.get(L.pid, 'health').hp = L.W.get(L.pid, 'health').max = 1e6;
  const inland = (p) => { const [x0, z0] = at(0, 0), [x1, z1] = at(1, 0); return (p.x - x0) * (x1 - x0) + (p.z - z0) * (z1 - z0); };
  const cage = L.game.services.level.cage, home = mb.position.clone(); L.run(1);
  check('Maran stays in the cage', mb.position.distanceTo(home) < 0.05 && Math.hypot(home.x - cage.p.x, home.z - cage.p.z) < 0.3 && home.y - G0(L, home) < 0.4, (home.y - G0(L, home)).toFixed(2));
  // no way over without the tree: down into the gorge and up again, jumping all the way, at several places and round both ends
  const over = [];
  for (const b of [-34, -20, -8, 3, 15, 30, 40]) { L.put(...at(36, b)); L.walk(...at(56, b), { sec: 14, jump: true, sprint: true }); if (inland(L.b.position) > 49 && L.b.position.y > 1.5) over.push(b); }
  check('the gorge cannot be crossed without the tree', !over.length, over.join(' '));
  // whoever falls in gets out again on this side, on foot
  const { RAMPS } = await import('../src/world/levels/second.js'), up = RAMPS.map(([f, t]) => { L.put(...at(...t)); L.run(0.3); const y = L.b.position.y; L.walk(...at(...f), { sec: 14 }); return [y, L.b.position.y]; });
  check('there are ways up out of the gorge', up.every(([a, b]) => a < -0.8 && b > 1.8), up.map((r) => r.map((v) => v.toFixed(1)).join('>')).join(' '));
  L.put(...at(36, -1)); L.run(0.3);
  check('the first goal is done at the edge', L.quest.step === 'cross', L.quest.step);
  const [dx, dz] = [at(1, 0)[0] - at(0, 0)[0], at(1, 0)[1] - at(0, 0)[1]];
  L.blow(L.game.services.level.bridge.tree, [-dz, 0, dx]);                       // cut from the wrong side: it still falls across
  L.run(3);
  check('the felled tree lies across: next goal', L.quest.flags.has('bridge') && L.quest.step === 'find', L.quest.step);
  L.put(...at(38.2, -1.2)); const left = L.walk(...at(53.5, -1.2), { sec: 14 });
  check('it can be walked over', left < 1.2 && inland(L.b.position) > 52, `${left.toFixed(1)} m left, at ${inland(L.b.position).toFixed(1)}, y ${L.b.position.y.toFixed(1)}`);
  L.put(...at(76, 25)); L.run(0.5); const seen = L.quest.step; L.blow(cage); L.run(1.5);
  check('breaking the cage frees him, and he comes along', seen === 'free' && L.quest.flags.has('freed') && L.W.has(M, 'companion'), seen);
  told(L, 'side.second.guard'); const total = L.hunt.total; L.run(9); await new Promise((r) => setTimeout(r, 300)); L.run(0.2); const here = [...L.W.query('quarry')].length;
  check('the late ones come, and were counted from the start', here === total, `${here} of ${total}`);
  for (const [id] of L.W.query('quarry')) L.game.events.emit('damage', { id, source: L.pid, amount: 1e4 }); L.run(1);
  check('all dead: the shrine is next', L.hunt.phase === 'build', L.hunt.phase);
  L.put(...at(64, -9)); L.run(9);
  check('Maran keeps up', Math.hypot(mb.position.x - L.b.position.x, mb.position.z - L.b.position.z) < 6, Math.hypot(mb.position.x - L.b.position.x, mb.position.z - L.b.position.z).toFixed(1));
  { L.put(...at(60, -1.2)); L.run(5); let low = 9, jump = 0, last = mb.position.clone(); const see = () => { low = Math.min(low, mb.position.y); jump = Math.max(jump, Math.hypot(mb.position.x - last.x, mb.position.z - last.z)); last.copy(mb.position); };
    L.I.move.set(0, 1); for (const [x, z] of [at(53.5, -1.2), at(38.2, -1.2), at(28, -1)]) for (let i = 0; i < 600 && Math.hypot(x - L.b.position.x, z - L.b.position.z) > 0.7; i++) { L.I.aimYaw = Math.atan2(x - L.b.position.x, z - L.b.position.z); L.I.move.set(0, 0.7); L.game.fixed(1 / 60); see(); }
    L.I.move.set(0, 0); for (let i = 0; i < 300; i++) { L.game.fixed(1 / 60); see(); }
    check('he walks over the tree after the player, not into the gorge', low > 1 && jump < 0.4 && Math.hypot(mb.position.x - L.b.position.x, mb.position.z - L.b.position.z) < 9, `lowest ${low.toFixed(1)}, ${Math.hypot(mb.position.x - L.b.position.x, mb.position.z - L.b.position.z).toFixed(1)} m behind, jump ${jump.toFixed(2)}`); L.put(...at(64, -9)); L.run(9); }
  // the lingam from the yard to the temple, both pulling
  const stone = () => { const t = L.S.placements().find((x) => x.id === 'ruins/lingam'); return t.becomes ?? t; }, p0 = stone().p ?? stone().body.position;
  L.I.equip = null; const c = p0, from = at(66, -23.1); L.put(...from); L.I.aimYaw = Math.atan2(c.x - L.b.position.x, c.z - L.b.position.z); L.run(1); L.I.pressed.add('fire'); L.I.held.add('fire'); L.run(0.6);
  const D = L.W.get(L.pid, 'dragging'); check('the lingam can be taken hold of', !!D.thing);
  L.run(3); check('Maran takes the other end', D.body?.holders.size === 2, D.body?.holders?.size);
  check('the lingam can go in', !L.game.service('build').sites.get('shrine').locked);
  const site = L.game.service('build').sites.get('shrine').slots[0].p, way = [at(64, -9), at(74, -10), at(80, -9), [site.x, site.z]]; let t = 0;
  for (const [x, z] of way) for (let i = 0; i < 60 * 40; i++) {                 // backwards, as players do
    const ex = x - L.b.position.x, ez = z - L.b.position.z; if (Math.hypot(ex, ez) < 0.8 || !D.thing) break;
    if (L.game.service('build').slotFor(D.thing)?.ready) break;
    L.I.aimYaw = Math.atan2(-ex, -ez); L.I.move.set(0, -1); L.game.fixed(1 / 60); t++;
  }
  L.I.move.set(0, 0); L.I.held.delete('fire'); L.run(4);
  check('and it can be brought to the temple and set', L.hunt.phase === 'won', `${(t / 60).toFixed(0)} s, ${L.of('drag.end').map((e) => e.reason)}, ${Math.hypot(L.b.position.x - site.x, L.b.position.z - site.z).toFixed(1)} m off`);
}
// the piece in reach, dragged backwards along a way; whether it went in
async function drag(L, id, way) {
  const D = L.W.get(L.pid, 'dragging'), t0 = L.S.placements().find((x) => x.id === id), t = () => t0.becomes ?? t0, c = (t().body?.position ?? t().p);
  L.I.equip = null; let held = false; const scenes = L.game.service('cutscene'); if (scenes.active) { scenes.skip(); L.run(0.1); }             // a scene of the story may have just begun
  for (const [q, , b] of L.W.query('quarry', 'body')) if (!L.W.get(q, 'health').dead && Math.hypot(b.position.x - c.x, b.position.z - c.z) < 14) L.game.events.emit('damage', { id: q, source: L.pid, amount: 1e4 });      // its camp first
  L.run(0.2);
  for (let k = 0; k < 8 && !held; k++) {                                       // from some side of it
    const a = k * Math.PI / 4; L.put(c.x + Math.sin(a) * 1.15, c.z + Math.cos(a) * 1.15, c.y + 0.1); L.I.aimYaw = a + Math.PI; L.I.aimPitch = 0; L.run(0.5); L.I.pressed.add('fire'); L.I.held.add('fire'); L.run(0.6);
    held = D.thing?.id === id; if (!held) { L.I.held.delete('fire'); L.run(0.3); }
  }
  if (!held) return { held, set: false, s: 0 };
  let n = 0;
  for (const [x, z] of way) for (let i = 0; i < 60 * 45; i++) {
    const ex = x - L.b.position.x, ez = z - L.b.position.z; if (Math.hypot(ex, ez) < 0.8 || !D.thing || L.game.service('build').slotFor(D.thing)?.ready) break;
    L.I.aimYaw = Math.atan2(-ex, -ez); L.I.move.set(0, -1); L.game.fixed(1 / 60); n++;
  }
  const helpers = D.body?.holders.size ?? 0; L.I.move.set(0, 0); L.I.held.delete('fire'); L.run(3);
  return { held, helpers, set: !!t().seated, s: (n / 60).toFixed(0), let_go: L.of('drag.end').at(-1)?.reason, scene: L.game.services.cutscene.active?.name, at: [L.b.position.x, L.b.position.z].map((v) => v.toFixed(1)).join(',') };
}
const killAll = (L) => { for (const [id] of L.W.query('quarry')) if (!L.W.get(id, 'health').dead) L.game.events.emit('damage', { id, source: L.pid, amount: 1e4 }); };
const later = () => new Promise((r) => setTimeout(r, 300));

if (!only || only === 'night') {
  const L = await openLevel('night'), F = L.game.services.fires, site = () => L.game.service('build').sites.get('shrine'), hp = L.W.get(L.pid, 'health'), bb = (id) => L.W.get(id, 'body').position; hp.hp = hp.max = 1e6; L.run(0.5); const all = [...F.list].filter((f) => f.lamp);
  check('both come along', L.W.has(L.named('oarsman'), 'companion') && L.W.has(L.named('ship_cook'), 'companion'));
  L.W.remove(L.named('ship_cook'), 'companion'); L.put(...at(14, -8)); L.run(F.max + 1); check('the flame burns out', F.torch === 0 && L.of('fire.torchOut').length === 1);
  const by = (f) => { L.put(f.p.x + 1.3, f.p.z); L.run(0.1); }; by(all[0]); L.I.pressed.add('interact'); L.run(0.1); check('without a flame no lamp is lit', F.lit === 0 && F.focus === all[0]);
  L.put(...at(8, 3.4)); L.run(0.2); check('any fire lights it again', F.torch > F.max - 1);
  F.torch = 5; L.put(...at(14, -8)); L.W.add(L.named('ship_cook'), 'companion', { nav: {}, time: 0, helping: null }); bb(L.named('ship_cook')).copy(L.b.position).x += 1; L.run(0.1); check('and so does Nambi, not at once again', F.torch > F.max - 1); F.torch = 5; L.run(0.1); check('his embers need a while', F.torch < 6);
  const sh = L.named('cannibal_shade'), H = L.W.get(sh, 'health'), hit = (id = sh) => { const h0 = L.W.get(id, 'health').hp; L.game.events.emit('damage', { id, source: L.pid, amount: 20, weapon: 'sword', dir: { x: 0, z: 1 } }); return h0 - L.W.get(id, 'health').hp; };
  F.torch = 0; const dark = hit(); F.torch = F.max; bb(sh).copy(L.b.position).x += 2; const lit = hit(); check('a blow in the light does five times as much', Math.abs(lit / dark - 5) < 0.01, `${dark} ${lit}`);
  L.quest.flags.delete('x'); for (const [i, f] of all.entries()) { F.torch = F.max; by(f); L.I.pressed.add('interact'); L.run(0.1); check(`lamp ${i + 1} can be reached and lit`, f.lit && L.quest.flags.has(`lamps_${i + 1}`)); }
  L.run(4); await later(); L.run(0.2); const K = L.named('cannibal_snuffer'); check('then comes the one who puts them out', K != null && !L.quest.flags.has('dawn'));
  L.game.systemOf('FireSystem').set(L.game, all[1], false); L.game.events.emit('damage', { id: K, source: L.pid, amount: 1e5, weapon: 'maul', dir: { x: 0, z: 1 } }); L.run(0.2); check('he is dead, a lamp is out: still night', L.quest.flags.has('snuffer_dead') && !F.dawn);
  killAll(L); L.run(0.5); check('the lingam waits for the sun', /lamps/.test(site().locked ?? ''), site().locked);
  by(all[1]); L.I.pressed.add('interact'); L.run(0.3); check('all five burn: the sun comes up', F.dawn && F.at(L.b.position) && !site().locked);
  L.run(9.5);                                                                    // the scene of the sunrise (drag() skips it)
  const X = site().slots[0].p, c = await drag(L, 'ruins/lingam', [at(60, -22), at(68, -14), at(75, -7), [X.x, X.z]]); check('and the lingam goes to the temple', c.set && c.helpers >= 2 && L.hunt.phase === 'won', JSON.stringify(c)); L.run(0.2); check('then the evening', L.game.service('cutscene').active?.name === 'evening_night');
}

if (!only || only === 'third') {
  const L = await openLevel('third'), site = () => L.game.service('build').sites.get('broken'); L.W.get(L.pid, 'health').hp = L.W.get(L.pid, 'health').max = 1e6; L.run(0.5);
  check('Maran comes along from the start', L.W.has(L.named('oarsman'), 'companion'));
  const X = site().slots[0].p, end = [X.x, X.z], front = [at(24, 0), at(34, 0), at(46, 0), at(52, 0), end];
  const a = await drag(L, 'sacred/lingam_base', [at(36, 34), at(35.5, 27), at(27, 14), ...front]);
  check('the foot comes out of the wooden camp and goes in while they live', a.set && site().slots[0].piece, JSON.stringify(a));
  const b = await drag(L, 'sacred/lingam_middle', [at(90, 12), at(78, 24), at(56, 32), at(36, 28), at(27, 14), ...front]);
  check('the middle comes round from the platforms', b.set && L.quest.step === 'prayer', JSON.stringify(b) + L.quest.step);
  const stuck = await (async () => { const t = L.S.placements().find((x) => x.id === 'sacred/lingam_top'); L.put(...at(40, -28)); return L.walk(t.p.x, t.p.z, { sec: 12, jump: true }); })();
  check('the head is shut in', stuck > 1.4, stuck.toFixed(1));
  told(L, 'side.third.guard'); killAll(L); L.run(3); await later(); L.run(0.5);
  check('the brother is the last', L.hunt.phase === 'hunting' && L.quest.flags.has('brother_seen') && L.hunt.total - L.hunt.killed === 1, L.hunt.killed);
  killAll(L); L.run(0.5); check('then the last piece may go in', L.hunt.phase === 'build' && !site().locked);
  for (const t of L.S.placements().filter((x) => x.id === 'candi/wall' && !x.gone)) { const q = L.S.placements().find((x) => x.id === 'sacred/lingam_top').p; if (Math.hypot(t.p.x - q.x, t.p.z - q.z) < 3.5) L.blow(t); } L.run(50);      // all four at once bury it: until their rubble is gone (DestructionSystem LIFE)
  const c = await drag(L, 'sacred/lingam_top', [at(41, -30), at(28, -16), at(22, -3), ...front]);
  check('the head completes it', c.set && L.hunt.phase === 'won', JSON.stringify(c)); L.run(0.2);
  check('and the evening follows', L.game.service('cutscene').active?.name === 'evening3');
  L.run(1); const p = L.b.position; check('everyone is on the deck', [...L.W.query('archetype', 'body', 'talk')].every(([, , o]) => Math.hypot(o.position.x - p.x, o.position.z - p.z) < 6 && Math.abs(o.position.y - p.y) < 0.6), [...L.W.query('archetype', 'body', 'talk')].map(([, x, o]) => x.id + ' ' + (o.position.y - p.y).toFixed(1)).join(' '));
}

if (!only || only === 'king') {
  const L = await openLevel('king'); L.W.get(L.pid, 'health').hp = L.W.get(L.pid, 'health').max = 1e6; const over = [];
  for (const [g, lo, hi] of [[22, 16, 28], [40, 33, 46]]) for (const b of [-26, -12, -4, 0, 4, 12, 26]) { L.put(...at(lo, b)); L.walk(...at(hi, b), { sec: 5, jump: true, sprint: true }); const p = L.b.position, [x0, z0] = at(0, 0), [x1, z1] = at(1, 0); if ((p.x - x0) * (x1 - x0) + (p.z - z0) * (z1 - z0) > g + 2 && p.y > 0.5) over.push(`${g}/${b}`); }
  check('the gates cannot be passed without breaking them', !over.length, over.join(' '));
  killAll(L); L.put(...at(56, 0)); L.run(1); check('the king waits for his drum', !L.quest.flags.has('king')); told(L, 'side.king.waves'); L.run(1); await later(); L.run(0.2);
  check('the king comes when his people are dead', L.quest.flags.has('king') && L.hunt.total - L.hunt.killed === 4, L.hunt.killed);
  L.run(1); check('and they talk first', L.game.service('cutscene').active?.name === 'king_meets'); L.run(1); L.game.service('cutscene').skip(); L.run(3); const K = L.named('cannibal_king'); L.game.events.emit('npc.phase', { id: K, n: 2 }); L.run(1);        /* no brains here: tests/enemies.mjs has his fight */ await later(); L.run(0.5);
  check('hurt, he calls his last people', L.quest.flags.has('cannibal_king_2') && [...L.W.query('quarry', 'health')].filter(([, , h]) => !h.dead).length === 4); killAll(L); L.run(12);
  check('the crew comes up', ['oarsman', 'ship_master', 'helmsman', 'ship_cook'].every((w) => L.W.has(L.named(w), 'companion')) && L.hunt.phase === 'build', L.hunt.phase);
  const X = L.game.service('build').sites.get('crystal').slots[0].p, c = await drag(L, 'sacred/crystal_lingam', [at(72, 3), at(79, 0), [X.x, X.z]]);
  L.run(1); check('and the last morning follows', L.game.service('cutscene').active?.name === 'evening4');
  check('all of them bring the crystal to its place', c.set && c.helpers >= 4 && L.hunt.phase === 'won', JSON.stringify(c));
}
function G0(L, p) { return L.g(p.x, p.z); }
console.log(`${fails} failures of ${n}`); process.exit(fails ? 1 : 0);
