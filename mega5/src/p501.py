# Mega 5.0 piece "bundle": the queued 4.0.19 bundle on top of the approved look (p500.py).
#   python3 p501.py <m5.user.js> <helper index.html>   (edits both in place)
# 1. Shiny Raid redraw: the game's lane "won" means the region is unlocked (open + League done), not beaten today.
#    Use the game's own per-region "done today" check, Raids.done(key) (read from game v0.6.292, Dec 21).
# 2. Pokédex "where to find": same field, same fix (the raid hint never showed on a save with every region open).
# 3. Phone: Build This Team / In Elite Prep buttons never inherit capital letters from a heading.
# 4. Helper: switching Sim sections (sim-mode) is not an action, so no "Sending..." toast.
import sys
mega, hel = sys.argv[1:3]
def rep(s, a, b, n=1):
    c = s.count(a)
    if c != n: raise SystemExit(f'p501: expected {n} of {a[:70]!r}, found {c}')
    return s.replace(a, b)
m = open(mega).read()
m = rep(m, "others = lane.filter((x) => x.key !== reg && !x.won && x.boss);",
        "others = lane.filter((x) => x.key !== reg && x.boss && !(() => { try { return r.done(x.key); } catch { return false; } })()); // 5.0: lane \"won\" = region unlocked; done(key) = beaten today (game code)")
m = rep(m, "const hit = lane.find((x) => +x.boss === id && !x.won);",
        "const hit = lane.find((x) => +x.boss === id && !(() => { try { return RD().done(x.key); } catch { return false; } })());")
m = rep(m, "    .th-b .foot.on-plan [data-tab=\"plan\"]{display:none}\n  `;\n", "    .th-b .foot.on-plan [data-tab=\"plan\"]{display:none}\n    .n5h .btn,h3 .btn,.n5h button,h3 .n5c,.n5h .n5c{text-transform:none}\n  `;\n")
# UI Reviewer nit (5.0 rev 2): ranks shown as Roman numerals in the Trainee Override texts and the Elite Prep level line
m = rep(m, "until Rank 5", "until Rank V", 4)
m = rep(m, "→ Rank 5 · Lv 100", "→ Rank V · Lv 100")
m = rep(m, "reached Rank ${m.rank} Lv ${m.level} - its lock is done", "reached Rank ${['0', 'I', 'II', 'III', 'IV', 'V'][m.rank] || m.rank} Lv ${m.level} - its lock is done")
m = rep(m, "(Rank 5)']", "(Rank V)']", 3)
m = rep(m, "your shiny ${D[+id]?.name} to Rank 5`", "your shiny ${D[+id]?.name} to Rank V`")
m = rep(m, "to Rank 5 (a shiny one", "to Rank V (a shiny one")
m = rep(m, "ranked up ${nm(m.id)} to Rank ${r.rank} with", "ranked up ${nm(m.id)} to Rank ${['0', 'I', 'II', 'III', 'IV', 'V'][r.rank] || r.rank} with")
open(mega, 'w').write(m)
h = open(hel).read()
h = rep(h, "data.act === 'subtab' || data.act === 'grp' || ['dexinfo',", "data.act === 'subtab' || data.act === 'grp' || ['sim-mode', 'dexinfo',")
h = rep(h, "  html.th-b body .snav button.on{background:transparent;color:#eef1f6;border-bottom-color:#58c4f0}\n</style>",
        "  html.th-b body .snav button.on{background:transparent;color:#eef1f6;border-bottom-color:#58c4f0}\n  body.gm .bnav{display:none!important} /* 5.0.1: Game Mode uses the whole screen; the bottom bar covered the game's own menu */\n  .n5h .btn,h3 .btn,.n5h button,h3 .n5c,.n5h .n5c{text-transform:none}\n</style>")
open(hel, 'w').write(h)
print('bundle ok')
