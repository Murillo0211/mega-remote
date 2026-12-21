// bench test of the 5.0 trade presses: MEGA=.. HELPER=.. GAME=.. [ACCEPT=1] [NOPOST=1] [WITHDRAW=1] node tests/t-trade.js
// bench: post, withdraw and accept a world trade through Mega's 5.0 presses (save copy only)
const { start } = require('/home/claude/bench/bench.js'); const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => { const B = await start({ mega: process.env.MEGA, helper: process.env.HELPER, game: process.env.GAME }); await sleep(9000);
  const ev = (f, a) => B.mac.evaluate(f, a);
  const info = await ev(() => { const T = window.__MEGA.Trade5; const all = T.board().list.map((o) => T.read(o, T.board().mine)); const c = all.filter((x) => x.can && x.fits && !x.sh); return { n: all.length, can: c.length, pick: c.slice(0, 3).map((x) => ({ oid: x.o.id, got: x.got, uid: x.use.m.uid, id: x.use.m.id, lv: x.use.m.level, fee: x.fee })) }; });
  console.log('board', JSON.stringify(info));
  const p = info.pick[0];
  if (p && process.env.ACCEPT) { const r = await ev((p) => window.__MEGA.Trade5Act.accept(p), { oid: p.oid, uid: p.uid, fee: p.fee }); console.log('accept ->', r); }
  // post: want = something normal, give = a spare of the same tier
  const post = await ev(() => { const T = window.__MEGA.Trade5, S = window.__MEGA_NS.Game.S, W = window.__MEGA_NS.WorldTrade; const mine = T.board().mine; const cnt = {}; for (const m of S.mons) cnt[m.id + (m.shiny ? 's' : '')] = (cnt[m.id + (m.shiny ? 's' : '')] || 0) + 1;
    const g = mine.find((m) => !m.shiny && cnt[m.id] > 2 && !S.team.includes(m.uid) && W.tier(m.id) === 0 && m.level < 100); if (!g) return null;
    const want = Object.keys(window.__MEGA_NS.Game.DEX).map(Number).find((id) => id < 1e4 && id !== g.id && W.tier(id) === 0 && !window.__MEGA_NS.Game.DEX[id].legendary && W.delayMin(g, id) <= 60 && window.__MEGA_NS.Game.questTrade(id, false));
    return { want, uid: g.uid, sh: 0, fee: T.fee(g), id: g.id, lv: g.level }; });
  console.log('post plan', JSON.stringify(post));
  if (post && !process.env.NOPOST) { const r = await ev((x) => window.__MEGA.Trade5Act.post(x), post); console.log('post ->', r);
    const outs = await ev(() => (window.__MEGA_NS.Game.S.worldOuts || []).map((o) => ({ id: o.id, mon: o.mon?.id, want: o.want, dem: o.dem })));
    console.log('outs', JSON.stringify(outs));
    if (process.env.SHOT) { await B.mac.setViewportSize({ width: 1440, height: 900 }); }
    if (outs[0]?.id && process.env.WITHDRAW) { const r2 = await ev((oid) => window.__MEGA.Trade5Act.withdraw({ oid }), outs[0].id); console.log('withdraw ->', r2); } }
  console.log('log', JSON.stringify(await ev(() => { try { return window.__MEGA.Log.lines.slice(-8).map((l) => l.text); } catch { return null; } })));
  console.log('errors', JSON.stringify(B.errors).slice(0, 800)); await B.stop(); })().catch((e) => { console.error(e); process.exit(1); });
