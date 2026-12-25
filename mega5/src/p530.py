#!/usr/bin/env python3
# 5.1.13 "lines" (Jimmy, Dec 25 3:27 PM PT: "when mega opened the gifts, the list of items cut off"): long values in a row wrap inside the card, and
# Friend Gifts lists every item it opened (it showed the first 4 on one line).
import sys
mega, helper = sys.argv[1:3]; m = open(mega).read(); h = open(helper).read()
def rep(s, a, b, n=1):
    assert s.count(a) == n, (s.count(a), a[:120]); return s.replace(a, b)
V = ".n5r .v{flex:none;display:flex;align-items:center;gap:6px;white-space:nowrap}"
W = ".n5r .v{flex:0 1 auto;min-width:0;display:flex;flex-wrap:wrap;justify-content:flex-end;align-items:center;gap:4px 6px;white-space:normal;text-align:right} .n5r .v .btn{white-space:nowrap} .c5chips .n5c,.t5why .n5c{white-space:normal;max-width:100%}"
m = rep(m, V, W); h = rep(h, V, W)
V = ".n5r .k{flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}"
W = ".n5r .k{flex:1 1 38%;min-width:0;white-space:normal;overflow-wrap:break-word} .n5r .k b,.q5h .q5name{white-space:normal!important;overflow:visible!important}"
m = rep(m, V, W); h = rep(h, V, W)
for A in (".b5open .n5r .v{white-space:normal;flex:1;", ".t5top .n5r .v{white-space:normal;flex:1;"):   # Helper review: flex:1 starts from 0 and got squeezed by the new name side
    B = A.replace("flex:1;", "flex:1 1 auto;"); m = rep(m, A, B); h = rep(h, A, B)
LONG = """`<div class="n5r"><span class="k" style="flex:none">%s</span><span class="v" style="flex:1"><span class="mute">${%s}</span></span></div>`"""
m = rep(m, """row('Last Gifts', `<span class="mute">${esc(L.items.slice(0, 4).join(' · '))}</span>`)""", LONG % ("Last Gifts", "esc(L.items.join(' · '))"))
m = rep(m, """row('Waiting', `<span class="mute">${esc(g.busy.replace(/^./, (c) => c.toUpperCase()))}</span>`)""", LONG % ("Waiting", "esc(g.busy.replace(/^./, (c) => c.toUpperCase()))"))
m = rep(m, "${esc(sub.length > 48 ? sub.slice(0, 46) + '…' : sub)}", "${esc(sub)}")
open(mega, 'w').write(m); open(helper, 'w').write(h)
