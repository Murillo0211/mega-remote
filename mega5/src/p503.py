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

# 5.0.3 (Jimmy 2026-12-21 4:12 PM PT, Mega Latias raid: "the KO rate isn't being recorded"). Game Reader (live, 5.0.1):
# 43 Mega Latias fights in 24 h, all filed "left"; across one fight stats.battles +1, stats.wins +1, elite[73801].mc.tries
# +1, legTries[73801] never set. The game counts a capture fight's win after the Ball, later than the Recorder's 1.2 s
# check. Game v0.6.292: Vn() adds elite[foe].mc/cx .tries on every capture attempt, which only follows a KO.
m = open(mega).read()
m = rep(m, "    cur.tries0 = +(S0.legTries?.[cur.foeId] ?? 0);\n",
        "    cur.tries0 = +(S0.legTries?.[cur.foeId] ?? 0);\n    try { const el = S0.elite?.[cur.foeId] || {}; cur.cap0 = (+el.mc?.tries || 0) + (+el.cx?.tries || 0); } catch (__e) { __h('40-record:cap0', __e); } // 5.0.3: Mega raid capture tries\n")
m = rep(m, "    if (tried) return 'ko';\n",
        "    if (tried) return 'ko';\n    // 5.0.3: a Legendary Mega Raid capture fight - the game throws a Ball (elite[foe].mc / cx .tries + 1) only after a KO\n    if (f.cap0 != null) { const el = S.elite?.[f.foeId] || {}; if ((+el.mc?.tries || 0) + (+el.cx?.tries || 0) > f.cap0) return 'ko'; }\n")
m = rep(m, "    await new Promise((r) => setTimeout(r, 1200)); // let the game update its counters\n    f.outcome = classify(f, E.get('Game.S') || {});\n",
        "    await new Promise((r) => setTimeout(r, 1200)); // let the game update its counters\n    f.outcome = classify(f, E.get('Game.S') || {});\n    // 5.0.3: a capture fight's counters move after the Ball animation - keep looking for up to 10 s more\n    for (let i = 0; i < 20 && f.outcome === 'left'; i++) { await new Promise((r) => setTimeout(r, 500)); f.outcome = classify(f, E.get('Game.S') || {}); }\n    if (f.outcome === 'left' && reason === 'wipe') f.outcome = 'wipe'; // every Pokémon of the team was seen at 0 HP\n")
# the fight card: a Mega raid capture zone has elite: 1 / mcap but no tier field (was labelled LEGENDARY), and its tries
# live in elite[foe].mc (cx for the shiny capture), not legTries
m = rep(m, "kind = a.zone.wb ? 'wboss' : a.zone.tier ? 'elite' : 'legend'; }",
        "kind = a.zone.wb ? 'wboss' : (a.zone.tier || a.zone.elite || a.zone.mcap || a.zone.chroma) ? 'elite' : 'legend'; }")
m = rep(m, "    else tries = +(S.legTries?.[foe] ?? 0);\n",
        "    else { const el = S.elite?.[foe] || {}; tries = a.zone?.chroma && el.cx ? +el.cx.tries || 0 : a.zone?.mcap && el.mc ? +el.mc.tries || 0 : +(S.legTries?.[foe] ?? 0); }\n    let mega = false; try { mega = !!E.get('LegendZones')?.get?.(foe)?.mega; } catch (__e) { __h('80-remote:mega', __e); }\n")
m = rep(m, "    return { k: kind, foe, kos, wipes, rate: koRate,", "    return { k: kind, mega, foe, kos, wipes, rate: koRate,")
m = rep(m, "const label = { raid: 'SHINY RAID BOSS', legend: 'LEGENDARY', elite: 'ELITE LEGENDARY', wboss: 'WORLD BOSS' }[f.k] || 'BOSS';",
        "const label = f.mega ? 'LEGENDARY MEGA RAID' : { raid: 'SHINY RAID BOSS', legend: 'LEGENDARY', elite: 'ELITE LEGENDARY', wboss: 'WORLD BOSS' }[f.k] || 'BOSS';")

# queued nits: last "Rank 5" labels (Now's Mega raid card member line, raid helpers row, Rank Up log)
m = rep(m, "text: 'Rank 5 · Lv 100 · Taste: not set' }", "text: 'Rank V · Lv 100 · Taste: Not Set' }")
m = rep(m, "${m[2] ? ` Rank ${m[2]}` : ''}", "${m[2] ? ` Rank ${['0', 'I', 'II', 'III', 'IV', 'V'][m[2]] || m[2]}` : ''}")
m = rep(m, 'first for its Mega stone at Rank 5', 'first for its Mega stone at Rank V')
# queued (Helper Reviewer): hold the Mega raid team if the game data can't be read (safer side)
m = rep(m, "return !!z?.mega && (+LZ.chromaStage(+g.foe) || 0) < 3; } catch { return false; } };",
        "if (!LZ?.get) return true; return !!z?.mega && (+LZ.chromaStage(+g.foe) || 0) < 3; } catch { return true; } };")
open(mega, 'w').write(m)
print('5.0.3 fixes ok')
