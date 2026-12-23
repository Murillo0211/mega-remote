# Mega 5.1.5: Auto-Cycle keeps filling the incubator when a shiny is already laying, also one that isn't on the priority list.
#   python3 p520.py <mega.user.js>
# Before: filling needed a shiny from the priority list in the Day Care. On Dec 23 the list held one Pokemon (shiny Mega Slowbro,
# kept out as an Elite Prep member), so his shiny Raichu laid next to Ditto and nothing was filled (2 eggs in a night, not 23 a day).
import sys
mega = sys.argv[1]
def rep(s, a, b, n=1):
    c = s.count(a)
    if c != n: raise SystemExit(f'p520: expected {n} of {a[:80]!r}, found {c}')
    return s.replace(a, b)
m = open(mega).read()
m = rep(m, "  const ripeN = () => (P().eggs", """  // 5.1.5: any shiny laying next to Ditto (his shiny Raichu, say). Its eggs are 1 in 16 as well, so the incubator is filled from it
  const laying = () => (safe(() => E.read('Game.pensionLayers', []), []) || []).map((x) => x?.mon || x).filter((m) => m && m.shiny && +m.id !== 132);
  const ripeN = () => (P().eggs""")
# before a hatch: nothing on the list can go in, but a shiny is laying already: no "no shiny can go in" line
m = rep(m, "    const t = board(); logOnce(t + ' (before the hatch", "    if (laying().length && !picks().some((p) => p.m && !p.why)) return '';\n    const t = board(); logOnce(t + ' (before the hatch")
m = rep(m, "      const eggs = (P().eggs || []).length, full = eggs >= cap(), spk = SpikyPlan.active();", """      // 5.1.5: one of ours that Jimmy took out by hand no longer counts as boarded (it kept the next one from going in)
      if (st.boarded.some((u) => !inCare().some((m) => m.uid === u))) { st.boarded = st.boarded.filter((u) => inCare().some((m) => m.uid === u)); save(); }
      const eggs = (P().eggs || []).length, full = eggs >= cap(), spk = SpikyPlan.active();""")
m = rep(m, "      if (!st.boarded.length && !shinyIn()) { const t = board(); logOnce(t); if (!st.boarded.length) return; }", "      if (!st.boarded.length && !shinyIn()) { const t = board(), lay = laying().length; if (st.boarded.length || !lay) logOnce(t); if (!st.boarded.length && !lay) return; }")
m = rep(m, "      // 3. a priority shiny is in: fill the free slots (Jimmy's standing OK)\n      if (shinyIn() &&", "      // 3. a shiny is laying: fill the free slots (Jimmy's standing OK)\n      if ((shinyIn() || laying().length) &&")
# the Now line says what happens next
m = rep(m, "eggs >= c ? 'Boards Again at the Next Ready Egg' : st.boarded.length ?", "eggs >= c ? (lay5 ? 'Fills Again After the Next Hatch' : 'Boards Again at the Next Ready Egg') : st.boarded.length ?")
m = rep(m, "Free Slot${c - eggs === 1 ? '' : 's'} · Boards Within 30 s`;", "Free Slot${c - eggs === 1 ? '' : 's'} · ${!lay5 ? 'Boards Within 30 s' : ['berry-oran', 'berry-pecha', 'berry-sitrus'].some((k) => +(S().items || {})[k] > 0) ? 'Fills Within 30 s' : 'Out of Oran, Pecha and Sitrus'}`;")
m = rep(m, "    const now5 = pend ? pend", "    const lay5 = !st.boarded.length && !!laying().length && !pk.some((p) => p.m && !p.why && !p.inCare);\n    const now5 = pend ? pend")
open(mega, 'w').write(m); print('p520 incubator refill ok')
