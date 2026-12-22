# Mega 5.0.2 (Jimmy, Dec 21 3:56 PM PT, ASAP): "if i turn on underground, ... it does not take any of the pokemon that is
# fighting mega latias right now, until Shiny Mega Latias is captured".
# Live code: GoalTypes.reserved(noTeam, booked) - the Underground always calls it with booked=true, and then a goal holds
# its Pokémon only while its state is "running"; a waiting or paused Elite goal (tier locked after a loss, a sim running)
# let its team go. Now an Elite goal on a Legendary Mega Raid (zone.mega) holds its team whatever its state, and even
# when marked done, until the game's LegendZones.chromaStage(foe) reaches 3 (= the shiny caught; game v0.6.292
# MegaRaid.nextStep: capDone ? eliteNext || (chromaStage === 2 ? 6 : 0) : 7).
import sys
mega = sys.argv[1]
def rep(s, a, b, n=1):
    c = s.count(a)
    if c != n: raise SystemExit(f'p503: expected {n} of {a[:70]!r}, found {c}')
    return s.replace(a, b)
m = open(mega).read()
m = rep(m, """    for (const g of Plan.goals) {
      if (g.done) continue;
      if (booked && Plan.live(g.id)?.state !== 'running') continue;""",
"""    // 5.0.2 (Jimmy 2026-12-21): a Legendary Mega Raid's team stays home until its shiny is caught, running or not
    const lmrHold = (g) => { if (g.type !== 'elite') return false; try { const LZ = E.get('LegendZones'), z = LZ?.get?.(+g.foe); return !!z?.mega && (+LZ.chromaStage(+g.foe) || 0) < 3; } catch { return false; } };
    for (const g of Plan.goals) {
      const hold = lmrHold(g);
      if (g.done && !hold) continue;
      if (booked && !hold && Plan.live(g.id)?.state !== 'running') continue;""")
open(mega, 'w').write(m)
print('lmr hold ok')
