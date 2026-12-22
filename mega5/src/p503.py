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

# 5.0.4 (Jimmy 2026-12-21 7:01 PM PT: "The ko says 4 today but we have like 211 fights"). The card's KOs counted only
# fights Mega scored since 5.0.3 ran, among the Recorder's last 60 per boss (KEEP_PER_FOE). A Legendary Mega Raid capture
# fight: the big KO number = the game's own capture tries (S.elite[foe].mc / cx .tries, +1 per Ball after a KO, never
# reset); wipes and the KO rate = an exact running tally of fights Mega scored itself (f.cap0 set, 5.0.3+), per raid day
# (3 PM PT to 3 PM PT), labelled with the time of the first one - not capped at 60.
m = open(mega).read()
m = rep(m, "const Recorder = (() => {", r"""const KoTally = (() => {
  const KEY = 'mega-kotally';
  // the raid day = the game's day, Paris midnight (3 PM Pacific in winter; a Legendary Mega Raid lasts exactly one)
  const dayOf = (t) => { try { return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris' }).format(new Date(t)); } catch { return new Date(t).toDateString(); } };
  const load = () => { try { return JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch { return {}; } };
  const save = (o) => { try { localStorage.setItem(KEY, JSON.stringify(o)); } catch (__e) { __h('kotally:save', __e); } };
  const fresh = (x) => x && x.day === dayOf(Date.now());
  // one scored fight (outcome 'ko' / 'wipe', scored by 5.0.3+: f.cap0 set); counted once (by time)
  async function add(f) {
    if (!f || f.cap0 == null || !(f.outcome === 'ko' || f.outcome === 'wipe') || dayOf(f.at) !== dayOf(Date.now())) return;
    // first fight of the day (or since the update): start from the Recorder's scored fights first - put() already stored f,
    // so the seed holds it and the f.at <= last check below skips it (UI Reviewer, 5.0.4 rev 2)
    if (!fresh(load()[String(+f.foeId)])) { try { await seed(f.foeId, await Recorder.all(+f.foeId)); } catch (__e) { __h('kotally:seed', __e); } }
    const o = load(), k = String(+f.foeId); let x = o[k]; if (!fresh(x)) x = { day: dayOf(Date.now()), since: f.at, ko: 0, wipe: 0, last: 0 };
    if (f.at <= x.last) return; x[f.outcome]++; x.last = f.at; x.since = Math.min(x.since || f.at, f.at); o[k] = x; save(o);
  }
  // first look this raid day: start from the fights the Recorder still has (5.0.3+ scored ones only)
  async function seed(foe, all) {
    const o = load(), k = String(+foe); if (fresh(o[k])) return o[k];
    const today = dayOf(Date.now()), L = (all || []).filter((f) => f.cap0 != null && (f.outcome === 'ko' || f.outcome === 'wipe') && dayOf(f.at) === today).sort((a, b) => a.at - b.at);
    const x = { day: today, since: L[0]?.at || null, ko: L.filter((f) => f.outcome === 'ko').length, wipe: L.filter((f) => f.outcome === 'wipe').length, last: L.length ? L[L.length - 1].at : 0 };
    o[k] = x; save(o); return x;
  }
  const get = (foe) => { const x = load()[String(+foe)]; return fresh(x) ? x : null; };
  return { add, seed, get, dayOf };
})();
const Recorder = (() => {""")
m = rep(m, "    try { await put(f); } catch (e) { console.warn('[Mega Alakazam] could not store fight', e); }",
        "    try { await put(f); } catch (e) { console.warn('[Mega Alakazam] could not store fight', e); }\n    try { await KoTally.add(f); } catch (__e) { __h('40-record:tally', __e); } // 5.0.4")
# fightCalc: a Mega raid capture zone uses the game's count + the tally
m = rep(m, "    const koRate = kos + wipes ? kos / (kos + wipes) : null;\n    // expected:",
        """    // 5.0.4 rev 2 (UI Reviewer, game v0.6.292): mcap / chroma throw with he(w, !0, { prob: ELITE.CHROMA.CATCH }) - 1% a Ball, not the wild formula
    if (a.zone && (a.zone.mcap || a.zone.chroma) && +(C.ELITE?.CHROMA?.CATCH) > 0) chance = +C.ELITE.CHROMA.CATCH;
    let game = false, since = null;
    if (kind === 'elite' && mega && (a.zone?.mcap || a.zone?.chroma)) { // 5.0.4: the game's own KO count; wipes + rate from Mega's exact tally
      let t = null; try { t = KoTally.get(foe) || await KoTally.seed(foe, fights); } catch (__e) { __h('80-remote:tally', __e); }
      game = true; kos = tries; wipes = t ? t.wipe : 0; since = t?.since || null;
      var tallyKo = t ? t.ko : 0;
    }
    const koRate = game ? (tallyKo + wipes ? tallyKo / (tallyKo + wipes) : null) : kos + wipes ? kos / (kos + wipes) : null;
    // expected:""")
m = rep(m, "    return { k: kind, mega, foe, kos, wipes, rate: koRate,", "    return { k: kind, mega, game, since, tallyKo: game ? tallyKo : null, stage: game ? (a.zone?.mcap ? 'Capture' : 'Shiny Capture') : null, foe, kos, wipes, rate: koRate,")
m = rep(m, "fights: kos + wipes };\n  }\n  function fightNow() {", "fights: game ? tallyKo + wipes : kos + wipes };\n  }\n  function fightNow() {")
# fight card labels
m = rep(m, """<div class="dim">KOs today</div>""", """<div class="dim">${f.game ? 'KOs · Game Count' : 'KOs today'}</div>""")
m = rep(m, """<div class="dim">wipes</div>""", """<div class="dim">${f.game ? (f.since ? `Wipes · Since ${new Date(f.since).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}` : 'Wipes · No Fights Scored Yet') : 'wipes'}</div>""")
m = rep(m, """<div class="dim">KO rate</div>""", """<div class="dim">${f.game ? (f.since ? `KO Rate · ${f.tallyKo} of ${f.tallyKo + f.wipes} Since ${new Date(f.since).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}` : 'KO Rate') : 'KO rate'}</div>""")
m = rep(m, "${row('Catch chance per KO', pct(f.chance))}", "${row(f.stage ? `Catch Chance per Ball · ${f.stage} (Game Rule)` : 'Catch chance per KO', pct(f.chance))}")
m = rep(m, "${f.pity ? row('Tries toward the guarantee', `${f.tries} of ${f.pity}`) : row('Capture tries so far', f.tries)}",
        "${f.pity ? row('Tries toward the guarantee', `${f.tries} of ${f.pity}`) : f.game ? '' : row('Capture tries so far', f.tries)}")
open(mega, 'w').write(m)
print('5.0.4 ko tally ok')
