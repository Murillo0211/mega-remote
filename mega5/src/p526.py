#!/usr/bin/env python3
# 5.1.10 "opens": Elite Prep's Add to Queue also for a zone that is only closed for the time of day (Jimmy, Dec 25: "How do I
# add the meloetta fight to my queue so it automatically starts"). The task waits for the opening and says when it is. Its
# team is not sent to the Underground meanwhile (Day Care never boards an Elite Prep Pokémon). Zones with a moon and the
# weekly Mega raids stay as they were.
import sys
mega = sys.argv[1]; m = open(mega).read()
def rep(s, a, b, n=1):
    assert s.count(a) == n, (s.count(a), a[:120]); return s.replace(a, b)
m = rep(m, "const ElitePrep = (() => {\n", """// a zone that opens every day at the same hour (LegendZones: when = day or night), and its next opening from the game's own clock
const DayZone = {
  of: (foe) => { try { const z = Engine.get('LegendZones').get(+foe); return z && z.when && !z.moon && !z.mega ? z : null; } catch { return null; } },
  next: (z) => { try { const D = Engine.get('DAYTIME'), want = z.when === 'night', t0 = Math.ceil(Date.now() / 300_000) * 300_000; for (let i = 0; i <= 288; i++) { const t = t0 + i * 300_000; if ((D.indexAt(new Date(t)) === 2) === want) return t; } } catch { /* the words below */ } return null; },
  txt: (z) => { const t = DayZone.next(z); return t ? new Date(t).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) : z.when === 'night' ? 'at Night' : 'in the Daytime'; },
  // an Elite Prep team that waits for such a zone (or fights there): stays out of the Underground
  holds: (g) => g.type === 'elite' && !g.done && !g.paused && !!g.fixed?.length && !!DayZone.of(g.foe),
};
const ElitePrep = (() => {
""")
m = rep(m, "    return { open: false, why: 'its zone is closed right now' };\n  }\n", "    const dz = DayZone.of(boss);\n    return dz ? { open: false, later: true, why: DayZone.txt(dz) } : { open: false, why: 'its zone is closed right now' };\n  }\n")
m = rep(m, "const op = fightOpen(b.boss); if (!op.open) return `Not added", "const op = fightOpen(b.boss); if (!op.open && !op.later) return `Not added")
m = rep(m, "    const uids = r.map((y) => y.m.uid), ids = r.map((y) => +y.m.id), nmT", "    if (op.later && !safe(() => E.get('LegendZones').eliteShown(DayZone.of(b.boss)), false)) return 'Not added · catch it first';\n    const uids = r.map((y) => y.m.uid), ids = r.map((y) => +y.m.id), nmT")
m = rep(m, "if ((q.upTo || 5) < 6) q.upTo = 6; safe(() => Plan.save()); return `Elite ${S.boss}: its Queue task now fights with exactly ${nmT}`; }", "if ((q.upTo || 5) < 6) q.upTo = 6; safe(() => Plan.save()); if (op.later) safe(() => Plan.toTop(q.id)); return `Elite ${S.boss}: its Queue task now fights with exactly ${nmT}${op.later ? ` · starts by itself at ${op.why}` : ''}`; }")
m = rep(m, "    return Plan.add('elite', { foe: +b.boss, upTo: 6, fixed: uids, fixedIds: ids, fixedName: nmT }) ? `Elite ${S.boss} added to your Queue with exactly ${nmT}` :", "    const got = Plan.add('elite', { foe: +b.boss, upTo: 6, fixed: uids, fixedIds: ids, fixedName: nmT });\n    // first in line, so it takes the screen the moment its zone opens; the tasks below run until then\n    if (got && op.later) { const g = taskFor(b); if (g) safe(() => Plan.toTop(g.id)); }\n    return got ? `Elite ${S.boss} added to your Queue with exactly ${nmT}${op.later ? ` · starts by itself at ${op.why}` : ''}` :")
m = rep(m, "C('This Exact Team', 'mute'));\n        else if (op.open) {", "C('This Exact Team', 'mute') + (op.later ? C(`Opens ${esc(op.why)}`, 'mute') : ''));\n        else if (op.open || op.later) {")
m = rep(m, "C(`Elite ${esc(S.boss)} · Up to Tier 5 + Shiny Raid`, 'acc')); }", "C(`Elite ${esc(S.boss)} · Up to Tier 5 + Shiny Raid`, 'acc') + (op.later ? C(`Opens ${esc(op.why)}`, 'mute') : '')); }")
m = rep(m, "'asking the game which Mega this week\\'s raid has…') : 'its zone is closed right now' };", "'asking the game which Mega this week\\'s raid has…') : DayZone.of(g.foe) ? `starts by itself when its zone opens at ${DayZone.txt(z)}` : 'its zone is closed right now' };")
m = rep(m, "      const hold = lmrHold(g);\n", "      const hold = lmrHold(g) || DayZone.holds(g);\n")
open(mega, 'w').write(m); print('p526 opens ok')
