// Filmstrip (npm run film -- ...): a contact sheet of the real game stepped at exactly 60 Hz, for judging motion
// by eye (gait swing, blends, combos, transitions). Each cell is labelled with the step time and sim state.
//
//   node tools/audit/filmstrip.mjs --weapon spear --action run --view side --frames 16 --every 3 --out run.png
//   actions: idle run sprint strafe back attack spam jump slide crouch shoot      views: behind side front
//   shoot: hold fire for --hold steps, then let go (ranged items: draw, aim, release)
//   --weapon: an item id or 'fists'; --cols: grid width; --url / --character as in harness.mjs
import fs from 'node:fs';
import { openGame, args } from './harness.mjs';

const o = args({ weapon: 'spear', action: 'run', view: 'behind', frames: 16, every: 3, cols: 8, out: 'filmstrip.png', url: undefined,
  character: undefined, warmup: 45, size: 300, hold: 50 });
const h = await openGame({ url: o.url, character: o.character, viewport: { width: o.size, height: o.size } });
await h.weapon(o.weapon === 'fists' ? null : o.weapon);

// camera: behind = the game's own; side / front: placed after CameraSystem each frame, framing the character
if (o.view !== 'behind') {
  await h.eval((view) => {
    const g = window.__game, S = g.systemOf('CameraSystem'), orig = S.update.bind(S);
    S.update = (game, dt) => {
      orig(game, dt);
      const L = window.__local(), c = game.service('camera').camera, r = L.model.root.position, f = L.mover.facing;
      const [dx, dz] = view === 'side' ? [-Math.cos(f), Math.sin(f)] : [Math.sin(f), Math.cos(f)];
      c.position.set(r.x + 3.4 * dx, r.y + 1.3, r.z + 3.4 * dz);
      c.lookAt(r.x, r.y + 0.95, r.z);
    };
  }, o.view);
}

const KEYS = { run: ['KeyW'], sprint: ['KeyW'], strafe: ['KeyD'], back: ['KeyS'], slide: ['KeyW'] };
for (const k of KEYS[o.action] ?? []) await h.keys.down(k);
if (o.action === 'sprint' || o.action === 'slide') { await h.step(5); await h.page.keyboard.press('ShiftLeft'); }
await h.step(o.warmup);
const press = (a) => h.eval((a) => window.__local().intent.pressed.add(a), a);
if (o.action === 'attack') await press('fire');
if (o.action === 'jump') await press('jump');
if (o.action === 'slide' || o.action === 'crouch') await press('crouch');
// fire held like the mouse button (the real path needs pointer lock): add/remove it in the input device
const fire = (on) => h.eval((on) => { const I = window.__game.service('input'); I.mouseButtons[on ? 'add' : 'delete']('M0'); }, on);
if (o.action === 'shoot') await fire(true);

const shots = [];
for (let i = 0; i < o.frames; i++) {
  if (o.action === 'spam' && i % 4 === 0) await press('fire');
  if (o.action === 'shoot' && i * o.every >= o.hold && i * o.every - o.every < o.hold) await fire(false);
  await h.step(o.every);
  const label = await h.eval(() => {
    const L = window.__local(), a = L.combat?.attack, m = L.mover;
    const d = L.combat?.draw;
    const st = d ? `draw ${d.t.toFixed(2)}` : a ? `${a.name}${a.hit ? '!' : ''} ${a.t.toFixed(2)}` : m.sliding ? 'slide' : m.mantling ? m.mantling.name : m.sprinting ? 'sprint' : m.crouched ? 'crouch' : '';
    return `${(window.__game.loop.time).toFixed(2)}s ${st}`;
  });
  shots.push({ img: (await h.page.screenshot({ type: 'jpeg', quality: 85, timeout: 120000 })).toString('base64'), label });
}
for (const k of KEYS[o.action] ?? []) await h.keys.up(k);

// compose the sheet in a blank page
const sheet = await h.page.context().newPage();
const rows = Math.ceil(shots.length / o.cols);
await sheet.setViewportSize({ width: o.cols * o.size, height: rows * o.size });
await sheet.setContent(`<body style="margin:0;display:grid;grid-template-columns:repeat(${o.cols},${o.size}px);background:#111">${shots.map((s) =>
  `<div style="position:relative;width:${o.size}px;height:${o.size}px"><img src="data:image/jpeg;base64,${s.img}" style="width:100%;height:100%">` +
  `<span style="position:absolute;left:4px;top:3px;font:12px monospace;color:#fff;background:#0009;padding:1px 4px">${s.label}</span></div>`).join('')}</body>`);
fs.writeFileSync(o.out, await sheet.screenshot({ fullPage: true }));
console.log(`wrote ${o.out} (${shots.length} frames, every ${o.every} steps = ${(o.every / 60 * 1000).toFixed(0)} ms)`);
await h.close();
