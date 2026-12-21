// 5.0 Pokédex shots: grid (search cleared), one Pokémon's page, PC - Mac 1440 long + Helper 390 full page
const { start } = require('/home/claude/bench/bench.js'); const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const OUT = process.env.OUT; require('fs').mkdirSync(OUT, { recursive: true });
const R = `[...document.querySelectorAll('*')].map((e) => e.shadowRoot).filter(Boolean).find((r) => r.querySelector('.body'))`;
const ID = process.env.ID || '282';
(async () => { const B = await start({ mega: process.env.MEGA, helper: process.env.HELPER, game: '/home/claude/bench/game-0627' }); await sleep(9000);
  B.mac.on('pageerror', (e) => console.log('STACK', String(e.stack).slice(0, 600)));
  await B.mac.setViewportSize({ width: 1440, height: 900 }); await sleep(1500);
  const ev = (js) => B.mac.evaluate(`(() => { const r = ${R}; ${js} })()`);
  const click = (sel) => ev(`const b = r.querySelector(${JSON.stringify(sel)}); if (b) b.click(); return !!b;`);
  const fake = (attrs) => ev(`const b = document.createElement('span'); Object.assign(b.dataset, ${JSON.stringify(attrs)}); r.querySelector('.body').appendChild(b); b.click(); b.remove();`);
  const long = async (name) => { const h = await ev(`const b = r.querySelector('.body'); b.scrollTop = 0; return b.scrollHeight - b.clientHeight;`); await B.mac.setViewportSize({ width: 1440, height: Math.min(5000, 900 + Math.max(0, h)) }); await sleep(1200); await B.mac.screenshot({ path: `${OUT}/mac-${name}.png` }); await B.mac.setViewportSize({ width: 1440, height: 900 }); await sleep(600); };
  await fake({ act: 'tab', tab: 'dexg' }); await sleep(2000);
  await click('[data-act="grp"][data-k="dex"]'); await sleep(1500);
  await ev(`const q = r.querySelector('input[data-act="dex-q"]'); if (q) { q.value = ''; q.dispatchEvent(new Event('input', { bubbles: true })); q.dispatchEvent(new Event('change', { bubbles: true })); }`); await sleep(2500);
  await long('dex');
  await fake({ act: 'dexinfo', id: ID }); await sleep(3000); await long('detail');
  await click('[data-act="dex-back"], [data-act="dexinfo-close"], [data-act="dex-close"]'); await sleep(1000);
  await click('[data-act="grp"][data-k="box"]'); await sleep(3000); await long('box');
  await click('[data-act="m-box-open"]'); await sleep(2500); await long('boxsel'); await click('[data-act="m-box-close"]'); await sleep(800);
  if (!process.env.NOPHONE) {
    const ph = async (name) => { await sleep(2500); await B.phone.evaluate(() => window.scrollTo(0, 0)); await B.phone.addStyleTag({ content: '.bnav{position:static!important}' }); await sleep(400); await B.phone.screenshot({ path: `${OUT}/ph-${name}.png`, fullPage: true }); };
    await B.phoneGo('dex'); await ph('search'); await B.phone.locator('#main .d5c').first().click(); await sleep(9000); await ph('detail'); await B.phone.evaluate(() => { const b = document.querySelector('#main [data-act="dexback"]'); if (b) b.click(); }); await sleep(4000); await sleep(500); await B.phone.evaluate(() => { const q = document.querySelector('#main input[data-act="dex-q"]'); if (q) { q.value = ''; q.dispatchEvent(new Event('input', { bubbles: true })); q.dispatchEvent(new Event('change', { bubbles: true })); } }); await sleep(4000); await ph('dex');
    await B.phoneGo('box'); await sleep(8000); await ph('box');
  }
  console.log('errors', JSON.stringify(B.errors).slice(0, 800));
  await B.stop(); })().catch((e) => { console.error(e); process.exit(1); });
