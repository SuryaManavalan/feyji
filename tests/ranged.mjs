// Ranged weapons and projectiles, headless (npm run test:ranged): the slingshot's hold-to-draw / release-to-shoot,
// draw power, ammo, bullet drop (matches the analytic g t^2 / 2), hits on characters and the world, no tunnelling.
import * as THREE from 'three';
import fs from 'node:fs';
import { Game } from '../src/core/Game.js';
import { PhysicsWorld, HeightfieldCollider, BoxCollider } from '../src/physics/index.js';
import { PhysicsSystem } from '../src/physics/PhysicsSystem.js';
import { MovementSystem } from '../src/gameplay/systems/MovementSystem.js';
import { CombatSystem } from '../src/gameplay/systems/CombatSystem.js';
import { RangedSystem } from '../src/gameplay/systems/RangedSystem.js';
import { ProjectileSystem } from '../src/gameplay/systems/ProjectileSystem.js';
import { EquipmentSystem } from '../src/gameplay/systems/EquipmentSystem.js';
import { IntentSystem } from '../src/gameplay/systems/IntentSystem.js';
import { HitReactionSystem } from '../src/gameplay/systems/HitReactionSystem.js';
import { StaminaSystem } from '../src/gameplay/systems/StaminaSystem.js';
import { ForageSystem } from '../src/gameplay/systems/ForageSystem.js';
import { spawnCharacter } from '../src/gameplay/spawn.js';
import { dropAt } from '../src/gameplay/combat/ballistics.js';
import { toWorld } from '../src/gameplay/combat/aim.js';
import items from '../src/content/items.js';
import characters from '../src/content/characters.js';

const PUBLIC = new URL('../public', import.meta.url).pathname;
globalThis.fetch = async (u) => ({ ok: true, json: async () => JSON.parse(fs.readFileSync(PUBLIC + u, 'utf8')) });
const results = [];
const check = (name, ok, info = '') => results.push([ok ? 'PASS' : 'FAIL', name, info]);

async function setup({ boxes = [] } = {}) {
  const game = new Game(), physics = game.provide('physics', new PhysicsWorld({ gravity: -22 }));
  physics.add(new HeightfieldCollider(() => 0));
  for (const [c, h] of boxes) physics.add(new BoxCollider(new THREE.Vector3(...c), new THREE.Vector3(...h)));
  await game.use(items); await game.use(characters);
  for (const S of [EquipmentSystem, RangedSystem, CombatSystem, ProjectileSystem, HitReactionSystem, MovementSystem, StaminaSystem, PhysicsSystem, IntentSystem]) game.addSystem(new S());
  const ev = []; game.events.on('*', (t, p) => ev.push([t, p]));
  const id = await spawnCharacter(game, 'chola_warrior', { position: new THREE.Vector3(0, 0, 0) });
  const W = game.world, I = W.get(id, 'intent'), m = W.get(id, 'mover'), b = W.get(id, 'body'), cb = W.get(id, 'combat'), eq = W.get(id, 'equipment');
  const held = new Set();
  const run = (sec, fn) => { for (let i = 0, n = Math.round(sec * 60); i < n; i++) { fn?.(i); I.held = new Set(held); W.game = game; game.fixed(1 / 60); } };
  I.equip = 'slingshot'; run(0.1);
  const of = (t) => ev.filter((e) => e[0] === t).map((e) => e[1]);
  const shots = () => [...W.query('projectile')].map(([pid, P]) => [pid, P]);
  return { game, id, W, I, m, b, cb, eq, held, run, of, shots, spawn: (o) => spawnCharacter(game, 'chola_warrior', o) };
}
const R = (S) => S.game.registry('item').get('slingshot').ranged;

// 1 a tap fires (minimum power) once the minimum draw has passed; one pebble spent
{ const S = await setup(); const a0 = S.eq.ammo.pebble;
  S.I.pressed.add('fire'); S.run(0.5); const f = S.of('ranged.fire');
  check('tap fires once at minimum power', f.length === 1 && f[0].power < 0.15 && S.eq.ammo.pebble === a0 - 1, JSON.stringify(f[0])); }
// 2 holding draws to full power; holding longer stays full; release fires at max speed
{ const S = await setup(); S.held.add('fire'); S.run(1.5); const drawing = !!S.cb.draw, none = S.of('ranged.fire').length;
  S.held.delete('fire'); S.run(0.1); const f = S.of('ranged.fire')[0];
  check('hold draws without firing, release fires at full power', drawing && none === 0 && f?.power === 1 && f.speed === R(S).speed[1], JSON.stringify(f)); }
// 3 bullet drop: a level full-power shot falls g t^2/2 below its launch line (no drag)
{ const S = await setup(); S.I.aimYaw = 0; S.I.aimPitch = 0; S.run(0.5);
  S.held.add('fire'); S.run(0.9); S.held.delete('fire'); S.run(1 / 60);
  const [[, P]] = S.shots(), p0 = P.pos.clone(), v0 = P.vel.clone(), sp = Math.hypot(v0.x, v0.z);
  let worst = 0, at30 = null;
  S.run(1.2, () => { const [e] = S.shots(); if (!e) return; const Q = e[1], t = Math.hypot(Q.pos.x - p0.x, Q.pos.z - p0.z) / sp;
    const want = p0.y + v0.y * t + 0.5 * R(S).gravity * t * t; worst = Math.max(worst, Math.abs(Q.pos.y - want));
    if (!at30 && Math.hypot(Q.pos.x - p0.x, Q.pos.z - p0.z) >= 20) at30 = { drop: p0.y + v0.y * t - Q.pos.y, t, d: Math.hypot(Q.pos.x - p0.x, Q.pos.z - p0.z) }; });
  check('bullet drop follows g t^2 / 2 exactly', worst < 1e-6 && at30 && Math.abs(at30.drop - dropAt(at30.d, sp, R(S).gravity)) < 0.005,
    `max error ${worst.toExponential(1)} m; drop at 20 m ${at30?.drop.toFixed(2)} m`); }
// 4 up close the pebble lands where the crosshair is, despite the over-shoulder camera (wall 6 m ahead)
{ const S = await setup({ boxes: [[[0, 2, 6.3], [4, 2, 0.3]]] }); S.I.aimYaw = 0; S.run(0.5);
  const cam = new THREE.Vector3(-0.55, 1.9, -2.6), aim = new THREE.Vector3(0.2, 1.3, 6);       // camera behind-right
  S.I.aimOrigin = cam; S.I.aimDir = aim.clone().sub(cam).normalize();
  S.held.add('fire'); S.run(0.9); S.held.delete('fire'); S.run(0.6);
  // the arc is lobbed onto the crosshair point: it lands there, despite the camera's offset and the drop
  const h = S.of('projectile.hit')[0];
  const off = h ? h.point.distanceTo(aim) : 9;
  check('shot lands on the crosshair point (parallax and drop corrected)', off < 0.03, `${(off * 100).toFixed(1)} cm off`); }
// 4b ...also for a quick tap (slow pebble) and a far wall: lob within reach
for (const [D, hold] of [[11, 0.9], [11, 0.13]]) {
  const S = await setup({ boxes: [[[0, 2, D + 0.3], [8, 4, 0.3]]] }); S.I.aimYaw = 0; S.run(0.5);
  const cam = new THREE.Vector3(-0.55, 1.9, -2.6), aim = new THREE.Vector3(0.3, 1.4, D);
  S.I.aimOrigin = cam; S.I.aimDir = aim.clone().sub(cam).normalize();
  S.held.add('fire'); S.run(hold); S.held.delete('fire'); S.run(2);
  const h = S.of('projectile.hit')[0], off = h ? h.point.distanceTo(aim) : 9;
  check(`lobbed shot lands on the crosshair at ${D} m (${hold < 0.2 ? 'tap' : 'full draw'})`, off < 0.05, `${(off * 100).toFixed(1)} cm off`); }
// 4c past the zero distance it drops, more for a weak shot
{ const low = [];
  for (const hold of [0.9, 0.13]) {
    const S = await setup({ boxes: [[[0, 2, 25.3], [8, 6, 0.3]]] }); S.I.aimYaw = 0; S.run(0.5);
    const cam = new THREE.Vector3(-0.55, 1.9, -2.6), aim = new THREE.Vector3(0.3, 1.8, 25);
    S.I.aimOrigin = cam; S.I.aimDir = aim.clone().sub(cam).normalize();
    S.held.add('fire'); S.run(hold); S.held.delete('fire'); S.run(2.5);
    const h = S.of('projectile.hit')[0]; low.push(h ? aim.y - h.point.y : -9);
  }
  check('past the zero it drops, a tap more than a full draw', low[0] > 0.1 && low[1] > low[0] + 0.3, `at 25 m: full draw ${(low[0] * 100).toFixed(0)} cm low, tap ${(low[1] * 100).toFixed(0)} cm low`); }
// 5 hits a character at 15 m (aimed at the chest) with full-power damage; never the shooter
{ const S = await setup(); S.I.aimYaw = 0; S.run(0.3);
  const npc = await S.spawn({ position: new THREE.Vector3(0, 0, 15), facing: Math.PI, tags: { npc: {} } });
  const cam = new THREE.Vector3(0, 1.5, 0), chest = new THREE.Vector3(0, 1.25, 15);
  S.I.aimOrigin = cam; S.I.aimDir = chest.clone().sub(cam).normalize();
  S.held.add('fire'); S.run(0.9); S.held.delete('fire'); S.run(1.0);
  const d = S.of('damage');
  check('pebble hits a character at 15 m', d.length === 1 && d[0].id === npc && d[0].amount === R(S).damage[1] && !d.some((x) => x.id === S.id), JSON.stringify(d)); }
// 6 a wall stops it (hit with no target, pebble removed); 7 a thin plank at full speed doesn't tunnel
for (const [name, half] of [['wall stops the pebble', [2, 2, 0.3]], ['thin plank at full speed: no tunnelling', [2, 2, 0.01]]]) {
  const S = await setup({ boxes: [[[0, 2, 8], half]] }); S.I.aimYaw = 0; S.I.aimPitch = 0; S.run(0.3);
  S.held.add('fire'); S.run(0.9); S.held.delete('fire'); S.run(1.0);
  const h = S.of('projectile.hit');
  check(name, h.length === 1 && h[0].target == null && Math.abs(h[0].point.z - (8 - half[2])) < 0.08 && S.shots().length === 0, JSON.stringify(h[0]?.point)); }
// 8 no ammo: no draw, an 'empty' click
{ const S = await setup(); S.eq.ammo.pebble = 0; S.I.pressed.add('fire'); S.run(0.4);
  check('no ammo: no draw, empty click', !S.cb.draw && !S.of('ranged.fire').length && S.of('ranged.empty').length === 1, ''); }
// 9 drawing slows you down and stops sprint
{ const S = await setup(); S.m.tuning.sprintMode = 'hold'; S.I.move.set(0, 1); S.held.add('sprint'); S.run(1.0); const v0 = Math.hypot(S.b.velocity.x, S.b.velocity.z);
  S.held.add('fire'); S.run(0.6); const v1 = Math.hypot(S.b.velocity.x, S.b.velocity.z);
  check('drawing slows movement and blocks sprint', !S.m.sprinting && v1 <= S.m.tuning.run * R(S).moveMul + 0.15, `${v0.toFixed(2)} -> ${v1.toFixed(2)} m/s`); }
// 10 switching weapons mid-draw cancels it (no shot, no pebble spent)
{ const S = await setup(); const a0 = S.eq.ammo.pebble; S.held.add('fire'); S.run(0.4); S.I.equip = 'spear'; S.run(0.1); S.held.delete('fire'); S.run(0.3);
  check('weapon swap cancels the draw', !S.of('ranged.fire').length && S.eq.ammo.pebble === a0 && S.of('draw.cancel').length === 1, ''); }
// 11 spamming taps: one shot per (minDraw + cooldown) at most
{ const S = await setup(); S.run(0.1, () => {}); let n = 0; S.run(3.0, (i) => { if (i % 3 === 0) S.I.pressed.add('fire'); });
  n = S.of('ranged.fire').length; const r = R(S), max = Math.ceil(3 / (r.minDraw + r.cooldown)) + 1;
  check('tap spam is rate limited', n >= 3 / (r.minDraw + r.cooldown) - 2 && n <= max, `${n} shots in 3 s (max ${max})`); }
// 12 the shot leaves along the drawn pose's sight line (eye -> target), standing and strafing, so the pose the
//    presentation bends onto the crosshair and the shot agree; the draw tracks the crosshair point every step
for (const strafe of [false, true]) {
  const S = await setup({ boxes: [[[0, 1.5, 18], [6, 1.5, 0.3]]] });
  S.I.aimYaw = 0.3; S.I.aimPitch = 4; if (strafe) S.I.move.set(1, 0);
  S.held.add('fire'); S.run(0.8); S.held.delete('fire');
  // RangedSystem runs before movement: the body where the step starts is where the shot is fired from
  const r = R(S).sight; let eye = null, tracked = null, start = null;
  S.run(0.1, () => { if (!eye && S.cb.draw) { eye = toWorld({ x: r.eye[0], y: r.eye[1], z: r.eye[2] }, S.b.position, S.m.facing); tracked = S.cb.draw.target?.clone(); }
    const sp = S.of('projectile.spawn')[0]; if (sp && !start) start = S.W.get(sp.id, 'projectile')?.prev.clone(); });
  const off = start && tracked ? new THREE.Line3(eye, tracked).closestPointToPoint(start, false, new THREE.Vector3()).distanceTo(start) : 9;
  check(`shot leaves on the sight line${strafe ? ' (strafing)' : ''}`, !!tracked && off < 0.12, `${(off * 100).toFixed(1)} cm off the eye -> target line`);
}

// ---------------------------------------------------------------- quick draw and foraging
// Q1 aim with a melee weapon takes out the slingshot; fire draws and shoots it; letting go of aim puts the spear back
{ const S = await setup(); S.I.equip = 'spear'; S.run(0.1);
  S.held.add('aim'); S.run(0.1); const out = S.eq.held;
  S.held.add('fire'); S.run(0.5); S.held.delete('fire'); S.run(0.2); const shot = S.of('ranged.fire').length;
  S.held.delete('aim'); S.run(0.1);
  check('quick draw: aim takes out the slingshot, shoots, gives the spear back', out === 'slingshot' && shot === 1 && S.eq.held === 'spear' && !S.of('attack.start').length,
    `${out}, shots ${shot}, then ${S.eq.held}`); }
// Q2 picking an item by hand while quick-drawn keeps it; aiming with the slingshot itself changes nothing
{ const S = await setup(); S.I.equip = 'spear'; S.run(0.1); S.held.add('aim'); S.run(0.1); S.I.equip = 'sword'; S.run(0.1); S.held.delete('aim'); S.run(0.1);
  const kept = S.eq.held; S.I.equip = 'slingshot'; S.run(0.1); S.held.add('aim'); S.run(0.1); S.held.delete('aim'); S.run(0.1);
  check('quick draw: a choice by hand wins; the slingshot stays out when it was out', kept === 'sword' && S.eq.held === 'slingshot', `${kept}, ${S.eq.held}`); }
// Q3 the spear on the ground: a find adds a pebble (forced), a miss doesn't; strikes in the air never count
{ const S = await setup(); const F = new ForageSystem({ random: () => 0 }); S.game.addSystem(F); S.I.equip = 'spear'; S.run(0.1);
  const a0 = S.eq.ammo.pebble ?? 0;
  S.game.events.emit('attack.strike', { id: S.id, tip: new THREE.Vector3(0, -0.05, 1.5), characters: 0 });
  S.game.events.emit('attack.strike', { id: S.id, tip: new THREE.Vector3(0, 1.2, 1.5), characters: 0 });
  S.game.events.emit('attack.strike', { id: S.id, tip: new THREE.Vector3(0, 0, 1.5), characters: 1 });
  F.random = () => 0.99; S.game.events.emit('attack.strike', { id: S.id, tip: new THREE.Vector3(0, 0.1, 1.5), characters: 0 });
  const found = S.of('ammo.found'), ground = S.of('ground.strike');
  check('forage: ground strikes with the spear can turn up pebbles', S.eq.ammo.pebble === a0 + 1 && found.length === 1 && found[0].total === a0 + 1 && ground.length === 2,
    `pebbles ${a0} -> ${S.eq.ammo.pebble}, finds ${found.length}, ground strikes ${ground.length}`); }
// Q4 the real spear, aimed down at the ground, reaches it (so digging works in play)
{ const S = await setup(); const F = new ForageSystem({ random: () => 0 }); S.game.addSystem(F); S.I.equip = 'spear'; S.run(0.2);
  S.I.aimYaw = 0; S.I.aimPitch = -0.9; S.I.aimOrigin = new THREE.Vector3(0, 2.2, -2.5); S.I.aimDir = new THREE.Vector3(0, -0.75, 0.66).normalize();
  S.I.pressed.add('fire'); S.run(1.2);
  check('forage: a spear thrust aimed at the ground digs', S.of('ground.strike').length >= 1, `ground strikes ${S.of('ground.strike').length}, strikes ${S.of('attack.strike').length}`); }

for (const r of results) console.log(r[0], r[1].padEnd(58), r[2]);
const fails = results.filter((r) => r[0] === 'FAIL').length;
console.log(`${fails} failures of ${results.length}`);
process.exit(fails ? 1 : 0);
