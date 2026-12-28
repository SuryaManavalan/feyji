// npm run perf -- [--gpu intel|nvidia] [--islands king,third] [--size 1200x700] [--dpr 2] [--quality low|medium|high] [--sharp: let the resolution adapt] [--functions]
// Frame times of a scripted half minute (walk with a turning view, a fight, deaths, things breaking) in a hidden Windows Chrome, and what happened in the slow
// frames. --profile n: another browser profile (a new one has no compiled shaders yet, like a first visit). An ordinary Chrome window takes the laptop's integrated chip ('intel', the default here); gpu.mjs, for pictures, takes the fast one.
import { createRequire } from 'node:module'; import { spawn, execFileSync } from 'node:child_process';
const pw = createRequire(import.meta.url)('playwright-core'), arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i < 0 ? d : process.argv[i + 1]; };
const which = arg('gpu', 'intel'), [W, H] = arg('size', '1200x700').split('x').map(Number), dpr = +arg('dpr', 2), port = (which === 'intel' ? 9421 : 9471) + +arg('profile', 0), base = arg('url', 'http://localhost:5173');
const T = execFileSync('cmd.exe', ['/c', 'echo %TEMP%'], { cwd: '/mnt/c' }).toString().trim();
spawn('/mnt/c/Program Files/Google/Chrome/Application/chrome.exe', ['--headless=new', `--user-data-dir=${T}\\feyji-perf-${which}-${arg('profile', '0')}`, `--remote-debugging-port=${port}`, '--no-first-run', '--no-default-browser-check', '--mute-audio', '--enable-precise-memory-info',
  '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', ...(which === 'intel' ? [] : ['--force_high_performance_gpu']), 'about:blank'], { detached: true, stdio: 'ignore' }).unref();
let b; for (let i = 0; i < 40 && !b; i++) { await new Promise((r) => setTimeout(r, 400)); b = await pw.chromium.connectOverCDP(`http://127.0.0.1:${port}`).catch(() => null); }
const shut = async () => { const s = await b.newBrowserCDPSession(); await s.send('Browser.close').catch(() => {}); };
for (const island of arg('islands', 'king').split(',')) {
  const context = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: dpr }), p = await context.newPage();
  await context.addInitScript((q) => { Object.defineProperty(navigator, 'webdriver', { get: () => true }); if (q) localStorage.setItem('feyji-settings', JSON.stringify({ graphics: q })); }, arg('quality', ''));
  p.on('pageerror', (e) => console.log('ERR', e.message));
  await p.goto(`${base}/?hunt=${island}&intro=0`, { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__game?.world.first('localPlayer', 'model') && __game.services.hunt?.total && __game.warmed != null, null, { timeout: 90000, polling: 200 });
  await p.waitForTimeout(1500);
  const cdp = process.argv.includes('--functions') ? await context.newCDPSession(p) : null; if (cdp) { await cdp.send('Profiler.enable'); await cdp.send('Profiler.setSamplingInterval', { interval: 500 }); await cdp.send('Profiler.start'); }
  const r = await p.evaluate(async ({ seconds, off, sharp }) => {
    const g = __game, R = g.service('renderer').renderer, gl = R.getContext(), W = g.world, me = W.first('localPlayer', 'body'), id = me[0], body = me[2], I = g.service('input'), cam = g.service('camera');
    g.services.cutscene?.skip(); const hp = W.get(id, 'health'); hp.max = hp.hp = 1e6;
    for (const o of off) (0, eval)(o)(g);
    const ph = {}; for (const [k, L] of Object.entries(g.systems)) for (const s of L) if (s.update) { const u = s.update, n = s.constructor.name; s.update = function (...a) { const t = performance.now(), v = u.apply(s, a); ph[n] = (ph[n] ?? 0) + performance.now() - t; return v; }; }
    if (sharp) g.settings.sharp = 'test';
    const ext = sharp ? null : gl.getExtension('EXT_disjoint_timer_query_webgl2'), Q = [], gpu = []; const comp = g.service('renderer').composer, cr = comp.render.bind(comp);
    comp.render = (...a) => { const q = ext && Q.length < 8 ? gl.createQuery() : null; if (q) gl.beginQuery(ext.TIME_ELAPSED_EXT, q); cr(...a); if (q) { gl.endQuery(ext.TIME_ELAPSED_EXT); Q.push(q); } };
    let up = 0, tick = 0; for (const f of ['texImage2D', 'texSubImage2D', 'texImage3D', 'texStorage2D', 'bufferData']) { const o = gl[f]; gl[f] = function (...a) { up++; return o.apply(this, a); }; }
    const ev = []; for (const e of ['damage', 'death', 'thing.break', 'destroyed', 'voice.say', 'attack.start']) g.events.on(e, () => ev.push(e));
    const foes = () => [...W.query('brain', 'body', 'health')].filter((r) => !W.get(r[0], 'companion') && !r[3].dead).sort((a, c) => a[2].position.distanceTo(body.position) - c[2].position.distanceTo(body.position));
    // which material a late shader belongs to, and on what it hangs
    const props = R.properties, known = new Set(R.info.programs), late = []; const whose = (P) => { const out = new Set(); g.service('renderer').scene.traverse((o) => { for (const m of [o.material, o.customDepthMaterial].flat()) if (m && props.get(m).programs && [...props.get(m).programs.values()].includes(P)) { let n = o; while (n && !n.name) n = n.parent; out.add(`${o.type}:${n?.name || '?'}/${m.name || m.type}`); } }); return [...out].slice(0, 3).join(' '); };
    const keys = [...known].map((P) => P.cacheKey.split(',')), unlike = (P) => { const k = P.cacheKey.split(','); let best = null; for (const q of keys) if (q.length === k.length) { const d = k.flatMap((v, i) => (v === q[i] ? [] : [`#${i} ${q[i].slice(0, 24)}>${v.slice(0, 24)}`])); if (d.length && (!best || d.length < best.length)) best = d; } return best && best.length < 6 ? `   nearest known differs by ${best.join(' ')}` : ''; };
    const F = []; let last = performance.now(), prog = R.info.programs.length, heap = performance.memory?.usedJSHeapSize ?? 0; const t0 = last; I.keys.add('KeyW'); I.locked = true;
    R.info.autoReset = false;
    await new Promise((done) => { const f = () => {
      const now = performance.now(), t = (now - t0) / 1000, ms = now - last; last = now; const h = performance.memory?.usedJSHeapSize ?? 0;
      while (Q.length && gl.getQueryParameter(Q[0], gl.QUERY_RESULT_AVAILABLE)) { const q = Q.shift(); gpu.push(gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6); gl.deleteQuery(q); }
      if (R.info.programs.length !== prog) for (const P of R.info.programs) if (!known.has(P)) { known.add(P); late.push(`${t.toFixed(1)}s ${P.name || P.type} <- ${whose(P) || '(not in the scene: a pass, depth or gone)'}${unlike(P)}`); }
      F.push({ t: +t.toFixed(2), ms, calls: R.info.render.calls, tris: R.info.render.triangles, prog: R.info.programs.length - prog, up, gc: heap - h > 4e6 ? Math.round((heap - h) / 1e6) : 0, ev: [...new Set(ev)], ph: { ...ph } });
      prog = R.info.programs.length; up = 0; heap = h; ev.length = 0; for (const k in ph) ph[k] = 0; R.info.reset();
      cam.yaw += 0.9 * ms / 16.7 * (t % 8 < 4 ? 1 : -1); tick++;
      if (t > seconds * 0.35) { const L = foes(); if (tick % 90 === 0 && L[0]) { const q = L[0][2].position; body.position.set(q.x + 1.4, q.y + 0.1, q.z); } if (tick % 40 === 0) { I._edge?.('M0', true); I._edge?.('M0', false); }
        if (tick % 150 === 75 && L[0]) g.events.emit('damage', { id: L[0][0], source: id, amount: 1e4, knockback: true, dir: { x: 1, z: 0 }, kind: 'blunt', weapon: 'spear' });
        if (tick % 200 === 0 && g.services.destruction) { const S = g.services.scenery, near = [...S.placements()].filter((q) => !q.gone && q.p).sort((a, c) => a.p.distanceTo(body.position) - c.p.distanceTo(body.position))[0]; if (near) try { g.services.destruction.damage(near, { energy: 1e6, kinds: { cut: 1, blunt: 1, pierce: 1 }, dir: body.position.clone().set(1, 0, 0), point: near.p.clone(), push: 0 }); } catch {} } }
      if (t < seconds) requestAnimationFrame(f); else done(); }; requestAnimationFrame(f); });
    const dbg = gl.getExtension('WEBGL_debug_renderer_info'), P = (a, q) => +[...a].sort((x, y) => x - y)[Math.floor((a.length - 1) * q)].toFixed(1), W0 = F.slice(5), ms = W0.map((f) => f.ms), sum = {};
    for (const f of W0) for (const k in f.ph) sum[k] = (sum[k] ?? 0) + f.ph[k] / W0.length;
    const top = (o, n) => Object.entries(o).filter((e) => e[1] > 0.15).sort((a, c) => c[1] - a[1]).slice(0, n).map(([k, v]) => `${k} ${v.toFixed(1)}`).join(', ');
    return { warm: Math.round(g.warmed), chip: gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL).slice(7, 50), canvas: `${R.domElement.width}x${R.domElement.height}`, fps: +(1000 / (ms.reduce((a, c) => a + c, 0) / ms.length)).toFixed(0), median: P(ms, 0.5), p95: P(ms, 0.95), p99: P(ms, 0.99), max: P(ms, 1),
      gpu: gpu.length ? [P(gpu, 0.5), P(gpu, 0.95)] : null, calls: P(W0.map((f) => f.calls), 0.5), trisM: +(P(W0.map((f) => f.tris), 0.5) / 1e6).toFixed(2), cpu: top(sum, 7), late,
      spikes: W0.filter((f) => f.ms > Math.max(50, P(ms, 0.5) * 2)).sort((a, c) => c.ms - a.ms).slice(0, 8).map((f) => `${f.t}s ${f.ms.toFixed(0)}ms | ${top(f.ph, 3)} | shaders +${f.prog} uploads ${f.up} gc ${f.gc} ${f.ev.join('+')}`) };
  }, { sharp: process.argv.includes('--sharp'), seconds: +arg('seconds', 20), off: arg('off', '') ? arg('off', '').split(';;') : [] });
  if (cdp) {                                                                   // --functions: where the processor's time goes
    const { profile: P } = await cdp.send('Profiler.stop'), N = new Map(P.nodes.map((n) => [n.id, n])), self = {}, all = {}, up = new Map(); for (const n of P.nodes) for (const c of n.children ?? []) up.set(c, n.id); let sum = 0;
    const name = (n) => `${n.callFrame.functionName || '(anonymous)'} ${n.callFrame.url.split('?')[0].split('/').slice(-2).join('/')}:${n.callFrame.lineNumber + 1}`;
    P.samples.forEach((id, i) => { const dt = P.timeDeltas[i], n = N.get(id); if (n.callFrame.functionName === '(idle)') return; sum += dt; self[name(n)] = (self[name(n)] ?? 0) + dt; const seen = new Set(); for (let k = id; k; k = up.get(k)) { const m = name(N.get(k)); if (!seen.has(m)) { seen.add(m); all[m] = (all[m] ?? 0) + dt; } } });
    const show = (o, n) => Object.entries(o).sort((a, c) => c[1] - a[1]).slice(0, n).map(([k, v]) => `${(v / sum * 100).toFixed(1)}% ${k}`).join('\n    '); console.log('  own time\n    ' + show(self, 26), '\n  with what they call\n    ' + show(all, 45));
  }
  const { spikes, cpu, late, ...rest } = r; console.log(island, JSON.stringify(rest), '\n  cpu ms/frame:', cpu, '\n  ' + spikes.join('\n  '), '\n  compiled while playing:\n    ' + late.join('\n    ')); await context.close();
}
await shut(); process.exit(0);
