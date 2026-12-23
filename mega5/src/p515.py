# Mega 5.1.1: the Helper's bottom bar can't move any more, trade pictures fill their box.
#   python3 p515.py <mega.user.js> <helper index.html>
# Jimmy, Dec 22 11:24 PM PT: "Another bug in the trade section, the menu moves" (bar about 150 px too high, on his iPhone).
# iPhones can draw a position:fixed bar in the wrong place while the page scrolls (WebKit 297779, still reported in Dec 2026).
# So the page itself never scrolls now: the bar is the last row of a full-height column and only the part above it scrolls.
import sys
mega, hel = sys.argv[1:3]; m = open(mega).read(); h = open(hel).read()
def rep(t, a, b, n=1):
    c = t.count(a)
    if c != n: raise SystemExit(f'p515: expected {n}, found {c}: {a[:90]}')
    return t.replace(a, b)

# --- the frame
h = rep(h, "  .bnav{position:fixed;left:0;right:0;bottom:0;display:flex;", "  .bnav{flex:none;position:relative;display:flex;")
h = rep(h, "border-top:1px solid #222836;padding-bottom:env(safe-area-inset-bottom);z-index:40}", "border-top:1px solid #222836;padding-bottom:calc(env(safe-area-inset-bottom) / var(--z,1));z-index:40}")
h = rep(h, "  html.th-b .toast{bottom:calc(env(safe-area-inset-bottom) + 76px)}", """  html.th-b .toast{position:absolute;bottom:calc(env(safe-area-inset-bottom) + 76px)}
  html{height:100dvh;overflow:hidden} @media (display-mode:standalone){html{height:100vh}}
  html.th-b body,body{height:100%;overflow:hidden;position:relative;display:flex;flex-direction:column;padding:calc(env(safe-area-inset-top) / var(--z,1)) 0 0}
  body.gm,body.ls{--z:1!important}
  #page{flex:1;min-height:0;overflow:hidden auto;overscroll-behavior-y:contain;-webkit-overflow-scrolling:touch;padding:4px 14px 20px}
  body.gm #page{padding:0;overflow:hidden}""")
h = rep(h, '<body>\n<header>', '<body>\n<div id="page">\n<header>')
h = rep(h, '<main id="main"></main>\n', '<main id="main"></main>\n</div>\n')

# --- everything that read or set the page's scroll now uses #page (Helper Reviewer, rev 1: a new screen must open at its top)
h = rep(h, "goTab('legends'); window.scrollTo(0, 0);", "goTab('legends'); pageTo(0);")
h = h.replace("window.scrollTo(0, 0)", "pageTo(0)").replace("window.scrollTo({ top: 0, behavior: 'smooth' })", "pageTo(0)")
h = rep(h, "const applyZoom = () =>", """const pageY = () => $('#page').scrollTop, pageTo = (y) => { $('#page').scrollTop = y; };
/* the phone may still push the whole page up for its keyboard: once nobody is typing, put it back. Tells Mega's Log if the bar is ever off */
let barNoteAt = 0;
function keepBar() {
  const v = window.visualViewport, a = document.activeElement, n = $('#bnav');
  if (document.hidden || (v && v.scale > 1.05) || a?.matches?.('input:not([type=checkbox]):not([type=radio]),textarea,select')) return;
  if (window.scrollY) window.scrollTo(0, 0);
  const r = n?.getBoundingClientRect(); if (!r?.height || !pair) return;
  const end = v ? v.offsetTop + v.height : innerHeight, off = Math.round(end - r.bottom);
  if (Math.abs(off) < 12 || Date.now() - barNoteAt < 600_000) return; barNoteAt = Date.now();
  cmd('k.note', { t: `bottom bar ${off} px off on ${view()} (screen ${innerHeight}, seen ${v ? Math.round(v.height) + ' from ' + Math.round(v.offsetTop) : '?'}, phone ${screen.height})` }, '', null, true);
}
{ let t = 0; const soon = () => { clearTimeout(t); t = setTimeout(keepBar, 350); }; for (const e of ['resize', 'scroll', 'orientationchange', 'focusout', 'pageshow']) addEventListener(e, soon, { passive: true }); document.addEventListener('visibilitychange', soon); window.visualViewport?.addEventListener('resize', soon); window.visualViewport?.addEventListener('scroll', soon); }
const applyZoom = () =>""")
h = rep(h, "{ document.body.style.zoom = ZOOMS[zoomI]; };", "{ document.body.style.zoom = ZOOMS[zoomI]; document.body.style.setProperty('--z', ZOOMS[zoomI]); };")
h = rep(h, "const M0 = $('#main'), y = window.scrollY,", "const M0 = $('#main'), y = pageY(),")
h = rep(h, "if (y) window.scrollTo(0, y);", "if (y) pageTo(y);")
h = rep(h, "const now = window.scrollY; if (now < want - 150) { window.scrollTo(0, want);", "const now = pageY(); if (now < want - 150) { pageTo(want);")
h = rep(h, "(page ${document.documentElement.scrollHeight}, screen", "(page ${$('#page').scrollHeight}, screen")
h = rep(h, "for (const ev of ['touchstart', 'touchmove', 'wheel', 'scroll']) addEventListener(ev, () => { touchAt = Date.now(); }, { passive: true });", "for (const ev of ['touchstart', 'touchmove', 'wheel']) addEventListener(ev, () => { touchAt = Date.now(); }, { passive: true }); $('#page').addEventListener('scroll', () => { touchAt = Date.now(); }, { passive: true });")

# --- trade pictures: cut to the Pokemon with the game's own SPRITE_BOUNDS, read through Engine.get (the game keeps it private) (68x56 pictures with a small Pokemon at the bottom)
m = rep(m, "  return { ns, ready, get, call, read, audit, sprite, pool,", """  // a small box filled by the Pokemon itself; unknown bounds = the whole picture
  const spriteBox = (id, px = 36) => {
    const [x0, y0, x1, y1] = get('SPRITE_BOUNDS')?.[`assets/pokemon/${id}.png`] || [6, 0, 62, 56], w = x1 - x0, h = y1 - y0, k = Math.min(1.5, (px - 4) / Math.max(w, h)), r = (n) => Math.round(n * 10) / 10;
    return `<span class="t5sp" style="width:${px}px;height:${px}px"><img src="${sprite(id)}" alt="" style="left:${r(px / 2 - (x0 + w / 2) * k)}px;top:${r(px / 2 - (y0 + h / 2) * k)}px;width:${r(68 * k)}px;height:${r(56 * k)}px"></span>`;
  };
  return { ns, ready, get, call, read, audit, sprite, spriteBox, pool,""")
old = '`<img class="t5sp" src="${E.sprite(id)}" width="28" height="28">`'
m = rep(m, old, 'E.spriteBox(id)', 3)
m = rep(m, 'display:grid;place-items:center;width:28px;height:28px;font-weight:800', 'display:grid;place-items:center;width:36px;height:36px;font-weight:800')
css = '.t5sp{flex:none;image-rendering:pixelated;border-radius:6px;background:#1d2230}'
new = '.t5sp{flex:none;display:inline-block;position:relative;overflow:hidden;border-radius:6px;background:#1d2230} .t5sp img{position:absolute;max-width:none;image-rendering:pixelated}'
m = rep(m, css, new); h = rep(h, css, new)
# --- Jimmy, Dec 22 11:33 PM PT: "Let's just go back to game mode." Live Screen is switched off, its code stays for later:
# the phone never opens it, and Mega never answers the add-on, so it makes no difference whether the add-on is installed
h = rep(h, "if (x === 'gm') { if (GM.on) gmClose(); else lsOpen(); return; }", "if (x === 'gm') { if (GM.on) gmClose(); else gmOpen(); return; }")
h = rep(h, "\n  if (x === 'gmls') { gmClose(); lsOpen(); return; }", "")
h = rep(h, '<button class="zbtn" data-x="gmls">Live</button>', '')
m = rep(m, "  window.addEventListener('message', hello);", "  const LIVE_OFF = true; if (!LIVE_OFF) window.addEventListener('message', hello);")

if h.count('window.scrollTo') != 1: raise SystemExit('p515: window.scrollTo left over')
open(mega, 'w').write(m); open(hel, 'w').write(h); print('p515 bar ok')
