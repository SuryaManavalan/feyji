// npm run shot -- <island id> <out.jpg> <x,z,height above ground,lookx,lookz,look height> ...: one picture per view, in a grid, on the real
// graphics card. Env: W H (size), TICKS (frames first), HUD=1 (keep the texts)
import fs from 'node:fs'; import { execFileSync } from 'node:child_process'; import { gpu } from './gpu.mjs';
const [island, out, ...views] = process.argv.slice(2), W = +(process.env.W ?? 800), H = +(process.env.H ?? 500);
setTimeout(() => { console.log('timed out'); process.exit(1); }, 600e3).unref();
const { context, url, close } = await gpu({ width: W, height: H }), p = await context.newPage();
p.on('pageerror', (e) => console.log('ERR', e.message)); p.on('console', (m) => ['error', 'warning'].includes(m.type()) && !/GL Driver|GPU stall|X4122|X3595|X3571|X4000/.test(m.text()) && console.log(m.text().slice(0, 200)));
await p.goto(`${url}/?hunt=${island}&intro=0`, { waitUntil: 'domcontentloaded' });
await p.waitForFunction(() => window.__game?.world.first('localPlayer', 'model') && __game.services.scenery, null, { timeout: 240000, polling: 300 });
await p.evaluate(async (n) => { const g = __game; g.loop.paused = true; g.services.cutscene?.skip(); window.R = g.systems.render.map((s) => [s, s.update]); for (const s of g.systems.render) s.update = () => {};
  for (let k = 0; k < n; k++) { g.pre(1 / 60); g.fixed(1 / 60); g.frame(1 / 60, 1); if (k % 20 === 0) await new Promise((r) => setTimeout(r, 0)); } }, +(process.env.TICKS ?? 40));
if (!process.env.HUD) await p.addStyleTag({ content: 'body *:not(canvas):not(:has(canvas)) { visibility: hidden !important; }' });      // HUD=1 keeps the texts
const files = [];
for (const [i, v] of views.entries()) {
  await p.evaluate(([x, z, h, lx, lz, lh]) => { const g = __game, c = g.service('camera').camera, G = (a, b) => g.services.scenery.ground(a, b), b = g.world.first('localPlayer', 'body')[2];
    { const d = Math.hypot(lx - x, lz - z) || 1, bx = x - (lx - x) / d * 6, bz = z - (lz - z) / d * 6; b.position.set(bx, G(bx, bz) + 0.1, bz); } for (let k = 0; k < 3; k++) g.frame(1 / 60, 1);                                                                 // the sun's shadow follows the player
    c.fov = 60; c.position.set(x, Math.max(G(x, z), -0.5) + h, z); c.lookAt(lx, G(lx, lz) + lh, lz); c.updateProjectionMatrix(); c.updateMatrixWorld(); for (const [s, u] of R) u.call(s, g, 0.016, 1); }, v.split(',').map(Number));
  const f = `${out}.${i}.tmp.jpg`; await p.screenshot({ path: f, type: 'jpeg', quality: 88 }); files.push(f);
}
const info = await p.evaluate(() => { const i = __game.service('renderer').renderer.info.render; return `${i.calls} draw calls, ${i.triangles} triangles (last view)`; }); await p.evaluate(() => 0); await close();
execFileSync('.venv/bin/python', ['-c', `
import sys; from PIL import Image
o,*f=sys.argv[1:]; I=[Image.open(x) for x in f]; w,h=I[0].size; n=1 if len(I)==1 else 2; S=Image.new('RGB',(n*w,-(-len(I)//n)*h))
[S.paste(m,(i%n*w,i//n*h)) for i,m in enumerate(I)]; S.save(o,quality=88)`, out, ...files]); files.forEach((f) => fs.unlinkSync(f)); console.log('wrote', out, info); process.exit(0);
