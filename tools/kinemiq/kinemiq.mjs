// KinemIQ library intake (free items only). See docs/wiki/runbooks/intake-kinemiq-clip.md.
//
//   node tools/kinemiq/kinemiq.mjs search "slash" "punch" ...      anonymous: lists FREE matches (title, length, category)
//   KQ_COOKIE='...' node tools/kinemiq/kinemiq.mjs download "Sword - slash combo" "Punch - jab left 2" [--out dir]
//
// download: needs the user's logged-in session cookie, passed ONLY through the KQ_COOKIE environment variable for
// that one command. Never write it to a file, a script, git, or agent memory; it is sent to kinemiq.app only.
// Free-only is enforced twice: premium cards (marked ✦) are never picked, and the export only proceeds when the
// export panel says "This export is free.". Files land in assets/anims/src/ (UE-mannequin rigs; retarget.MAPS).
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import path from 'node:path';
import { findChrome } from '../audit/harness.mjs';

const ROOT = new URL('../..', import.meta.url).pathname;
const [cmd, ...rest] = process.argv.slice(2);
const outIdx = rest.indexOf('--out');
const outDir = outIdx >= 0 ? rest.splice(outIdx, 2)[1] : path.join(ROOT, 'assets/anims/src');
const items = rest;
const launch = () => chromium.launch({ executablePath: findChrome(), args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox'] });

async function search(queries) {
  const b = await launch(), p = await (await b.newContext({ viewport: { width: 1400, height: 900 } })).newPage();
  await p.goto('https://kinemiq.app/animations/?embed=1', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await p.waitForTimeout(3000);
  for (const q of queries) {
    const box = p.getByPlaceholder(/Search animations/);
    await box.fill(q); await box.press('Enter');
    await p.waitForTimeout(2500);
    for (let i = 0; i < 2; i++) { const more = p.getByText('Show more'); if (await more.isVisible().catch(() => false)) { await more.click(); await p.waitForTimeout(1500); } }
    const cards = await p.evaluate(() => [...document.querySelectorAll('button, a')].map((e) => (e.innerText || '').trim().replace(/\s+/g, ' ')).filter((t) => / s .*KinemIQ library/.test(t)));
    const free = cards.filter((c) => !c.startsWith('✦')).map((c) => c.replace(/ · KinemIQ library/, ''));
    console.log(`\n## ${q}: ${cards.length} total, ${free.length} free`);
    for (const c of free) console.log('  ' + c);
  }
  await b.close();
}

async function download(titles) {
  if (!process.env.KQ_COOKIE) throw new Error('KQ_COOKIE is not set (the logged-in kinemiq.app cookie, for this command only)');
  fs.mkdirSync(outDir, { recursive: true });
  const b = await launch();
  const ctx = await b.newContext({ viewport: { width: 1400, height: 900 }, acceptDownloads: true });
  await ctx.addCookies(process.env.KQ_COOKIE.split('; ').map((kv) => { const i = kv.indexOf('='); return { name: kv.slice(0, i), value: kv.slice(i + 1), domain: 'kinemiq.app', path: '/', secure: true }; }));
  for (const title of titles) {
    const safe = title.replace(/[^A-Za-z0-9]+/g, '_');
    if (fs.readdirSync(outDir).some((f) => f.startsWith(safe.replace(/_+$/, '')))) { console.log('HAVE', title); continue; }
    const p = await ctx.newPage();
    try {
      await p.goto('https://kinemiq.app/studio/', { waitUntil: 'domcontentloaded', timeout: 60000 });
      await p.waitForTimeout(5000);
      await p.getByRole('button', { name: 'Close' }).click({ timeout: 3000 }).catch(() => {});
      await p.getByText('Open library').click();
      await p.waitForTimeout(3500);
      let f = null;                                    // the library is an iframe inside the studio
      for (let k = 0; k < 20 && !f; k++) { f = p.frames().find((x) => x.url().includes('/animations/')); if (!f) await p.waitForTimeout(1000); }
      if (!f) throw new Error('library frame did not open (logged out? the cookie may have expired)');
      const box = f.getByPlaceholder(/Search animations/);
      await box.fill(title); await box.press('Enter');
      await f.locator('button, a').filter({ hasText: title }).first().waitFor({ timeout: 20000 }).catch(() => {});
      await p.waitForTimeout(1000);
      // free cards whose title matches exactly (case-insensitive), not "... start" / "... 2" variants
      const card = f.locator('button, a').filter({ hasText: new RegExp(title.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i') }).filter({ hasNotText: '✦' });
      let picked = null;
      for (let i = 0, n = await card.count(); i < n; i++) {
        const tl = (await card.nth(i).innerText()).replace(/\s+/g, ' ').toLowerCase(), ti = title.toLowerCase();
        if (tl.includes(ti) && !/^ ?(start|end|\d)/i.test(tl.slice(tl.indexOf(ti) + ti.length))) { picked = card.nth(i); break; }
      }
      if (!picked) { console.log('NOTFOUND', title, '(premium, or the title differs: try `search`)'); await p.close(); continue; }
      await picked.click();
      await p.waitForTimeout(2500);
      await f.getByText('⬇ Download').first().click();
      await p.waitForTimeout(12000);
      await p.getByText('Skip', { exact: true }).click({ timeout: 3000 }).catch(() => {});
      await p.getByText('This export is free.').waitFor({ timeout: 30000 }).catch(() => {});
      if (!(await p.getByText('This export is free.').isVisible())) { console.log('NOTFREE', title, '- skipped'); await p.close(); continue; }
      const btn = p.locator('text=This export is free.').locator('xpath=following::button[contains(., "Export")][1]');
      const [dl] = await Promise.all([p.waitForEvent('download', { timeout: 180000 }), btn.click()]);
      await dl.saveAs(path.join(outDir, dl.suggestedFilename()));
      console.log('OK', title, '->', dl.suggestedFilename());
    } catch (e) {
      console.log('FAIL', title, e.message.split('\n')[0]);
    }
    await p.close();
  }
  await b.close();
}

if (cmd === 'search' && items.length) await search(items);
else if (cmd === 'download' && items.length) await download(items);
else { console.log('usage: kinemiq.mjs search <query...> | download <exact title...> [--out dir]   (download needs KQ_COOKIE)'); process.exit(1); }
