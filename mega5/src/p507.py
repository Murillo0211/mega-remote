# Mega 5.0.7: the daily Shiny Raid on game v0.6.31 / v0.6.311 (bundle 6a18c941ea), read in its code:
#  - Adventure.startRaid(reg) builds the 4 helpers itself (Raids.lentGroups): Pokemon borrowed from friends ("f:" uids in
#    eventTeams["raid:<reg>"], RAID.LENT 4), then the game's trainers in order until 4. The old helper pick (setPick) now
#    only counts for the Trainer Count Event raid.
#  - RAID.LEGENDS 1: of his own 2, a second legendary is left out without a word (Raids.mine).
#  - RAID.AURA 1: the boss's HP (not its power) is multiplied by Adventure.rankAura of his own 2; the 4 helpers count as 1.
#  - LEGEND_ZONE.RAGE_TEAM: with fewer than 6 brought, each hit fills more of the boss's rage (6 / brought).
# Fix: Mega plays the raid with exactly those helpers, keeps the ones he borrowed, brings at most one legendary, and drops
# raid tuning learned under the old rules. The Trainer Count Event keeps its helper pick.
#   python3 p507.py <mega.user.js>
import sys
mega = sys.argv[1]
def rep(s, a, b, n=1):
    c = s.count(a)
    if c != n: raise SystemExit(f'p507: expected {n} of {a[:80]!r}, found {c}')
    return s.replace(a, b)
m = open(mega).read()

# --- the game's engine (GameSim.raid)
m = rep(m, "  function raidOnce(reg, mine, allies, base) {", """  // 5.0.7: the game adds the helpers itself (his borrowed ones, then its trainers), so the borrowed ones in his raid team stay
  // in the copy; keep = { allies, allyFrom } of a raid that is on: its helpers were set when it started and don't change
  function raidOnce(reg, mine, allies, base, keep = null) {""")
m = rep(m, "x.eventTeams['raid:' + reg] = mine.slice();", "x.eventTeams['raid:' + reg] = [...mine, ...(x.eventTeams['raid:' + reg] || []).filter((u) => String(u).startsWith('f:') && !mine.includes(u))];")
m = rep(m, "      ok = A.startRaid(reg) !== false && !!ad.event?.raid;\n      if (!ok) return;\n", "      ok = A.startRaid(reg) !== false && !!ad.event?.raid;\n      if (!ok) return;\n      if (keep) { Object.assign(G.S.raids, structuredClone(keep)); G.healTeam(); }\n")
m = rep(m, "  async function raid(reg, mine, allies, n = 40) {\n    const base = snapshot();", "  async function raid(reg, mine, allies, n = 40, keep = null) {\n    const base = snapshot();")
m = rep(m, "      const r = raidOnce(reg, mine, allies, base);", "      const r = raidOnce(reg, mine, allies, base, keep);")

# --- Mega's own quick model: only narrows the list down, the engine decides
m = rep(m, "    try { aura = (LZ.AURA || 0) && !zone?.wild ? G().Adventure.rankAura(team) || 1 : 1; } catch (__e) { __h('35-sim:159', __e); } // no aura for roamers\n",
"""    let hpAura = null; // 5.0.7: in a Shiny Raid only the boss's HP, from his own Pokemon (a helper counts as 1)
    try { if (zone?.raid) hpAura = c.RAID?.AURA ? G().Adventure.rankAura(team.map((x) => (x.bot ? null : x)), c.RAID.AURA) || 1 : 1; else aura = (LZ.AURA || 0) && !zone?.wild ? G().Adventure.rankAura(team) || 1 : 1; } catch (__e) { __h('35-sim:159', __e); } // no aura for roamers
""")
m = rep(m, "hpMult: slots * (zone?.hp ?? 1) * aura * hk });", "hpMult: slots * (zone?.hp ?? 1) * (hpAura ?? aura) * hk });")
m = rep(m, "    const alive = () => A.filter((a) => a.cur > 0);\n    // the game's miss rule", "    const alive = () => A.filter((a) => a.cur > 0);\n    const rageStep = LZ.RAGE_TEAM && A.length ? (C().TEAM_SIZE || 6) / Math.min(C().TEAM_SIZE || 6, A.length) : 1; // 5.0.7: a smaller team fills the rage faster (game v0.6.31)\n    // the game's miss rule")
m = rep(m, "            B.rage = Math.min(RAGE, B.rage + 1);", "            B.rage = Math.min(RAGE, B.rage + rageStep);")
m = rep(m, "              if (B.rage >= RAGE) { B.rage = 0; for", "              if (B.rage >= RAGE - 1e-9) { B.rage = 0; for")
# tuning learned under the old rules: raid tuning is dropped once; raid fights, and fights with fewer than 6, only count from now on
m = rep(m, "  let obs = (() => { try { return JSON.parse(localStorage.getItem(OBS) || 'null'); } catch { return null; } })() || {};\n", """  const R631 = 'mega-calib-raid631';
  const since631 = () => { let at = 0; try { at = +localStorage.getItem(R631) || 0; } catch { at = 0; } if (at || !E.get('CONFIG')?.RAID?.AURA) return at;
    at = Date.now(); try { localStorage.setItem(R631, String(at)); if (cal.raid) { delete cal.raid; localStorage.setItem(KEY, JSON.stringify(cal)); } } catch (__e) { __h('46-calib:raid631', __e); } return at; };
  let obs = (() => { try { return JSON.parse(localStorage.getItem(OBS) || 'null'); } catch { return null; } })() || {};
""")
m = rep(m, "  const get = (ctx) => { const c = cal[ctx];", "  const get = (ctx) => { if (ctx === 'raid') since631(); const c = cal[ctx];")
m = rep(m, "      const fs = await fights(), groups = {};\n", "      const cut = since631(), fs = (await fights()).filter((f) => f.at >= cut || !(f.raid || f.team.length < 6)), groups = {};\n")

# --- the pick
m = rep(m, "  async function raidPick(reg, boss, C, opts = {}) {\n", """  // 5.0.7: the 4 helpers the game will use (Raids.lentGroups), or the ones already in a raid that is on. null = an older game
  const lentUp = (key) => (S().eventTeams?.[key] || []).filter((u) => String(u).startsWith('f:'));
  function raidHelpers(reg, running) {
    const r = RD(); if (typeof r.lentGroups !== 'function') return null;
    if (running) { const R = S().raids || {}, by = new Map((R.allies || []).map((x) => [x.uid, x])); return (R.allyFrom || []).map((g) => ({ key: g.key, name: g.name, friend: String(g.key).startsWith('f-'), mons: (g.mons || []).map((u) => by.get(u)).filter(Boolean) })).filter((g) => g.mons.length); }
    try { return (r.lentGroups(reg) || []).filter((g) => g.mons?.length); } catch (__e) { __h('70-plan-13-raid:lent', __e); return []; }
  }
  const helperSig = (L) => (L || []).flatMap((g) => g.mons.map((x) => `${x.id}.${x.level}.${x.rank || 0}.${x.shiny ? 1 : 0}`)).join();
  async function raidPick(reg, boss, C, opts = {}) {
""")
m = rep(m, "    const allyN = +C.ALLIES || 2;\n    const byPower", """    const running = !opts.fete && !!S().adv?.event?.raid && S().adv.event.reg === reg, fixed = opts.fete ? null : raidHelpers(reg, running);
    if (fixed) bots.splice(0, bots.length, ...fixed);
    const keep = fixed && running ? { allies: S().raids.allies, allyFrom: S().raids.allyFrom } : null;
    const allyN = fixed ? fixed.length : +C.ALLIES || 2;
    // one legendary of his own at most (RAID.LEGENDS): the game leaves the second one out
    const legMax = opts.fete || C.LEGENDS == null ? 2 : +C.LEGENDS, isLeg = (m) => { try { return !!E.get('Game').isLegend(m.id); } catch { return false; } }, legal = (p) => p.filter(isLeg).length <= legMax;
    const byPower""")
m = rep(m, "    const anchor = [...cands].sort((a, b) => bstOf(b) - bstOf(a) || b.level - a.level)[0];\n", """    const strong = [...cands].sort((a, b) => bstOf(b) - bstOf(a) || b.level - a.level), anchor = strong[0], anchor2 = legal([anchor, anchor]) ? null : strong.find((m) => !isLeg(m)) || null;
""")
m = rep(m, "if (c === anchor) continue; solo.push({ c, ...ev([anchor, c, ...allyTeam], 150) });", "if (c === anchor) continue; const w = legal([anchor, c]) ? anchor : anchor2; if (!w) continue; solo.push({ c, ...ev([w, c, ...allyTeam], 150) });")
m = rep(m, "    const top = [anchor, ...solo.slice(0, 10).map((x) => x.c)], pairs = [];", "    const top = [...new Set([anchor, ...(anchor2 ? [anchor2] : []), ...solo.slice(0, 10).map((x) => x.c)])], pairs = [];")
m = rep(m, "for (let j = i + 1; j < top.length; j++) { pairs.push(", "for (let j = i + 1; j < top.length; j++) { if (!legal([top[i], top[j]])) continue; pairs.push(")
m = rep(m, "    let best = pairs[0];\n    // 3.", "    let best = pairs[0] || { p: [anchor], ko: 0 };\n    // 3.")
m = rep(m, "[best.p, ...pairs.slice(0, 6).map((x) => x.p)]", "[best.p, ...pairs.slice(0, fixed ? 12 : 6).map((x) => x.p)]")
m = rep(m, "=== i).slice(0, 6);\n        let top = null;", "=== i).slice(0, fixed ? 12 : 6);\n        let top = null;")
m = rep(m, "set.map((x) => x.b.key), 30); tested++;", "set.map((x) => x.b.key), 30, keep); tested++;")
m = rep(m, "top.set.map((x) => x.b.key), 100);", "top.set.map((x) => x.b.key), 100, keep);")
m = rep(m, "ko: best.ko, tested, engine,\n      offered: {", "ko: best.ko, tested, engine, sig: fixed ? helperSig(fixed) : null,\n      offered: fixed ? null : {")
# --- re-pick and start: his borrowed Pokemon stay in the raid team
m = rep(m, "s0.eventTeams[r.teamKey(reg)] = pick.mine;\n      pick.allies.slice(0", "s0.eventTeams[r.teamKey(reg)] = [...pick.mine, ...lentUp(r.teamKey(reg))];\n      if (typeof r.lentGroups !== 'function') pick.allies.slice(0")
m = rep(m, "        const inTeam = team.filter((u) => E.read(", "        const inTeam = team.filter((u) => !String(u).startsWith('f:') && E.read(")
m = rep(m, "      if (!g.pick || g.pick.day !== day || g.pick.reg !== reg || gone) {", "      const helpSig = () => { const L = raidHelpers(reg, false); return L ? helperSig(L) : null; };\n      if (!g.pick || g.pick.day !== day || g.pick.reg !== reg || gone || (g.pick.sig ?? null) !== helpSig()) { // 5.0.7: other helpers (he borrowed one, or the board changed): the best 2 are looked up again")
m = rep(m, "s0.eventTeams[r.teamKey(reg)] = mine.map((m) => m.uid);", "s0.eventTeams[r.teamKey(reg)] = [...mine.map((m) => m.uid), ...lentUp(r.teamKey(reg))];")
m = rep(m, "      const bots = g.pick.allies.slice(0, allyN).map((key)", "      const own = typeof r.lentGroups === 'function', bots = g.pick.allies.slice(0, own ? 6 : allyN).map((key)")
m = rep(m, "      bots.forEach((x, i) => { try { r.setPick(reg, i, x.b.key); }", "      if (!own) bots.forEach((x, i) => { try { r.setPick(reg, i, x.b.key); }")
m = rep(m, "      { const read = S().eventTeams?.[r.teamKey(reg)] || [];\n", "      { const read = own ? r.mine(reg).slice() : S().eventTeams?.[r.teamKey(reg)] || []; // what the game will really bring of his own\n")
m = rep(m, "        if (!why && g.pick.allies.length && picks.length", "        if (!why && !own && g.pick.allies.length && picks.length")
m = rep(m, "bots.slice(0, allyN).map((x) => x.b.name).join(' & ')}`); return `started vs", "(own ? (S().raids?.allyFrom || []).map((x) => x.name) : bots.slice(0, allyN).map((x) => x.b.name)).join(' & ')}`); return `started vs")
m = rep(m, "Picks your best 2 + the best 2 helpers (friends or the game's trainers) and retries until it wins.", "Picks your best 2 (one legendary at most) for the 4 helpers the game adds: Pokémon you borrowed, then its trainers. Retries until it wins.")
open(mega, 'w').write(m); print('p507 raid ok')
