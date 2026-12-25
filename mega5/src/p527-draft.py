#!/usr/bin/env python3
# 5.1.10 "fit" (Jimmy, Dec 25: "the format is off"): pills never run off their card, the phone's live line is one line,
# and raid plan odds are only called today's while the team is still as it was tested.
import sys
mega, hel = sys.argv[1], sys.argv[2]; m = open(mega).read(); h = open(hel).read()
def rep(s, a, b, n=1):
    assert s.count(a) == n, (s.count(a), a[:120]); return s.replace(a, b)
# ---- pills: a row's pills wrap to the next line, and a long pill wraps inside itself ----
A = ".e5team > .n5r .v,.n5needs > .n5r .v{flex:0 1 auto;margin-left:auto;"
FIT = """.e5v,.e5mv .n5r .v,.n5needs > .n5r .v{min-width:0;max-width:100%}
.n5r:has(> .v > .n5wr){flex-wrap:wrap} .n5r > .v:has(> .n5wr){flex:0 1 auto;min-width:0;display:block;white-space:normal;text-align:right;margin-left:auto}
.t5full > .n5h .n5c{white-space:normal;max-width:60%;text-align:center}
.e5v .n5c,.e5mv .n5c,.n5needs .n5r .n5c{white-space:normal;max-width:100%;text-align:right}
"""
def css(s):
    s = rep(s, A, ".e5team > .n5r .v,.n5needs > .n5r .v{flex:0 1 auto;min-width:0;max-width:100%;margin-left:auto;")
    # two cells side by side only where a name and its level fit in one (the panel's own width, not the window's)
    s = rep(s, ".r5grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));", ".r5grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,max(270px,50% - 4px)),1fr));")
    s = rep(s, "\n.r5n{white-space:nowrap}", "\n.r5n{min-width:0}")
    s = rep(s, ".ms5 .btn.sm{display:inline-block;width:auto;", ".ms5 .btn.sm{display:inline-block;width:auto;max-width:100%;white-space:normal;")
    return rep(s, ".e5pin{flex:1 1 100%;", FIT + ".e5pin{flex:1 1 100%;")
m = css(m); h = css(h)
# ---- the Mac panel: the narrow layout follows the panel's own width, not the window's (the phone keeps its rules) ----
a, z = m.index("5.0 Mac frame"), 0
a = m.index(".b5tiles{display:none"); z = m.index("const W_MIN = 340", a); c = m[a:z]; n = c.count("@media (max-width:560px){"); assert 9 <= n <= 14, n
c = c.replace("@media (max-width:560px){.b5tiles", "@container pan (max-width:380px){.b5tiles").replace("@media (max-width:560px){", "@container pan (max-width:520px){")
c = rep(c, "@container pan (max-width:520px){.n5g{grid-template-columns:minmax(0,1fr)}}", "@container pan (max-width:520px){.n5g{grid-template-columns:minmax(0,1fr)}} @container pan (min-width:380px){.v-now .n5g{grid-template-columns:repeat(2,minmax(0,1fr))}}")
c = rep(c, "    .th-b .body{padding:0 20px 16px}", "    .th-b .body{padding:0 20px 16px;container:pan/inline-size}")
m = m[:a] + c + m[z:]
m = rep(m, ".ep-win{position:fixed;", ".ep-win{container:pan/inline-size;position:fixed;")
# ---- the phone's header: one short line ----
h = rep(h, """● live${RELAY ? ' from your Mac' + (mode === 'poll' ? ' · every 1 s' : '') : ' (slow relay)'}</span> · updated ${s < 10 ? 'just now' : s + ' s ago'}`""", """● live${RELAY ? '' : ' (slow)'}</span> · ${s < 10 ? 'just now' : s + ' s ago'}`""")
# ---- a played result keeps how its Pokémon were (level, rank, taste, moves switched off) ----
m = rep(m, "const AxMoves = (() => {\n", """// 5.1.10: what a played result depends on. Two results compare equal only when the same copies play the same way.
const PlayedAs = {
  one: (y) => [y.uid, +y.id, +y.level || 0, +y.rank || 0, y.shiny ? 1 : 0, (y.ban || []).slice().sort().join('.'), y.taste ? `${y.taste.like || ''}/${y.taste.hate || ''}` : ''],
  sig: (L) => JSON.stringify((L || []).filter(Boolean).map(PlayedAs.one)),
  // only levels moved, and nobody reached Lv 100: true
  onlyLevels: (a, b) => { try { const cut = (s) => JSON.stringify(JSON.parse(s).map((x) => { x[2] = x[2] >= 100 ? 1 : 0; return x; })); return a !== b && cut(a) === cut(b); } catch { return false; } },
};
const AxMoves = (() => {
""")
# the raid plan
m = rep(m, "    if (!force && same && Date.now() - s0.at < 20 * 3600_000 && st.todo.every((s) => s0.by?.[s]) && (s0.ax?.sig ?? '') === (AX?.sig ?? '')) return;\n",
"""    const SG = PlayedAs.sig(use.map((r) => r.m || r.plain)), age = same ? Date.now() - s0.at : Infinity;
    // while the team trains, its levels change all the time: a replay for levels alone waits 2 hours
    if (!force && age < 20 * 3600_000 && st.todo.every((s) => s0.by?.[s]) && (s0.sg === SG || (age < 2 * 3600_000 && PlayedAs.onlyLevels(s0.sg, SG)))) return;
    if (!force && Date.now() - failAt < 30 * 60_000) return;
""")
m = rep(m, "  let busy = false, prog = null, err = '';\n  const fighting", "  let busy = false, prog = null, err = '', failAt = 0;\n  const fighting")
m = rep(m, "by: {}, ax: AX,\n", "by: {}, ax: AX, sg: SG,\n")
m = rep(m, "__h('raidgoal:batch', e); break; }", "__h('raidgoal:batch', e); failAt = Date.now(); break; }")
m = rep(m, "Mega tries again in 30 minutes.`; break; }", "Mega tries again in 30 minutes.`; failAt = Date.now(); break; }")
m = rep(m, "run(); setInterval(run, 30 * 60_000); }, 4 * 60_000);", "run(); setInterval(run, 5 * 60_000); }, 4 * 60_000);")
m = rep(m, "    const O = odds(x, p), P = pace(),", "    const O = odds(x, p), old = !!O && O.sg !== PlayedAs.sig(fit(p.rows).use.map((r) => r.m || r.plain)), P = pace(),")
m = rep(m, "C: O ? chance(O.by, st, M) : null, ball", "old, C: O && !old ? chance(O.by, st, M) : null, ball")
i = m.index("${(() => { try { const now = AxMoves.played(AxMoves.state(sheets()[I.p.b.boss]"); j = m.index("})()}`;\n", i) + len("})()}")
m = m[:i] + m[j:]
m = rep(m, "    return `${head}${I.st.todo.filter((s) => O.by[s])", "    return `${head}${I.old ? `<div class=\"warn\">Old odds: the team changed since this test. ${I.busy ? 'Playing it again now.' : 'Mega plays it again soon.'}</div>` : ''}${I.st.todo.filter((s) => O.by[s])")
i = m.index("  function todayLine(b, esc) {"); j = m.index("  // Sim > Legendary Mega Raid: the plan first", i)
m = m[:i] + """  // Elite Prep's row for the plan: the odds, whether they are still true, and the moves as they are right now
  function today(b) {
    const I = info(); if (!I || !I.p || !I.O || String(I.p.b.boss) !== String(b.boss) || I.p.b.team !== b.team) return null;
    const ax = safe(() => AxMoves.played(AxMoves.state(sheets()[b.boss], b.team, I.p.rows, new Set(fit(I.p.rows).use))), null);
    return { old: I.old, busy: I.busy, now: NAME[I.prog?.s] || '', n: I.O.n, at: I.O.at, six: I.p.of, played: I.O.team.length, ax, odds: I.st.todo.filter((s) => I.O.by[s]).map((s) => `${NAME[s]} ${pc(I.O.by[s].w)}`) };
  }
""" + m[j:]
m = rep(m, "stage, fit, todayLine, test,", "stage, fit, today, test,")
i = m.index("      { let tl = ''; try { tl = RaidGoal.todayLine(b, esc); }"); j = m.index("      const t = res[key];\n", i)
m = m[:i] + """      { let T = null; try { T = RaidGoal.today(b); } catch (__e) { __h('eprep:today', __e); }
        if (T) { const when = new Date(T.at).toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
          h += row(T.old ? 'Last Test' : 'Today', (T.old ? C('Team Changed Since', 'warn') : '') + T.odds.map((t) => C(t, T.old ? 'mute' : 'acc')).join('') + (T.busy ? C(`Testing ${T.now}…`, 'live') : T.old ? C('New Test Soon', 'mute') : '') + C(`Engine · ${T.n} Fights · ${T.played} of ${T.six} Played · ${esc(when)}`, 'mute'));
          if (T.ax && T.ax.off + T.ax.on) h += row("Axsiom's Moves Off", C(`${T.ax.off} of ${T.ax.off + T.ax.on}`, T.ax.on ? 'warn' : 'ok')); } }
""" + m[j:]
# Test My Version: the same rule
m = rep(m, "by: {}, uids, n: RUNS, at: Date.now(),", "by: {}, uids, sg: PlayedAs.sig(use.map((r) => r.m || r.plain)), n: RUNS, at: Date.now(),")
m = rep(m, "          h += row('Your Copies Now', got.map(([w, l]) => C(`${l} ${pc(t.by[w])}`, 'acc')).join('')", "          const old = t.sg !== PlayedAs.sig((safe(() => RaidGoal.fit(r).use, null) || []).map((y) => y.m || y.plain));\n          h += row(old ? 'Your Copies · Last Test' : 'Your Copies Now', (old ? C('Team Changed Since', 'warn') : '') + got.map(([w, l]) => C(`${l} ${pc(t.by[w])}`, old ? 'mute' : 'acc')).join('')")
m = rep(m, "...(AxMoves.txt(t.ax) ? [C(esc(AxMoves.txt(t.ax)), 'mute')] : [])];", "...(!old && AxMoves.txt(t.ax) ? [C(esc(AxMoves.txt(t.ax)), 'mute')] : [])];")
# Now: the raid tile
m = rep(m, "<b>${I.C.n50}</b> <span class=\"mute\">fights (half the time) · game's engine</span>", "<b>${I.C.n50}</b> <span class=\"mute n5wr\">fights (half the time) · game's engine</span>")
m = rep(m, "todo ? (odds ? 'acc' : 'mute') : 'ok'); }).join('')}</div>`;\n", "todo ? (odds && !I.old ? 'acc' : 'mute') : 'ok'); }).join('')}</div>`;\n    if (I.old && st.todo.length) b += row('Odds', chip('Team Changed Since', 'warn') + (I.busy ? '' : chip('New Test Soon', 'mute')));\n")
m = rep(m, 'window.__MEGA = { VERSION,', 'window.__MEGA = { VERSION, PlayedAs,')
open(mega, 'w').write(m); open(hel, 'w').write(h); print('p525 fit ok')
