const { start } = require('/home/claude/bench/bench.js'); const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => { const B = await start({ mega: process.env.MEGA, helper: process.env.HELPER, game: '/home/claude/bench/game-0627' }); await sleep(9000);
  await B.phoneGo('dex'); await sleep(1500);
  await B.phone.evaluate(() => { const q = document.querySelector('#main input[data-act="dex-q"]'); if (q) { q.value = ''; q.dispatchEvent(new Event('input', { bubbles: true })); q.dispatchEvent(new Event('change', { bubbles: true })); } }); await sleep(6000);
  await B.phone.evaluate(() => window.scrollTo(0, 0)); await B.phone.addStyleTag({ content: '.bnav{position:static!important}' }); await sleep(400);
  await B.phone.screenshot({ path: process.env.OUT + '/ph-dex.png', fullPage: true });
  console.log('errors', JSON.stringify(B.errors)); await B.stop(); })().catch((e) => { console.error(e); process.exit(1); });
