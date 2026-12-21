// Strike-aim audit (npm run audit:strikes): do melee strikes land on the crosshair, as rendered?
// For each weapon x movement (still / run / strafe) x look pitch (0, -20, +15): two fresh strikes, then click spam.
// At every hit, the rendered contact point (fist, or weapon business end) is interpolated to the exact hit time
// between the 60 Hz steps either side, and its angle from the crosshair ray measured. Fails if a strike kind's
// mean or max exceeds the limits.
//
//   node tools/audit/strike-aim.mjs [--weapons fists,spear,sword,mace] [--mean 4] [--max 9] [--url http://...]
//                                   [--character chola_warrior] [--json out.json]
// Weapons are item ids from src/content/items.js ('fists' = empty hands).
import fs from 'node:fs';
import { openGame, args } from './harness.mjs';

const o = args({ weapons: 'fists,spear,sword,mace', mean: 4, max: 9, url: undefined, character: undefined, json: undefined });
const h = await openGame({ url: o.url, character: o.character });
const rows = [];

// run one scenario in the page: press fire on the given steps; per strike {name, chained, atHit (deg)}
function scenario({ steps, clicks }) {
  const A = window.__audit, L = window.__local(), g = window.__game, out = [];
  let cur = null, hitNow = false;
  const offs = [
    g.events.on('attack.start', (e) => { if (e.id === L.id) { cur = { name: e.name, chained: !!e.chained, atHit: null, prev: null }; out.push(cur); } }),
    g.events.on('attack.hit', (e) => { if (e.id === L.id) hitNow = true; }),
  ];
  for (let i = 0; i < steps; i++) {
    if (clicks.includes(i)) L.intent.pressed.add('fire');
    hitNow = false;
    A.step(1);
    const a = L.combat.attack, c = A.contact();
    if (cur && hitNow && a && c) {
      const p = cur.prev, k = p && p.t < a.hitAt ? (a.hitAt - p.t) / (a.t - p.t) : 1;
      cur.atHit = A.offCrosshair(p && k < 1 ? p.c.clone().lerp(c, k) : c);
    }
    if (cur && a && c) cur.prev = { t: a.t, c: c.clone() };
  }
  for (const off of offs) off?.();
  return out.map(({ name, chained, atHit }) => ({ name, chained, atHit }));
}

const SPAM = [0, 120, 240, 246, 252, 258, 264, 270, 276, 282, 288, 294, 300, 306, 312, 318];   // 2 fresh, then 10 clicks/s
for (const w of o.weapons.split(',')) {
  await h.weapon(w === 'fists' ? null : w);
  for (const [mv, key] of [['still', null], ['run', 'KeyW'], ['strafe', 'KeyD']]) {
    for (const pitch of [0, -20, 15]) {
      await h.eval((pt) => { const L = window.__local(); L.body.position.set(0, L.body.position.y, 0); L.body.velocity.set(0, 0, 0);
        window.__game.service('camera').pitch = pt; window.__audit.step(40); }, pitch);
      if (key) await h.keys.down(key);
      await h.step(30);
      const R = await h.eval(scenario, { steps: 360, clicks: SPAM });
      if (key) await h.keys.up(key);
      for (const r of R) rows.push({ weapon: w, move: mv, pitch, ...r });
      console.log(`${w.padEnd(6)} ${mv.padEnd(6)} pitch ${String(pitch).padStart(3)}  ` + R.map((r) => `${r.name}${r.chained ? '*' : ''} ${r.atHit?.toFixed(1) ?? '-'}`).join('  '));
    }
  }
}
await h.close();

console.log('\nangle between the rendered contact and the crosshair at the hit (* = chained by spam)');
const groups = new Map();
for (const r of rows) {
  const k = `${r.weapon} ${r.name}${r.chained ? ' chained' : ''}`;
  if (!groups.has(k)) groups.set(k, []);
  if (r.atHit != null) groups.get(k).push(r.atHit);
}
let fail = 0;
for (const [k, xs] of groups) {
  const mean = xs.reduce((a, b) => a + b, 0) / xs.length, max = Math.max(...xs), ok = mean <= o.mean && max <= o.max;
  if (!ok) fail++;
  console.log(`${ok ? 'PASS' : 'FAIL'} ${k.padEnd(24)} n ${String(xs.length).padStart(2)}  mean ${mean.toFixed(1).padStart(5)}°  max ${max.toFixed(1).padStart(5)}°`);
}
if (h.errors.length) { console.log('page errors:', h.errors.join(' | ')); fail++; }
if (o.json) fs.writeFileSync(o.json, JSON.stringify(rows, null, 1));
console.log(`${fail} failing groups (limits: mean ${o.mean}°, max ${o.max}°)`);
process.exit(fail ? 1 : 0);
