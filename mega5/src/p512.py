# Mega 5.0.10, Helper: a tap whose answer comes back without the page loads the page at once (Helper Reviewer, 5.0.9:
# the old page stayed up to 29 s, so a picked copy or an opened box looked like it did nothing).
#   python3 p512.py <helper index.html>
import sys
f = sys.argv[1]; h = open(f).read()
a = "if (d && d.html != null) { MV.html[tab] = d.html; MV.at[tab] = Date.now(); render(); } }, data.act === 'subtab'"
if h.count(a) != 1: raise SystemExit(f'p512: expected 1, found {h.count(a)}')
open(f, 'w').write(h.replace(a, "if (d && d.html != null) { MV.html[tab] = d.html; MV.at[tab] = Date.now(); render(); } else { MV.busy[tab] = 0; mvLoad(tab); } }, data.act === 'subtab'")); print('p512 answer ok')
