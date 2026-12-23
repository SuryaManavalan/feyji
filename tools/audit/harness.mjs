// Browser audit harness: the real game (real camera, skinned pose, sockets) in headless Chromium, stepped by hand.
// Real-time screenshots of a software-rendered page land every ~50-80 ms, far too coarse for a sword cut that
// crosses the screen in 50 ms; so audits stop the game loop and advance it at exactly 60 Hz (pre -> fixed ->
// frame), probing the pose after each step. Used by strike-aim.mjs and filmstrip.mjs.
//
//   const h = await openGame({ url?, port?, viewport? });  // starts its own vite unless url is given
//   await h.weapon('sword'); await h.step(30); const s = await h.eval(() => ...); await h.close();
import { chromium } from 'playwright-core';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import net from 'node:net';

const ROOT = new URL('../..', import.meta.url).pathname;

// a Chromium binary: $CHROME, or the newest one playwright installed under ~/.cache/ms-playwright
export function findChrome() {
  if (process.env.CHROME) return process.env.CHROME;
  const base = path.join(os.homedir(), '.cache', 'ms-playwright');
  const dirs = fs.existsSync(base) ? fs.readdirSync(base).filter((d) => /^chromium-\d+$/.test(d)).sort((a, b) => +b.split('-')[1] - +a.split('-')[1]) : [];
  for (const d of dirs) for (const sub of ['chrome-linux64/chrome', 'chrome-linux/chrome', 'chrome-mac/Chromium.app/Contents/MacOS/Chromium']) {
    const p = path.join(base, d, sub);
    if (fs.existsSync(p)) return p;
  }
  throw new Error('no Chromium: set CHROME or run `npx playwright-core install chromium`');
}

const freePort = () => new Promise((res) => { const s = net.createServer().listen(0, () => { const p = s.address().port; s.close(() => res(p)); }); });

async function startVite(root) {
  const port = await freePort();
  const proc = spawn('npx', ['vite', '--port', String(port), '--strictPort'], { cwd: root, stdio: ['ignore', 'pipe', 'pipe'] });
  const url = `http://localhost:${port}/`;
  for (let i = 0; i < 100; i++) {
    try { if ((await fetch(url)).ok) return { url, proc }; } catch { /* not up yet */ }
    await new Promise((r) => setTimeout(r, 200));
  }
  proc.kill();
  throw new Error('vite did not start');
}

// in-page helpers installed once: deterministic stepping and character-space probes
function install() {
  const g = window.__game, L = () => window.__local();
  g.loop.stop();
  const V = L().body.position.constructor;
  const A = window.__audit = {
    step(n = 1) { for (let i = 0; i < n; i++) g.loop.advance(1 / 60, (dt) => g.pre(dt), (h) => g.fixed(h), (dt, a) => g.frame(dt, a)); },
    // world -> the local character's space (x left, y up, z forward; three.js character convention)
    local(v, isDir = false) {
      const me = L(), f = me.mover.facing, d = isDir ? v : v.clone().sub(me.model.root.position);
      return [d.x * Math.cos(f) - d.z * Math.sin(f), d.y, d.x * Math.sin(f) + d.z * Math.cos(f)];
    },
    tips: new Map(),
    // where the current strike connects on the rendered model: the fist (a little past the wrist), or the held
    // prop's farthest vertex from the grip scaled by the item's contactAt
    contact() {
      const me = L(), a = me.combat.attack, eq = me.equipment;
      if (!a) return null;
      if (eq.held) {
        const s = me.model.sockets.hand_R, att = me.model.attached.hand_R;
        if (!att?.object) return null;
        s.updateWorldMatrix(true, false);
        if (!A.tips.has(eq.held)) {
          att.object.updateWorldMatrix(true, true);
          const inv = s.matrixWorld.clone().invert(); let best = 0, tip = null;
          att.object.traverse((o) => {
            if (!o.isMesh) return;
            const pos = o.geometry.attributes.position, v = new V();
            for (let i = 0; i < pos.count; i++) { v.fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld).applyMatrix4(inv); if (v.length() > best) { best = v.length(); tip = v.clone(); } }
          });
          A.tips.set(eq.held, tip);
        }
        return A.tips.get(eq.held).clone().multiplyScalar(g.registry('item').get(eq.held).melee.contactAt ?? 0.9).applyMatrix4(s.matrixWorld);
      }
      const left = a.name === 'attack2', hand = new V(), fore = new V();
      me.model.bones[left ? 'LeftHand' : 'RightHand'].getWorldPosition(hand);
      me.model.bones[left ? 'LeftForeArm' : 'RightForeArm'].getWorldPosition(fore);
      return hand.addScaledVector(hand.clone().sub(fore).normalize(), 0.09);
    },
    // angle (deg) between a world point and the crosshair ray (screen centre)
    offCrosshair(p) {
      const cam = g.service('camera').camera, d = new V(); cam.getWorldDirection(d);
      const v = p.clone().sub(cam.position);
      return Math.acos(Math.min(1, v.dot(d) / v.length())) * 180 / Math.PI;
    },
  };
}

export async function openGame({ url, root = ROOT, viewport = { width: 480, height: 320 }, character } = {}) {
  let vite = null;
  if (!url) { vite = await startVite(root); url = vite.url; }
  if (character) url += `?c=${character}`;
  const browser = await chromium.launch({ executablePath: findChrome(), args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox'] });
  const context = await browser.newContext({ viewport });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(url);
  try {
    await page.waitForFunction(() => window.__local?.()?.model && window.__local().equipment, null, { timeout: 120000 });
  } catch (e) {
    await browser.close(); vite?.proc.kill();
    throw new Error(`game did not load at ${url}${errors.length ? ': ' + errors.join(' | ') : ''}`);
  }
  await page.evaluate(install);
  await page.addStyleTag({ content: '#hud { display: none !important; }' });   // key hints: clutter in frames
  const h = {
    page, url, errors,
    eval: (fn, arg) => page.evaluate(fn, arg),
    step: (n = 1) => page.evaluate((n) => window.__audit.step(n), n),
    // hotbar by item id (null = hands); waits for the prop to load
    async weapon(item) {
      await page.evaluate((item) => { window.__local().intent.equip = item; }, item);
      await h.step(2);
      await page.waitForFunction((item) => { const L = window.__local(); if (L.equipment.held !== item) return false; if (!item) return true;
        const slot = window.__game.registry('item').get(item)?.slot; return Object.values(L.model.attached ?? {}).some((p) => p?.name && (!slot || p === L.model.attached[slot] || p === L.model.attached.hand_R)); }, item, { timeout: 90000 });   // a prop loads on first use (slow at low priority)
      await h.step(60);
    },
    // hold movement keys (real input path: devices -> LocalControlSystem)
    keys: { down: (k) => page.keyboard.down(k), up: (k) => page.keyboard.up(k) },
    async close() { await browser.close(); vite?.proc.kill(); },
  };
  return h;
}

// tiny argv parser: --key value / --flag
export function args(defaults) {
  const out = { ...defaults }, a = process.argv.slice(2);
  for (let i = 0; i < a.length; i++) {
    if (!a[i].startsWith('--')) continue;
    const k = a[i].slice(2), v = a[i + 1] && !a[i + 1].startsWith('--') ? a[++i] : true;
    out[k] = typeof defaults[k] === 'number' ? +v : v;
  }
  return out;
}
