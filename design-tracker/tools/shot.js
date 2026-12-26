// Tracker design shots: serves a tracker folder offline, seeds the test list, shoots each screen
// usage: node shot.js <dir> <outdir> <W> <H> <steps json>   steps: [[name, js-to-run-in-page], ...]
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
const [dir, out, W, H, stepsFile] = process.argv.slice(2); fs.mkdirSync(out, { recursive: true });
const steps = JSON.parse(fs.readFileSync(stepsFile, 'utf8'));
const LIST = fs.readFileSync('/home/claude/tr/fixture.json', 'utf8');
const MINE = fs.existsSync('/home/claude/tr/mine.json') ? fs.readFileSync('/home/claude/tr/mine.json', 'utf8') : null;
(async () => {
  const b = await chromium.launch(); const errs = [];
  const ctx = await b.newContext({ viewport: { width: +W, height: +H }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, timezoneId: 'America/Los_Angeles' });
  await ctx.route('**/*', (rt) => { const u = new URL(rt.request().url()); let p = u.pathname.replace(/^\/t\//, ''); if (!p) p = 'index.html';
    const f = p.includes('icon') ? '/home/user/mega-remote/icon-192.png' : path.join(dir, p);
    if (u.hostname !== 'local.test' || !fs.existsSync(f)) return rt.fulfill({ status: 404, body: '' });
    rt.fulfill({ contentType: ({ '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png' })[path.extname(f)], body: fs.readFileSync(f) }); });
  await ctx.addInitScript(([l, m]) => { if (!sessionStorage.getItem('seeded')) { localStorage.setItem('mega-tracker-list', l); if (m) localStorage.setItem('mega-tracker-mine', m); sessionStorage.setItem('seeded', 1); } if (document.documentElement) document.documentElement.dataset.trackerScript = '1.1.1'; }, [LIST, MINE]);
  const p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(String(e)));
  await p.goto('http://local.test/t/'); await p.waitForTimeout(1200);
  for (const [name, js, full] of steps) { if (js) await p.evaluate(js); await p.waitForTimeout(500);
    await p.screenshot({ path: `${out}/${name}.png` });
    if (full) { const h = await p.evaluate(() => document.getElementById('main').scrollHeight); await p.setViewportSize({ width: +W, height: Math.min(6000, h + 120) }); await p.waitForTimeout(400); await p.screenshot({ path: `${out}/${name}-long.png` }); await p.setViewportSize({ width: +W, height: +H }); await p.waitForTimeout(300); } }
  console.log('errors', JSON.stringify(errs)); await b.close(); })();
