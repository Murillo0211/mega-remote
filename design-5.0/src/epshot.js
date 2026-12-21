// 5.0 look: Elite Prep on the Mac (docked window, long) and on Helper (390 px, long)
const { start } = require('/home/claude/bench/bench.js'); const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const OUT = process.env.OUT; require('fs').mkdirSync(OUT, { recursive: true });
const R = `[...document.querySelectorAll('*')].map((e) => e.shadowRoot).filter(Boolean).find((r) => r.querySelector('.body'))`;
const E = `document.getElementById('mega-eprep').shadowRoot`;
(async () => { const B = await start({ mega: process.env.MEGA, helper: process.env.HELPER, game: '/home/claude/bench/game-0627' }); await sleep(9000);
  await B.mac.setViewportSize({ width: 1440, height: 900 }); await sleep(1500);
  const go = (k) => B.mac.evaluate(`(() => { const r = ${R}; const b = document.createElement('span'); b.dataset.act = 'tab'; b.dataset.tab = '${k}'; r.querySelector('.body').appendChild(b); b.click(); b.remove(); })()`);
  await go('now'); await sleep(1500);
  const ok = await B.mac.evaluate(`(() => { const r = ${R}; const b = r.querySelector('[data-act="ep-show"]'); if (b) b.click(); return !!b; })()`);
  console.log('ep-show button', ok); await sleep(6000);
  await B.mac.screenshot({ path: `${OUT}/mac-eprep.png` });
  const h = await B.mac.evaluate(`(() => { const w = ${E}.querySelector('.ep-win'); return w.scrollHeight; })()`);
  await B.mac.setViewportSize({ width: 1440, height: Math.min(5000, Math.max(900, h)) }); await sleep(2500);
  await B.mac.screenshot({ path: `${OUT}/mac-eprep-long.png` });
  await B.mac.evaluate(`${E}.querySelectorAll('details.e5mv').forEach((d) => { d.open = true; })`); await sleep(500);
  { const h2 = await B.mac.evaluate(`${E}.querySelector('.ep-win').scrollHeight`); await B.mac.setViewportSize({ width: 1440, height: Math.min(5000, Math.max(900, h2)) }); await sleep(1500); await B.mac.screenshot({ path: `${OUT}/mac-eprep-moves.png` }); }
  console.log('text', (await B.mac.evaluate(`${E}.querySelector('.ep-body').innerText`)).slice(0, 2500));
  await B.phone.setViewportSize({ width: 390, height: 844 });
  await B.phoneGo('eprep'); await sleep(12000); await B.phone.evaluate(() => window.scrollTo(0, 0));
  await B.phone.addStyleTag({ content: '.bnav{position:static!important}' }); await sleep(500);
  await B.phone.screenshot({ path: `${OUT}/ph-eprep-long.png`, fullPage: true });
  console.log('errors', JSON.stringify(B.errors).slice(0, 1500)); await B.stop(); })().catch((e) => { console.error(e); process.exit(1); });
