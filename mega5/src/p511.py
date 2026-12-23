# Mega 5.0.10: the replaced draft teams leave the Elite Team Sheets (Jimmy's card, Dec 22 2026 7:03 PM PT: "Remove them").
# A draft team still in Elite Prep keeps showing on its sheet until it is replaced or removed there.
#   python3 p511.py <mega.user.js>
import sys
f = sys.argv[1]; m = open(f).read()
a = "S.old.ks.filter((k) => S.old.keep || (() =>"
if m.count(a) != 1: raise SystemExit(f'p511: expected 1, found {m.count(a)}')
open(f, 'w').write(m.replace(a, "S.old.ks.filter((k) => (() =>")); print('p511 drafts ok')
