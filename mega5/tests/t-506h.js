// 5.0.6 rev 3: a spend that stops because something changed answers "error: ..." to the phone, and nothing is spent (MEGA HELPER GAME)
const { start } = require('/home/claude/bench/bench.js'); const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let bad = 0; const ok = (n, c, x) => { if (!c) bad++; console.log(c ? 'PASS' : 'FAIL', n, x === undefined ? '' : JSON.stringify(x)); };
(async () => { const B = await start({ mega: process.env.MEGA, helper: process.env.HELPER, game: process.env.GAME }); await sleep(6000);
  const r = await B.mac.evaluate(async () => { const M = window.__MEGA, EP = M.ElitePrep, S = M.Engine.get('Game.S'), snap = () => JSON.stringify([S.mons.map((m) => [m.uid, m.id, m.rank]), S.under.gems, S.items]), out = {}, u = S.mons.find((m) => m.level === 100 && !(m.rank > 0)).uid;
    for (const [k, d] of Object.entries({ 'ep-candy-all': { sig: 'old', sure: '1' }, 'ep-rank-all': { sig: 'old', sure: '1' }, 'ep-candy': { uid: u, sig: 'old', sure: '1' }, 'ep-rank': { uid: u, sig: '3|water:1=4', sure: '1' } })) { const a = snap(); const v = await EP.act({ act: k, ...d }, true); out[k] = [v, a === snap()]; }
    return out; });
  for (const [k, v] of Object.entries(r)) ok(k, /^error: /.test(v[0]) && v[1], v);
  process.exit(bad ? 1 : 0); })().catch((e) => { console.error(e); process.exit(1); });
