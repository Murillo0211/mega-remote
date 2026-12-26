#!/usr/bin/env python3
# 5.1.14 "raidko" (Game Reader, Dec 25: a Shiny Raid fight that caught shiny Hitmonchan was logged as a Prediction miss). The recorder counted raid KOs
# with Raids.pity, which the game sets back to 0 on a catch and stops at PITY - 1. Raids.tried(region, date) goes up by one on every KO, catch included.
import sys
mega = sys.argv[1]; m = open(mega).read()
def rep(a, b, n=1):
    global m
    assert m.count(a) == n, (m.count(a), a[:120]); m = m.replace(a, b)
rep("+Engine.get('Fete15').tries(ev.reg) || 0 : +Engine.get('Raids').pity(ev.reg) || 0; } catch { return 0; } },\n  gauge",
    "+Engine.get('Fete15').tries(ev.reg) || 0 : +Engine.get('Raids').tried(ev.reg, ev.date || undefined) || 0; } catch { return 0; } },\n  gauge")
# misses flagged before this fix: the fight that made the catch is a win, not a miss (kept in the list, marked)
rep("  return { list, flag, fight, view, setStatus };\n", """  // the catch itself says it: the raid's own shiny (or what it evolved into), caught as that fight ended (its caughtAt), means the fight was won
  async function recheck() {
    const L = list().filter((x) => x.type === 'raid' && x.fightId && x.status === 'to investigate'); if (!L.length) return 0;
    const fights = await Recorder.all(), mons = Engine.get('Game.S')?.mons || []; let n = 0;
    for (const x of L) {
      const f = fights.find((y) => y.id === x.fightId); if (!f?.raid || !(+f.ms > 0)) continue;
      const G = Engine.get('Game'), FO = Engine.get('FORMS'), base = (id) => { try { return +(FO.baseOf(+id) ?? id); } catch { return +id; } };
      const kin = new Set([+f.foeId, base(f.foeId)]); try { for (const k of G.familyOf(base(f.foeId)) || []) kin.add(+k); } catch (__e) { __h('misses:kin', __e); }
      const got = mons.find((y) => y.shiny && (kin.has(+y.id) || kin.has(base(y.id))) && +y.caughtAt >= f.at && +y.caughtAt <= f.at + f.ms + 5000); if (!got) continue;
      if (setStatus(x.at, 'Not a Miss', `This fight won and caught shiny ${nm(got.id)}`)) n++;
    }
    if (n) Log.add(`Prediction misses: ${n} Shiny Raid ${n === 1 ? 'entry was' : 'entries were'} the winning catch, not a loss`);
    return n;
  }
  setTimeout(() => { recheck().catch((e) => __h('misses:recheck', e)); }, 45_000);
  return { list, flag, fight, view, setStatus, recheck };
""")
open(mega, 'w').write(m)
