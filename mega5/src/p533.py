#!/usr/bin/env python3
# 5.1.14 "wbseal" (Jimmy's Mac, Dec 25 7:15 PM PT: "sealed copy: legendary zone vs Arceus - only 0 of 4 ... box: would not start"). The game keeps the World
# Boss's edition in its own localStorage entry and writes it into the save (S.wb.fight) only when the zone is entered. Before that first entry the sealed copy,
# which gets the save alone, found the zone closed. The copy of the save now carries the edition as the page knows it; the real save is not touched.
import sys
mega = sys.argv[1]; m = open(mega).read()
def rep(a, b, n=1):
    global m
    assert m.count(a) == n, (m.count(a), a[:120]); m = m.replace(a, b)
rep("  function snapshot() {\n    const x = structuredClone(E.get('Game').S);\n", """  // the World Boss being caught right now, written the way the game writes it when its zone is entered (WorldBoss.newTry)
  function wbFight(x) {
    const W = E.get('WorldBoss'), t = W?.state(); if (t?.phase !== 'capture' || !(t.fallAt > 0)) return;
    const first = W.at18(t.start, -7 * (t.n - 1)); if (W.startOf(first, t.n) !== t.start) return;
    x.wb = { ...(x.wb || {}), fight: { first, n: t.n, fallAt: t.fallAt } };
  }
  function snapshot() {
    const x = structuredClone(E.get('Game').S);
    try { wbFight(x); } catch (__e) { __h('36-gamesim:wb', __e); }
""")
open(mega, 'w').write(m)
