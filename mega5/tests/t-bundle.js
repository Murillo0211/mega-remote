// Mega 5.0 piece "bundle" test (bench): node tests/t-bundle.js <user.js> <helper dir> [game dir]
// 1. Shiny Raid redraw: on Jimmy's save every region is unlocked (lane "won" = true), so the old filter left no region to
//    redraw to; the new filter (Raids.done = beaten today) must leave the regions not beaten today.
// 2. Phone: Build This Team keeps its own casing. 3. Helper: switching Sim sections sends no toast.
const path = require('path'), fs = require('fs');
const { start } = require(path.join(process.env.BENCH || '/home/claude/bench', 'bench.js')); const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const [MEGA, HELPER, GAME] = process.argv.slice(2); let fail = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fail++; };
(async () => {
  const B = await start({ mega: MEGA, helper: HELPER, game: GAME }); await sleep(9000);
  // lane() needs today's server draw (none offline); its "won" is the same test as regions(): open + League done
  const r = await B.mac.evaluate(() => { const R = window.__MEGA_NS.Raids, all = Object.keys(R.REGIONS || {}), un = (R.regions() || []).map((x) => x.key); return { n: all.length, won: un.length, notDone: un.filter((k) => !R.done(k)) }; });
  console.log('lane', JSON.stringify(r));
  ok(r.won >= 6, `regions marked "won" (= unlocked) on this save: ${r.won} of ${r.n}`);
  ok(r.notDone.length > 0, `regions not beaten today (the new redraw targets): ${r.notDone.join(', ')}`);
  const src = fs.readFileSync(MEGA, 'utf8');
  ok(!/x\.key !== reg && !x\.won && x\.boss/.test(src) && /r\.done\(x\.key\)/.test(src), 'redraw targets use Raids.done(key), not lane "won"');
  ok(!/\+x\.boss === id && !x\.won/.test(src), 'Pokédex raid hint uses Raids.done(key)');
  await B.phone.setViewportSize({ width: 390, height: 844 }); await B.phoneGo('sim'); await sleep(3000); await B.phone.evaluate(() => document.querySelector('#main [data-act="sim-mode"][data-mode="elite"]')?.click()); await sleep(6000);
  const tt = await B.phone.evaluate(() => [...document.querySelectorAll('[data-act="ep-add"]')].slice(0, 3).map((b) => [b.textContent.trim(), getComputedStyle(b).textTransform]));
  console.log('Build This Team buttons', JSON.stringify(tt));
  ok(tt.length > 0 && tt.every(([, t]) => t === 'none'), 'phone Build This Team: no capitals forced');
  const hel = fs.readFileSync(path.join(HELPER, 'index.html'), 'utf8');
  ok(/\['sim-mode', /.test(hel), "Helper: Sim section switch is in the no-toast list");
  console.log('errors', JSON.stringify(B.errors).slice(0, 400)); await B.stop(); process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
