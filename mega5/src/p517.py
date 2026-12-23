# Mega 5.1.2 piece "keep": trades never recommend giving a tier-list Pokemon unless it is spare (Jimmy, Dec 22 11:41 PM PT).
#   python3 p517.py <mega.user.js>
import sys, os
f = sys.argv[1]; H = os.path.dirname(os.path.abspath(__file__)) + '/'; m = open(f).read()
def rep(a, b, n=1):
    global m
    c = m.count(a)
    if c != n: raise SystemExit(f'p517: expected {n}, found {c}: {a[:90]}')
    m = m.replace(a, b)
rep("const GuideTrades = (() => {", open(H + 'keep5.js').read() + "const GuideTrades = (() => {")
# the exact name's own entries, not its relatives' (a Mega's entry only for the Mega)
rep("  // 4.0.0-beta.64 (Jimmy 2026-12-16: \"all these new tier lists", """  function own(id) {
    map = map || build(); const name = Engine.get('Game.DEX')?.[id]?.name || '', mg = (n) => /^(Mega|Primal)\\s/i.test(n), full = (n) => String(n).toLowerCase().replace(/[^a-z0-9]/g, '');
    const x = (map.get(norm(name)) || []).find((h) => mg(h.name) === mg(name) && (!mg(name) || full(h.name) === full(name))); return !x ? null : /^(Rare|Uncommon)\\b/.test(x.label) ? 'the Rare & Uncommon tier list' : /^Best /.test(x.label) ? 'the Best Megas list' : x.label;
  }
  // 4.0.0-beta.64 (Jimmy 2026-12-16: "all these new tier lists""")
rep("  return { of, lists, detail, RAID,", "  return { of, own, lists, detail, RAID,")
# Guide Trades
rep("      if (Trade5Act.lookalike(m)) continue; // the game's list could not tell them apart", "      if (TradeKeep.held(m)) continue; // 5.1.2: on a tier list, now or once evolved, and not spare\n      if (Trade5Act.lookalike(m)) continue; // the game's list could not tell them apart")
rep("spare: dup ? copies - Math.max(1, res) : 0,", "spare: dup ? Math.min(copies - Math.max(1, res), TradeKeep.spare(m)) : 0,")
# Offers Now: a held one is never the one to give
rep("    const pay = cands.map((m) => ({ m,", "    const free = cands.filter((m) => !TradeKeep.held(m)), pay = free.map((m) => ({ m,")
rep("    return { o, got, sh, t, pay, use,", "    return { o, got, sh, t, pay, kept: cands.length > free.length, use,")
rep("lock = !u ? chip('None to Give', 'mute')", "lock = !u ? chip(x.kept ? 'Kept · On a Tier List' : 'None to Give', 'mute')")
# Create Offer: last in the list with its label, never picked by Mega; he can still pick it
rep("n: owned(m.id, m.shiny).length, team: (S().team || []).includes(m.uid) }))", "n: owned(m.id, m.shiny).length, team: (S().team || []).includes(m.uid), keep: TradeKeep.held(m) }))")
rep(".sort((a, b) => (a.n <= 1) - (b.n <= 1) || a.team - b.team || b.n - a.n", ".sort((a, b) => !!a.keep - !!b.keep || (a.n <= 1) - (b.n <= 1) || a.team - b.team || b.n - a.n")
rep("gives.find((x) => x.n > 1 && !x.team) || null;", "gives.find((x) => x.n > 1 && !x.team && !x.keep) || null;")
rep("${x.n <= 1 ? 'Last Copy' : x.team ? 'On Team' : `Spare ×${x.n - 1}`}</option>", "${x.keep ? `Tier List${x.n <= 1 ? ' · Last Copy' : ''}` : x.n <= 1 ? 'Last Copy' : x.team ? 'On Team' : `Spare ×${Math.min(x.n - 1, TradeKeep.spare(x.m) || x.n - 1)}`}</option>")
rep(" for ${words(nm(want))}${sh ? ' ✨' : ''}? Fee ${money(f)}.`;", " for ${words(nm(want))}${sh ? ' ✨' : ''}? Fee ${money(f)}.${g.keep ? ` Not a spare: ${TradeKeep.say(g.m)}.` : ''}`;")
rep("data-sh=\"${sh ? 1 : 0}\" data-fee=\"${f}\"", "data-sh=\"${sh ? 1 : 0}\"${g.keep ? ' data-hold=\"1\"' : ''} data-fee=\"${f}\"")
# at the tap: something may have changed since the card was drawn. hold = he picked it by hand, with its label
rep("  function wrong({ uid, cp, gt, want }) {", "  function wrong({ uid, cp, gt, want, first, hold }) {")
rep("    const l = lookalike(m); if (l) return", "    if (first && !hold) { TradeKeep.clear(); const w = TradeKeep.say(m); if (w) return `your ${nm(m.id)} is not a spare: ${w}`; }\n    const l = lookalike(m); if (l) return")
rep("    const bad = wrong({ uid, cp, gt, want: o.give_id });", "    const bad = wrong({ uid, cp, gt, want: o.give_id, first: 1 });")
rep("    const bad = wrong({ uid, cp, gt, want }); if (bad) return `not posted", "    const bad = wrong({ uid, cp, gt, want, first: 1, hold }); if (bad) return `not posted")
i = m.index("  async function post({"); j = m.index("}", i); m = m[:j].rstrip() + ", hold }" + m[j + 1:]
# the tags Mega puts on the game's own list
rep("        if (!why[m.uid] && list.length >= 2) spares.add(m.uid);", "        if (!why[m.uid] && TradeKeep.held(m)) why[m.uid] = 'on a tier list, and you have no spare'; if (!why[m.uid] && list.length >= 2) spares.add(m.uid);")
rep("GuideTrades.clear(); SheetBreed.clear(); Log.add(`Trades: ${r}`);", "GuideTrades.clear(); SheetBreed.clear(); TradeKeep.clear(); Log.add(`Trades: ${r}`);")
rep("SheetBreed, GuideTrades,", "SheetBreed, TradeKeep, GuideTrades,")
open(f, 'w').write(m); print('p517 keep ok')
