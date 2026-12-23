# Mega 5.1.4: Candy Factory. The engine check really runs (it never could), the engine picks the team, every run is logged.
#   python3 p519.py <mega.user.js> <helper index.html>
import sys, os
mega, hel = sys.argv[1:3]; H = os.path.dirname(os.path.abspath(__file__)) + '/'
def rep(s, a, b, n=1):
    c = s.count(a)
    if c != n: raise SystemExit(f'p519: expected {n} of {a[:80]!r}, found {c}')
    return s.replace(a, b)
m = open(mega).read()
# 1. the sealed copy could not start a Candy Factory run: the game reads the day's type inside CandyRun, where the copy's
#    CandyRun.today never reaches. The copy now gets the run the game would have made (the same fields as CandyRun.newRun).
a = "            r.ok = A.startTower(true, 'candy', tier) !== false && !!(G.S.candy && G.S.candy.run);"
m = rep(m, a, """            if (cday && CRm && !CRm.run()) {
              var CS = CRm.state(), pk = CRm.picked();
              if (pk.length) CS.run = { day: cday.day, type: cday.type, from: tier, floor: tier, ms: 0, at: G.time(), got: {}, skipPaid: tier === 1, mons: pk.map(function (m) { var o = { uid: 'c:' + m.uid, src: m.uid, id: m.id, level: Math.min(m.level, 100), xp: 0, shiny: !!m.shiny }; if (m.rank) o.rank = m.rank; if (m.taste) o.taste = m.taste; if (m.ban && m.ban.length) o.ban = m.ban.slice(); return o; }) };
            }
""" + a)
c = "r.cut = true; r.left = Math.max(0, (+((G.S.candy.run || {}).floor) || tier) - 1); return; }"
m = rep(m, c, "r.cut = true; r.left = Math.max(0, (+((G.S.candy.run || {}).floor) || tier) - 1); try { CRm.finish(); } catch (e) {} return; }") # finish() also clears the game's list of the run's Pokemon
# 2. the light copy: a run only ever uses its own six, so the box holds the few Pokemon in question, sent once per search
m = rep(m, "  async function candy(uids, from, n, day) {\n    if (!labOn() || !day) return null;\n    const b = { ...snapLab() }; b.candy = { ...(b.candy || {}), __day: { day: day.day, type: day.type } };",
  """  const candyBase = (uids, day) => { const s = snapLab(), u = new Set(uids); return { ...s, mons: (s.mons || []).filter((x) => u.has(x.uid)), candy: { ...(s.candy || {}), __day: { day: day.day, type: day.type } } }; };
  async function candy(uids, from, n, day, base) {
    if (!labOn() || !day) return null;
    const b = base || candyBase(uids, day);""")
m = rep(m, "refine, candy, raidOnce", "refine, candy, candyBase, raidOnce")
# 3. the engine picks the team
i, j = m.index("  async function engineCheck(tops, from, day) {"), m.index("  function predict(g) {\n    const c = CR(); if (!c) return null;")
m = m[:i] + "  const engineCheck = (tops, cands, from, day) => CandyLab.best(tops, cands, from, day, (t) => { cProg = t; });\n" + m[j:]
m = rep(m, "/* ---------------------------------------------------------------------------------------------\n * 5.0.9 Breed for Elite Sheets", open(H + 'candy5.js').read() + "/* ---------------------------------------------------------------------------------------------\n * 5.0.9 Breed for Elite Sheets")
m = rep(m, "r = await engineCheck(tops, from, day);", "r = await engineCheck(tops, ranked.slice(0, 24).map((x) => x.m), from, day);")
m = rep(m, "(g.engTried ||= {})[ekey] = 1; if (r)", "const tr = (g.engTried ||= {}); tr[ekey] = (+tr[ekey] || 0) + 1; if (!r) Log.add(`Candy Factory: the game's engine did not answer (try ${tr[ekey]} of 3)`); if (r)")
m = rep(m, "safe0(() => Lab.usable()) && !g.engTried?.[ekey]", "safe0(() => Lab.usable()) && !((g.engTried?.[ekey] || 0) >= 3)")
m = rep(m, "${r.teams} teams played in the game's engine (${r.runs} runs) - the best reaches floor ${r.med}, floor ${r.bad} on a bad run`)", "${r.teams} teams played in the game's engine (${r.runs} runs) - the best reaches floor ${r.med}, floor ${r.bad} on a bad run, floor ${CandyLab.GOAL} in ${Math.round(r.p90 * 100)}% of ${r.n} runs`)")
m = rep(m, "quick: true, floors: from + Math.floor(est.floors), uids: est.uids }", "quick: true, off: !safe0(() => Lab.usable()), uids: est.uids }")
# the quick ranking is not repeated every second while the engine works
m = rep(m, "      // team: the best clearers against the day's Pokémon (same damage math as the training carriers)\n      const pool = candyPool(from);", "      if (cBusy) return `checking today's best teams in the game's engine (${cProg})…`;\n      // team: the best clearers against the day's Pokémon (same damage math as the training carriers)\n      const pool = candyPool(from);")
# the quick estimate's own teams: one Mega at most, as the game allows
m = rep(m, "    let team = pool.slice(0, size), best = candyDepth(team, from), tries = 1; note(team, best);", "    let team = []; for (const m of cands.map((x) => x.m)) if (team.length < size && CandyLab.legal([...team, m])) team.push(m);\n    let best = candyDepth(team, from), tries = 1; note(team, best);")
m = rep(m, "          const trial = team.slice(); trial[slot] = c; const d = candyDepth(trial, from); tries++; note(trial, d);", "          const trial = team.slice(); trial[slot] = c; if (!CandyLab.legal(trial)) continue; const d = candyDepth(trial, from); tries++; note(trial, d);")
# 4. no floor is promised from the quick estimate any more
m = rep(m, "if (est) Log.add(`Candy Factory: tested ${est.tries} teams floor by floor - best gets to about floor ${from + Math.floor(est.floors)}`);", "if (est && g.eng?.quick) Log.add('Candy Factory: starting without a prediction - the game\\'s engine did not answer');")
m = rep(m, "text: `about floor ${from + Math.floor(t.floors)}` };", "text: `strength ${Math.floor(t.floors)}` };")
m = rep(m, "(e.quick ? `No prediction yet · Sealed Copy Engine is off (Settings > Sealed Copy Engine)` : `Expected floor ${e.med} (bad run ${e.bad}) · game engine, ${e.n} runs`)", "(e.quick ? (e.off === false ? `No prediction · the game's engine did not answer` : `No prediction yet · Sealed Copy Engine is off (Settings > Sealed Copy Engine)`) : `Expected floor ${e.med} (bad run ${e.bad})${e.p90 != null ? ` · floor 90 in ${Math.round(e.p90 * 100)}%` : ''} · game engine, ${e.n} runs`)")
# 5. every run is kept and logged: type, team, predicted floor, real floor
m = rep(m, "got: +l.floor, engine: !e.quick }); g.hist.splice(7); Plan.save();", "got: +l.floor, engine: !e.quick, p90: e.p90 ?? null, team: (l.team || e.uids || []).slice(), rc: +l.got?.['rare-candy'] || 0 }); g.hist.splice(40); Plan.save();")
m = rep(m, "Log.add(`Candy Factory: ${pred != null ? `predicted floor ${pred} (game engine, ${e.n} runs), ` : ''}got floor ${l.floor}`);", "Log.add(`Candy Factory (${l.type}): ${pred != null ? `predicted floor ${pred}, bad run ${e.bad} (game engine, ${e.n} runs)` : 'no prediction'}, real floor ${l.floor}, ${+l.got?.['rare-candy'] || 0} Rare Candies · ${(l.team || e.uids || []).map((u) => { const q = E.read('Game.getMon', null, u); return q ? `${q.shiny ? '✨' : ''}${name(q.id)} Lv ${q.level}${q.rank ? ` R${q.rank}` : ''}` : u; }).join(', ')}`);")
m = rep(m, 'window.__MEGA = { VERSION, SpikyPlan,', 'window.__MEGA = { VERSION, CandyLab, GoalTypes, SpikyPlan,')
open(mega, 'w').write(m)
print('p519 candy factory ok')
