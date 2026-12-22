# Mega 5.0.5 bundle (coordinator, Dec 22 1:26 PM PT; game v0.6.30, bundle app.fc0cd17bac):
#  1. Friend Gifts (Jimmy: "Can we somehow add a button in mega to send gifts to all friends"; card 1:27 PM PT: "Button plus
#     automatic"). Game: FriendGifts.send() -> Cloud.friends.gift(null) sends to every friend who can get one
#     (canSend: accepted, not sent today (gday), no unopened gift from us (gout)); sentToday() = S.fgDay is today's Paris
#     date; waiting() = friends whose gift to us is unopened (gin); openAll() -> Cloud.friends.openGifts(), adds the items,
#     then shows its "gift-dlg" window and waits for its button. A gift spends nothing. Day = Paris midnight (3 PM PT).
#     Auto (on by default, switch on the tile): once a minute, sends and opens; waits while an Elite / League fight is on,
#     a trade window or a game window is open, or Game Mode is on.
#  2. Borrowed friend Pokémon (uid "f:<friend>:<u>", game FriendLend.mon / Game.getMon) say "Borrowed from <name>"
#     wherever Mega draws a Pokémon line (MT). Lent Pokémon (eventTeams.lend) stay Jimmy's and fully usable; Mega never
#     reads eventTeams as busy (checked), so nothing changes there.
#  3. Shiny Raid sims: a friend's helpers carry the game's statMult (FriendGifts.bonus: x1.03 / 1.06 / 1.10 / 1.15 by
#     friendship level) - Mega already passes x.statMult; now the helper ranking counts it too.
#  4. World Boss card: the game throws with { prob: WORLDBOSS.CATCH } = 1% a Ball (no berries); drop "with Golden Razz".
#     And the card knows the World Boss capture at all (LegendZones.get(id).wb; adv.zone has no wb field).
#  5. Shiny raid zones that aren't Mega raids: capture tries are LegendZones.cxOf(zone.id, foe) (cxf per form) - the
#     Recorder and the fight card read that, and the card's KOs use the game's own count for every shiny raid zone.
import sys
mega = sys.argv[1]
def rep(s, a, b, n=1):
    c = s.count(a)
    if c != n: raise SystemExit(f'p505: expected {n} of {a[:70]!r}, found {c}')
    return s.replace(a, b)
m = open(mega).read()

# ---- 5. capture tries, the game's own way ----
m = rep(m, "const KoTally = (() => {",
"""// 5.0.5: a zone's capture tries, read the game's way (v0.6.30): Mega raid capture = S.elite[zone].mc, shiny raid =
// LegendZones.cxOf(zone, foe) (cx, or cxf[form] for a zone with forms)
const CapTries = (S, zid, foe) => {
  const z = zid ?? foe, el = S?.elite?.[z] || S?.elite?.[foe] || {};
  let cx = null; try { cx = Engine.get('LegendZones')?.cxOf?.(z, foe) ?? null; } catch (__e) { __h('captries', __e); }
  return { mc: +el.mc?.tries || 0, cx: +(cx ?? el.cx)?.tries || 0 };
};
const KoTally = (() => {""")
m = rep(m, "try { const el = S0.elite?.[cur.foeId] || {}; cur.cap0 = (+el.mc?.tries || 0) + (+el.cx?.tries || 0); }",
           "try { const t = CapTries(S0, cur.zone, cur.foeId); cur.cap0 = t.mc + t.cx; }")
m = rep(m, "if (f.cap0 != null) { const el = S.elite?.[f.foeId] || {}; if ((+el.mc?.tries || 0) + (+el.cx?.tries || 0) > f.cap0) return 'ko'; }",
           "if (f.cap0 != null) { const t = CapTries(S, f.zone, f.foeId); if (t.mc + t.cx > f.cap0) return 'ko'; }")
m = rep(m, "else { const el = S.elite?.[foe] || {}; tries = a.zone?.chroma && el.cx ? +el.cx.tries || 0 : a.zone?.mcap && el.mc ? +el.mc.tries || 0 : +(S.legTries?.[foe] ?? 0); }",
           "else { const t = CapTries(S, a.zone?.id, foe); tries = a.zone?.chroma ? t.cx : a.zone?.mcap ? t.mc : +(S.legTries?.[foe] ?? 0); }")
m = rep(m, "if (kind === 'elite' && mega && (a.zone?.mcap || a.zone?.chroma)) {", "if (kind === 'elite' && (a.zone?.mcap || a.zone?.chroma)) {")

# ---- 4. World Boss: 1% a Ball ----
m = rep(m, "    else { try { const e = b?.enemies?.[0] || { id: foe, level: 100 }; chance = +A.catchProb(A.catchCtx(e)); } catch (__e) { __h('80-remote:436', __e); } }\n",
           "    else if (kind === 'wboss' && +(C.WORLDBOSS?.CATCH) > 0) chance = +C.WORLDBOSS.CATCH; // 5.0.5: game v0.6.30 throws with { prob: WORLDBOSS.CATCH }\n    else { try { const e = b?.enemies?.[0] || { id: foe, level: 100 }; chance = +A.catchProb(A.catchCtx(e)); } catch (__e) { __h('80-remote:436', __e); } }\n")
# the game never puts wb on S.adv.zone (startZone: {id, foe, level, back}); it asks LegendZones.get(zone).wb - so the World
# Boss capture was drawn as a plain LEGENDARY with the wild-catch chance. Its Elite tiers stay 'elite'.
m = rep(m, "kind = a.zone.wb ? 'wboss' :", "let wb = false; try { wb = !a.zone.elite && !!E.get('LegendZones')?.get?.(a.zone.id)?.wb; } catch (__e) { __h('80-remote:wb', __e); } kind = wb ? 'wboss' :")
m = rep(m, "stage: game ? (a.zone?.mcap ? 'Capture' : 'Shiny Capture') : null,", "stage: game ? (a.zone?.mcap ? 'Capture' : 'Shiny Capture') : kind === 'wboss' ? 'World Boss' : null,")
m = rep(m, "catches it like a legendary during the 24-hour window, with Golden Razz.", "catches it during the 24-hour window (1% a Ball, the game's rule).")

# ---- 3. Shiny Raid: friend helpers' statMult in the ranking ----
m = rep(m, "statMult: x.statMult ?? (b.friend ? 1 : mult) })); // a friend's Pokémon fight at full strength (the game gives them no stat cut)",
           "statMult: x.statMult ?? (b.friend ? 1 : mult) })); // 5.0.5: a friend's Pokémon carry the game's friendship boost (x1.03-1.15, FriendGifts.bonus); trainers x BOT_STATS")
m = rep(m, "v: (b.mons || []).reduce((t, x) => t + bst(x.id) * Math.min(100, +x.level || 100) / 100, 0) }))",
           "v: (b.mons || []).reduce((t, x) => t + bst(x.id) * Math.min(100, +x.level || 100) / 100 * (+x.statMult || (b.friend ? 1 : mult)), 0) }))")

# ---- 2. borrowed Pokémon ----
m = rep(m, "const MT = (m) => (m?.shiny ? ' ✨' : '') + RK(m?.rank);",
           "const MT = (m) => (m?.shiny ? ' ✨' : '') + RK(m?.rank) + (m?.lent ? ` · Borrowed${m.lent.name ? ' from ' + String(m.lent.name).split('#')[0].replace(/[<>&\"]/g, '') : ''}` : ''); // 5.0.5: a friend's Pokémon (uid f:...)")

# ---- 1. Friend Gifts ----
m = rep(m, "const Dailies = (() => {", open(sys.argv[0].replace('p505.py', 'gifts5.js')).read() + "\nconst Dailies = (() => {")
m = rep(m, "    if (act === 'rw-ask') {",
"""    // 5.0.5: Friend Gifts (nothing is spent; a phone press closes the game's gift window itself)
    if (act === 'fg-send' || act === 'fg-open') { const ph = !!phoneSwap; (act === 'fg-send' ? Gifts.send('your tap') : Gifts.open('your tap', ph)).finally(() => renderBody(true)); renderBody(true); return; }
    if (act === 'fg-auto') { Gifts.setAuto(!Gifts.auto()); renderBody(true); return; }
    if (act === 'rw-ask') {""")
m = rep(m, "window.__MEGA = { VERSION, ", "window.__MEGA = { VERSION, Gifts, ")
open(mega, 'w').write(m)
print('p505 ok')
