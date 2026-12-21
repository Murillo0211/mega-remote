// 5.0 look shots: Mac (1440 x 900, plus a long one when the screen scrolls) and Helper at 390 px (full page)
const { start } = require('/home/claude/bench/bench.js'); const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const OUT = process.env.OUT; require('fs').mkdirSync(OUT, { recursive: true });
const R = `[...document.querySelectorAll('*')].map((e) => e.shadowRoot).filter(Boolean).find((r) => r.querySelector('.body'))`;
(async () => { const B = await start({ mega: process.env.MEGA, helper: process.env.HELPER, game: '/home/claude/bench/game-0627' }); await sleep(9000);
  console.log('mega', await B.megaVersion());
  await B.mac.setViewportSize({ width: 1440, height: 900 }); await sleep(1500);
  const go = (k) => B.mac.evaluate(`(() => { const r = ${R}; const b = document.createElement('span'); b.dataset.act = 'tab'; b.dataset.tab = '${k}'; r.querySelector('.body').appendChild(b); b.click(); b.remove(); })()`);
  for (const k of (process.env.MAC || 'now').split(',').filter(Boolean)) {
    await go(k); await sleep(2500);
    await B.mac.screenshot({ path: `${OUT}/mac-${k}.png` });
    const h = await B.mac.evaluate(`(() => { const r = ${R}; const b = r.querySelector('.body'); return b.scrollHeight - b.clientHeight; })()`);
    if (process.env.INNER) { const ks = await B.mac.evaluate(`(() => { const r = ${R}; return [...r.querySelectorAll('.body .chips.subtabs .chip')].map((c) => c.dataset.k); })()`);
      for (const sk of ks) { await B.mac.evaluate(`(() => { const r = ${R}; const c = [...r.querySelectorAll('.body .chips.subtabs .chip')].find((x) => x.dataset.k === '${sk}'); if (c) c.click(); })()`); await sleep(2000);
        const hh = await B.mac.evaluate(`(() => { const r = ${R}; const b = r.querySelector('.body'); b.scrollTop = 0; return b.scrollHeight - b.clientHeight; })()`);
        await B.mac.setViewportSize({ width: 1440, height: Math.min(4000, 900 + Math.max(0, hh)) }); await sleep(1000); await B.mac.screenshot({ path: `${OUT}/mac-${k}-${sk}.png` }); await B.mac.setViewportSize({ width: 1440, height: 900 }); await sleep(500); } }
    if (h > 40 && process.env.LONG) { await B.mac.setViewportSize({ width: 1440, height: Math.min(4000, 900 + h) }); await sleep(1200); await B.mac.screenshot({ path: `${OUT}/mac-${k}-long.png` }); await B.mac.setViewportSize({ width: 1440, height: 900 }); await sleep(600); }
  }
  if (process.env.EPREP) { await go('now'); await sleep(1000); await B.mac.evaluate(`(() => { const r = ${R}; const b = r.querySelector('[data-act="ep-show"]'); if (b) b.click(); })()`); await sleep(4000); await B.mac.screenshot({ path: `${OUT}/mac-eprep.png` }); }
  await B.phone.setViewportSize({ width: 390, height: 844 });
  for (const k of (process.env.PHONE || '').split(',').filter(Boolean)) { await B.phoneGo(k); await sleep(k === 'eprep' ? 9000 : 2500); await B.phone.evaluate(() => window.scrollTo(0, 0)); await sleep(300); await B.phone.screenshot({ path: `${OUT}/ph-${k}.png` });
    if (process.env.INNER) { const ks = await B.phone.evaluate(() => [...document.querySelectorAll('#main .chips.subtabs .chip')].map((c) => c.dataset.k));
      for (const sk of ks) { await B.phone.evaluate((sk) => { const c = [...document.querySelectorAll('#main .chips.subtabs .chip')].find((x) => x.dataset.k === sk); if (c) c.click(); }, sk); await B.phoneSettle(8000); await sleep(1500); await B.phone.evaluate(() => window.scrollTo(0, 0)); await B.phone.screenshot({ path: `${OUT}/ph-${k}-${sk}.png` }); } }
    if (process.env.LONG) { await B.phone.addStyleTag({ content: '.bnav{position:static!important}' }); await sleep(300); await B.phone.screenshot({ path: `${OUT}/ph-${k}-long.png`, fullPage: true }); await B.phone.evaluate(() => document.querySelectorAll('style').forEach((x) => { if (x.textContent === '.bnav{position:static!important}') x.remove(); })); } }
  console.log('errors', JSON.stringify(B.errors).slice(0, 1200)); await B.stop(); })().catch((e) => { console.error(e); process.exit(1); });
