#!/usr/bin/env python3
# 5.1.13 "ugfloor" (Jimmy, Dec 25 3:42 PM PT: "why are your expected floors different from what the underground card says"): slot.res.floors and
# Underground.progress(slot).floor are the game's own floor numbers (floors under the start count as passed), so the start floor is never added.
import sys
mega = sys.argv[1]; m = open(mega).read()
def rep(a, b, n=1):
    global m
    assert m.count(a) == n, (m.count(a), a[:120]); m = m.replace(a, b)
rep("from = +s.from || 1, reach = s.res?.floors != null ? from - 1 + +s.res.floors : null", "reach = s.res?.floors != null ? +s.res.floors : null", 2)
# recall text: only the floors it really cleared (from the start floor on)
rep("floors: b ? +(b.res?.floors) || null : null, gone: !b && !m }", "floors: b ? +(b.res?.floors) || null : null, cleared: b && floor != null ? Math.max(0, floor - (+b.from || 1) + 1) : null, gone: !b && !m }")
rep("you keep the loot and XP of the ${x.floor} floors it cleared and give up", "you keep the loot and XP of the ${x.cleared ?? x.floor} floors it cleared and give up")
rep('data-floor="${x.floor ?? \'\'}"', 'data-floor="${x.floor ?? \'\'}" data-cleared="${x.cleared ?? \'\'}"')
rep("you keep the loot and XP of the ${f} floors it cleared, and give up", "you keep the loot and XP of the ${t.dataset.cleared || f} floors it cleared, and give up")
# the Queue's line is about one team: say which one, first
rep("g.lastSend = { at: Date.now(), from: pl.from,", "g.lastSend = { at: Date.now(), bay: bay + 1, from: pl.from,")
rep("      return `Expected floor ${p.floors} (bad run ${p.low ?? p.floors})${p.risky", "      return `${p === g.lastSend ? `Last team sent${p.bay ? ` (Bay ${p.bay})` : ''}` : 'Next team'}: expected floor ${p.floors} (bad run ${p.low ?? p.floors})${p.risky")
rep("${p === g.lastSend ? ' · the team sent last' : ' · preview'}`;", "`;")
open(mega, 'w').write(m)
