// Filmstrip of the crew (npm run film:crew -- ...): the real game on a real island, stepped by hand, to judge by eye how those who come along walk, hide and carry.
//   --scene carry | push | turn | follow | cover | clips    --helpers 1..4    --kind crystal | lingam    --view side | front | top | behind | w0..w3 (one of them, close) (several: side,top)
//   --island king   --frames 8 --every 12   --at x,z,lookx,lookz (where, and which way the player faces)   --kg 1700   --out /tmp/x.jpg   --clip run,crouch (scene clips)
import fs from 'node:fs';
import { gpu } from './gpu.mjs';
import { args } from './harness.mjs';
import { at } from '../../src/world/levels/axis.js';

const o = args({ scene: 'carry', helpers: 4, kind: 'crystal', view: 'side', island: 'king', frames: 8, every: 12, at: '', kg: 0, out: 'crew.jpg', cols: 4, w: 460, h: 340, dist: 5.5, wait: 330, clip: 'run,crouch_idle,fall,walk_b' });
const [A, B] = o.at ? [o.at.split(',').slice(0, 2).map(Number), o.at.split(',').slice(2).map(Number)] : [at(56, 0), at(44, 0)];
const b = await gpu({ width: o.w, height: o.h }), p = await b.context.newPage();
process.on('unhandledRejection', async (e) => { console.log(e.message); await b.close().catch(() => {}); process.exit(1); });
p.on('pageerror', (e) => console.log('ERR', e.message)); p.setDefaultTimeout(300000);
await p.goto(`${b.url}/?hunt=${o.island}&intro=0`, { waitUntil: 'domcontentloaded' });
await p.waitForFunction(() => window.__game?.world.first('localPlayer', 'model') && __game.services.scenery && [...__game.world.query('archetype', 'animator')].filter(([, a]) => ['ship_master', 'ship_cook', 'oarsman', 'helmsman'].includes(a.id)).length === 4, null, { timeout: 300000, polling: 500 });
await p.addStyleTag({ content: 'body > *:not(canvas):not(:has(canvas)) { display: none !important }' });
await p.evaluate(async ({ o, A, B }) => {
  const g = __game, W = g.world, V = W.first('localPlayer', 'body')[2].position.constructor, S = g.services.scenery; g.loop.paused = true; g.loop.stop?.();
  const R = g.systems.render.map((s) => [s, s.update]); for (const s of g.systems.render) s.update = () => {}; const cam = g.systemOf('CameraSystem'); if (cam) cam.update = () => {};
  const pid = W.first('localPlayer', 'body')[0], pb = W.get(pid, 'body'), I = W.get(pid, 'intent'), yaw = Math.atan2(B[0] - A[0], B[1] - A[1]);
  const lc = g.systemOf('LocalControlSystem'); if (lc) lc.update = () => {};
  const X = (window.X = { drive: () => {}, step(n) { for (let k = 0; k < n; k++) { X.drive(); g.pre(1 / 60); g.fixed(1 / 60); g.frame(1 / 60, 1); } }, g, W, pid, pb, I, yaw });
  const kill = () => { for (const [id, , h] of W.query('quarry', 'health')) if (!h.dead) W.get(id, 'body').position.y -= 60; for (const [id] of [...W.query('quarry')]) W.remove(id, 'brain'); };
  g.services.cutscene.skip(); W.get(pid, 'health').hp = W.get(pid, 'health').max = 1e6; if (o.scene !== 'cover') kill();
  const who = ['ship_master', 'ship_cook', 'helmsman', 'oarsman'].slice(0, o.helpers).map((w) => [...W.query('archetype', 'body')].find(([, a]) => a.id === w)[0]); X.who = who;
  const c = Math.cos(yaw), s = Math.sin(yaw), G = (x, z) => S.ground(x, z), down = (x, z) => g.service('physics').raycastDown(x, G(x, z) + 6, z, 12)?.point.y ?? G(x, z);
  pb.position.set(A[0], down(...A) + 0.05, A[1]); W.get(pid, 'mover').facing = I.aimYaw = yaw; I.equip = null;
  who.forEach((id, i) => { if (!W.has(id, 'companion')) W.add(id, 'companion', { nav: {}, time: 0, helping: null }); const q = W.get(id, 'body').position, l = (i - 1.5) * 1.3; q.set(A[0] + c * l - s * 3, 0, A[1] - s * l - c * 3); q.y = down(q.x, q.z) + 0.05; });
  for (const id of [...W.query('companion')].map(([id]) => id)) if (!who.includes(id)) W.remove(id, 'companion');
  X.step(5);
  if (['carry', 'push', 'turn'].includes(o.scene)) {
    const id = o.kind === 'crystal' ? 'sacred/crystal_lingam' : 'ruins/lingam', D = g.services.destruction, t0 = S.placements().find((t) => t.id === id); if (!t0) throw new Error('no ' + id); if (o.kg) { D.prepare(t0); t0.vol *= o.kg / D.mass(t0); }
    const b = (t0.becomes ?? D.release(t0)).body, half = Math.max(...b.boxes.map((x) => Math.abs(x.c.y) + x.half.y)), Q = b.quaternion.constructor; for (const x of g.services.build.sites.values()) x.locked = ' ';
    b.position.set(A[0] + s * (half + 0.7), 0, A[1] + c * (half + 0.7)); b.position.y = down(b.position.x, b.position.z) + 0.5; b.quaternion.copy(new Q().setFromUnitVectors(new V(0, 1, 0), new V(-s, 0, -c))); b.velocity.set(0, 0, 0); b.sync(); b.wake(); X.stone = b;
    X.step(50); I.pressed.add('fire'); I.held.add('fire'); let t = 0; X.drive = () => { t++; if (t > o.wait) { const m = o.scene === 'push' ? 1 : -1; I.move.set(0, m); if (o.scene === 'turn') I.aimYaw = yaw + Math.min(1.6, (t - o.wait) / 60 * 0.9); } };
  }
  if (o.scene === 'follow') { let t = 0; X.drive = () => { t++; I.aimYaw = yaw; I.move.set(0, t > 20 && t < 200 ? 1 : 0); }; }
  if (o.scene === 'cover') { const q = [...W.query('quarry', 'body')][0]; W.remove(q[0], 'brain'); q[2].position.set(A[0] + s * 4, down(A[0] + s * 4, A[1] + c * 4), A[1] + c * 4); W.get(q[0], 'health').max = W.get(q[0], 'health').hp = 1e6; let t = 0; X.drive = () => { if (t++ % 60 === 0 && t < 700) g.events.emit('damage', { id: q[0], source: pid, amount: 1, dir: { x: 0, z: 1 } }); }; }
  X.shoot = (view, dist) => {
    const C = g.service('camera').camera, m = o.scene === 'cover' ? X.who.reduce((v, id) => v.add(W.get(id, 'body').position), new V()).multiplyScalar(1 / X.who.length) : X.stone && X.pb ? X.stone.position.clone().lerp(pb.position, 0.35) : pb.position.clone().add(new V(-s * 2, 0, -c * 2)), f = X.stone ? Math.atan2(X.stone.position.x - pb.position.x, X.stone.position.z - pb.position.z) : yaw, a = f + ({ side: Math.PI / 2, front: 0.5, behind: Math.PI + 0.5, top: 0.02 }[view] ?? 0);
    const one = /^w(\d)$/.exec(view); if (one) { m.copy(W.get(X.who[one[1]], 'body').position); m.y += 0.7; const e = o.scene === 'cover' ? Math.atan2(m.x - pb.position.x, m.z - pb.position.z) + 0.9 : f + 2.4; C.fov = 50; C.near = 0.1; C.position.set(m.x + Math.sin(e) * dist, m.y + dist * 0.35, m.z + Math.cos(e) * dist); C.lookAt(m); C.updateProjectionMatrix(); C.updateMatrixWorld(); for (const [s, u] of R) u.call(s, g, 0.016, 1); return; }
    m.y = pb.position.y + 0.9; C.fov = 50; if (view === 'top') C.position.set(m.x - Math.sin(a) * 0.5, m.y + dist * 1.3, m.z - Math.cos(a) * 0.5); else C.position.set(m.x + Math.sin(a) * dist, m.y + dist * 0.22, m.z + Math.cos(a) * dist);
    C.near = 0.1; C.lookAt(m); C.updateProjectionMatrix(); C.updateMatrixWorld(); for (const [s, u] of R) u.call(s, g, 0.016, 1);
  };
}, { o, A, B });
const shots = [], views = String(o.view).split(','), snap = async (label) => shots.push([(await p.screenshot({ type: 'jpeg', quality: 85, timeout: 180000 })).toString('base64'), label]);
if (o.scene === 'clips') {
  for (const c of String(o.clip).split(',')) for (const i of [0, 1, 2, 3].slice(0, o.helpers)) { await p.evaluate(([c, i, d]) => { const W = X.W, id = X.who[i], a = W.get(id, 'animator'), r = W.get(id, 'model').root; const C = X.g.service('camera').camera; a.pose(c, 0.35); const R = X.pb; X.pb = W.get(id, 'body'); r.position.copy(X.pb.position); X.pb = R; r.updateMatrixWorld(true); X.shoot('side', d); C.position.set(r.position.x + 2.2, r.position.y + 1.3, r.position.z + 2.2); C.lookAt(r.position.x, r.position.y + 0.9, r.position.z); C.updateMatrixWorld(); for (const s of X.g.systems.render) Object.getPrototypeOf(s).update?.call(s, X.g, 0.016, 1); }, [c, i, o.dist]); await snap(`${c} ${i}`); }
} else {
  await p.evaluate(async (n) => { for (let k = 0; k < n; k += 15) { X.step(15); await new Promise((r) => setTimeout(r, 0)); } }, o.scene === 'follow' ? 60 : ['carry', 'push', 'turn'].includes(o.scene) ? o.wait - 120 : 30);
  for (let i = 0; i < o.frames; i++) for (const [k, v] of views.entries()) {
    if (!k) await p.evaluate((n) => X.step(n), i < 3 && ['carry', 'push', 'turn'].includes(o.scene) ? 55 : o.every);
    const l = await p.evaluate(([v, d]) => { X.shoot(v, d); const D = X.W.get(X.pid, 'dragging'); return `${X.stone?.holders?.size ?? 0} hands, ${Math.hypot(X.pb.velocity.x, X.pb.velocity.z).toFixed(1)} m/s, up ${(D?.lift?.up ?? 0).toFixed(1)} ${X.who.map((id) => X.W.get(id, 'companion')?.state ?? '-').join(' ')}`; }, [v, o.dist]); await snap(l);
  }
}
const rows = Math.ceil(shots.length / o.cols), sheet = await b.context.newPage(); await sheet.setViewportSize({ width: o.cols * o.w, height: rows * o.h });
await sheet.setContent(`<body style="margin:0;display:grid;grid-template-columns:repeat(${o.cols},${o.w}px);background:#111">${shots.map(([i, l]) => `<div style="position:relative;height:${o.h}px"><img src="data:image/jpeg;base64,${i}"><span style="position:absolute;left:3px;top:2px;font:11px monospace;color:#fff;background:#0009;padding:1px 3px">${l}</span></div>`).join('')}</body>`);
fs.writeFileSync(o.out, await sheet.screenshot({ type: 'jpeg', quality: 85, fullPage: true })); console.log('wrote', o.out); await b.close(); process.exit(0);
