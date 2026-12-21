const { start } = require('/home/claude/bench/bench.js'); const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => { const B = await start({ mega: process.env.MEGA, helper: process.env.HELPER, game: '/home/claude/bench/game-0627' }); await sleep(9000);
  await B.phone.addStyleTag({ content: '.bnav{position:static!important}' });
  for (const tab of ['gems', 'blocs']) {
    await B.phoneGo(tab); await sleep(15000);
    const ks = await B.phone.evaluate(() => [...document.querySelectorAll('#main .chips.subtabs .chip, #main .chips .chip[data-k]')].map((c) => c.dataset.k));
    console.log(tab, ks);
    for (const sk of ks) { await B.phone.evaluate((sk) => { const c = [...document.querySelectorAll('#main .chips.subtabs .chip, #main .chips .chip[data-k]')].find((x) => x.dataset.k === sk); if (c) c.click(); }, sk); await sleep(7000); await B.phone.evaluate(() => window.scrollTo(0, 0)); await sleep(300); await B.phone.screenshot({ path: `${process.env.OUT}/ph-${tab}-${sk}.png`, fullPage: true }); }
  }
  console.log('errors', JSON.stringify(B.errors)); await B.stop(); })().catch((e) => { console.error(e); process.exit(1); });
