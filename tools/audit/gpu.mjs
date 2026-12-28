// A browser on the real graphics card for pictures: a hidden Windows Chrome with a profile of its own (WSL's own Chromium renders on the processor, 10-50 times slower),
// and one shared page server for this folder. const { context, url, close } = await gpu({ width, height }); context.newPage(); goto(url + '/?hunt=third&intro=0')
import fs from 'node:fs'; import { spawn, execFileSync } from 'node:child_process'; import { createRequire } from 'node:module'; import { dirname } from 'node:path'; import { fileURLToPath } from 'node:url';
const here = dirname(dirname(dirname(fileURLToPath(import.meta.url)))), pw = createRequire(import.meta.url)('playwright-core'), CDP = 9377, WEB = 5299;
const up = (u) => fetch(u, { signal: AbortSignal.timeout(3000) }).then((r) => r.ok, () => false), wait = async (u) => { for (let i = 0; i < 40; i++) { if (await up(u)) return; await new Promise((r) => setTimeout(r, 500)); } throw new Error(`no answer: ${u}`); };
// at most SLOTS pictures at a time on this machine, whoever asks: a file per slot with its owner's pid
const SLOTS = 4, alive = (pid) => { try { process.kill(pid, 0); return true; } catch { return false; } };
async function slot() {
  for (;;) { for (let i = 0; i < SLOTS; i++) { const f = `/tmp/feyji-gpu-${i}`; try { fs.writeFileSync(f, String(process.pid), { flag: 'wx' }); const free = () => { try { if (fs.readFileSync(f, 'utf8') === String(process.pid)) fs.unlinkSync(f); } catch {} }; process.on('exit', free); return free; }
    catch { try { if (!alive(+fs.readFileSync(f, 'utf8'))) fs.unlinkSync(f); } catch {} } } await new Promise((r) => setTimeout(r, 700)); }
}
export async function gpu({ width = 800, height = 500 } = {}) {
  const free = await slot();
  if (!await up(`http://127.0.0.1:${WEB}/ARCHITECTURE.md`)) { spawn('node_modules/.bin/vite', ['--port', WEB, '--strictPort', '--host', '127.0.0.1'], { cwd: here, detached: true, stdio: 'ignore', env: { ...process.env, HMR: '' } }).unref(); await wait(`http://127.0.0.1:${WEB}/ARCHITECTURE.md`); }
  if (!await up(`http://127.0.0.1:${CDP}/json/version`)) {
    const T = execFileSync('cmd.exe', ['/c', 'echo %TEMP%'], { cwd: '/mnt/c' }).toString().trim(), exe = ['/mnt/c/Program Files/Google/Chrome/Application/chrome.exe', '/mnt/c/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find((x) => fs.existsSync(x));
    spawn(exe, ['--headless=new', `--user-data-dir=${T}\\feyji-shots`, `--remote-debugging-port=${CDP}`, '--no-first-run', '--no-default-browser-check', '--mute-audio', '--force_high_performance_gpu', '--ignore-gpu-blocklist',
      '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', 'about:blank'], { detached: true, stdio: 'ignore' }).unref(); await wait(`http://127.0.0.1:${CDP}/json/version`); }
  const browser = await pw.chromium.connectOverCDP(`http://127.0.0.1:${CDP}`), context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 1 });
  await context.addInitScript(() => Object.defineProperty(navigator, 'webdriver', { get: () => true }));      // the game skips its start curtain for automated browsers
  return { context, url: `http://127.0.0.1:${WEB}`, close: async () => { await context.close(); await browser.close(); free(); } };      // closes this context only: the browser and server stay for the next
}
