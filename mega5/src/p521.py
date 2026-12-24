# Mega 5.1.6 bundle (coordinator, Dec 23 8:27 PM PT; game v0.6.312):
#  1. Friend gifts: the friend list (Cloud.friends.list) keeps yesterday's gday / gout / gin flags after the daily reset until it is
#     read again; the game reads it only on its Friends screen. So on Dec 23 nobody "could get" a gift and Mega sent and opened none.
#     Now Mega reads the list again (Cloud.friends.refresh, the game's own refresh button) once after each reset, and before a tap on
#     Send while the list is from before the reset; no gift to send although none was sent today: again after 10 min, 3 times, then hourly.
#  2. Candy Factory: runs are counted with CandyRun.runsToday(). S.candy.runs keeps yesterday's count until today's first run, so after
#     a 2-run day the "real floor" line, the run history and the Prediction Miss check never came.
#  3. Now: during a Candy Factory or Battle Tower run the Team card shows that run's own Pokemon with their HP, not the farming team.
#  4. Boost berries: a tower fight (Battle Tower, Candy Factory) gives no XP, no money and nothing to catch (Adventure, vr(): ot = event ||
#     tower || elite), so Mega starts none there. One already running keeps its time: the game counts it by the clock.
#  5. Game Corner: the game leaves its machines the window minus Mega's panel minus 684 px. Below 0 it throws "Invalid typed array
#     length" and never starts them (1440 px window, 760 px panel). There the panel gets narrower, or folds when under 480 px is left.
#  6. Auto-Cycle's Now line says "Fills" when no Day Care place is free for a list Pokemon.
import sys
mega = sys.argv[1]
def rep(s, a, b, n=1):
    c = s.count(a)
    if c != n: raise SystemExit(f'p521: expected {n} of {a[:80]!r}, found {c}')
    return s.replace(a, b)
m = open(mega).read()

# ---- 1. friend gifts ----
m = rep(m, "  let lastTick = 0, soon = false; // once a minute; while Elite", """  // 5.1.6: the game's day (Paris midnight, as FriendGifts.sentToday); the list is from today once it was read after it began
  const dayOf = (t) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris', year: 'numeric', month: '2-digit', day: '2-digit' }).format(t);
  let readAt = 0, readN = 0, reading = null;
  const fresh = () => !!readAt && dayOf(readAt) === dayOf(Date.now());
  const none = () => { const G = FG(); return !G.sentToday() && !sf(() => G.sendable().length, 0); };
  function due() { // read the list now?
    if (!fresh()) return true;
    return Date.now() - readAt > (none() && readN < 3 ? 10 : 60) * 60_000;
  }
  function read() {
    return (reading ||= (async () => {
      try {
        const F = E.get('Cloud')?.friends; if (typeof F?.refresh !== 'function') return false;
        const r = await Promise.race([F.refresh(), sleep(20_000).then(() => ({ error: 'no answer' }))]);
        if (!r || r.error) { fail('could not read the friend list'); return false; }
        readN = fresh() ? readN + 1 : 1; readAt = Date.now(); return true;
      } catch (e) { fail('could not read the friend list: ' + String(e?.message || e).slice(0, 60)); return false; } finally { reading = null; }
    })());
  }
  let lastTick = 0, soon = false; // once a minute; while Elite""")
m = rep(m, "    if (!((!G.sentToday() && sf(() => G.sendable().length, 0)) || sf(() => G.waiting().length, 0))) return;\n    const w = busy();",
           "    if (due()) { const w0 = busy(); if ((w0 && w0 !== IN_FIGHT) || !(await read())) return; }\n    if (!((!G.sentToday() && sf(() => G.sendable().length, 0)) || sf(() => G.waiting().length, 0))) return;\n    const w = busy();")
m = rep(m, "if (G.sentToday() && !G.sendable().length) return 'already sent today';\n", "if (G.sentToday() && !G.sendable().length) return 'already sent today';\n    if (none() && !fresh() && !(await read())) return 'could not read the friend list'; if (running) return 'busy';\n    { const w1 = busy(why === 'your tap'); if (w1) return w1; } // the read can take seconds: a fight or trade window may have opened\n")
# the Now tile: before the list was read today the button is there, so a tap can read it
m = rep(m, "loaded: !!sf(() => E.get('Cloud')?.friends?.loaded, false) };", "loaded: !!sf(() => E.get('Cloud')?.friends?.loaded, false), old: !fresh() };")
m = rep(m, "g.sent ? chip('Sent Today', 'ok') : g.can ? `<button", "g.sent ? chip('Sent Today', 'ok') : g.can || (g.loaded && g.old && g.friends) ? `<button")
m = rep(m, "'') : `${g.can} of ${n(g.friends)}`;", "'') : g.old && !g.can ? n(g.friends) : `${g.can} of ${n(g.friends)}`;")

# a phone tap answers with what really happened (it said "ok" while the server was silent)
m = rep(m, "(act === 'fg-send' ? Gifts.send('your tap') : Gifts.open('your tap', ph)).finally(() => renderBody(true));", "(Gifts.tap = act === 'fg-send' ? Gifts.send('your tap') : Gifts.open('your tap', ph)).finally(() => renderBody(true));")
m = rep(m, "    const at0 = Date.now(), tr0 = Trade5Act.last;\n", "    const at0 = Date.now(), tr0 = Trade5Act.last; Gifts.tap = null;\n")
m = rep(m, "    if (/^tr5-(accept|post|postall|withdraw)$/.test(act || '') && Trade5Act.last", "    if ((act === 'fg-send' || act === 'fg-open') && Gifts.tap) { const r = String(await Promise.race([Gifts.tap, new Promise((x) => setTimeout(() => x('still working · look at Friend Gifts on Now'), 100_000))])); return (/^(Sent to|Opened) /.test(r) ? 'done: ' : 'error: ') + r; }\n    if (/^tr5-(accept|post|postall|withdraw)$/.test(act || '') && Trade5Act.last")

# ---- 2. Candy Factory runs of today ----
m = rep(m, "      { const runsNow = +safe0(() => S().candy.runs) || 0, l = ", "      { const runsNow = +safe0(() => c.runsToday()) || 0, l = ")
m = rep(m, "done0: +safe0(() => S().candy.runs) || 0,", "done0: +safe0(() => CR().runsToday()) || 0,", 2)

# ---- 3. Now's Team card in a tower run ----
m = rep(m, "    // 5.0.8 (Helper Reviewer): a Shiny Raid fights with its own team,", """    // 5.1.6: a Candy Factory or Battle Tower run fights with its own copies of six (their HP carries over between floors)
    if (a.tower && !a.event) sf(() => {
      const cf = a.tower.kind === 'candy', X = E.get(cf ? 'CandyRun' : 'Tower'), L = (cf ? X.run()?.mons || [] : X.team().map((u) => X.runMon(u))).filter((m) => m && m.id != null); if (!L.length) return;
      const r5 = (m) => { const mx = +E.read('Game.maxHp', 0, m) || 0, f = mx ? Math.max(0, Math.min(1, (+E.read('Game.curHp', 0, m) || 0) / mx)) : null; return `<div class="n5r n5tr"><span class="k">${mon(m)}</span>${f == null ? '' : bar(f, f > 0.5 ? 'ok' : f > 0.2 ? 'warn' : 'bad') + `<span class="v mute">${Math.round(f * 100)}%</span>`}</div>`; };
      team = (foes.length ? `<div class="n5l">Opponents</div>${foes.map(r5).join('')}<div class="n5l">Team</div>` : '') + L.map(r5).join(''); teamTitle = `${cf ? 'Candy Factory' : 'Battle Tower'} Team · ${L.length}`; teamRight = '';
    });
    // 5.0.8 (Helper Reviewer): a Shiny Raid fights with its own team,""")

# ---- 4. no new boost berry in a tower ----
m = rep(m, "  // returns a short status like \" · Pinap 42 min\", or '' when off / nothing to show\n", "  const inTower = () => !!E.get('Game.S')?.adv?.tower; // 5.1.6: its fights give no XP, no money and nothing to catch\n  // returns a short status like \" · Pinap 42 min\", or '' when off / nothing to show\n")
m = rep(m, "    const ber = order(fam, strongest);\n    for (const key of usable(", "    if (inTower()) return '';\n    const ber = order(fam, strongest);\n    for (const key of usable(")
m = rep(m, "    const have = +E.read('Game.itemCount', 0, key) || 0, p = pref(key);\n    if (!(have > 0) || p.off || have <= p.keep) {\n      if (!out.has('key:' + key))", "    if (inTower()) return '';\n    const have = +E.read('Game.itemCount', 0, key) || 0, p = pref(key);\n    if (!(have > 0) || p.off || have <= p.keep) {\n      if (!out.has('key:' + key))")

# ---- 5. Game Corner ----
m = rep(m, "  const width = () => Math.max(W_MIN, Math.min(W_MAX, +prefs.w5 || 760)); // 5.0: docked on the right, 760 px\n", """  // 5.1.6: on the Game Corner the panel leaves the machines at least 480 px (the game's own columns take 684)
  const CORNER = 684 + 480; let cornerOpen = false; // cornerOpen = Jimmy opened the folded panel there himself: then as narrow as it goes
  const corner = () => !!document.querySelector('#screen-casino.active');
  const width = () => { const w = Math.max(W_MIN, Math.min(W_MAX, +prefs.w5 || 760)); return corner() ? Math.max(W_MIN, Math.min(w, innerWidth - CORNER)) : w; }; // 5.0: docked on the right, 760 px
  const isOpen = () => prefs.open && (cornerOpen || !corner() || innerWidth - CORNER >= W_MIN);
  function watchCorner() { // before the game draws its machines (its first draw is on the next frame)
    const el = document.querySelector('#screen-casino'); if (!el) { setTimeout(watchCorner, 2000); return; }
    let was = false; const look = () => { const on = corner(); if (on === was) return; was = on; cornerOpen = false; if (prefs.open) render(); };
    new MutationObserver(look).observe(el, { attributes: true, attributeFilter: ['class'] }); look();
    let t = 0; window.addEventListener('resize', () => { if (!was || !prefs.open) return; layout(); clearTimeout(t); t = setTimeout(render, 150); });
  }
""")
m = rep(m, "    const w = prefs.open ? width() : RAIL;", "    const w = isOpen() ? width() : RAIL;")
m = rep(m, "timer = setInterval(() => { if (prefs.open) renderBody(); }, 2000);", "timer = setInterval(() => { if (isOpen()) renderBody(); }, 2000); watchCorner();")
m = rep(m, "    if (act === 'toggle') { prefs.open = !prefs.open;", "    if (act === 'toggle' && prefs.open && corner() && innerWidth - CORNER < W_MIN) { cornerOpen = !cornerOpen; if (!cornerOpen) Mirror.markAway(); render(); return; }\n    if (act === 'toggle') { prefs.open = !prefs.open;")
m = rep(m, "    if (!prefs.open) { wrap.innerHTML = `<div class=\"rail\"", "    if (!isOpen()) { wrap.innerHTML = `<div class=\"rail\"")
m = rep(m, "  function openTab(tab) { prefs.open = true;", "  function openTab(tab) { prefs.open = true; cornerOpen = corner();")

m = rep(m, "panel.style.width = Math.round(prefs.w5 / scale()) + 'px'; layout();", "panel.style.width = Math.round(width() / scale()) + 'px'; layout();")

# ---- 6. Auto-Cycle's Now line ----
m = rep(m, "const lay5 = !st.boarded.length && !!laying().length && !pk.some((p) => p.m && !p.why && !p.inCare);", "const lay5 = !st.boarded.length && !!laying().length && (care.length >= sl || !pk.some((p) => p.m && !p.why && !p.inCare));")
open(mega, 'w').write(m); print('p521 gifts, factory, corner ok')
