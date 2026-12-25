#!/usr/bin/env python3
# 5.1.10 "fit" (Jimmy, Dec 25: "the format is off"): Elite Prep's pills never run off their card, the phone's live line is one line.
import sys
mega, hel = sys.argv[1], sys.argv[2]; m = open(mega).read(); h = open(hel).read()
def rep(s, a, b, n=1):
    assert s.count(a) == n, (s.count(a), a[:120]); return s.replace(a, b)
# ---- pills: a row's pills wrap to the next line, and a long pill wraps inside itself ----
A = ".e5team > .n5r .v,.n5needs > .n5r .v{flex:0 1 auto;margin-left:auto;"
FIT = """.e5v,.e5mv .n5r .v,.n5needs > .n5r .v{min-width:0;max-width:100%}
.e5v .n5c,.e5mv .n5c,.n5needs .n5r .n5c{white-space:normal;max-width:100%;text-align:right}
"""
def css(s):
    s = rep(s, A, ".e5team > .n5r .v,.n5needs > .n5r .v{flex:0 1 auto;min-width:0;max-width:100%;margin-left:auto;")
    return rep(s, ".e5pin{flex:1 1 100%;", FIT + ".e5pin{flex:1 1 100%;")
m = css(m); h = css(h)
# ---- the phone's header: one short line ----
h = rep(h, """● live${RELAY ? ' from your Mac' + (mode === 'poll' ? ' · every 1 s' : '') : ' (slow relay)'}</span> · updated ${s < 10 ? 'just now' : s + ' s ago'}`""", """● live${RELAY ? '' : ' (slow)'}</span> · ${s < 10 ? 'just now' : s + ' s ago'}`""")
open(mega, 'w').write(m); open(hel, 'w').write(h); print('p525 fit ok')
