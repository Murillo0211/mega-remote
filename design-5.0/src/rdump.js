const { start } = require('/home/claude/bench/bench.js'); const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const R = `[...document.querySelectorAll('*')].map((e) => e.shadowRoot).filter(Boolean).find((r) => r.querySelector('.body'))`;
(async () => { const B = await start({ mega: process.env.MEGA, helper: process.env.HELPER, game: '/home/claude/bench/game-0627' }); await sleep(9000);
  await B.mac.setViewportSize({ width: 1440, height: 900 }); await sleep(1500);
  const ev = (js) => B.mac.evaluate(`(() => { const r = ${R}; ${js} })()`);
  const out = [];
  for (const tab of ['gems', 'blocs']) {
    await ev(`const b = document.createElement('span'); b.dataset.act = 'tab'; b.dataset.tab = '${tab}'; r.querySelector('.body').appendChild(b); b.click(); b.remove();`); await sleep(2500);
    const ks = await ev(`return [...r.querySelectorAll('.body .chips.subtabs .chip')].map((c) => c.dataset.k);`);
    for (const k of ks) {
      await ev(`const c = [...r.querySelectorAll('.body .chips.subtabs .chip')].find((x) => x.dataset.k === '${k}'); c && c.click();`); await sleep(2500);
      const cards = await ev(`const LIM = ${+process.env.L || 2500}; return [...r.querySelectorAll('.body > .card, .body > div > .card, .body .card')].filter((c, i, a) => !a.some((p) => p !== c && p.contains(c))).map((c) => (c.querySelector('h3')?.textContent || '?') + ' :: ' + c.outerHTML.replace(/src="data:[^"]+"/g, 'src=""').replace(/\\s+/g, ' ').slice(0, LIM));`);
      out.push(`##### ${tab}/${k}\n` + cards.join('\n\n'));
    }
  }
  require('fs').writeFileSync(process.env.OUTF, out.join('\n\n'));
  console.log('errors', JSON.stringify(B.errors)); await B.stop(); })().catch((e) => { console.error(e); process.exit(1); });
