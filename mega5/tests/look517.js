// bench: look shots for the Bag (real game pictures, fetched once from the game's own picture host)   OUT=dir
const { start } = require('/home/claude/bench/bench.js'), fs = require('fs'), cp = require('child_process'); const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const O = process.env.OUT, PIC = '/home/claude/bench/pics'; fs.mkdirSync(O, { recursive: true });
const pics = async (page) => page.route(/\/assets\/.*\.(png|gif|svg|webp)/, async (r) => { const p = new URL(r.request().url()).pathname, f = PIC + p; if (!fs.existsSync(f)) return r.fallback(); await r.fulfill({ body: fs.readFileSync(f), contentType: p.endsWith('svg') ? 'image/svg+xml' : p.endsWith('gif') ? 'image/gif' : 'image/png', headers: { 'access-control-allow-origin': '*' } }); });
(async () => { const B = await start({ mega: process.env.MEGA, helper: process.env.HELPER, game: process.env.GAME }); await pics(B.mac); await pics(B.phone); await sleep(9000);
  await B.mac.setViewportSize({ width: 1440, height: 900 }); await sleep(1500); const R = `[...document.querySelectorAll('*')].map((e) => e.shadowRoot).filter(Boolean).find((r) => r.querySelector('.side'))`;
  const mac = (js) => B.mac.evaluate(`(() => { const r = ${R}; ${js} })()`), shot = (n) => B.mac.screenshot({ path: `${O}/mac-${n}.png`, clip: { x: 1440 - 770, y: 0, width: 770, height: 900 } });
  const urls = new Set(); B.mac.on('requestfailed', (q) => urls.add(q.url())); B.phone.on('requestfailed', (q) => urls.add(q.url()));
  await mac(`window.__MEGA.UI.openTab('now')`); await sleep(2500); await shot('now');
  await mac(`const b = r.querySelector('.body'); b.scrollTop = b.scrollHeight;`); await sleep(800); await shot('now-end');
  await mac(`r.querySelector('[data-act=bag]').click()`); await sleep(2500); await shot('bag');
  console.log('mac', await mac(`const b = r.querySelector('.bagb'); return b && [b.scrollHeight, b.clientHeight, [...b.querySelectorAll('img')].filter((i) => !i.naturalWidth).map((i) => i.src)];`));
  const ph = async (k, x) => { if (x) await B.phone.evaluate((x) => document.querySelector(`[data-x="${x}"]`).click(), x); else await B.phoneGo(k); await sleep(6000); await B.phone.screenshot({ path: `${O}/phone-${k}.png` }); };
  await ph('now'); console.log('priorities on phone:', await B.phone.evaluate(() => /Priorities/.test(document.querySelector('#main').textContent)));
  await B.phone.evaluate(() => { const p = document.querySelector('#page'); p.scrollTop = p.scrollHeight; }); await sleep(500); await B.phone.screenshot({ path: `${O}/phone-now-end.png` }); await ph('bag', 'bag');
  console.log('phone', await B.phone.evaluate(() => { const p = document.querySelector('#page'); return [innerWidth, p.scrollHeight, p.clientHeight, p.scrollWidth, document.querySelector('header').scrollWidth, document.querySelector('#main').textContent.slice(0, 200)]; }));
  console.log(JSON.stringify(B.errors), [...urls].slice(0, 5)); await B.stop(); process.exit(0); })().catch((e) => { console.error(e); process.exit(1); });
