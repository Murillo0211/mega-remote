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
    'ls.hold': () => LiveScreen.hold(),
    'ls.ok': (a) => LiveScreen.ok(a?.id),
    'ls.off': (a) => LiveScreen.off(!!a?.end),
    'game.reload': () => {""")
m = rep(m, "/^ui\\.html|^ui\\.act$|^gm\\.(frame|tap|get|hold|set)|", "/^ui\\.html|^ui\\.act$|^ls\\.|^gm\\.(frame|tap|get|hold|set)|")
m = rep(m, "if (c.args?.lean && /^gm\\./.test(c.cmd) && relay())", "if (c.args?.lean && /^(gm|ls)\\./.test(c.cmd) && relay())")
m = rep(m, "SheetBreed, GuideTrades,", "SheetBreed, GuideTrades, LiveScreen,")
# Helper: Live Screen opens first; Game Mode takes over by itself when no picture comes in 8 s
view = open(H + 'live-view.js').read() if os.path.exists(H + 'live-view.js') else open(H + 'live-stub.js').read()
if '</script' in view.lower(): raise SystemExit('p514: live-view.js holds a closing script tag')
h = rep(h, "/* ---- Game Mode (2.15, Jimmy 2026-11-23)", open(H + 'live5helper.js').read() + "\n/* ---- Game Mode (2.15, Jimmy 2026-11-23)")
h = rep(h, "<script>\n", "<script>\n/* Live Screen: the phone view (own file: live-view.js) */\n" + view.rstrip() + "\n</script>\n<script>\n") if h.count("<script>\n") == 1 else h.replace("<script>\n", "<script>\n/* Live Screen: the phone view (own file: live-view.js) */\n" + view.rstrip() + "\n</script>\n<script>\n", 1)
h = rep(h, "if (/^gm\\./.test(name)) args", "if (/^(gm|ls)\\./.test(name)) args")
h = rep(h, "quick = GM.on; }", "quick = GM.on || LS.on; }")
h = rep(h, "if (x === 'gm') { if (GM.on) gmClose(); else gmOpen(); return; }", "if (x === 'gm') { if (GM.on) gmClose(); else lsOpen(); return; }")
h = rep(h, "  if (x === 'gmx') { gmClose(); return; }", "  if (x === 'gmx') { gmClose(); return; }\n  if (x === 'lsgm') { lsGame(''); return; }\n  if (x === 'lsx') { lsClose(); return; }\n  if (x === 'gmls') { gmClose(); lsOpen(); return; }")
h = rep(h, "  if (GM.on || !['now',", "  if (LS.on) return; /* the live picture stays as it is */\n  if (GM.on || !['now',")
h = rep(h, '<span class="dim" id="gmst"', '<button class="zbtn" data-x="gmls">Live</button><span class="dim" id="gmst"')
h = rep(h, "  body.gm .bnav{display:none!important}", "  #lsbox{position:fixed;inset:0;z-index:8;background:#0b1220;display:none;flex-direction:column} body.ls #lsbox{display:flex} body.ls{overflow:hidden} #lsview{flex:1;min-height:0;position:relative} .lswait{position:absolute;inset:0;display:grid;place-content:center;justify-items:center;gap:14px;pointer-events:none} .lswait *{pointer-events:auto} .lsnow{position:absolute;left:8px;right:8px;top:calc(env(safe-area-inset-top) + 52px);max-height:60%;overflow:auto;z-index:2}\n  body.gm .bnav{display:none!important}")
open(mega, 'w').write(m); open(hel, 'w').write(h); print('p514 live ok')
