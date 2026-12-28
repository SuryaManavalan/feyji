// Movement combination audit (npm run test:movement): drives the real simulation headless (no renderer, no
// DOM) with scripted intents at 60 Hz and checks every sequence behaves like the reference (Fortnite-style
// shooter movement). Add a case whenever a movement mechanic or ability changes.
import * as THREE from 'three';
import { Game } from '../src/core/Game.js';
import { PhysicsWorld, HeightfieldCollider, BoxCollider } from '../src/physics/index.js';
import { PhysicsSystem } from '../src/physics/PhysicsSystem.js';
import { MovementSystem } from '../src/gameplay/systems/MovementSystem.js';
import { CombatSystem } from '../src/gameplay/systems/CombatSystem.js';
import { EquipmentSystem } from '../src/gameplay/systems/EquipmentSystem.js';
import { IntentSystem } from '../src/gameplay/systems/IntentSystem.js';
import { HitReactionSystem } from '../src/gameplay/systems/HitReactionSystem.js';
import { StaminaSystem } from '../src/gameplay/systems/StaminaSystem.js';
import { spawnCharacter } from '../src/gameplay/spawn.js';
import items from '../src/content/items.js';
import characters from '../src/content/characters.js';
import fs from 'node:fs';
const PUBLIC = new URL('../public', import.meta.url).pathname;
globalThis.fetch = async (u) => ({ ok: true, json: async () => JSON.parse(fs.readFileSync(PUBLIC + u, 'utf8')) });

// sprintMode / stamina: the combination cases below use hold-to-sprint with unlimited stamina so they test the
// movement itself; the sprint cases at the end use the shipped defaults (toggle + stamina)
async function setup({ ground = () => 0, boxes = [], defaults = false } = {}) {
  const game = new Game();
  const physics = game.provide('physics', new PhysicsWorld({ gravity: -22 }));
  physics.add(new HeightfieldCollider(ground));
  for (const [c, h] of boxes) physics.add(new BoxCollider(new THREE.Vector3(...c), new THREE.Vector3(...h)));
  await game.use(items); await game.use(characters);
  for (const S of [EquipmentSystem, CombatSystem, HitReactionSystem, MovementSystem, StaminaSystem, PhysicsSystem, IntentSystem]) game.addSystem(new S());
  const ev = [], evp = []; game.events.on('*', (t, p) => { ev.push(t); evp.push([t, p]); });
  const id = await spawnCharacter(game, 'chola_warrior', { position: new THREE.Vector3(0, ground(0, 0), 0) });
  const W = game.world, I = W.get(id, 'intent'), m = W.get(id, 'mover'), b = W.get(id, 'body');
  if (!defaults) { m.tuning.sprintMode = 'hold'; m.tuning.stamina.duration = Infinity; }
  const held = new Set();
  const run = (sec, fn) => { for (let i = 0, n = Math.round(sec * 60); i < n; i++) { fn?.(i); I.held = new Set(held); game.fixed(1 / 60); } };
  const press = (a) => { I.pressed.add(a); run(1 / 60); };
  const hv = () => Math.hypot(b.velocity.x, b.velocity.z);
  const st = () => `z ${b.position.z.toFixed(2)} y ${b.position.y.toFixed(2)} v ${hv().toFixed(2)} g ${b.grounded ? 1 : 0} spr ${m.sprinting ? 1 : 0} cr ${m.crouched ? 1 : 0} sl ${m.sliding ? 1 : 0} q ${m.slideQueued ? 1 : 0} mt ${m.mantling?.name ?? '-'}`;
  const spawn = (opts) => spawnCharacter(game, 'chola_warrior', opts);
  return { game, id, W, I, m, b, held, run, press, hv, st, ev, evp, spawn };
}
const results = [];
function check(name, ok, info) { results.push([ok ? 'PASS' : 'FAIL', name, info]); }
const fwd = (S) => S.I.move.set(0, 1);
async function sprintUp(S, sec = 1.0) { fwd(S); S.held.add('sprint'); S.run(sec); }

// 1 sprint -> jump -> crouch in air -> land => slide
{ const S = await setup(); await sprintUp(S); S.press('jump'); S.run(0.15); S.press('crouch'); let slid = false; S.run(1.0, () => { slid ||= !!S.m.sliding; });
  check('sprint > jump > crouch in air > land = slide', slid, S.st()); }
// 2 sprint -> jump keeps sprint speed in the air
{ const S = await setup(); await sprintUp(S); S.press('jump'); let minV = 99; S.run(0.4, () => { if (!S.b.grounded) minV = Math.min(minV, S.hv()); });
  check('sprint jump keeps speed in air (>=6.3)', minV >= 6.3, `min air v ${minV.toFixed(2)}`); }
// 3 slide -> jump keeps slide momentum
{ const S = await setup(); await sprintUp(S); S.press('crouch'); S.run(0.2); const v0 = S.hv(); S.press('jump'); let minV = 99; S.run(0.4, () => { if (!S.b.grounded) minV = Math.min(minV, S.hv()); });
  check('slide jump keeps momentum', minV >= Math.min(v0, 6.0) - 0.4, `slide v ${v0.toFixed(2)} min air v ${minV.toFixed(2)} | ${S.st()}`);
  S.run(0.6); check('slide jump lands standing (sprint held -> sprinting)', !S.m.crouched && S.m.sprinting, S.st()); }
// 3b a slide jump goes higher and faster than a sprint jump
{ const peak = async (slide) => { const S = await setup(); await sprintUp(S); if (slide) { S.press('crouch'); S.run(0.2); }
    const y0 = S.b.position.y; S.press('jump'); let top = 0, v = 0; S.run(0.7, () => { top = Math.max(top, S.b.position.y - y0); if (!S.b.grounded) v = Math.max(v, S.hv()); }); return [top, v]; };
  const [hs, vs] = await peak(false), [hl, vl] = await peak(true);
  check('slide jump: higher and faster than a sprint jump', hl > hs * 1.2 && vl > vs + 0.5, `sprint ${hs.toFixed(2)} m ${vs.toFixed(2)} m/s, slide ${hl.toFixed(2)} m ${vl.toFixed(2)} m/s`); }
// 4 slide off a ledge -> resumes on landing
{ const S = await setup({ boxes: [[[0, 0.5, 4], [3, 0.5, 4]]] }); S.b.position.set(0, 1.0, 0.5); S.run(0.2);
  await sprintUp(S, 0.9); S.press('crouch'); S.run(0.05); const was = !!S.m.sliding; let air = false, resumed = false;
  S.run(1.6, () => { air ||= !S.b.grounded; if (air && S.b.grounded && S.m.sliding) resumed = true; });
  check('slide off ledge resumes slide on landing', was && air && resumed, S.st()); }
// 5 slide into a wall stops instead of grinding
{ const S = await setup({ boxes: [[[0, 1, 9], [3, 1, 0.3]]] }); await sprintUp(S, 0.8); S.press('crouch'); S.run(1.5);
  check('slide into wall ends', !S.m.sliding && S.hv() < 1, S.st()); }
// 6 crouched -> jump works
{ const S = await setup(); S.press('crouch'); S.run(0.3); S.press('jump'); let air = false; S.run(0.3, () => { air ||= !S.b.grounded; });
  check('crouch then jump jumps', air, S.st()); }
// 7 crouched -> press sprint stands and sprints
{ const S = await setup(); S.press('crouch'); S.run(0.3); fwd(S); S.held.add('sprint'); S.press('sprint'); S.run(0.8);
  check('crouched + sprint press = sprint', !S.m.crouched && S.m.sprinting && S.hv() > 6.2, S.st()); }
// 8 slide runs out with sprint held -> sprint
{ const S = await setup(); await sprintUp(S); S.press('crouch'); S.run(3.5);
  check('slide ends with sprint held -> sprinting', !S.m.sliding && !S.m.crouched && S.m.sprinting, S.st()); }
// 9 slide ends naturally without sprint -> crouched
{ const S = await setup(); await sprintUp(S); S.press('crouch'); S.held.delete('sprint'); S.run(3.5);
  check('slide ends without sprint -> crouch-walking', !S.m.sliding && S.m.crouched, S.st()); }
// 10 slide -> crouch press stands up
{ const S = await setup(); await sprintUp(S); S.press('crouch'); S.held.delete('sprint'); S.run(0.5); S.press('crouch'); S.run(0.3);
  check('slide + crouch press = stand', !S.m.sliding && !S.m.crouched, S.st()); }
// 11 jump buffer before landing
{ const S = await setup(); S.press('jump'); let land = 0; S.run(0.9, (i) => { if (!S.b.grounded && S.b.velocity.y < 0 && S.b.position.y < 0.25 && !land) { land = 1; S.I.pressed.add('jump'); } });
  const ev = S.ev.filter((e) => e === 'jump.takeoff').length; check('jump buffered before landing re-jumps', ev >= 2, `takeoffs ${ev}`); }
// 12 coyote jump after walking off a ledge
{ const S = await setup({ boxes: [[[0, 0.5, 0], [1, 0.5, 1]]] }); S.b.position.set(0, 1.0, 0); S.run(0.2); fwd(S); let jumped = false;
  S.run(0.6, () => { if (!S.b.grounded && S.b.airTime > 0.03 && S.b.airTime < 0.06 && !jumped) { jumped = true; S.I.pressed.add('jump'); } });
  check('coyote jump just after leaving a ledge', S.ev.includes('jump.takeoff'), S.st()); }
// 13 aim cancels sprint, release resumes
{ const S = await setup(); await sprintUp(S); S.held.add('aim'); S.run(0.4); const a = S.m.sprinting; S.held.delete('aim'); S.run(0.4);
  check('aim cancels sprint, release resumes', !a && S.m.sprinting, S.st()); }
// 14 attack during sprint, sprint resumes after
{ const S = await setup(); await sprintUp(S); S.press('fire'); S.run(0.1); const a = S.m.sprinting; S.run(1.2);
  check('attack interrupts sprint, resumes after', !a && S.m.sprinting, S.st()); }
// 15 slide -> jump at a ledge -> mantle
{ const S = await setup({ boxes: [[[0, 0.45, 9], [2, 0.45, 2]]] }); await sprintUp(S, 0.6); S.press('crouch'); let mt = false;
  S.run(1.2, () => { if (S.b.position.z > 5.9 && !mt) { mt = true; S.I.pressed.add('jump'); } }); S.run(0.3);
  check('slide into jump at ledge mantles', S.ev.includes('mantle.start') && S.b.position.y > 0.8, S.st()); }
// 16 sprint vault then keep sprinting
{ const S = await setup({ boxes: [[[0, 0.45, 5], [2, 0.45, 0.12]]] }); await sprintUp(S, 0.5); let v = false;
  S.run(1.2, () => { if (S.b.position.z > 3.6 && !v) { v = true; S.I.pressed.add('jump'); } });
  check('sprint vault then sprinting on far side', S.ev.includes('mantle.start') && S.b.position.z > 5.5 && S.m.sprinting, S.st()); }
// 17 crouch in air when slow -> crouched on landing, no slide
{ const S = await setup(); S.press('jump'); S.run(0.1); S.press('crouch'); let slid = false; S.run(0.8, () => { slid ||= !!S.m.sliding; });
  check('slow crouch-jump lands crouched, no slide', !slid && S.m.crouched, S.st()); }
// 18 downhill slide gains speed
{ const S = await setup({ ground: (x, z) => -0.25 * z }); await sprintUp(S, 0.6); S.press('crouch'); S.held.delete('sprint'); const v0 = S.hv(); S.run(1.0);
  check('downhill slide gains speed', S.m.sliding && S.hv() > v0, `v0 ${v0.toFixed(2)} -> ${S.st()}`); }
// 19 flat slide distance (feel)
{ const S = await setup(); await sprintUp(S); const z0 = S.b.position.z; S.press('crouch'); S.held.delete('sprint'); let t = 0; S.run(4, () => { if (S.m.sliding) t += 1 / 60; });
  check('flat slide duration (unchanged feel: 2.5 s)', t > 2.3 && t < 2.7, `slide ${t.toFixed(2)} s, ${(S.b.position.z - z0).toFixed(1)} m`); }
// 20 strafe-jump: air steering without braking
{ const S = await setup(); await sprintUp(S); S.press('jump'); S.I.move.set(1, 0); S.run(0.3);
  check('air strafe steers without killing speed', S.hv() > 5.0, S.st()); }

// 21 running (no sprint) + crouch = crouch, not slide
{ const S = await setup(); fwd(S); S.run(1.0); S.press('crouch'); S.run(0.3);
  check('run (no sprint) + crouch = crouch, no slide', !S.m.sliding && S.m.crouched, S.st()); }
// 22 sprint released then crouch while coasting > 0.25 s = no slide
{ const S = await setup(); await sprintUp(S); S.held.delete('sprint'); S.I.move.set(0, 0); S.run(0.4); S.press('crouch'); S.run(0.2);
  check('coasting after sprint (0.4 s) + crouch = no slide', !S.m.sliding, S.st()); }
// 23 chained slide-hops keep speed
{ const S = await setup(); await sprintUp(S); S.press('crouch'); S.run(0.4); let minV = 99;
  for (let k = 0; k < 3; k++) { S.press('jump'); S.run(0.12); S.press('crouch'); S.run(0.7, () => { minV = Math.min(minV, S.hv()); }); }
  check('slide > jump > crouch x3 chain keeps speed', minV > 5 && S.m.sliding, `min v ${minV.toFixed(2)} ${S.st()}`); }
// 24 slide-hop chain without holding sprint
{ const S = await setup(); await sprintUp(S); S.press('crouch'); S.held.delete('sprint'); S.run(0.4); let ok = true;
  for (let k = 0; k < 2; k++) { S.press('jump'); S.run(0.15); S.press('crouch'); S.run(0.6); ok &&= !!S.m.sliding; }
  check('slide-hop chain without sprint held', ok, S.st()); }

const deg = (r) => Math.round(r * 180 / Math.PI);
// 25 turn in place: aim 120 deg off while idle -> clip-driven turn, body ends facing the aim, feet planted
{ const S = await setup(); S.I.aimYaw = 2.1; let started = false, moved = 0; const p0 = S.b.position.clone();
  S.run(2.0, () => { started ||= !!S.m.turnAnim; moved = Math.max(moved, S.b.position.distanceTo(p0)); });
  check('idle aim 120 deg -> turn clip, ends facing aim', started && Math.abs(deg(S.m.facing) - 120) < 6 && moved < 0.05, `facing ${deg(S.m.facing)} moved ${moved.toFixed(3)} events ${S.ev.filter((e) => e.startsWith('turn')).join(',')}`); }
// 26 small aim offsets don't turn (aim offset twists the spine instead)
{ const S = await setup(); S.I.aimYaw = 1.2; S.run(1.0);
  check('idle aim 69 deg -> no turn', !S.ev.includes('turn.start') && deg(S.m.facing) === 0, `facing ${deg(S.m.facing)}`); }
// 27 moving cancels a turn and faces the aim
{ const S = await setup(); S.I.aimYaw = -2.1; S.run(0.2); const turning = !!S.m.turnAnim; fwd(S); S.run(0.4);
  check('moving mid-turn cancels it, faces aim', turning && !S.m.turnAnim && Math.abs(deg(S.m.facing) + 120) < 6, `facing ${deg(S.m.facing)}`); }
// 28 spear attack hits a target in reach -> flinch, no stagger
{ const S = await setup(); const t = await S.spawn({ position: new THREE.Vector3(0, 0, 1.8), facing: Math.PI }); S.W.get(t, 'intent').aimYaw = Math.PI;
  S.run(0.2); S.press('fire'); S.run(1.0); const hit = S.evp.find(([e, p]) => e === 'hit.react' && p.id === t);
  check('spear hit in reach -> target flinches', hit?.[1].name === 'hit_chest' && !S.W.get(t, 'mover').stagger, JSON.stringify(hit?.[1] ?? null)); }
// 29 out of reach -> no hit
{ const S = await setup(); const t = await S.spawn({ position: new THREE.Vector3(0, 0, 3.5), facing: Math.PI });
  S.run(0.2); S.press('fire'); S.run(1.0); check('target out of reach -> no hit', !S.ev.includes('damage'), ''); }
// 30 mace (knockback) -> target staggers backward, turns to face the attacker, recovers
{ const S = await setup(); S.I.equip = 'mace'; S.run(0.1); const t = await S.spawn({ position: new THREE.Vector3(0.6, 0, 1.2), facing: Math.PI / 2 });
  const tb = S.W.get(t, 'body'), tm = S.W.get(t, 'mover'); S.W.get(t, 'intent').aimYaw = Math.PI / 2; const z0 = tb.position.clone();
  S.run(0.2); S.press('fire'); let stag = false; S.run(1.6, () => { stag ||= !!tm.stagger; });
  const push = tb.position.clone().sub(z0); const away = push.x * 0.6 + push.z * 1.2 > 0;
  check('mace knockback staggers target away, then recovers', stag && away && push.length() > 0.6 && !tm.stagger, `push ${push.length().toFixed(2)} m away ${away} facing ${deg(tm.facing)}`); }
// 31 staggered character ignores input, then control returns
{ const S = await setup(); S.game.events.emit('damage', { id: S.id, knockback: true, dir: { x: 0, z: -1 } }); fwd(S); S.held.add('sprint'); S.run(0.3);
  const locked = !!S.m.stagger && !S.m.sprinting; S.run(1.0);
  check('stagger locks input, then sprint resumes', locked && !S.m.stagger && S.m.sprinting, S.st()); }

// ---- toggle sprint + stamina (shipped defaults)
const T = (await setup({ defaults: true })).m.tuning, ST = T.stamina;
// 32 Shift toggles sprint on (no holding), runs dry after `duration`, auto-off, back to run speed
{ const S = await setup({ defaults: true }); const st = S.W.get(S.id, 'stamina'); fwd(S); S.run(0.3); S.press('sprint');
  S.run(0.5); const on = S.m.sprinting && S.hv() > 6.3; let offAt = null;
  S.run(ST.duration + 0.5, (i) => { if (offAt == null && !S.m.sprinting) offAt = 0.5 + i / 60; });
  check('toggle sprint latches, stamina empties, auto-off', on && offAt != null && Math.abs(offAt - ST.duration) < 0.2 && S.hv() < 5.6 && !S.m.sprintLatched,
    `on ${on} off after ${offAt?.toFixed(2)} s (bar ${ST.duration} s) v ${S.hv().toFixed(2)} stamina ${st.value.toFixed(2)}`); }
// 33 can't restart until refilled to minStart; refill after delay
{ const S = await setup({ defaults: true }); const st = S.W.get(S.id, 'stamina'); fwd(S); S.press('sprint'); S.run(ST.duration + 0.2);
  S.press('sprint'); S.run(0.2); const blocked = !S.m.sprinting;
  S.run(ST.regenDelay + ST.refill * ST.minStart + 0.2); S.press('sprint'); S.run(0.3);
  check('empty: sprint blocked until bar refills to minStart', blocked && S.m.sprinting, `blocked ${blocked} now ${S.m.sprinting} stamina ${st.value.toFixed(2)}`); }
// 34 regen: delay then full refill time
{ const S = await setup({ defaults: true }); const st = S.W.get(S.id, 'stamina'); fwd(S); S.press('sprint'); S.run(2.0); S.I.move.set(0, 0); S.run(0.1);
  const v1 = st.value; S.run(ST.regenDelay - 0.2); const held = Math.abs(st.value - v1) < 1e-6; S.run(ST.refill + 0.3);
  check('stamina waits regenDelay, then refills', held && st.value === 1, `after stop ${v1.toFixed(2)} held ${held} -> ${st.value.toFixed(2)}`); }
// 35 stopping ends a toggled sprint; pressing Shift again ends it too
{ const S = await setup({ defaults: true }); fwd(S); S.press('sprint'); S.run(0.4); S.I.move.set(0, 0); S.run(0.5); fwd(S); S.run(0.3); const a = S.m.sprinting;
  S.press('sprint'); S.run(0.3); S.press('sprint'); S.run(0.3);
  check('toggled sprint ends on stop / second press', !a && !S.m.sprinting, S.st()); }
// 36 aim / attack pause a toggled sprint, it resumes after
{ const S = await setup({ defaults: true }); fwd(S); S.press('sprint'); S.run(0.3); S.held.add('aim'); S.run(0.3); const p = S.m.sprinting; S.held.delete('aim'); S.run(0.3);
  check('aim pauses toggled sprint, resumes on release', !p && S.m.sprinting, S.st()); }
// 37 toggle sprint -> slide -> slide ends -> sprinting again (latch kept); Shift during slide = get up and sprint
{ const S = await setup({ defaults: true }); fwd(S); S.press('sprint'); S.run(0.6); S.press('crouch'); S.run(0.4); const sl = !!S.m.sliding; S.press('sprint'); S.run(0.3);
  check('toggle sprint: slide, Shift mid-slide -> sprint', sl && !S.m.sliding && S.m.sprinting, S.st()); }
// 38 stamina doesn't drain while sliding / walking
{ const S = await setup({ defaults: true }); const st = S.W.get(S.id, 'stamina'); fwd(S); S.press('sprint'); S.run(0.6); S.press('crouch'); S.run(0.05); const v = st.value; S.run(1.0);
  check('no stamina drain while sliding', st.value >= v - 1e-6, `${v.toFixed(3)} -> ${st.value.toFixed(3)}`); }

// ---- melee: combos, click spam, aim at the crosshair (the hit tests use the simulation's own contact point)
import { contactLocal, pitchLocal, toWorld } from '../src/gameplay/combat/aim.js';
import { ThirdPersonCamera } from '../src/camera/ThirdPersonCamera.js';
const atk = (S) => S.W.get(S.id, 'combat');
async function armed(item) { const S = await setup(); S.I.equip = item; S.run(0.6); return S; }
// 39 spam clicks: strikes alternate, never start before the previous one landed, the buffer holds one press
for (const item of [null, 'sword', 'mace', 'spear']) {
  const S = await armed(item); const starts = []; const hits = [];
  S.game.events.on('attack.start', (p) => starts.push([S.game.t ?? 0, p.name]));
  let t = 0; S.game.events.on('attack.hit', (p) => hits.push([t, p.name]));
  const log = [];
  S.game.events.on('attack.start', (p) => log.push(['start', t, p.name]));
  for (let i = 0; i < 180; i++) { if (i % 4 === 0) S.I.pressed.add('fire'); S.run(1 / 60); t += 1 / 60; }   // 15 clicks/s for 3 s
  const seq = log.map((x) => x[2]);
  const spec = S.game.systemOf('CombatSystem').melee(S.game, S.id);
  const names = spec.combo.map((c) => (typeof c === 'string' ? c : c.clip));
  const alternates = seq.every((n, i) => n === names[i % names.length]);
  // every start after the first comes after a hit of the previous strike
  const ordered = log.slice(1).every((x, i) => hits.some(([ht]) => ht <= x[1] && ht > log[i][1] - 1e-6));
  check(`spam ${item ?? 'fists'}: ${seq.length} strikes, combo order, each lands before the next`, seq.length >= 3 && alternates && ordered && hits.length >= seq.length - 1,
    `${seq.join(' ')} | hits ${hits.length} | cadence ${(3 / seq.length).toFixed(2)} s`);
}
// 43 one buffered press: two clicks during a strike = exactly one follow-up
{ const S = await armed('sword'); let n = 0; S.game.events.on('attack.start', () => n++);
  S.press('fire'); S.run(0.05); S.press('fire'); S.run(0.05); S.press('fire'); S.run(3);
  check('two clicks during a strike queue one follow-up', n === 2, `strikes ${n}`); }
// 44 holding fire keeps chaining
{ const S = await armed(null); let n = 0; S.game.events.on('attack.start', () => n++); S.held.add('fire'); S.press('fire'); S.run(2.5);
  check('holding fire chains strikes', n >= 3, `strikes ${n}`); }
// 45 the combo restarts after a pause
{ const S = await armed('sword'); const seq = []; S.game.events.on('attack.start', (p) => seq.push(p.name));
  S.press('fire'); S.run(2.5); S.press('fire'); S.run(2.5);
  check('combo restarts after a pause', seq.join() === 'attack,attack', seq.join()); }
// 46 strike aim: the contact lands on the aim ray at the hit (still and running, looking level / down / up)
// (the real third-person camera rig, hip profile; up to +15° is reachable, higher looks over the target's head)
for (const [item, moving] of [[null, false], [null, true], ['spear', false], ['sword', false], ['sword', true], ['spear', true], ['mace', true]]) {
  for (const pitch of [0, -20, 15]) {
    const S = await armed(item); let err = null;
    const I = S.I; I.aimPitch = pitch; const P = S.b.position;
    const cam = new ThirdPersonCamera(new THREE.PerspectiveCamera(70, 16 / 9, 0.1, 500), S.game.service('physics'));
    cam.pitch = pitch;
    const setRay = () => { cam.yaw = THREE.MathUtils.radToDeg(I.aimYaw); cam.update(1 / 60, P);
      I.aimOrigin = cam.camera.position.clone(); I.aimDir = cam.camera.getWorldDirection(new THREE.Vector3()); };
    for (let i = 0; i < 30; i++) setRay();
    if (moving) { fwd(S); S.run(0.6); }
    S.game.events.on('attack.hit', () => {
      const cb = atk(S), a = cb.attack, m = S.m;
      const c = toWorld(pitchLocal(a.contact, cb.strikeAim.pitch, m.tuning.attack.pivot), P, m.facing);
      const v = c.clone().sub(I.aimOrigin); err = Math.acos(Math.min(1, v.dot(I.aimDir) / v.length())) * 57.3;
    });
    setRay(); S.press('fire'); S.run(1.0, () => setRay());
    check(`strike lands on the crosshair: ${item ?? 'fists'} ${moving ? 'running' : 'still'} pitch ${pitch}`, err != null && err < 2.5, `off ${err?.toFixed(2)}°`);
  }
}
// 51 hit detection follows the crosshair: target under the crosshair is hit, one 1.5 m to the side is not
for (const [item, dist] of [[null, 1.05], ['sword', 1.6], ['spear', 2.0], ['mace', 1.4]]) {
  const S = await armed(item);
  const cam = new ThirdPersonCamera(new THREE.PerspectiveCamera(70, 16 / 9, 0.1, 500), S.game.service('physics')); cam.pitch = -8;
  const ray = () => { cam.yaw = THREE.MathUtils.radToDeg(S.I.aimYaw); cam.update(1 / 60, S.b.position);
    S.I.aimOrigin = cam.camera.position.clone(); S.I.aimDir = cam.camera.getWorldDirection(new THREE.Vector3()); };
  for (let i = 0; i < 30; i++) ray();
  // the target stands under the crosshair (the over-shoulder ray runs right of the character's centre line) at
  // `dist` from the attacker; the decoy stands 1.5 m to its side
  const O = S.I.aimOrigin, D = S.I.aimDir, a = D.x * D.x + D.z * D.z, bq = 2 * (O.x * D.x + O.z * D.z), c = O.x * O.x + O.z * O.z - dist * dist;
  const at = O.clone().addScaledVector(D, (-bq + Math.sqrt(bq * bq - 4 * a * c)) / (2 * a)); at.y = 0;
  const npc = await S.spawn({ position: at, facing: Math.PI });
  const side = await S.spawn({ position: at.clone().add(new THREE.Vector3(-1.5, 0, 0)), facing: Math.PI });
  const got = new Set(); S.game.events.on('damage', (p) => got.add(p.id));
  globalThis.__strikeDebug = !!process.env.STRIKE_DEBUG; S.press('fire'); S.run(1.2, ray); globalThis.__strikeDebug = false;
  check(`melee hits the target under the crosshair only: ${item ?? 'fists'}`, got.has(npc) && !got.has(side), `hit ${[...got].join(',')} (target ${npc}, side ${side})`); }

// 52 standing on scenery: never left "falling" in place (stuck airborne = the air / fall pose while standing still)
{ // rests for 0.5 s after `sec`: grounded on every step, and not moving
  const rests = (S, sec = 1.5) => { S.run(sec); const p = S.b.position.clone(); let air = 0; S.run(0.5, () => { if (!S.b.grounded) air++; });
    return { ok: !air && S.b.position.distanceTo(p) < 0.05, info: `air steps ${air} | ${S.st()}` }; };
  const tilt = (deg, axis = 'z') => new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(axis === 'z' ? 0 : 1, 0, axis === 'z' ? 1 : 0), THREE.MathUtils.degToRad(deg));
  // box tops at awkward heights (the old box ground ray read tops up to 2 cm low: some never landed)
  { const bad = [];
    for (let k = 0; k < 12; k++) {
      const top = 0.9 + k * 0.0037, S = await setup({ boxes: [[[0, top / 2, 0], [1, top / 2, 1]]] });
      S.b.position.set(0, top + 1, 0); S.b.velocity.set(0, 0, 0);
      const r = rests(S); if (!r.ok) bad.push(`top ${top.toFixed(4)}: ${r.info}`); }
    // and the ground ray reads the exact top wherever it starts (it used to march down in 2 cm steps)
    const box = new BoxCollider(new THREE.Vector3(0, 0.5, 0), new THREE.Vector3(1, 0.5, 1)), hit = { point: new THREE.Vector3(), normal: new THREE.Vector3() };
    let worst = 0;
    for (let k = 0; k < 50; k++) { const y0 = 1.05 + k * 0.0071; if (box.raycastDown(0.2, y0, 0.1, 1, hit)) worst = Math.max(worst, Math.abs(hit.point.y - 1)); else worst = 9; }
    check('lands on box tops of any height', !bad.length && worst < 1e-3, `ray error ${(worst * 1000).toFixed(1)} mm ${bad.slice(0, 2).join('; ')}`); }
  // crevice between two steep faces (each too steep to stand on alone): wedged, so standing
  { const S = await setup(), P = S.game.service('physics');
    for (const sx of [-1, 1]) P.add(new BoxCollider(new THREE.Vector3(sx * 0.45, 0.8, 0), new THREE.Vector3(0.7, 0.05, 1), tilt(sx * 55)));
    S.b.position.set(0, 2.1, 0); S.b.velocity.set(0, 0, 0);
    const r = rests(S); check('wedged in a crevice between steep rocks: standing', r.ok && S.b.position.y > 0.05, r.info); }
  // balanced on a ridge (A-frame of thin steep planks)
  { const S = await setup(), P = S.game.service('physics');
    for (const sx of [-1, 1]) P.add(new BoxCollider(new THREE.Vector3(sx * 0.4, 0.9, 0), new THREE.Vector3(0.5, 0.05, 1), tilt(-sx * 55)));
    S.b.position.set(0, 1.9, 0); S.b.velocity.set(0, 0, 0);
    const r = rests(S, 2.5); check('dropped on a steep ridge: stands or slides off, never hangs', r.ok, r.info); }
  // a single steep face is still not ground: slides off onto the floor
  { const S = await setup(), P = S.game.service('physics');
    P.add(new BoxCollider(new THREE.Vector3(0, 0.8, 0), new THREE.Vector3(1, 0.05, 1), tilt(60)));
    S.b.position.set(0, 2, 0); S.b.velocity.set(0, 0, 0);
    const r = rests(S, 2.5); check('a single steep face is not ground: slides off to the floor', r.ok && S.b.position.y < 0.1, r.info); }
}

// hit-stop (animation/HitStop.js): the pose waits as a blow lands and then catches up, exactly; a new strike forgets it
{
  const { HitStop, holdFor, STOP } = await import('../src/animation/HitStop.js'), H = new HitStop(), dt = 1 / 60; let real = 0, shown = 0, most = 0;
  H.hit(1, 0.06); for (let i = 0; i < 12; i++) { real += dt; shown += H.step(1, dt); most = Math.max(most, real - shown); }
  check('hit-stop: the pose waits, then catches up exactly', most > 0.045 && most < 0.06 && Math.abs(real - shown) < 1e-6 && !H.of.size, `most behind ${(most * 1000).toFixed(0)} ms, after 0.2 s ${((real - shown) * 1000).toFixed(1)} ms`);
  H.hit(1, 0.06); H.step(1, dt); H.clear(1); check('hit-stop: a new strike runs on time', H.step(1, dt) === dt && H.step(2, dt) === dt, '');
  const h = [holdFor({ amount: 11 }), holdFor({ amount: 25 }), holdFor({ amount: 25, zone: 'head' }), holdFor({ amount: 90, zone: 'head', dead: true })];
  check('hit-stop: harder blows hold longer, up to a limit', h[0] < h[1] && h[1] < h[2] && h[2] < h[3] && h[3] === STOP.max, h.map((v) => v.toFixed(3)).join(' '));
}
for (const r of results) console.log(r[0], r[1].padEnd(52), r[2]);
console.log(results.filter((r) => r[0] === 'FAIL').length, 'failures of', results.length);
process.exit(results.some((r) => r[0] === 'FAIL') ? 1 : 0);
