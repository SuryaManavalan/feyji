// Plays the islands' fights headless with the real enemies (npm run playtime [island]): a plain player who goes from one enemy to the next, picks the weapon meant for each,
// steps back from a warning, raises the shield late. Tells how long it takes, how often it dies and what hurts; and adds scenes and stone dragging up to a
// playing time without looking round, talking, collecting or getting lost: a lower bound for a person, not a forecast.
import * as THREE from 'three';
import { openLevel } from './lib/level.mjs';
import { at } from '../src/world/levels/axis.js';
import { steer, dropAhead } from '../src/gameplay/ai/steer.js';
import { CUTSCENES } from '../src/content/cutscenes.js';
import { SIDES } from '../src/content/sides.js';
import { HUNTS } from '../src/content/hunts.js';

const ARM = { cannibal_swarmer: 'sword', cannibal_brute: 'mace', cannibal_shield: 'axe', cannibal_king: 'maul', cannibal_shade: 'sword', cannibal_snuffer: 'maul' }, STORY = { island: 0, second: 75, night: 0, third: 90, king: 95 }, DRAG = { island: 45, second: 45, night: 45, third: 137, king: 25 };       // s of dragging: tests/islands.mjs, the first two guessed; STORY: s of the side goals in the story, from tests/sides.mjs
const scene = (n) => (CUTSCENES[n]?.shots ?? []).reduce((s, x) => s + (x.dur ?? 0), 0);
const [ox, oz] = at(0, 0), [ux, uz] = at(1, 0), [vx, vz] = at(0, 1), axis = (p) => [(p.x - ox) * (ux - ox) + (p.z - oz) * (uz - oz), (p.x - ox) * (vx - ox) + (p.z - oz) * (vz - oz)].map((v) => v.toFixed(0)).join(',');
const only = process.argv[2]; let sum = 0;
for (const id of only ? [only] : ['island', 'second', 'night', 'third', 'king']) {
  const L = await openLevel(id, { alive: true }), { game, W, I, b, pid } = L, spec = HUNTS[id];
  const brain = { nav: { seed: 7 }, time: 0 }, dealt = {}; let jumps = 0, last = null, t = 0;
  game.events.on('damage', (d) => { if (d.id === pid && d.source != null && d.amount > 0) { const k = W.get(d.source, 'archetype')?.id; dealt[k] = (dealt[k] ?? 0) + d.amount; } });
  const this_way = {}; let killed = 0, lastKill = 0; const log = [], left = () => [...W.query('quarry', 'body', 'health', 'archetype')].filter(([, , , h]) => !h.dead).map(([i, , p, , a]) => `${a.id.slice(9)}@${axis(p.position)} y${p.position.y.toFixed(1)} ${W.get(i, 'brain')?.state}`).join(' | ');
  const own = () => { const C = game.service('cutscene'); if (C.active) C.skip(); };
  for (; t < 60 * 60 * 14 && game.services.hunt.phase !== 'build' && game.services.hunt.phase !== 'won'; t++) {
    if (game.services.hunt.killed > killed) { killed = game.services.hunt.killed; log.push((t / 60).toFixed(0)); lastKill = t; } if (t - lastKill > 60 * 100) { console.log(`${id}: no kill for 100 s, me@${axis(b.position)} y${b.position.y.toFixed(1)}, left: ${left()}, step ${game.services.quest.step}`); break; }
    if (t % 30 === 0) { own(); const w = { light: 'side.second.guard', prayer: 'side.third.guard', court: 'side.king.waves' }, hold = game.services.quest.step, sid = w[hold] ?? (game.services.hunt.waits && spec.build.needs.flag); if (sid && !game.services.quest.flags.has(sid)) game.events.emit('side.done', { spec: SIDES[id].find((s) => s.id === sid), coins: 0 }); await new Promise((r) => setTimeout(r, 0)); const lv = game.services.level; if (process.env.TRACE && t % 1200 === 0) console.log((t / 60).toFixed(0), axis(b.position), game.services.quest.step, 'torch', game.services.fires?.torch.toFixed(0), 'lit', game.services.fires?.lit, 'left', left()); if (game.services.quest.step === 'cross' && !lv.bridge.tree.gone) L.blow(lv.bridge.tree, [1, 0, 0]); if (lv.cage && !lv.cage.gone && game.services.quest.step === 'free') L.blow(lv.cage);
      for (const g of L.S.placements()) if (id === 'king' && /gate/.test(g.id) && !g.gone && g.body !== null && Math.hypot(g.p.x - b.position.x, g.p.z - b.position.z) < 4) L.blow(g, [Math.sin(I.aimYaw), 0, Math.cos(I.aimYaw)]); }
    if (W.get(pid, 'health').dead) { game.fixed(1 / 60); continue; }
    brain.time += 1 / 60; I.move.set(0, 0); I.held.clear(); I.aimOrigin = null; I.aimDir = null;
    const foes = [...W.query('quarry', 'body', 'health')].filter(([, , , h]) => !h.dead).map(([i, , p]) => [p.position.distanceTo(b.position), i, p]).sort((x, y) => x[0] - y[0]);
    // by night: the flame first, then the next lamp, unless somebody is close
    const F = game.services.fires, flat = (p) => Math.hypot(p.x - b.position.x, p.z - b.position.z);
    if (F && !F.dawn) {
      const near = (l) => l.sort((x, y) => flat(x.p) - flat(y.p))[0], dark = near(F.list.filter((x) => !x.lit)), low = F.torch < 5 && (foes[0]?.[0] ?? 99) > 3, S = game.services.quest, next = S.at ? near(F.list.filter((x) => Math.hypot(x.p.x - S.at[0], x.p.z - S.at[1]) < 3)) : dark, boss = foes.find(([, i]) => W.get(i, 'archetype').id === 'cannibal_snuffer');
      const to = low ? near(F.list.filter((x) => x.lit)) : boss ? null : (foes[0]?.[0] ?? 99) > 7 ? next : null; if (F.focus && F.torch > 0) I.pressed.add('interact');
      if (to && flat(to.p) > 1.6) { steer(game, pid, to.p, { brain, sprint: true }); lastKill = Math.max(lastKill, t - 60 * 60); if (last) last.t = t; if ((this_way.p !== to) || flat(to.p) < this_way.d - 1) { this_way.p = to; this_way.d = flat(to.p); this_way.t = t; } else if (t - this_way.t > 60 * 15) { jumps++; this_way.p = null; L.put(to.p.x + 1.4, to.p.z); } game.fixed(1 / 60); continue; }
      if (boss) { const i = foes.indexOf(boss); if (foes[0][0] > 4) foes.unshift(...foes.splice(i, 1)); }
    }
    if (!foes.length) { const at = game.services.quest.at; if (at) steer(game, pid, new THREE.Vector3(at[0], b.position.y, at[1]), { brain, sprint: true }); if (at && t % 1200 === 1199) L.put(...at); game.fixed(1 / 60); continue; }
    const [d, f, p] = foes[0], kind = W.get(f, 'archetype').id, arm = ARM[kind] ?? 'spear', item = game.registry('item').get(arm), cb = W.get(pid, 'combat');
    if (W.get(pid, 'equipment').held !== arm) I.equip = arm;
    const st = (i) => W.get(i, 'brain'), threat = foes.find(([dd, i]) => dd < 3.6 && st(i)?.state === 'attack'), reach = 0.55 + item.melee.reach;
    // no nearer and no blow landed for 12 s: lifted next to it (counted): the bot can't find its way like a person
    const hp = W.get(f, 'health').hp; if (!last || d < last.d - 1 || (last.f === f && hp < last.hp)) last = { f, d, hp, t }; else if (t - last.t > 60 * 12) { last = null; jumps++; const q = p.position.clone(), P0 = p.position; for (let k = 0; k < 8; k++) { const a = k * 0.8, x = P0.x + Math.sin(a) * 2, z = P0.z + Math.cos(a) * 2, y = L.physics.raycastDown(x, P0.y + 1.5, z, 4)?.point.y; if (y != null && y > -1 && Math.abs(y - P0.y) < 1) { q.set(x, y + 0.05, z); break; } } b.position.copy(q); b.velocity.set(0, 0, 0); }
    if (d > 4) {
      steer(game, pid, p.position, { brain, sprint: true, maxDrop: 6 });
    } else {
      const s = threat ? threat[2].position : p.position; I.aimYaw = Math.atan2(s.x - b.position.x, s.z - b.position.z); I.aimPitch = 0;
      const a = threat && W.get(threat[1], 'combat')?.attack, late = a && !a.hit && a.hitAt - a.t < 0.3;
      if (late && Math.floor(t / 200) % 3) I.held.add('block'); else if (threat && !cb.attack && !dropAhead(game, b, I.aimYaw + Math.PI, 1.2, 1.5)) I.move.set(0, -1); else { I.move.set(0, d > reach ? 1 : 0); if (d < reach + 0.2 && !cb.attack) I.pressed.add('fire'); }
    }
    game.fixed(1 / 60);
  }
  const fight = t / 60, sc = scene(spec.intro) + scene(spec.outro) + (id === 'king' ? scene('king_meets') : 0), all = fight + sc + DRAG[id] + STORY[id] + 60; sum += all;
  console.log('  kills at', log.join(' '), 's');
  console.log(`${id.padEnd(7)} fights and ways ${(fight / 60).toFixed(1)} min, scenes ${(sc / 60).toFixed(1)}, dragging ${(DRAG[id] / 60).toFixed(1)}, story goals ${(STORY[id] / 60).toFixed(1)}, binding and sailing 1.0  = ${(all / 60).toFixed(1)} min | deaths ${game.services.hunt.deaths}, killed ${game.services.hunt.killed}/${game.services.hunt.total}, ${game.services.hunt.phase}, lifted ${jumps}x | ${Object.entries(dealt).map(([k, v]) => k.replace('cannibal_', '') + ' ' + Math.round(v)).join(', ')} | blocks ${L.of('guard.block').length} parries ${L.of('guard.parry').length}`);
}
console.log(`together ${(sum / 60).toFixed(0)} min at least`); process.exit(0);
