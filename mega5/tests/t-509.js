// bench (game v0.6.311), Mega 5.0.9: node t-509.js list|phone [OUT=dir]
const { start } = require('/home/claude/bench/bench.js'); const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const PART = process.argv[2] || 'list', O = process.env.OUT; let bad = 0; const ok = (n, c, x = '') => { if (!c) bad++; console.log(`${c ? 'PASS' : 'FAIL'} [${PART}] ${n} · ${(typeof x === 'string' ? x : JSON.stringify(x) || '').slice(0, 900)}`); };
(async () => { const B = await start({ mega: process.env.MEGA, helper: process.env.HELPER, game: process.env.GAME }); await sleep(5000);
  await B.mac.setViewportSize({ width: 1440, height: 900 }); const ev = (f, a) => B.mac.evaluate(f, a);
  // Jimmy's plan: Primal Groudon Team A in Elite Prep
  await ev(() => { const P = window.__MEGA.SheetMaker.pre(), k = Object.keys(P).find((x) => P[x].boss === 'Primal Groudon'); localStorage.setItem('mega-elite-prep', JSON.stringify([{ boss: k, team: 'A', at: Date.now() + 5000 }])); }); await B.mac.reload(); await B.mac.waitForFunction(() => window.__MEGA?.Engine?.ready(), null, { timeout: 60000 }); await sleep(3000);
  const L = await ev(() => { const M = window.__MEGA, D = M.Engine.get('Game.DEX'), n = (i) => D[i]?.name; M.SheetBreed.clear(); return M.SheetBreed.rows().map((r) => ({ want: r.miss.map(n), kind: r.kind, from: n(r.m.id), egg: r.egg && n(r.egg), steps: r.steps.map((s) => [n(s.to), s.level, s.item, s.party && n(s.party)].filter(Boolean).join(' ')), stones: r.stones, uses: r.uses.length, prep: r.prep, second: r.second, inPrep: r.inPrep })); });
  for (const r of L) console.log(JSON.stringify(r));
  const f = (w) => L.find((r) => r.want.includes(w));
  ok('Politoed: breed Poliwrath, Poliwag egg, King\'s Rock', f('Politoed')?.from === 'Poliwrath' && f('Politoed').egg === 'Poliwag' && /kings-rock/.test(f('Politoed').steps.join()), f('Politoed'));
  ok('Mega Slowbro: breed Slowking, Slowpoke egg, Lv 37, Slowbronite', f('Mega Slowbro')?.from === 'Slowking' && f('Mega Slowbro').egg === 'Slowpoke' && f('Mega Slowbro').stones[0] === 'slowbronite', f('Mega Slowbro'));
  // every row against the game itself: missing in that form, the parent can lay, and its egg is what the game's own egg code makes
  const chk = await ev(() => { const M = window.__MEGA, G = M.Engine.get('Game'), S = M.Engine.get('Game.S'), all = [...S.mons, ...(S.pension?.mons || []).map((x) => x.mon)], out = []; for (const r of M.SheetBreed.rows()) { if (r.miss.some((id) => all.some((m) => m.shiny && +m.id === id))) out.push(['owned', r.miss]); if (!r.m.shiny) out.push(['not shiny', r.base]); if (r.kind === 'breed' && !G.canLay(r.m)) out.push(['cannot lay', r.m.id]); let at = r.kind === 'breed' ? r.egg : +r.m.id; for (const s of r.steps) { if (s.from !== at || !(M.Engine.get('EVOLUTIONS')[at] || []).some((e) => +e.to === +s.to)) out.push(['path', r.base]); at = +s.to; } if (at !== r.base) out.push(['end', r.base]); } return out; });
  ok('Elite Prep teams come first', L[0].prep > 0 && L.findIndex((r) => !r.prep) >= L.filter((r) => r.prep).length, L.slice(0, 3).map((r) => [r.want, r.prep]));
  ok('every row holds in the game\'s data', !chk.length, chk);
  const cyc0 = await ev(() => JSON.stringify([window.__MEGA.DcCycle.picks?.()?.map?.((p) => p.m?.uid), (window.__MEGA.Engine.get('Game.S').pension.mons || []).map((x) => x.mon.uid)]));
  await ev(() => window.__MEGA.UI.openTab('care')); await sleep(2500);
  const t = await ev(() => { const s = document.querySelector('#mega-alakazam').shadowRoot.querySelector('.c5pri'); s?.scrollIntoView({ block: 'start' }); return s?.innerText.slice(0, 1800); }); ok('tile shows the list', /Breed for Elite Sheets/i.test(t || ''), t);
  if (O) { await sleep(500); await B.mac.screenshot({ path: `${O}/509-mac.png` }); }
  const P = B.phone; await P.setViewportSize({ width: 390, height: 844 }); await B.phoneGo('care');
  await P.waitForFunction(() => /Breed for Elite Sheets/i.test(document.querySelector('#main')?.innerText || ''), null, { timeout: 45000 }).catch(() => {});
  const p = await P.evaluate(() => { const s = document.querySelector('#main .c5pri'); s?.scrollIntoView({ block: 'start' }); window.scrollBy(0, -60); return { t: s?.innerText.slice(0, 2500), wide: [...(s?.querySelectorAll('*') || [])].filter((e) => e.getBoundingClientRect().right > 390.5).length }; });
  const flat = (x) => String(x).replace(/\s+/g, ' ').trim().slice(0, 1500).toLowerCase(); ok('phone shows the same list', p.t && flat(p.t) === flat(t), p.t); ok('nothing runs off the phone', p.wide === 0, p.wide);
  if (O) { await sleep(700); await P.screenshot({ path: `${O}/509-phone.png` }); }
  await P.evaluate(() => document.querySelector('#main .c5pri details.c5fold > summary').click()); await sleep(9000);
  ok('phone: the fold stays open', await P.evaluate(() => document.querySelector('#main .c5pri details.c5fold')?.open === true));
  const cyc1 = await ev(() => JSON.stringify([window.__MEGA.DcCycle.picks?.()?.map?.((p) => p.m?.uid), (window.__MEGA.Engine.get('Game.S').pension.mons || []).map((x) => x.mon.uid)])); ok('Auto-Cycle list and Day Care unchanged', cyc0 === cyc1);
  process.exit(bad ? 1 : 0); })();
