# Mega 5.0 piece "release": version 5.0.0, Helper kbuild, Helper icon (Command Tiles), navy theme colors.
#   python3 p509.py <m5.user.js> <helper dir> <version> <kbuild>
import sys, re
mega, hdir, ver, kb = sys.argv[1:5]
def rep(s, a, b, n=1):
    c = s.count(a)
    if c != n: raise SystemExit(f'p509: expected {n} of {a[:70]!r}, found {c}')
    return s.replace(a, b)
m = open(mega).read()
m = re.sub(r"// @version      \S+\n", f"// @version      {ver}\n", m, count=1)
m = re.sub(r"const VERSION = '[^']+';", f"const VERSION = '{ver}';", m, count=1)
open(mega, 'w').write(m)
hdr = m[:m.index('// ==/UserScript==') + len('// ==/UserScript==\n')]
open(mega.replace('.user.js', '.meta.js'), 'w').write(hdr)
h = open(hdir + '/index.html').read()
h = re.sub(r'<meta name="kbuild" content="[^"]+">', f'<meta name="kbuild" content="{kb}">', h, count=1)
h = rep(h, '<meta name="theme-color" content="#120f24">', '<meta name="theme-color" content="#0f1218">')
h = re.sub(r'<link rel="icon" href="data:image/svg\+xml,[^"]*">',
  '<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns=\'http://www.w3.org/2000/svg\' viewBox=\'0 0 24 24\'%3E%3Crect width=\'24\' height=\'24\' rx=\'5\' fill=\'%230f1218\'/%3E%3Crect x=\'3\' y=\'3\' width=\'8\' height=\'8\' rx=\'2\' fill=\'%2358c4f0\'/%3E%3Crect x=\'13\' y=\'3\' width=\'8\' height=\'8\' rx=\'2\' fill=\'%232a3142\'/%3E%3Crect x=\'3\' y=\'13\' width=\'8\' height=\'8\' rx=\'2\' fill=\'%232a3142\'/%3E%3Crect x=\'13\' y=\'13\' width=\'8\' height=\'8\' rx=\'2\' fill=\'%23f6c744\'/%3E%3C/svg%3E">', h, count=1)
open(hdir + '/index.html', 'w').write(h)
mf = open(hdir + '/manifest.webmanifest').read().replace('#0f0c1d', '#0f1218')
open(hdir + '/manifest.webmanifest', 'w').write(mf)
print('release ok', ver, kb)
