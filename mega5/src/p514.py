# Mega 5.1.0 piece "live" (Jimmy, Dec 21 + 22 2026): Live Screen, the game's real picture on the phone, with Game Mode as the backup.
#   python3 p514.py <mega.user.js> <helper index.html>
import sys, os
mega, hel = sys.argv[1:3]; H = os.path.dirname(os.path.abspath(__file__)) + '/'
def rep(s, a, b, n=1):
    c = s.count(a)
    if c != n: raise SystemExit(f'p514: expected {n} of {a[:80]!r}, found {c}')
    return s.replace(a, b)
m = open(mega).read(); h = open(hel).read()
# Mega: Game Mode's checks, press and typing, shared with Live Screen
P1 = "    const r = el.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2, o = { bubbles: true, cancelable: true, view: window, clientX: x, clientY: y, button: 0 };\n    try { el.dispatchEvent(new PointerEvent('pointerdown'"
m = rep(m, "    const el = find(f, i); guard(el);\n" + P1, "    const el = find(f, i); guard(el);\n    const r = el.getBoundingClientRect(); return press(el, r.left + r.width / 2, r.top + r.height / 2);\n  }\n  function press(el, x, y) {\n    const o = { bubbles: true, cancelable: true, view: window, clientX: x, clientY: y, button: 0 };\n    try { el.dispatchEvent(new PointerEvent('pointerdown'")
m = rep(m, "  return { on, hold, off, css, get, tap, set, tip, useBag };", """  function put(el, v, done) { /* Live Screen typing: letters as they come, "change" once he is done */
    if (el.type === 'checkbox' || el.type === 'radio') return;
    el.value = v; el.dispatchEvent(new Event('input', { bubbles: true })); if (done || el.tagName === 'SELECT') el.dispatchEvent(new Event('change', { bubbles: true }));
  }
  return { on, hold, off, css, get, tap, set, tip, useBag, guard, press, put };""")
A = "/* ---------------------------------------------------------------------------------------------\n * Main: wait for the page and the engine, then mount the panel."
m = rep(m, A, open(H + 'live5.js').read() + A)
m = rep(m, "    'game.reload': () => {", """    'ls.offer': async (a, rid) => { const d = await LiveScreen.offer(a?.sdp); replies[rid] = { at: Date.now(), once: 1, data: d }; return 'ok'; },
    'ls.hold': (a) => LiveScreen.hold(!!a?.w),
    'ls.ok': (a) => LiveScreen.ok(a?.id),
    'ls.off': (a) => LiveScreen.off(!!a?.end),
    'game.reload': () => {""")
m = rep(m, "/^ui\\.html|^ui\\.act$|^gm\\.(frame|tap|get|hold|set)|", "/^ui\\.html|^ui\\.act$|^ls\\.|^gm\\.(frame|tap|get|hold|set)|")
m = rep(m, "if (c.args?.lean && /^gm\\./.test(c.cmd) && relay())", "if (c.args?.lean && /^(gm|ls)\\./.test(c.cmd) && relay())")
m = rep(m, "  function openTab(tab) { prefs.open = true;", '''  // Live Screen: fold the panel while the phone looks, and only ever reopen one that Live Screen folded (kept through a reload)
  function fold(on) {
    const K = 'mega-ls-fold', mine = localStorage.getItem(K);
    if (on) { if (!prefs.open || !root) return; localStorage.setItem(K, '1'); prefs.open = false; render(); }
    else if (mine) { if (!root) return; localStorage.removeItem(K); if (!prefs.open) { prefs.open = true; savePrefs(); render(); } }
  }
  function openTab(tab) { prefs.open = true;''')
m = rep(m, "css: () => CSS, mount, openTab,", "css: () => CSS, mount, openTab, fold,")
m = rep(m, "SheetBreed, GuideTrades,", "SheetBreed, GuideTrades, LiveScreen,")
# Helper: Live Screen opens first; Game Mode takes over by itself when no picture comes in 8 s
view = open(H + ('live-stub.js' if os.environ.get('LIVE_STUB') else 'live-view.js')).read()  # the stand-in is for the bench only
if '</script' in view.lower(): raise SystemExit('p514: live-view.js holds a closing script tag')
h = rep(h, "/* ---- Game Mode (2.15, Jimmy 2026-11-23)", open(H + 'live5helper.js').read() + "\n/* ---- Game Mode (2.15, Jimmy 2026-11-23)")
h = rep(h, "<script>\n", "<script>\n/* Live Screen: the phone view (own file: live-view.js) */\n" + view.rstrip() + "\n</script>\n<script>\n") if h.count("<script>\n") == 1 else h.replace("<script>\n", "<script>\n/* Live Screen: the phone view (own file: live-view.js) */\n" + view.rstrip() + "\n</script>\n<script>\n", 1)
h = rep(h, "if (/^gm\\./.test(name)) args", "if (/^(gm|ls)\\./.test(name)) args")
h = rep(h, "quick = GM.on; }", "quick = GM.on || LS.on; }")
h = rep(h, "if (x === 'gm') { if (GM.on) gmClose(); else gmOpen(); return; }", "if (x === 'gm') { if (GM.on) gmClose(); else lsOpen(); return; }")
h = rep(h, "  if (x === 'gmx') { gmClose(); return; }", "  if (x === 'gmx') { gmClose(); return; }\n  if (x === 'gmls') { gmClose(); lsOpen(); return; }")
h = rep(h, "  if (GM.on || !['now',", "  if (LS.on) return; /* the live picture stays as it is */\n  if (GM.on || !['now',")
h = rep(h, '<span class="dim" id="gmst"', '<button class="zbtn" data-x="gmls">Live</button><span class="dim" id="gmst"')
h = rep(h, "  body.gm .bnav{display:none!important}", "  #lsbox{position:fixed;inset:0;z-index:8;background:#0b1220;display:none;flex-direction:column;padding:env(safe-area-inset-top) 0 env(safe-area-inset-bottom);box-sizing:border-box} body.ls #lsbox{display:flex} body.ls{overflow:hidden} body.ls .bnav,body.ls header,body.ls .tabs,body.ls #slowbar{display:none!important} body.ls .toast{z-index:9} #lsview{flex:1;min-height:0;position:relative} .lsnow{position:absolute;left:8px;right:8px;top:calc(env(safe-area-inset-top) + 52px);max-height:60%;overflow:auto;z-index:2}\n  body.gm .bnav{display:none!important}")
G5 = '.g5 .t5act .n5c{flex:none}'; m = rep(m, G5, G5 + ' .g5ev{margin-bottom:8px}'); h = rep(h, G5, G5 + ' .g5ev{margin-bottom:8px}')  # UI Reviewer, 5.0.10: room above the Wish line
# UI Reviewer, 5.0.10 rev 6: a town trade that would take a ranked Pokemon blinked back for a moment when the game redrew the list. Tagged in the same instant now
m = rep(m, "  window.addEventListener('click', (e) => {\n    try {\n      const t = e.target?.closest?.('.ot-tile.npc')", """  const townObs = new MutationObserver(() => { try { noRanked(); } catch (__e) { __h('tp:town2', __e); } }), watched = new WeakSet();
  const watchTown = () => { for (const x of document.querySelectorAll('#screen-trade, .ot-dr')) if (!watched.has(x)) { watched.add(x); townObs.observe(x, { childList: true, subtree: true }); } };
  const bodyObs = new MutationObserver(() => { if (document.querySelector('.ot-dr')) { watchTown(); noRanked(); } });
  if (document.body) bodyObs.observe(document.body, { childList: true });
  window.addEventListener('click', (e) => {
    try {
      const t = e.target?.closest?.('.ot-tile.npc')""")
m = rep(m, "  function scan() {\n    noRanked();", "  function scan() {\n    watchTown(); noRanked();")
# Helper Reviewer, 5.0.10 rev 6: the phone said "Trade: ok" before the game had answered. The answer now waits for the game's real result
m = rep(m, "    const p = act === 'tr5-postall' ? postAll(data)", "    let q = null; const p = act === 'tr5-postall' ? postAll(data)")
m = rep(m, "    return p.then((r) => { GuideTrades.clear();", "    q = p.then((r) => { GuideTrades.clear();")
m = rep(m, "try { UI.refresh(); } catch (__e) { __h('tr5:redraw', __e); } return r; });", "try { UI.refresh(); } catch (__e) { __h('tr5:redraw', __e); } return r; }); last = q; return q;")
m = rep(m, "  function run(act, data) {\n    let q = null;", "  let last = null; // the trade running or just done (the phone waits for its result)\n  function run(act, data) {\n    let q = null;")
m = rep(m, "  return { run, accept, post, withdraw, blocked, lookalike, get busy() { return busy; } };", "  return { run, accept, post, withdraw, blocked, lookalike, get busy() { return busy; }, get last() { return last; } };")
m = rep(m, "    const at0 = Date.now();\n    asPhone(", "    const at0 = Date.now(), tr0 = Trade5Act.last;\n    asPhone(")
m = rep(m, "CopyId.last(Date.now() - at0 + 1) : ''; if (why) return 'error: ' + why;", """CopyId.last(Date.now() - at0 + 1) : ''; if (why) return 'error: ' + why;
    if (/^tr5-(accept|post|postall|withdraw)$/.test(act || '') && Trade5Act.last && Trade5Act.last !== tr0) {
      const r = String(await Promise.race([Trade5Act.last, new Promise((x) => setTimeout(() => x('still working in the game · look at the Trades screen'), 100_000))]));
      return /^(traded|posted|withdrawn): /.test(r) ? 'done: ' + r.replace(/\\b(traded|posted|withdrawn): /g, '') : 'error: ' + r;
    }""")
m = rep(m, "/^error: /.test(r0)) ? r0 : 'ok'; },", "/^(error|done): /.test(r0)) ? r0 : 'ok'; },")
m = rep(m, "(plain && res !== 'ok' && res != null && typeof res === 'string')", "(plain && res !== 'ok' && res != null && typeof res === 'string' && !/^done: /.test(res))")
assert h.count(r"String(res).replace(/^error:?\s*/, '')") == 2; h = h.replace(r"String(res).replace(/^error:?\s*/, '')", r"String(res).replace(/^(error|done):?\s*/, '')")
h = rep(h, "if (!quiet) toast(`Sent: ${label || name} - waiting for your Mac…`);", "const tw = name === 'ui.act' && { 'tr5-accept': 'Trading…', 'tr5-post': 'Posting…', 'tr5-postall': 'Posting…', 'tr5-withdraw': 'Withdrawing…' }[args.data?.act]; if (!quiet && pending.has(id)) toast(tw || `Sent: ${label || name} - waiting for your Mac…`, tw ? 110_000 : 4500);")
h = rep(h, "function toast(t) {", "function toast(t, ms = 4500) {"); h = rep(h, "toastT = setTimeout(() => (el.style.opacity = 0), 4500); }", "toastT = setTimeout(() => (el.style.opacity = 0), ms); }")
# an "any shiny" offer can ask for a minimum score (o.min): the game refuses less, so Mega no longer lists it (his shiny Bagon). A mystery shiny (give_id 0) has its tier in o.tier
m = rep(m, "const c = ctx(), got = o.give_id, sh = !!o.give_shiny, t = c.T(got);", "const c = ctx(), got = o.give_id, sh = !!o.give_shiny, t = got ? c.T(got) : +o.tier || 0, okMin = (m) => !o.min || +sf(() => W().score(+m.id), 0) >= o.min;")
m = rep(m, "c.shinies.filter((m) => c.T(m.id) === t && !(o.have || []).includes(+m.id)) : [];", "c.shinies.filter((m) => c.T(m.id) === t && !(o.have || []).includes(+m.id) && okMin(m)) : [];")
m = rep(m, "missing = sh ? !c.shinyOf(got) : !caught(got), tl", "missing = !got ? false : sh ? !c.shinyOf(got) : !caught(got), tl")
m = rep(m, "    const nm = (id) => esc(sf(() => Casing.names(D()[id]?.name || '#' + id), '#' + id));\n    const sp = (id) => `<img class=\"t5sp\" src=\"${E.sprite(id)}\" width=\"28\" height=\"28\">`;", "    const nm = (id) => (+id ? esc(sf(() => Casing.names(D()[id]?.name || '#' + id), '#' + id)) : 'Mystery Shiny');\n    const sp = (id) => (+id ? `<img class=\"t5sp\" src=\"${E.sprite(id)}\" width=\"28\" height=\"28\">` : '<span class=\"t5sp\" style=\"display:grid;place-items:center;width:28px;height:28px;font-weight:800\">?</span>');")
m = rep(m, "D = () => E.get('Game.DEX') || {}, nm = (id) => D()[id]?.name || '#' + id;", "D = () => E.get('Game.DEX') || {}, nm = (id) => (+id ? D()[id]?.name || '#' + id : 'Mystery Shiny');")
open(mega, 'w').write(m); open(hel, 'w').write(h); print('p514 live ok')
