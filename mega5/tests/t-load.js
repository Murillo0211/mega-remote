// bench: seconds from opening a phone screen until it shows more than "Loading from your Mac". MEGA=.. HELPER=.. GAME=.. SCREENS=tplan,care
const { start } = require('/home/claude/bench/bench.js'); const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => { const B = await start({ mega: process.env.MEGA, helper: process.env.HELPER, game: process.env.GAME }); await sleep(9000);
  for (let round = 0; round < 3; round++) for (const k of (process.env.SCREENS || 'tplan,care').split(',')) {
    await B.phoneGo('now'); await sleep(1500); const t0 = Date.now(); await B.phoneGo(k);
    let t = -1; for (let i = 0; i < 60; i++) { const n = await B.phone.evaluate(() => { const m = document.querySelector('#main'); return m && !/Loading from your Mac/.test(m.innerText) ? m.innerText.length : 0; }); if (n > 80) { t = Date.now() - t0; break; } await sleep(250); }
    const mac = await B.mac.evaluate((k) => { const t = performance.now(); try { window.__MEGA.UI && 0; } catch {} return 0; }, k);
    console.log(round, k, t < 0 ? 'still loading after 15 s' : (t / 1000).toFixed(1) + ' s'); }
  await B.stop(); })();
