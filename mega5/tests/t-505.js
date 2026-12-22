// bench (game v0.6.30), Mega 5.0.5: node t-505.js borrowed|wboss|raid|chroma   (independent parts, see ns.sh)
//  borrowed: a friend's Pokémon in the team is named with its owner, Mac html = what the phone gets; a lent one isn't busy
//  wboss: World Boss capture card = 1% a Ball   raid: the game's friend helpers carry statMult and Mega passes it on
//  chroma: a REAL shiny raid of a normal legendary (Adventure.startZone(id, 6)); boss set to 1 HP -> the Recorder files a KO
const { start } = require('/home/claude/bench/bench.js'); const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const PART = process.argv[2], T0 = Date.now(); let bad = 0;
const ok = (n, c, x = '') => { if (!c) bad++; console.log(`${c ? 'PASS' : 'FAIL'} [${PART} ${Math.round((Date.now() - T0) / 1000)}s] ${n}${x ? ' · ' + x : ''}`); };
const cardOf = `(async () => { const h = await window.__MEGA.UI.mvHtml('now'); const d = document.createElement('div'); d.innerHTML = typeof h === 'string' ? h : h?.html || ''; const c = [...d.querySelectorAll('.card, section, .n5t')].find((x) => /Catch chance/i.test(x.textContent)); return c ? c.textContent.replace(/\\s+/g, ' ').trim() : ''; })()`;
(async () => { const B = await start({ mega: process.env.MEGA, helper: process.env.HELPER, game: process.env.GAME }); await sleep(6000);
  if (PART === 'borrowed') {
    const r = await B.mac.evaluate(async () => { const M = window.__MEGA, E = M.Engine, G = E.get('Game'), S = G.S, L = E.get('FriendLend');
      E.get('Cloud').friends.test([{ uid: 'bench-f0', name: 'Misty#2002', status: 'accepted', since: '2026-12-01', pts: 45, sprite: 'red', lend: [{ u: 'u1', id: 445, level: 100, shiny: true, rank: 4 }] }]);
      const u = 'f:bench-f0:u1', m = G.getMon(u), t0 = S.team.slice(); for (const g of M.Plan.goals) g.paused = true;
      let h = ''; S.team = [...t0.slice(0, 5), u]; try { h = await M.UI.mvHtml('now'); } finally { S.team = t0; }
      const d = document.createElement('div'); d.innerHTML = typeof h === 'string' ? h : h?.html || ''; const box = [...d.querySelectorAll('.n5t')].find((x) => /Team/i.test(x.querySelector('h3')?.textContent || ''));
      // lent: my own Pokémon in the game's "lend" team is still offered to Mega's sims
      const mine = S.team[0], held0 = [...M.GoalTypes.reserved(null, false)].includes(mine); S.eventTeams = S.eventTeams || {}; const l0 = S.eventTeams.lend; S.eventTeams.lend = [mine]; const lent = L.myList().map((x) => x.uid), here = G.ownedMons().some((x) => x.uid === mine), res = [...M.GoalTypes.reserved(null, false)].includes(mine) !== held0; if (l0) S.eventTeams.lend = l0; else delete S.eventTeams.lend;
      return { lent: m?.lent, mult: E.get('FriendGifts').bonus(45), box: box?.innerText || box?.textContent, lentOk: lent.includes(mine) || G.isLegend(G.getMon(mine).id), here, res, hasGT: !!M.GoalTypes }; });
    ok('borrowed Pokémon line', /Garchomp IV · Borrowed from Misty Lv 100/.test((r.box || '').replace(/\s+/g, ' ')), (r.box || '').replace(/\s+/g, ' ').slice(0, 260)); ok('lent Pokémon still mine and free', r.here && !r.res, JSON.stringify({ lentOk: r.lentOk, here: r.here, res: r.res, gt: r.hasGT }));
  }
  if (PART === 'wboss') {
    await B.mac.evaluate(() => { const S = window.__MEGA.Engine.get('Game').S; const put = () => { S.adv.zone = { id: 493, foe: 493, level: 100, back: S.adv.chapter }; S.adv.battle = null; }; put(); window.__iv = setInterval(put, 15); });
    let c = ''; for (let i = 0; i < 60 && !/WORLD BOSS/i.test(c); i++) { await sleep(500); c = await B.mac.evaluate(cardOf); } await B.mac.evaluate(() => clearInterval(window.__iv));
    ok('World Boss card 1%', /WORLD BOSS/i.test(c) && /Catch Chance per Ball · World Boss \(Game Rule\)\s*1%/i.test(c), c);
  }
  if (PART === 'raid') {
    const r = await B.mac.evaluate(() => { const E = window.__MEGA.Engine, R = E.get('Raids'), reg = R.drawn() || 'kanto'; const by = {}; for (const k of [reg]) by[k] = null; const boss = Object.keys(R).includes('boss') ? null : null;
      const f = (i, pts) => ({ uid: 'bench-f' + i, name: 'F' + i + '#1', status: 'accepted', since: '2026-12-01', pts, sprite: 'red', team: [], raidBy: Object.fromEntries((E.get('Game.DEX') ? [150, 144, 145, 146, 249, 250, 384, 487, 643, 716] : []).map((id) => [id, [{ id: 248, level: 100, shiny: true, rank: 5, d: '2026-12-21' }, { id: 376, level: 100, rank: 5 }]])) });
      E.get('Cloud').friends.test([f(0, 0), f(1, 1), f(2, 15), f(3, 40), f(4, 80)]); const o = R.offers(reg); return { reg, o: o.filter((b) => b.friend).map((b) => [b.name, b.mons.map((m) => m.statMult ?? 1)]), n: o.length }; });
    ok('friend helpers carry the game\'s boost', JSON.stringify(r.o.map((x) => x[1][0]).sort()) === '[1,1.03,1.06,1.1,1.15]', JSON.stringify(r));
    // same helper, engine fight: a boosted helper hits at least as hard (Sim.evaluate reads statMult)
    const v = await B.mac.evaluate(() => { const M = window.__MEGA, S = M.Engine.get('Game').S, t = S.mons.filter((m) => m.level >= 100).slice(0, 2), h = (k) => [{ uid: 's0', id: 248, level: 100, rank: 5, bot: true, statMult: k }, { uid: 's1', id: 376, level: 100, rank: 5, bot: true, statMult: k }]; const z = null; const run = (k) => { try { const e = M.Sim.evaluate([...t, ...h(k)], 384, 60, 7, null, z || { id: 384, level: 100, hp: 6, power: 1 }); return [e.ko, e.dealt]; } catch (e) { return String(e); } }; return { a: run(1), b: run(1.15) }; });
    ok('boost counts in the fight model', Array.isArray(v.a) && Array.isArray(v.b) && v.b[1] + v.b[0] > v.a[1] + v.a[0], JSON.stringify(v));
  }
  if (PART === 'chroma') {
    const s = await B.mac.evaluate((want) => { const M = window.__MEGA, E = M.Engine, L = E.get('LegendZones'), S = E.get('Game').S, A = E.get('Adventure'); for (const g of M.Plan.goals) g.paused = true; try { M.Plan.stop?.(); } catch {}
      if (want) { const v = (S.elite[want] ||= {}); v.t = 5; v.r = { t: 5, ats: {} }; S.eventTeams['zone:' + want] = S.eventTeams['zone:145'] || S.team.slice(); }
      for (const v of Object.values(S.elite || {})) if (v.t >= 5 && v.r) v.r.t = 5; // the copy has not beaten this month's reset Elite V yet
      const st = L.ZONES.filter((z) => !z.mega && !z.wb).map((z) => [z.id, L.chromaStage(z.id), !!z.forms]); const z = st.find((x) => x[1] === 2 && (!want || x[0] === want)); if (!z) return { st: st.filter((x) => x[1]).slice(0, 20) };
      const okStart = A.startZone(z[0], 6); return { z, okStart, zone: S.adv.zone, tries0: L.cxOf(z[0], S.adv.zone?.foe)?.tries || 0, team: (E.read('Game.zoneTeam', [], z[0]) || []).length }; }, +process.argv[3] || 0);
    ok('real shiny raid opened', s.okStart && s.zone?.chroma, JSON.stringify(s));
    let done = null; for (let i = 0; i < 40 && !done; i++) { await sleep(1500); done = await B.mac.evaluate(async (s) => { const M = window.__MEGA, E = M.Engine, S = E.get('Game').S, L = E.get('LegendZones'); const e = S.adv.battle?.enemies?.[0]; if (e && S.adv.zone?.chroma && e.hp > 1 && S.adv.battle.turn > 0) e.hp = 1; const tries = L.cxOf(s.z[0], s.zone.foe)?.tries || 0; const all = (await M.Recorder.all(+s.zone.foe)).filter((f) => Date.now() - f.at < 120000); return tries > s.tries0 && all.some((f) => f.outcome) ? { tries, fights: all.map((f) => [f.outcome, f.cap0, f.zone]) } : null; }, s); }
    ok('KO recorded', done && done.fights.some((f) => f[0] === 'ko'), JSON.stringify(done));
    let c = ''; for (let i = 0; i < 6 && !/Game Count/i.test(c); i++) { await sleep(2500); c = await B.mac.evaluate(cardOf); } for (let i = 0; i < 6 && !/1 of 1 Since/i.test(c); i++) { await sleep(2500); c = await B.mac.evaluate(cardOf); } ok('card: KO rate counts it', /KO Rate · 1 of 1 Since/i.test(c));
    ok('card: game count + 1% Shiny Capture', /Game Count/i.test(c) && /Shiny Capture \(Game Rule\)\s*1%/i.test(c), c);
  }
  console.log('health', JSON.stringify(await B.mac.evaluate(() => Object.entries(window.__MEGA.Health?.sites || {}).map(([k, v]) => [k, v.n, v.msg.slice(0, 60)]))));
  ok('no page errors', !B.errors.mac.length && !B.errors.phone.length, JSON.stringify(B.errors).slice(0, 200)); await B.stop(); process.exit(bad ? 1 : 0); })().catch((e) => { console.error('FAIL', PART, e); process.exit(1); });
