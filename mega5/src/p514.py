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
    'ls.hold': (a) => LiveScreen.hold(!!a?.w, !!a?.k),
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
# Mega took control back while the phone was away: the view drops to Watching at once (added here; the add-on thread's own file is unchanged)
if not os.environ.get('LIVE_STUB'):
    view = rep(view, "    root.addEventListener('click', (e) => {\n      const b = e.target.closest('button'); if (!b) return;", "    S.released = () => { if (!S.control) return; S.control = false; typing(null); Promise.resolve(ask({ t: 'control', on: false })).catch(() => {}); status(); say('Mega Took Control Back'); };\n    root.addEventListener('click', (e) => {\n      const b = e.target.closest('button'); if (!b) return;")
    view = rep(view, "window.LiveView = { mount, unmount };", "window.LiveView = { mount, unmount, released: () => V?.released?.() };")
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
# UI Reviewer, 5.1.0 rev 4: the middle of some buttons is a drawing (SVG), which has no click(): Auto Spin did nothing after the yes
i = m.index("  function press(el, x, y) {"); j = m.index("el.click();", i); assert j - i < 1500; m = m[:j] + "if (typeof el.click === 'function') el.click(); else el.dispatchEvent(new MouseEvent('click', o));" + m[j + 11:]
# UI Reviewer, 5.0.10 rev 6: a town trade that would take a ranked Pokemon blinked back for a moment when the game redrew the list. Tagged in the same instant now
m = rep(m, "  window.addEventListener('click', (e) => {\n    try {\n      const t = e.target?.closest?.('.ot-tile.npc')", """  const townObs = new MutationObserver(() => { try { noRanked(); } catch (__e) { __h('tp:town2', __e); } }), watched = new WeakSet();
  const watchTown = () => { for (const x of document.querySelectorAll('#screen-trade, .ot-dr')) if (!watched.has(x)) { watched.add(x); townObs.observe(x, { childList: true, subtree: true }); } };
  const bodyObs = new MutationObserver(() => { if (document.querySelector('.ot-dr')) { watchTown(); noRanked(); } });
  if (document.body) bodyObs.observe(document.body, { childList: true });
  window.addEventListener('click', (e) => {
    try {
      const t = e.target?.closest?.('.ot-tile.npc')""")
m = rep(m, "  function scan() {\n    noRanked();", "  function scan() {\n    watchTown(); noRanked();")
open(mega, 'w').write(m); open(hel, 'w').write(h); print('p514 live ok')
