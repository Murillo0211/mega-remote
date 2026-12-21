// bench: how often each phone screen redraws while untouched (taps get lost if it redraws a lot). MEGA=.. HELPER=.. GAME=.. SCREENS=plan,tplan
const { start } = require('/home/claude/bench/bench.js'); const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => { const B = await start({ mega: process.env.MEGA, helper: process.env.HELPER, game: process.env.GAME }); await sleep(9000);
  for (const k of (process.env.SCREENS || 'plan').split(',')) { await B.phoneGo(k); await sleep(5000);
    const n = await B.phone.evaluate(async () => { const m = document.querySelector('#main'); let swaps = 0, btn = m.querySelector('button'); const t0 = Date.now(); while (Date.now() - t0 < 30000) { await new Promise((r) => setTimeout(r, 250)); const b = m.querySelector('button'); if (b !== btn) { swaps++; btn = b; } } return swaps; });
    console.log(k, 'button nodes replaced', n, 'times in 30 s'); }
  await B.stop(); })();
