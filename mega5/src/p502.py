# Mega 5.0 piece "trades": the 8 trade upgrades + Create Offer (Jimmy, Dec 20-21) on the Trades tab, Mac + Helper.
#   python3 p502.py <m5.user.js> <helper index.html>   (edits both in place; needs the look piece first)
# The automatic Wish filler (Trade Wishes, beta.36) and "Keep Wishes on Plan" stop: Mega only suggests Wishes now.
import sys, os
D = os.path.dirname(os.path.abspath(__file__)) + '/'
mega, hel = sys.argv[1:3]
def rep(s, a, b, n=1):
    c = s.count(a)
    if c != n: raise SystemExit(f'p502: expected {n} of {a[:70]!r}, found {c}')
    return s.replace(a, b)
m = open(mega).read()
# 1. the module, just before the 5.0 Trades view
m = rep(m, "\n/* ---------------------------------------------------------------------------------------------\n * 5.0 Trades (Command Center):",
        "\n" + open(D + 'trade5.js').read() + "\n" + open(D + 'trade5act.js').read() + "\n/* ---------------------------------------------------------------------------------------------\n * 5.0 Trades (Command Center):")
# 2. Offers Now + Create Offer right under Shiny Trades Today
m = rep(m, "    h += tile('Shiny Trades Today', t, { cls: 't5top', right: reset ? chip(`Resets ${tm(reset)}`, 'mute') : '' });\n",
        "    h += tile('Shiny Trades Today', t, { cls: 't5top', right: reset ? chip(`Resets ${tm(reset)}`, 'mute') : '' });\n    h += sf(() => Trade5.tiles(esc), '');\n")
# 3. Wishes: suggestions only (no "Keep Wishes on Plan")
m = rep(m, "    bw += `<label class=\"s5tog\"><input type=\"checkbox\" data-act=\"tp-auto\" ${sf(() => TradePlan.auto(), false) ? 'checked' : ''}> Keep Wishes on Plan</label></div>`;",
        "    bw += `</div>`;")
m = rep(m, "h += tile('Best Wishes Now', bw,", "h += tile('Wish Suggestions', bw,")
# 4. Your Offers: Withdraw (the game's own Withdraw, after the confirm)
m = rep(m, "${x.dem != null ? chip(DEM[x.dem], DK[x.dem]) : ''}</div><div class=\"t5why\">${when}</div></div></div>`; }).join('')",
        "${x.dem != null ? chip(DEM[x.dem], DK[x.dem]) : ''}</div><div class=\"t5why\">${when}</div></div>${x.id && !(r.taken && r.at <= now) ? `<button class=\"btn sm\" data-act=\"tr5-withdraw\" data-oid=\"${esc(String(x.id))}\" data-ask=\"${esc(`Withdraw your ${D[x.mon.id]?.name || 'Pokémon'}${x.mon.shiny ? ' ✨' : ''} offer? It comes back to you. The game may keep the fee.`)}\">Withdraw</button>` : ''}</div>`; }).join('')")
# 5. the automatic Wish filler only suggests now; the old auto switch is off for good
m = rep(m, "  const wishTick = () => {\n", "  const wishTick = () => { return; // 5.0 (Jimmy, Dec 20): Mega only suggests Wishes; nothing fills them on its own\n")
m = rep(m, "if (act === 'tp-auto') {", "if (/^tr5-/.test(act || '')) { if (/^tr5-(accept|post|withdraw)$/.test(act)) { if (!t.dataset.sure && !window.confirm(t.dataset.ask || 'Trade?')) return; Trade5Act.run(act, { ...t.dataset }); } else Trade5.onClick(t); renderBody(true); return; }\n    if (act === 'tp-auto') {")
m = rep(m, "    root.addEventListener('change', changeH = (e) => {\n",
        "    root.addEventListener('change', changeH = (e) => {\n      if (/^tr5-/.test(e.target.dataset?.act || '')) { if (Trade5.onChange(e.target)) renderBody(true); return; }\n")
# 6. the phone confirms trades on its own sheet first (same list as the other spends)
m = rep(m, "'taste-rainbow', 'tp-apply', 'ep-wish',", "'taste-rainbow', 'tp-apply', 'tr5-accept', 'tr5-post', 'tr5-withdraw', 'ep-wish',", 1)
m = rep(m, "    .n5h .btn,h3 .btn,.n5h button,h3 .n5c,.n5h .n5c{text-transform:none}\n  `;\n", "    .n5h .btn,h3 .btn,.n5h button,h3 .n5c,.n5h .n5c{text-transform:none}\n    button.n5c{background:transparent!important;cursor:pointer;margin:0;font:600 11px/16px Inter,sans-serif;width:auto} button.n5c.acc{background:#16384a!important} .tr5f{margin:0 0 6px} .tr5gap{flex:1 1 8px} .tr5row{align-items:center} .tr5row > .btn{flex:none;width:auto;margin:0 0 0 auto} .tr5sub{margin-top:4px} .tr5fld{display:flex;flex-direction:column;gap:4px;margin:8px 0} .tr5fld select.sel{width:100%;margin:0}\n  `;\n")
m = rep(m, "window.__MEGA = { VERSION, NoGame,", "window.__MEGA = { VERSION, Trade5, Trade5Act, NoGame,")
# 7. a trade press (or the game's Trades screen being open) holds Mega's updates, restarts and Day Care moves like a trade window
PK = "[...document.querySelectorAll('.ot-pickdlg')].some((d) => d.offsetParent || d.getClientRects().length)"
m = rep(m, PK, "(!!window.__mega5TradeBusy || !!document.querySelector('#screen-trade.active') || " + PK + ")", 5)
open(mega, 'w').write(m)
h = open(hel).read()
h = rep(h, "  .n5h .btn,h3 .btn,.n5h button,h3 .n5c,.n5h .n5c{text-transform:none}\n</style>", "  .n5h .btn,h3 .btn,.n5h button,h3 .n5c,.n5h .n5c{text-transform:none}\n  button.n5c{background:transparent!important;cursor:pointer;margin:0;font:600 11px/16px Inter,sans-serif;width:auto} button.n5c.acc{background:#16384a!important} .tr5f{margin:0 0 6px} .tr5gap{flex:1 1 8px} .tr5row{align-items:center} .tr5row > .btn{flex:none;width:auto;margin:0 0 0 auto} .tr5sub{margin-top:4px} .tr5fld{display:flex;flex-direction:column;gap:4px;margin:8px 0} .tr5fld select.sel{width:100%;margin:0}\n</style>")
h = rep(h, "'taste-rainbow', 'tp-apply', 'ep-wish',", "'taste-rainbow', 'tp-apply', 'tr5-accept', 'tr5-post', 'tr5-withdraw', 'ep-wish',")
h = rep(h, "data.act === 'subtab' || data.act === 'grp' || ['sim-mode', ", "data.act === 'subtab' || data.act === 'grp' || /^tr5-(f|sort|more|sh|want|give)$/.test(data.act) || ['sim-mode', ")
open(hel, 'w').write(h)
print('trades ok')
