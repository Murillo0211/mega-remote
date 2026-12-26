#!/usr/bin/env python3
# 5.1.15 "wbcaught" (Dec 25, 9:58 PM PT: the World Boss Arceus was caught and the Log said nothing). A World Boss catch ends no task, so no "done:" line was
# written. The line comes when the edition Mega was catching turns to caught; the tries are the game's own count, kept on the caught Pokémon (mon.tries).
import sys
mega = sys.argv[1]; m = open(mega).read()
def rep(a, b, n=1):
    global m
    assert m.count(a) == n, (m.count(a), a[:120]); m = m.replace(a, b)
A = "      if (st.phase === 'capture') return W.caught(st) ? { state: 'wait', why: `caught this edition ✔"
rep(A, "      if (st.phase === 'capture') wbCatch(g, W, st);\n" + A)
rep("  const wboss = {\n    uses: 'screen', daily: true,\n", """  function wbCatch(g, W, st) {
    if (!W.caught(st)) { if (g.catching !== st.n) { g.catching = st.n; Plan.save(); } return; }
    if (g.catching !== st.n) return; // caught before Mega was after it, or told already
    delete g.catching; Plan.save();
    const id = wbZone()?.id, m = (E.get('Game.S')?.mons || []).filter((x) => +x.id === +id).sort((a, b) => (+b.caughtAt || 0) - (+a.caughtAt || 0))[0], n = +m?.tries || 0;
    Log.add(`World Boss: caught ${m?.shiny ? 'shiny ' : ''}${name(id)}${m ? ` (Lv ${m.level})` : ''}${n ? ` after ${n.toLocaleString()} tr${n === 1 ? 'y' : 'ies'}` : ''}`);
    Notify.send('win', `World Boss caught: ${m?.shiny ? 'shiny ' : ''}${name(id)}`, n ? `After ${n.toLocaleString()} tr${n === 1 ? 'y' : 'ies'}` : 'In this edition');
  }
  const wboss = {
    uses: 'screen', daily: true,
""")
open(mega, 'w').write(m)
