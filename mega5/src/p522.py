# Mega 5.1.7: the Bag (src/bag5.js) one tap from any tab, and Now without the Priorities tile.
#   python3 p522.py <mega.user.js> <helper index.html>        STRIP=1: a line of numbers on every tab as well (look option)
import sys, os
mega, hel = sys.argv[1:3]; H = os.path.dirname(os.path.abspath(__file__)) + '/'; STRIP = os.environ.get('STRIP') == '1'
def rep(s, a, b, n=1):
    c = s.count(a)
    if c != n: raise SystemExit(f'p522: expected {n} of {a[:80]!r}, found {c}')
    return s.replace(a, b)
m = open(mega).read(); css = open(H + 'bag5.css').read(); js = open(H + 'bag5.js').read()
if STRIP:
    js = rep(js, "  /*STRIP*/\n", "  const strip = () => { const I = info(); return `<button class=\"bg5s\" data-act=\"bag\" title=\"Open your Bag\">${[...I.cur, I.cand[0]].map((x) => `<span>${pic(x[0])}${short(typeof x[1] === 'number' ? x[1] : x[2])}</span>`).join('')}</button>`; };\n")
    js = rep(js, "return { info, view, short, pic };", "return { info, view, short, pic, strip };")
else: js = rep(js, "  /*STRIP*/\n", "")
a = "/* ---------------------------------------------------------------------------------------------\n * 5.0.9 Breed for Elite Sheets"
m = rep(m, a, js + a)
i = m.index("\n.n5l{font"); m = m[:i + 1] + css + m[i + 1:]
# ---- the Mac: a button in the side menu; the Bag lies over the tab he is on, a second tap goes back to it ----
m = rep(m, """        <button class="ep" data-act="ep-show" title="The Elite teams you're building">Elite Prep</button>\n""", """        <button class="ep bg${bagOn ? ' on' : ''}" data-act="bag" title="Your money, candy, berries and items">Bag</button>\n        <button class="ep" data-act="ep-show" title="The Elite teams you're building">Elite Prep</button>\n""")
if STRIP: m = rep(m, """        <button class="ep bg${bagOn ? ' on' : ''}" data-act="bag" title="Your money, candy, berries and items">Bag</button>\n""", "")
m = rep(m, """<div class="body"></div><div class="foot"></div></div></div>`;""", """${bagOn ? '<div class="bagw"><div class="mhd"><h1>Bag</h1><div class="subs"><button data-act="bag">Close</button></div></div><div class="bagb"></div></div>' : ''}<div class="body"></div><div class="foot"></div></div></div>`;""")
m = rep(m, "    .mhd{display:flex;align-items:center;gap:10px;padding:16px 20px 12px}\n", "    .main{position:relative} .bagw{position:absolute;inset:0;z-index:30;display:flex;flex-direction:column;background:#0f1218} .bagb{flex:1;min-height:0;overflow:auto;padding:4px 20px 20px} .side .ep.bg + .ep{margin-top:4px} .side .ep.bg.on{background:var(--acc-bg);color:var(--acc-2);border-color:var(--acc-bd)}\n    .mhd{display:flex;align-items:center;gap:10px;padding:16px 20px 12px}\n")
m = rep(m, "  function renderBody(force, w = World.build()) {\n    if (phoneSwap) return;\n", """  let bagOn = false, bagAt = { y: 0, open: new Set() }; // 5.1.7: the Bag is open over the tab; its place and opened sections survive every redraw of the panel
  function bagDraw() {
    const b = root?.querySelector('.bagb'); if (!b) return;
    let h = ''; try { h = Bag5.view(esc); } catch (e) { __h('60-ui:bag', e); h = '<div class="note">Mega could not read your bag.</div>'; }
    if (b.dataset.html === h) return; 
    if (!b.dataset.html) { b.addEventListener('scroll', () => { bagAt.y = b.scrollTop; }); b.addEventListener('toggle', (e) => { const k = e.target.querySelector?.('summary')?.dataset.k; if (k && b.contains(e.target)) bagAt.open[e.target.open ? 'add' : 'delete'](k); }, true); }
    const y = bagAt.y;
    for (const d of b.querySelectorAll('details')) bagAt.open[d.open ? 'add' : 'delete'](d.querySelector('summary').dataset.k); // a section opened a moment ago
    b.innerHTML = h; b.dataset.html = h; try { Casing.apply(b); } catch (__e) { __h('60-ui:bagcase', __e); } for (const s of b.querySelectorAll('details > summary')) if (bagAt.open.has(s.dataset.k)) s.parentElement.open = true; b.scrollTop = y;
  }
  function renderBody(force, w = World.build()) {
    if (phoneSwap) return;
    if (bagOn) bagDraw();
""")
m = rep(m, "    if (act === 'tab') { goTab(t.dataset.tab); savePrefs(); render(); }", "    if (act === 'bag') { bagOn = !bagOn; bagAt = { y: 0, open: new Set() }; render(); return; }\n    if (act === 'tab') { bagOn = false; goTab(t.dataset.tab); savePrefs(); render(); }")
m = rep(m, "act === 'smaller' || act === 'tab') return 'ok';", "act === 'smaller' || act === 'tab' || act === 'bag') return 'ok';")
m = rep(m, "  function openTab(tab) { prefs.open = true;", "  function openTab(tab) { bagOn = false; prefs.open = true;")
m = rep(m, "eprep: () => ElitePrep.view(esc) };", "eprep: () => ElitePrep.view(esc), bag: () => Bag5.view(esc) };")
if STRIP: m = rep(m, "    const key = top + html + '|sub:'", "    top = Bag5.strip() + top;\n    const key = top + html + '|sub:'"); m = rep(m, "    const top = (vt === 'plan' || vt === 'care'", "    let top = (vt === 'plan' || vt === 'care'"); m = rep(m, "money: History.homeMoney(), trades,", "money: History.homeMoney(), bagS: (() => { try { return Bag5.strip(); } catch { return ''; } })(), trades,")
# ---- Now without Priorities (Jimmy, Dec 24: "not really used"): it only showed lines; nothing else read them ----
i = m.index("    // Priorities: the head of each, numbered\n"); j = m.index("</span>`).join(''))); });\n", i) if False else m.index("\n", m.index("low.push(tile('Priorities'", i)) + 1; m = m[:i] + m[j:]
m = rep(m, "  try { h += Priorities.card(esc); } catch (__e) { __h('62-nowview:prio', __e); }\n", "")
# Your Offers: for an "Anything" offer the game may still change the Pokémon it picked (v0.6.313), so the chip says so
m = rep(m, "${chip(`For ${want(x)}`)}${x.dem", "${chip(`For ${want(x)}${x.want === 0 && x.anyId ? ' · Current Pick' : ''}`)}${x.dem")
# "Plume" is a French badge name: the item Plume Fossil was shown as Feather Fossil (the only one of the game's 1,047 item and Pokémon names)
m = rep(m, r"(?![\\p{L}])`, 'gu'), map]);", r"(?![\\p{L}]| Fossil)`, 'gu'), map]);")
open(mega, 'w').write(m)
# ---- the phone: a button on top, Mega's own screen, back to the tab he was on ----
h = open(hel).read()
i = h.index("\n.n5l{font"); h = h[:i + 1] + css + h[i + 1:]
# the bottom bar: Play, Collect, Pokémon, Bag, Setup (four buttons on top leave no room for the "live" line)
if not STRIP:
    h = rep(h, "['dexg', 'rank']], ['Setup', ['set']]], TN", "['dexg', 'rank']], ['Bag', ['bag']], ['Setup', ['set']]], TN")
    h = rep(h, "<circle cx=\"12\" cy=\"12\" r=\"2.5\"/>', Setup:", "<circle cx=\"12\" cy=\"12\" r=\"2.5\"/>', Bag: '<path d=\"M5 9h14v11H5zM9 9V6a3 3 0 0 1 6 0v3M9 14h6\"/>', Setup:")
    h = rep(h, "$('#bnav').innerHTML = pair ? G5.map(([g, ks]) => `<button data-tab=\"${ks[0] === 'home' ? 'now' : ks[0]}\"", "$('#bnav').innerHTML = pair ? G5.map(([g, ks]) => `<button ${g === 'Bag' ? 'data-x=\"bag\"' : `data-tab=\"${ks[0] === 'home' ? 'now' : ks[0]}\"`}")
h = rep(h, "'fights', 'act', 'eprep'].includes(view())", "'fights', 'act', 'eprep', 'bag'].includes(view())")
h = rep(h, "tab !== 'team' && tab !== 'eprep') goTab(tab);", "tab !== 'team' && tab !== 'eprep' && tab !== 'bag') goTab(tab);")
h = rep(h, "tplan: 'tplan', eprep: 'eprep' }[view()]", "tplan: 'tplan', eprep: 'eprep', bag: 'bag' }[view()]")
h = rep(h, "tab === 'eprep' ? 'Elite Prep' : tab === 'team'", "tab === 'eprep' ? 'Elite Prep' : tab === 'bag' ? 'Bag' : tab === 'team'")
h = rep(h, "cur[1].length > 1 && tab !== 'eprep' &&", "cur[1].length > 1 && tab !== 'eprep' && tab !== 'bag' &&")
h = rep(h, "const V0 = { eprep: () => mvTab('eprep'),", "const V0 = { eprep: () => mvTab('eprep'), bag: () => mvTab('bag'),")
h = rep(h, "vt === 'team' || vt === 'eprep' ? ''", "vt === 'team' || vt === 'eprep' || vt === 'bag' ? ''")
h = rep(h, "  if (x === 'eprep') { tab = ", "  if (x === 'bag') { if (tab === 'bag') tab = store.get('mr-bagback', 'home'); else { store.set('mr-bagback', tab); tab = 'bag'; MV.at.bag = 0; } store.set('mr-tab', tab); MV.fastUntil = Date.now() + 60_000; pageTo(0); render(); return; } // 5.1.7: a second tap goes back to the tab he was on\n  if (x === 'eprep') { tab = ")
if STRIP:
    h = rep(h, "  const V = () => ((vt === 'plan'", "  const V = () => ((vt === 'bag' ? '' : (snap.bagS || '').replace('data-act=\"bag\"', 'data-x=\"bag\"')) + (vt === 'plan'")
open(hel, 'w').write(h); print('p522 bag ok', 'strip' if STRIP else '')
