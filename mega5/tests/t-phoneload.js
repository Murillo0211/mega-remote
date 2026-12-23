// how long each phone screen takes to draw: MEGA HELPER GAME node t-phoneload.js [screen...]
const { start } = require('/home/claude/bench/bench.js'); const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => { const B = await start({ mega: process.env.MEGA, helper: process.env.HELPER, game: process.env.GAME }); await sleep(5000);
  await B.phone.setViewportSize({ width: 390, height: 844 }); const L = process.argv.slice(2), out = {};
  for (const k of L) { const t = Date.now(); await B.phoneGo(k); let n = 0; while (Date.now() - t < 45000) { n = await B.phone.evaluate(() => (document.querySelector('#main')?.innerText || '').trim().length); if (n >= 80) break; await sleep(200); } out[k] = [((Date.now() - t) / 1000).toFixed(1) + 's', n]; }
  console.log(JSON.stringify(out)); process.exit(0); })().catch((e) => { console.log(String(e).slice(0, 300)); process.exit(1); });
