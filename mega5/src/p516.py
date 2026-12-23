# Mega 5.1.2 piece "gm": Game Mode with what was made for Live Screen, and faster (Jimmy, Dec 22 11:33 PM PT).
#   python3 p516.py <mega.user.js> <helper index.html>
import sys, os
mega, hel = sys.argv[1:3]; H = os.path.dirname(os.path.abspath(__file__)) + '/'
m = open(mega).read(); h = open(hel).read()
def rep(t, a, b, n=1):
    c = t.count(a)
    if c != n: raise SystemExit(f'p516: expected {n}, found {c}: {a[:90]}')
    return t.replace(a, b)
def cut(t, a, b, new):  # from a up to (not with) b
    i = t.index(a); j = t.index(b, i)
    if t.count(a) != 1: raise SystemExit(f'p516: {t.count(a)} of {a[:80]}')
    return t[:i] + new + t[j:]

# ---- Mega: the copy
m = rep(m, "  let until = 0, frame = 0;\n  const maps = new Map(); // frame -> [element]", "  let until = 0, frame = 0;")
m = rep(m, "Mega picks up again'); until = 0; maps.clear(); };", "Mega picks up again'); until = 0; asks.clear(); try { UI.fold(false); } catch (__e) { __h('82-gamemode:fold', __e); } };")
m = rep(m, "  function snap() {\n    const els = [], elsA = []; let canvasBytes = 0, inA = false, arena = null;\n    const idx = (n) => (inA ? 'a' + (elsA.push(n) - 1) : els.push(n) - 1);",
  "  function serial(root) { // root = the fight's box, or nothing for the page\n    const map = new Map(); let canvasBytes = 0, cv = 0, arenaEl = null; const inA = !!root;\n    const idx = (n) => { let i = idOf.get(n); if (!i) idOf.set(n, i = ++nextId); map.set(i, n); return i; };")
m = cut(m, "      if (n.id === 'arena' && !inA) { // the fight", "      if (inA && tag === 'CANVAS') return '';", "      if (n.id === 'arena' && !inA) { arenaEl = n; return '<div id=\"arena\"></div>'; } // the fight: its own piece; a fixed placeholder stays in the page copy\n")
m = rep(m, "        canvasBytes += url.length;", "        canvasBytes += url.length; cv += 1;")
m = cut(m, "    const parts = [];\n    for (const c of document.body.children) parts.push(ser(c));", "  function guard(el) {", """    if (root) {
      let cs; try { cs = getComputedStyle(root); } catch { cs = null; } if (!cs || cs.display === 'none') return null;
      let inner = ''; for (const c of root.childNodes) inner += ser(c);
      // its real size and its parents go along: the phone draws it at this size and shrinks the whole picture to fit (4.0.0-beta.15)
      const r = root.getBoundingClientRect(), chain = []; for (let q = root.parentElement; q && q !== document.body; q = q.parentElement) chain.unshift({ id: q.id || '', cls: typeof q.className === 'string' ? q.className : '' });
      return { map, a: { cls: root.className || '', style: root.getAttribute('style') || '', html: inner, w: Math.round(r.width), h: Math.round(r.height), chain } };
    }
    const parts = []; for (const c of document.body.children) parts.push(ser(c));
    return { html: parts.join(''), map, arenaEl, cv };
  }
  const serPage = () => serial(), serArena = (el) => serial(el);
""" + open(H + 'gm5.js').read())
# a Helper from before this update still taps, but anything that spends waits for the new one (it could not show the price)
m = rep(m, "    const el = find(f, i); guard(el);\n    const r = el.getBoundingClientRect(); return press(", "    const el = find(f, i); guard(el); if (LiveScreen.spends(el)) throw new Error('that spends something: close Helper and open it again first');\n    const r = el.getBoundingClientRect(); return press(")
m = rep(m, "  return { on, hold, off, css, get, tap, set, tip, useBag, guard, press, put };", """  const setNew = (a) => act(a, () => { const el = find(a.f, a.i); why(el); set(a.f, a.i, a.v); return null; }), useNew = (a) => act(a, () => { useBag(a.k0); return null; });
  // Day Care may work on while he plays, except on the screens and windows it would change under his thumb
  const inWay = () => (!on() ? '' : document.querySelector('#modal-root.open, #modal-root .modal') ? 'a game window is open in Game Mode' : document.querySelector('#screen-pension.active, #screen-team.active') ? 'you have the Day Care or Team open in Game Mode' : '');
  // he is playing right now (a tap in the last minute): Mega's team planning and simulations wait
  const calm = () => Date.now() < until && Date.now() - tapAt < 60_000, rest = async () => { while (calm()) await quiet(250); };
  return { on, hold, off, css, get, tap, set, tip, useBag, guard, press, put, calm, rest, tapNew, ok, setNew, useNew, inWay };""")
m = rep(m, "data: GameMode.get(String(a.h || ''), String(a.ah || ''), !!a.w, !!a.d) }; return 'ok'; },\n    'gm.tap': (a) => GameMode.tap(a.f, a.i),", """data: GameMode.get(String(a.h || ''), String(a.ah || ''), !!a.w, +a.d || 0, !!a.k) }; return 'ok'; },
    'gm.tap': (a, rid) => (a.fr ? gmAnswer(GameMode.tapNew(a), rid) : GameMode.tap(a.f, a.i)),
    'gm.ok': (a, rid) => gmAnswer(GameMode.ok(a), rid),""")
m = rep(m, "    'gm.use': (a) => GameMode.useBag(a.k),\n    'gm.set': (a) => GameMode.set(a.f, a.i, a.v),", "    'gm.use': (a, rid) => (a.fr ? gmAnswer(GameMode.useNew(a), rid) : GameMode.useBag(a.k)),\n    'gm.set': (a, rid) => (a.fr ? gmAnswer(GameMode.setNew(a), rid) : GameMode.set(a.f, a.i, a.v)),")
m = rep(m, "  const CMDS = {", "  const gmAnswer = async (p, rid) => { const x = await p; if (x.d) replies[rid] = { at: Date.now(), once: 1, data: x.d }; return x.r; }; // a tap's answer carries the new picture\n  const CMDS = {")
m = rep(m, "^gm\\.(frame|tap|get|hold|set)|", "^gm\\.(frame|tap|ok|get|hold|set)|")
m = rep(m, "!/^done: /.test(res))) Log.add(", "res !== 'gone' && !/^done: /.test(res))) Log.add(")
m = rep(m, "  setInterval(() => { if (Date.now() > look) fold(false); }, 5000);", "  setInterval(() => { if (Date.now() > look && !GameMode.on()) fold(false); }, 5000); /* 5.1.2: Game Mode folds it too, while he has control */")
m = rep(m, "  return { offer, hold, off, ok, on, here: () => !!port, spends, what };", "  return { offer, hold, off, ok, on, here: () => !!port, spends, what, stop };")
# ---- Day Care: eggs hatch and the incubator is refilled during Game Mode too (it cost him eggs in long sessions)
m = rep(m, "if (ripe.length && autoOn() && !(typeof GameMode !== 'undefined' && GameMode.on())) {", "if (ripe.length && autoOn() && !GameMode.inWay()) {")
m = rep(m, "    if (tradeOpen()) return 'a trade window is open';\n    if (safe(() => GameMode.on(), false)) return 'Game Mode is on';", "    if (tradeOpen()) return 'a trade window is open';\n    const g = safe(() => GameMode.inWay(), ''); if (g) return g;")
i = m.index("  async function hatch(uid) {"); j = m.index("try { E.call('App.refresh'); }", i); assert j - i < 2500
m = m[:j] + "if (!GameMode.on() || GameMode.inWay()) " + m[j:]

# ---- the Mac stays quick while he plays: Mega's own number crunching waits (it took most of the page's time on the bench)
m = rep(m, "const yieldNow = () => new Promise((r) => { yieldQ.push(r); yieldCh.port2.postMessage(0); });", "const yieldNow = () => (gmCalm() ? GameMode.rest() : new Promise((r) => { yieldQ.push(r); yieldCh.port2.postMessage(0); }));")
m = rep(m, "  const rest = () => new Promise((r) => setTimeout(r, 30));", "  const rest = () => (gmCalm() ? GameMode.rest() : new Promise((r) => setTimeout(r, 30)));")
m = rep(m, "const GameMode = (() => {", "function gmCalm() { try { return GameMode.calm(); } catch { return false; } } // false too while Mega is still loading\nconst GameMode = (() => {")
m = rep(m, "const sleep = () => new Promise((r) => setTimeout(r, 0));", "const sleep = () => (gmCalm() ? GameMode.rest() : new Promise((r) => setTimeout(r, 0)));")
m = rep(m, "const yieldNow = () => new Promise((r) => setTimeout(r, 0));", "const yieldNow = () => (gmCalm() ? GameMode.rest() : new Promise((r) => setTimeout(r, 0)));")
m = rep(m, "const yieldNow = () => new Promise((ok) => setTimeout(ok, 0));", "const yieldNow = () => (gmCalm() ? GameMode.rest() : new Promise((ok) => setTimeout(ok, 0)));", 3)
m = rep(m, "    if (busy || !E.ready()) return;\n    if (NoGame.on()) { top =", "    if (busy || !E.ready()) return;\n    if (gmCalm()) { if (Date.now() - calmAt < 15_000) return; calmAt = Date.now(); } // he is playing from the phone: the queue is only looked over\n    if (NoGame.on()) { top =")
m = rep(m, "  async function tick() {\n    try { if (E.ready() && !NoGame.on()) { Log.tidy();", "  let calmAt = 0;\n  async function tick() {\n    try { if (E.ready() && !NoGame.on()) { Log.tidy();")

# ---- Helper
h = cut(h, "function gmPull(now) {", "function gmApply(d) {", open(H + 'gm5helper.js').read())
h = rep(h, "busy: false, css: null, at: 0,", "busy: false, css: null, mine: false, due: false, s: '', old: new Map(), at: 0,")
h = rep(h, "GM.on = true; GM.f = 0;", "GM.on = true; GM.mine = false; GM.due = false; GM.at = Date.now(); GM.old.clear(); GM.f = 0;")
h = rep(h, "  GM.f = d.f; GM.h = d.h; GM.pendingFrame = null;", "  GM.h = d.h;")
# keyed: something new near the top moves the rest down instead of rewriting it all
h = rep(h, "  const ac = [...a.childNodes], bc = [...b.childNodes];\n  for (let i = 0; i < bc.length; i += 1) {\n    const x = ac[i], y = bc[i];", """  const ac = [...a.childNodes], bc = [...b.childNodes], kk = (n) => (n?.nodeType === 1 && n.getAttribute('data-gm')) || '';
  const keyed = bc.some((y, i) => kk(y) && kk(y) !== kk(ac[i])), want = keyed ? new Set(bc.map(kk).filter(Boolean)) : null;
  for (let i = 0; i < bc.length; i += 1) {
    const y = bc[i]; let x = ac[i];
    if (keyed && kk(y) && x && kk(x) !== kk(y)) {
      const j = ac.findIndex((n, q) => q > i && kk(n) === kk(y));
      if (j > 0) { x = ac.splice(j, 1)[0]; a.insertBefore(x, ac[i]); ac.splice(i, 0, x); }
      else if (want.has(kk(x))) { a.insertBefore(y, x); ac.splice(i, 0, y); continue; }
    }""")
h = cut(h, "function gmPress(i, label) {", "// a berry in Consumables", "function gmPress(i) { gmSend('gm.tap', { i: +i }); }\n")
h = cut(h, "    const shut = GM.watch && !!el.closest('.dc-x');", "  if (SPEND.test(label) && label.length < 60)", "    const shut = GM.watch && !!el.closest('.dc-x');\n    gmSend('gm.tap', { i: gi }, () => { if (shut) cmd('gm.off', {}, 'Back to Mega', null, true); /* card closed: Mega carries on at once */ });\n  };\n")
h = rep(h, "  if (SPEND.test(label) && label.length < 60)", "  if (!GM.s && SPEND.test(label) && label.length < 60)")  # a Mac from before 5.1.2 can't ask by itself
h = rep(h, "cmd('gm.set', { f: GM.f, i: +el.dataset.gm, v: el.value }, 'Type', () => { GM.h = ''; GM.fast = Date.now() + 3000; gmPull(true); }, true); }, 300);", "gmSend('gm.set', { i: +el.dataset.gm, v: el.value }); }, 300);")
h = rep(h, "  cmd('gm.set', { f: GM.f, i: +el.dataset.gm, v }, 'Type', (r) => { if (/^error/.test(r || '')) toast('⚠ ' + r.replace(/^error:?\\s*/, '')); GM.h = ''; gmPull(true); }, true);", "  gmSend('gm.set', { i: +el.dataset.gm, v });")
i = h.index("cmd('gm.use', { k: t.dataset.k }"); j = h.index(" return; }", i); h = h[:i] + "gmSend('gm.use', { k0: t.dataset.k }, () => toast('Used ' + n));" + h[j:]
i = h.index("  if (x === 'gmctl') {"); j = h.index("\n", i); h = h[:i] + "  if (x === 'gmctl') { GM.watch = !GM.watch; GM.mine = false; GM.at = Date.now(); if (GM.watch) cmd('gm.off', {}, 'Give back to Mega', null, true); toast(GM.watch ? 'Mega is back in charge - you\\'re watching' : 'You control the game - Mega waits'); GM.fast = Date.now() + 3000; gmBar(); gmPull(true); return; }" + h[j:]
h = rep(h, "id=\"gmctl\">Take control</button>", "id=\"gmctl\">Take Control</button>")
h = rep(h, "tap \"Take control\"", "tap \"Take Control\"", h.count("tap \"Take control\""))
# rev 2 (Helper Reviewer): one tap used two candies. The game's candy and berry buttons work on pointerdown, and again on a click
# with detail 0 (= the keyboard); a finger's click has detail 1
m = rep(m, "    if (typeof el.click === 'function') el.click(); else el.dispatchEvent(new MouseEvent('click', o));", "    el.dispatchEvent(new MouseEvent('click', { ...o, detail: 1 }));")
# the question names the exact copy (Mega or Regular, shiny or not), and the slot lever its price
m = rep(m, "    const name = flat(it?.querySelector('h4,h3,b')?.textContent) || flat(m?.querySelector('h2,h3,h4,.dc-name,.rk-name,b')?.textContent);", "    const name = flat(it?.querySelector('h4,h3,b')?.textContent) || monOf(m) || flat(m?.querySelector('h2,h3,h4,.dc-name,.rk-name,b')?.textContent);")
m = rep(m, "    const b = box(el), it = b.closest('.sh-item,.ug-shop-item,.mk-row,[data-id]'), m = b.closest('.modal,[role=dialog]');\n    const name", "    if (box(el).closest('.cs-lever')) return `Pull the lever · ${betOf(document.querySelector('.cs-slots .cs-controls') || document.querySelector('.cs-slots')) || 'the price shown'}`;\n    const b = box(el), it = b.closest('.sh-item,.ug-shop-item,.mk-row,[data-id]'), m = b.closest('.modal,[role=dialog]');\n    const name")
m = rep(m, "  const sfGem = (k) => { try { return GemFocus.label(k) || k; } catch { return k; } };\n", """  const sfGem = (k) => { try { return GemFocus.label(k) || k; } catch { return k; } };
  // the Pokemon of the open window: its title only says "Altaria", the line under it says Mega
  const monOf = (m) => {
    const h = m?.querySelector('.mon-card .dc-head h2,.rk-q b'); if (!h) return ''; let n = flat(h.textContent);
    const f = /·\\s*(Mega|Primal)\\b/i.exec(flat(m.querySelector('.mon-card .genus')?.textContent))?.[1]; if (f && !/^(Mega|Primal)\\s/i.test(n)) n = f + ' ' + n;
    const D = E.get('Game.DEX') || {}, id = Object.keys(D).find((k) => D[k]?.name === n); let w = n; try { if (id) w = CopyId.who(+id); } catch (__e) { __h('83-live:mon', __e); }
    return w + (h.querySelector('.shiny-mk') ? ' ✨' : '');
  };
""")
# the self-check after an update (one freeze of about 6 s) goes in small steps, and waits while he plays from the phone
m = rep(m, "    const run = async (name, f, warn) => { try {", "    const run = async (name, f, warn) => { await gmBreath(); try {")
m = rep(m, "let h = ''; try { h = await UI.mvHtml(t); }", "let h = ''; await gmBreath(); try { h = await UI.mvHtml(t); }")
m = rep(m, "        const box = document.createElement('div'); box.className = 'body'; box.style.cssText = 'position:fixed;left:0;top:0;width:370px", "        await gmBreath(); const box = document.createElement('div'); box.className = 'body'; box.style.cssText = 'position:fixed;left:0;top:0;width:370px")
m = rep(m, "await run('every screen draws', () => { const bad = UI.renderTest();", "await run('every screen draws', async () => { const bad = await UI.renderTest();")
m = rep(m, "  function renderTest() {", "  async function renderTest() {")
m = rep(m, "    for (const [k, f] of Object.entries(tabs)) { try { const h = f(); if (typeof h", "    for (const [k, f] of Object.entries(tabs)) { await gmBreath(); try { const h = f(); if (typeof h")
m = rep(m, "    for (const t of Object.keys(MV)) { try { for (const k of Casing", "    for (const t of Object.keys(MV)) { await gmBreath(); try { for (const k of Casing")
m = rep(m, "function gmCalm() {", "const gmBreath = () => (gmCalm() ? GameMode.rest() : new Promise((r) => setTimeout(r, 0)));\nfunction gmCalm() {")
# a quick second tap: the same question is asked once, and the tap that closes it never reaches the game behind it
h = rep(h, "    else if (d?.ask) { GM.at = Date.now(); askConfirm(d.ask).then((yes) => {", "    else if (d?.ask) { GM.at = Date.now(); if (GM.asking) return; GM.asking = 1; askConfirm(d.ask).then((yes) => { GM.asking = 0; GM.shut = Date.now();")
# the Day Care's berries look like the ones in Consumables, but have no hint to show: their tap goes to the game
h = rep(h, "const bc = el.closest('.bag-cell');", "const bc = el.closest('.bag-cell[data-k]');")
h = rep(h, "function gmOpen() { GM.on = true;", "function gmOpen() { GM.on = true; GM.asking = 0;")
h = rep(h, "function gmSend(name, args, done) {\n", "function gmSend(name, args, done) {\n  if (name === 'gm.tap' && (GM.asking || Date.now() - (GM.shut || 0) < 500)) return;\n")
open(mega, 'w').write(m); open(hel, 'w').write(h); print('p516 game mode ok')
