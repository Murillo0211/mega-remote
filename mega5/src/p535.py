#!/usr/bin/env python3
# "nospiky" (Jimmy, Dec 25 2026 10:28 PM PT: "Then remove the spiky pichu part"): takes 5.1.3's Spiky-eared Pichu plan out again. It read the winning egg
# number ahead of time and put a Pikachu or Raichu in for it. The Pokédex keeps the game's plain 1% rule. Auto-Cycle works as before 5.1.3.
import sys
mega = sys.argv[1]; m = open(mega).read()
def rep(a, b='', n=1):
    global m
    assert m.count(a) == n, (m.count(a), a[:120]); m = m.replace(a, b)
def cut(a, b):  # from a up to (not including) b
    global m
    assert m.count(a) == 1, (m.count(a), a[:120]); i = m.index(a); m = m[:i] + m[m.index(b, i):]
BAR = "/* ---------------------------------------------------------------------------------------------\n"
cut(BAR + " * 5.1.3 Spiky-eared Pichu", BAR + " * 5.1.4 Candy Factory")
cut("  // 5.1.3: the Spiky-eared Pichu number is close:", "  function prep() {\n")
rep("    if (st.on && !busy() && SpikyPlan.active()) { if (safe(() => E.read('Game.pensionHasDitto', false), false)) spiky(); return ''; }\n")
rep("    if (safe(() => E.ready(), false)) safe(() => SpikyPlan.watch());\n")
rep(", spk = SpikyPlan.active();\n      if (!spk) { spikyDone(); safe(() => askPlain()); }", ";\n      safe(() => askPlain());")
cut("      if (spk) {\n        if (!spiky()", "      // 1. full: our shinies come out")
rep(" const spk = () => DcCycle.on() && SpikyPlan.active(), spk0 = spk();")
cut("        if (spk() !== spk0) {", "        // 4.0.0-beta.10 (Jimmy")
rep("    const spkR = safe(() => SpikyPlan.row(C5, esc), ''); if (spkR) h += R5('Spiky Pichu', spkR);\n")
rep("GoalTypes, SpikyPlan, ", "GoalTypes, ")
assert 'SpikyPlan' not in m and 'spk' not in m.replace('src:url(data:font', '').split('@font-face')[0], 'left over'
open(mega, 'w').write(m)
