// 5.0 Settings shots: each sub-tab folded (the default) and with every card open - Mac 1440 long + Helper 390
const { start } = require('/home/claude/bench/bench.js'); const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const OUT = process.env.OUT; require('fs').mkdirSync(OUT, { recursive: true });
const R = `[...document.querySelectorAll('*')].map((e) => e.shadowRoot).filter(Boolean).find((r) => r.querySelector('.body'))`;
(async () => { const B = await start({ mega: process.env.MEGA, helper: process.env.HELPER, game: '/home/claude/bench/game-0627' }); await sleep(9000);
  B.mac.on('pageerror', (e) => console.log('STACK', String(e.stack).slice(0, 500)));
  await B.mac.setViewportSize({ width: 1440, height: 900 }); await sleep(1500);
  const ev = (js) => B.mac.evaluate(`(() => { const r = ${R}; ${js} })()`);
  const long = async (name) => { const h = await ev(`const b = r.querySelector('.body'); b.scrollTop = 0; return b.scrollHeight - b.clientHeight;`); await B.mac.setViewportSize({ width: 1440, height: Math.min(5000, 900 + Math.max(0, h)) }); await sleep(1000); await B.mac.screenshot({ path: `${OUT}/mac-${name}.png` }); await B.mac.setViewportSize({ width: 1440, height: 900 }); await sleep(500); };
  await ev(`const b = document.createElement('span'); b.dataset.act = 'tab'; b.dataset.tab = 'engine'; r.querySelector('.body').appendChild(b); b.click(); b.remove();`); await sleep(2500);
  const ks = await ev(`return [...r.querySelectorAll('.body .chips.subtabs .chip')].map((c) => c.dataset.k);`);
  for (const k of ks) {
    await ev(`const c = [...r.querySelectorAll('.body .chips.subtabs .chip')].find((x) => x.dataset.k === '${k}'); c && c.click();`); await sleep(2000);
    await long(`set-${k}`);
    for (let i = 0; i < 20; i++) { const n = await ev(`const h = r.querySelector('.body .card.folded > h3.foldh'); if (h) h.click(); return !!h;`); if (!n) break; await sleep(500); }
    await sleep(1500); await long(`set-${k}-open`);
    await ev(`[...r.querySelectorAll('.body .card:not(.folded) > h3.foldh')].forEach((h) => h.click());`); await sleep(800);
  }
  await B.phone.addStyleTag({ content: '.bnav{position:static!important}' });
  await B.phoneGo('set'); await sleep(12000);
  const pk = await B.phone.evaluate(() => [...document.querySelectorAll('#main .chips.subtabs .chip')].map((c) => c.dataset.k));
  console.log('phone subs', pk);
  for (const k of pk) {
    await B.phone.evaluate((k) => { const c = [...document.querySelectorAll('#main .chips.subtabs .chip')].find((x) => x.dataset.k === k); c && c.click(); }, k); await sleep(6000);
    await B.phone.evaluate(() => window.scrollTo(0, 0)); await B.phone.screenshot({ path: `${OUT}/ph-set-${k}.png`, fullPage: true });
  }
  console.log('errors', JSON.stringify(B.errors)); await B.stop(); })().catch((e) => { console.error(e); process.exit(1); });
