const { start } = require('/home/claude/bench/bench.js'); const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const R = `[...document.querySelectorAll('*')].map((e) => e.shadowRoot).filter(Boolean).find((r) => r.querySelector('.body'))`;
const OUT = process.env.OUT; require('fs').mkdirSync(OUT, { recursive: true });
(async () => { const B = await start({ mega: process.env.MEGA, helper: process.env.HELPER, game: '/home/claude/bench/game-0627' });
  B.mac.on('pageerror', (e) => console.log('STACK', String(e.stack).slice(0, 500))); await sleep(9000);
  await B.mac.setViewportSize({ width: 1440, height: 900 }); await sleep(1500);
  await B.mac.evaluate(`(() => { const r = ${R}; const b = document.createElement('span'); b.dataset.act = 'tab'; b.dataset.tab = 'legends'; r.querySelector('.body').appendChild(b); b.click(); b.remove(); })()`); await sleep(2500);
  await B.phone.setViewportSize({ width: 390, height: 844 }); await B.phoneGo('legends'); await sleep(3000);
  for (const md of (process.env.MODES || 'legendary,elite,lmraid,league').split(',')) {
    await B.mac.evaluate(`(() => { const r = ${R}; const b = r.querySelector('.mhd [data-act="sim-mode"][data-mode="${md}"]'); b && b.click(); })()`); await sleep(md === 'elite' ? 6000 : 3000);
    const subs = md === 'elite' ? ['el', 'lg'] : [''];
    for (const sk of subs) {
      if (sk) { await B.mac.evaluate(`(() => { const r = ${R}; const c = r.querySelector('.body .chips.subtabs .chip[data-k="${sk}"]'); c && c.click(); })()`); await sleep(2500); }
      const hh = await B.mac.evaluate(`(() => { const r = ${R}; const b = r.querySelector('.body'); b.scrollTop = 0; return b.scrollHeight - b.clientHeight; })()`);
      await B.mac.screenshot({ path: `${OUT}/mac-${md}${sk ? '-' + sk : ''}.png` });
      if (hh > 40) { await B.mac.setViewportSize({ width: 1440, height: Math.min(5000, 900 + hh) }); await sleep(1200); await B.mac.screenshot({ path: `${OUT}/mac-${md}${sk ? '-' + sk : ''}-long.png` }); await B.mac.setViewportSize({ width: 1440, height: 900 }); await sleep(500); }
      await B.phone.evaluate((md) => { const b = document.querySelector(`#main [data-act="sim-mode"][data-mode="${md}"]`); b && b.click(); }, md); await B.phoneSettle(8000); await sleep(5000);
      if (sk) { await B.phone.evaluate((sk) => { const c = document.querySelector(`#main .chips.subtabs .chip[data-k="${sk}"]`); c && c.click(); }, sk); await B.phoneSettle(8000); await sleep(2000); }
      await B.phone.evaluate(() => window.scrollTo(0, 0)); await sleep(300);
      await B.phone.screenshot({ path: `${OUT}/ph-${md}${sk ? '-' + sk : ''}.png` });
      await B.phone.addStyleTag({ content: '.bnav{position:static!important}' }); await sleep(300); await B.phone.screenshot({ path: `${OUT}/ph-${md}${sk ? '-' + sk : ''}-long.png`, fullPage: true });
    }
  }
  console.log('errors', JSON.stringify(B.errors).slice(0, 800)); await B.stop(); })().catch((e) => { console.error(e); process.exit(1); });
