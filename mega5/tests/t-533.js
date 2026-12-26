// 5.1.14 World Boss fights play in the sealed copy before the zone was ever entered: node t-533.js first|next|over
// first = capture phase, never entered (Jimmy's case, Dec 25) · next = the save still names last week's fight · over = no World Boss: nothing is added
const { start } = require('/home/claude/bench/bench.js'); const sleep = (ms) => new Promise((r) => setTimeout(r, ms)); let bad = 0; const ok = (n, c, x) => { if (!c) bad++; console.log(c ? 'PASS' : 'FAIL', n, x === undefined ? '' : JSON.stringify(x).slice(0, 1800)); }; const PART = process.argv[2];
(async () => { const B = await start({ mega: process.env.MEGA, helper: process.env.HELPER, game: process.env.GAME }); await sleep(3000); const M = B.mac;
  // the edition the way the game's own page has it (its localStorage entry), read when the page loads
  if (PART !== 'over') { await M.evaluate(() => { const W = window.__MEGA.Engine.get('WorldBoss'), now = Date.now(), t = W.at18(now), first = W.at18(t <= now ? t : W.at18(now, -1), -9); localStorage.setItem('pc-wb-snap', JSON.stringify({ first, ed: { n: 2, hp: 1e6, dealt: 1e6, fallAt: now - 36e5 }, at: now })); }); await M.reload(); await sleep(6000); }
  const r = await M.evaluate(async (PART) => { const G = window.__MEGA, E = G.Engine, S = E.get('Game.S'), W = E.get('WorldBoss'), z = (t) => new Promise((r) => setTimeout(r, t)); G.Gifts.setAuto(false); G.Plan.setRunning(false);
    delete S.wb; if (PART === 'next') S.wb = { tryEd: 7, fight: { first: Date.now() - 60 * 864e5, n: 7, fallAt: Date.now() - 12 * 864e5 } };
    const st = W.state(), before = JSON.stringify(S.wb || null), log0 = Date.now(); for (let i = 0; i < 60 && !G.Lab.usable(); i++) await z(500);
    const team = [...S.mons].filter((m) => m.level === 100 && !E.read('Game.isLegend', false, m.id) && !E.get('Game.DEX')[m.id].mega).sort((a, b) => (b.rank || 0) - (a.rank || 0)).slice(0, 6).map((m) => m.uid);
    let v = null, err = null; try { v = await G.GameSim.zone(493, team, 12); } catch (e) { err = e.message; }
    return { st: { phase: st.phase, n: st.n }, usable: G.Lab.usable(), v, err, stats: { box: G.Lab.stats?.played ?? G.Lab.stats?.fights ?? null, env: G.Lab.stats?.agreeEnv || null }, same: JSON.stringify(S.wb || null) === before, wb: S.wb || null, log: G.Log.lines.filter((x) => x.at >= log0).map((x) => x.text).filter((t) => /sealed|Arceus|World/i.test(t)) }; }, PART);
  ok('sealed copy is up', r.usable);
  if (PART === 'over') ok('no World Boss: no odds, said plainly', !r.v && /would not open that zone/.test(r.err || ''), r);
  else { ok('capture phase on the page', r.st.phase === 'capture', r.st); ok('the fights give a result', r.v && r.v.n === 12, r); ok('the sealed copy matched the page', !r.log.some((t) => /matched the game's engine|would not start/.test(t)) && !r.stats.env, r.log); }
  ok('the real save is not changed', r.same, r.wb);
  console.log(bad ? `FAIL ${bad}` : 'ALL PASS'); process.exit(bad ? 1 : 0); })().catch((e) => { console.log('FAIL', e.stack.slice(0, 600)); process.exit(1); });
