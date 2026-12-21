// look shots for the 5.0 trade screens: posts one offer on the bench copy first so Your Offers shows its Withdraw button
const { start } = require('/home/claude/bench/bench.js'); const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const OUT = process.env.OUT; require('fs').mkdirSync(OUT, { recursive: true });
const R = `[...document.querySelectorAll('*')].map((e) => e.shadowRoot).filter(Boolean).find((r) => r.querySelector('.body'))`;
(async () => { const B = await start({ mega: process.env.MEGA, helper: process.env.HELPER, game: process.env.GAME }); await sleep(9000);
  const ev = (f, a) => B.mac.evaluate(f, a);
  const post = await ev(() => { const T = window.__MEGA.Trade5, S = window.__MEGA_NS.Game.S, W = window.__MEGA_NS.WorldTrade; const mine = T.board().mine; const cnt = {}; for (const m of S.mons) cnt[m.id + (m.shiny ? 's' : '')] = (cnt[m.id + (m.shiny ? 's' : '')] || 0) + 1;
    const ok = (m, t) => !m.shiny && cnt[m.id] > 2 && !S.team.includes(m.uid) && W.tier(m.id) === t; const g = mine.find((m) => ok(m, 1)) || mine.find((m) => ok(m, 0)); if (!g) return null;
    const want = [147, 246, 443, 371, 610].find((id) => W.tier(id) === W.tier(g.id) && W.delayMin(g, id) <= 60) || Object.keys(window.__MEGA_NS.Game.DEX).map(Number).find((id) => id < 1e4 && id !== g.id && W.tier(id) === W.tier(g.id) && !window.__MEGA_NS.Game.DEX[id].legendary && W.delayMin(g, id) <= 60 && window.__MEGA_NS.Game.questTrade(id, false));
    return { want, uid: g.uid, sh: 0, fee: T.fee(g) }; });
  if (post) console.log('post', await ev((x) => window.__MEGA.Trade5Act.post(x), post));
  await B.mac.setViewportSize({ width: 1440, height: 900 }); await sleep(800);
  await ev(`(() => { const r = ${R}; const b = document.createElement('span'); b.dataset.act = 'tab'; b.dataset.tab = 'tplan'; r.querySelector('.body').appendChild(b); b.click(); b.remove(); })()`); await sleep(9000);
  const h = await ev(`(() => { const r = ${R}; const b = r.querySelector('.body'); return b.scrollHeight - b.clientHeight; })()`);
  await B.mac.setViewportSize({ width: 1440, height: Math.min(4200, 900 + h) }); await sleep(1500); await B.mac.screenshot({ path: `${OUT}/mac-trades-full.png` });
  for (const k of ['missing', 'shiny']) { await ev(`(() => { const r = ${R}; const b = r.querySelector('[data-act="tr5-f"][data-k="${k}"]'); b && b.click(); })()`); await sleep(1500); }
  await B.mac.setViewportSize({ width: 1440, height: 1500 }); await sleep(1200); await B.mac.screenshot({ path: `${OUT}/mac-offers-shiny.png` });
  for (const k of ['shiny', 'missing']) { await ev(`(() => { const r = ${R}; const b = r.querySelector('[data-act="tr5-f"][data-k="${k}"]'); b && b.click(); })()`); await sleep(1200); }
  await B.phone.setViewportSize({ width: 390, height: 844 }); await B.phoneGo('tplan'); await sleep(4000); await B.phoneSettle?.(8000);
  await B.phone.addStyleTag({ content: '.bnav{position:static!important}' }); await sleep(400); await B.phone.screenshot({ path: `${OUT}/phone-trades-full.png`, fullPage: true });
  console.log('errors', JSON.stringify(B.errors).slice(0, 600)); await B.stop(); })().catch((e) => { console.error(e); process.exit(1); });
