// 5.0.7 Shiny Raid on game v0.6.311: node t-507.js pick|step|rage   (MEGA HELPER GAME). pick + step fail on 5.0.6.
const { start } = require('/home/claude/bench/bench.js'); const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const PART = process.argv[2]; let bad = 0; const ok = (n, c, x) => { if (!c) bad++; console.log(c ? 'PASS' : 'FAIL', n, x === undefined ? '' : JSON.stringify(x).slice(0, 700)); };
(async () => { const B = await start({ mega: process.env.MEGA, helper: process.env.HELPER, game: process.env.GAME }); await sleep(6000); const ev = (f, a) => B.mac.evaluate(f, a);
  const init = await ev(async () => { const M = window.__MEGA, E = M.Engine, G = E.get('Game'), S = E.get('Game.S'), R = E.get('Raids'), D = E.get('Game.DEX'); M.Plan.setRunning?.(false);
    E.get('Cloud').friends.test([{ uid: 'bench-f0', name: 'Misty#2002', status: 'accepted', since: '2026-12-01', pts: 45, sprite: 'red', lend: [{ u: 'u1', id: 445, level: 100, shiny: true, rank: 4 }] }]);
    { const day = R.dateKey(), C = E.get('Cloud'); C.raids.days = async () => ({ data: { from: day, today: day, draw: 'hoenn', drawFrom: day, drawN: 5, days: { [day]: { kanto: 94, johto: 242, hoenn: 350, sinnoh: 461, unova: 612 } } } }); try { if (!C.user) C.user = { id: 'bench' }; } catch {} await R.sync(true); }
    const lane = R.lane(), x = lane.find((l) => l.key === 'hoenn') || lane.find((l) => l.won && l.boss) || lane[0]; const reg = x?.key; try { R.testDraw(reg); } catch {} S.adv.event = null; for (const k of ['done', 'doneBoss']) for (const q of Object.keys(S.raids[k] || {})) if (q.startsWith(reg)) delete S.raids[k][q];
    S.eventTeams ||= {}; S.eventTeams['raid:' + reg] = ['f:bench-f0:u1'];
    // two strong legendaries of his own, to tempt the pick
    const id = {}; for (const k of Object.keys(D)) id[D[k].name] ??= +k; for (const [n, u] of [['Mewtwo', 'tl1'], ['Rayquaza', 'tl2'], ['Dialga', 'tl3']]) { const m = G.makeMon(id[n], 100, { shiny: true }); m.shiny = true; m.rank = 5; m.uid = u; S.mons.push(m); }
    return { lane: lane.map((l) => [l.key, D[l.boss]?.name, l.won]), reg, boss: x?.boss, drawn: R.drawn(), unlocked: R.unlocked(), block: R.block(reg), C: { ...E.get('CONFIG').RAID, RUN: 0, PLACES: 0, NPC: 0, THEMES: 0, RARE_OUT: 0, PLACES_BY_REGION: 0 }, groups: R.lentGroups(reg).map((g) => [g.name, g.mons.map((m) => D[m.id].name)]) }; });
  console.log(JSON.stringify(init).slice(0, 1800)); const { reg, boss } = init;
  const snap = () => ev((reg) => { const S = window.__MEGA.Engine.get('Game.S'); return JSON.stringify([S.fl, S.eventTeams, S.raids.bots?.[reg], S.raids.allies, S.raids.allyFrom, S.mons.length, S.under?.gems, S.items]); }, reg);
  if (PART === 'pick') {
    const a = await snap(), t0 = Date.now(); const p = await ev(async ([reg, boss]) => { const M = window.__MEGA; const p = await M.GoalTypes.raidPick(reg, boss, M.Engine.get('CONFIG').RAID); const D = M.Engine.get('Game.DEX'), G = M.Engine.get('Game'); return { ...p, names: p.mine.map((u) => D[G.getMon(u).id].name), legs: p.mine.filter((u) => G.isLegend(G.getMon(u).id)).length }; }, [reg, boss]);
    console.log('pick', Math.round((Date.now() - t0) / 1000) + 's', JSON.stringify(p)); { const b = await snap(), A = JSON.parse(a), C = JSON.parse(b), nm = ['fl', 'eventTeams', 'bots', 'allies', 'allyFrom', 'mons', 'gems', 'items']; const d = nm.filter((_, i) => JSON.stringify(A[i]) !== JSON.stringify(C[i])); ok('sims left the save alone (borrowed not used up)', !d.filter((x) => x !== 'items' && x !== 'mons').length, [d, d.includes('items') ? Object.keys(C[7]).filter((k) => C[7][k] !== A[7][k]).map((k) => [k, A[7][k], C[7][k]]) : '', d.includes('fl') ? [A[0], C[0]] : '', d.includes('eventTeams') ? Object.keys(C[1]).filter((k) => JSON.stringify(C[1][k]) !== JSON.stringify(A[1][k])).map((k) => [k, A[1][k], C[1][k]]) : '']); }
    ok('two Pokémon, one legendary at most', p.mine.length === 2 && p.legs <= 1, p.names); ok('from the game engine', p.engine === true, p.ko);
    // now the real start with that team: the same helpers
    const s = await ev(([reg, mine]) => { const M = window.__MEGA, E = M.Engine, S = E.get('Game.S'), D = E.get('Game.DEX'), G = E.get('Game'); S.eventTeams['raid:' + reg] = [...mine, ...S.eventTeams['raid:' + reg].filter((u) => u.startsWith('f:'))]; const o = E.get('Adventure').startRaid(reg); return { o, from: S.raids.allyFrom.map((x) => x.name), n: S.raids.allies.map((x) => D[x.id].name), team: E.get('Raids').team().length, used: Object.keys(S.fl?.used || {}) }; }, [reg, p.mine]);
    ok('helpers named = helpers in the fight', JSON.stringify(s.from) === JSON.stringify(p.helpers.map((h) => h.name)) || JSON.stringify(s.from.slice().sort()) === JSON.stringify(p.helpers.map((h) => h.name).sort()), [s.from, p.helpers.map((h) => h.name)]); ok('6 in the fight, his borrowed one too', s.team === 6 && s.n.includes('Garchomp') && s.used.length === 1, s);
  }
  if (PART === 'repick') { // the phone's re-pick while the raid is on: a full pick, then the same helpers with the new pair
    const st = await ev((reg) => { const E = window.__MEGA.Engine, S = E.get('Game.S'), G = E.get('Game'); const own = S.mons.filter((m) => !G.isLegend(m.id) && m.level >= 100).slice(0, 2).map((m) => m.uid); S.eventTeams['raid:' + reg] = [...own, 'f:bench-f0:u1']; const on = E.get('Adventure').startRaid(reg); return { on, al: S.raids.allies.map((x) => x.uid) }; }, reg);
    const msg = await ev(() => window.__MEGA.GoalTypes.raidRepick('test')); const t = await ev((reg) => { const E = window.__MEGA.Engine, S = E.get('Game.S'); return { on: !!S.adv.event?.raid, n: E.get('Raids').team().length, al: S.raids.allies.map((x) => x.uid) }; }, reg);
    ok('re-pick while it runs keeps the helpers', st.on && /^now /.test(msg) && (!t.on || (t.n === 6 && t.al.join() === st.al.join())), { msg, st, t });
  }
  if (PART === 'keep') { // a try made while a raid is on uses the helpers of that raid
    const k = await ev(async ([reg]) => { const M = window.__MEGA, E = M.Engine, S = E.get('Game.S'), G = E.get('Game');
      const own = S.mons.filter((m) => !G.isLegend(m.id) && m.level >= 60).sort((a, b) => a.level - b.level).slice(0, 2).map((m) => m.uid); S.eventTeams['raid:' + reg] = [...own, ...S.eventTeams['raid:' + reg].filter((u) => u.startsWith('f:'))];
      const on = E.get('Adventure').startRaid(reg), al = structuredClone(S.raids.allies), from = structuredClone(S.raids.allyFrom);
      const weak = al.map((x) => ({ ...x, id: 129, level: 5, rank: 0 }));
      const run = (a) => M.GameSim.raid(reg, own, [], 30, { allies: a, allyFrom: from });
      return { on, al: al.map((x) => x.id + '.' + x.level), own: own.map((u) => G.getMon(u).id + '.' + G.getMon(u).level), real: await run(al), weak: await run(weak), real2: await run(al), plain: await M.GameSim.raid(reg, own, [], 30) }; }, [reg]);
    ok('running raid: simulated with the helpers it has', k.on && (k.real.ko > k.weak.ko || k.real.left < k.weak.left - 0.02), k);
  }
  if (PART === 'step') {
    const g = await ev(async () => { const M = window.__MEGA, S = M.Engine.get('Game.S'); const g = { id: 'r', type: 'raid', rerollDay: M.Engine.get('Raids').dateKey() }; const out = []; for (let i = 0; i < 4 && !S.adv.event?.raid; i++) out.push(await M.GoalTypes.raid.step(g)); return { out, pick: g.pick, team: S.eventTeams['raid:' + (S.adv.event?.reg || '')], on: !!S.adv.event?.raid, from: S.raids.allyFrom?.map((x) => x.name), n: M.Engine.get('Raids').team().length, log: M.Log.lines.filter((l) => /Shiny Raid/.test(l.text)).slice(-5).map((l) => new Date(l.at || l.t || 0).toISOString().slice(11, 19) + ' ' + l.text), used: Object.keys(S.fl?.used || {}) }; });
    ok('raid started by the task', g.on, g.out); ok('6 in the fight', g.n === 6, g.n); ok('his borrowed Pokémon is in it', g.from?.includes('Misty') || g.from?.some((x) => /Misty/.test(x)), g.from); ok('its use was his choice only', g.used.length === 1 && /f:bench-f0:u1/.test(g.used[0]), g.used);
    console.log(g.log.join('\n')); ok('log names the real helpers', g.from?.every((x) => g.log[g.log.length - 1].includes(x)), g.from); ok('pick lists the helpers', g.pick?.helpers?.length === g.from?.length, g.pick?.helpers);
    // later step while it runs: nothing changes the team
    const t = await ev(async () => { const M = window.__MEGA, S = M.Engine.get('Game.S'), k = 'raid:' + S.adv.event.reg, a = JSON.stringify(S.eventTeams[k]); const r = await M.GoalTypes.raid.step({ id: 'r', type: 'raid', pick: null }); return { r, same: a === JSON.stringify(S.eventTeams[k]) }; }); ok('later checks leave the team alone', t.same, t.r);
  }
  if (PART === 'rage') { // quick model against the engine: aura from his own 2, HP only; tuning dropped once
    const r = await ev(([boss]) => { const M = window.__MEGA, E = M.Engine, G = E.get('Game'), S = E.get('Game.S'), z = { id: +boss, foe: +boss, hp: 1, power: 1, level: 100, static: true, raid: true, cal: { pk: 1, hk: 1 } }; M.Sim.setup([], +boss, { ...z, cal: null }); const mk = (id, sh, r) => { const m = G.makeMon(id, 100, { shiny: sh }); m.shiny = sh; m.rank = r; m.uid = 'q' + Math.random(); return m; }; const bots = [1, 2, 3, 4].map((i) => ({ ...mk(149, false, 3), bot: true, uid: 'b' + i })); const h = (a) => M.Sim.setup([...a, ...bots], +boss, z);
      const sh = h([mk(445, true, 5), mk(445, true, 5)]), pl = h([mk(445, false, 5), mk(445, false, 5)]); return { sh: sh.boss.hp, pl: pl.boss.hp, pw: [sh.power, pl.power], aura: E.get('Adventure').rankAura([{ level: 100, rank: 5, id: 445 }, { level: 100, rank: 5, id: 445 }, null, null, null, null], 1), cal: M.Calib?.info?.raid ?? null, flag: localStorage.getItem('mega-calib-raid631') }; }, [boss]);
    ok('rank raises only the HP, by the game aura', Math.abs(r.pl / r.sh - r.aura) < 0.01 && r.pw[0] === r.pw[1], r); ok('raid tuning start stamped', !!r.flag);
  }
  ok('no page errors', !(B.errors?.mac?.length), B.errors || ''); process.exit(bad ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
