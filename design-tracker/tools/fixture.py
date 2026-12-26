import json, time
r = json.load(open('/mnt/project-files/underground-1225-roster.json'))['mons']
at = {m['uid']: m.get('at') for m in json.load(open('/mnt/project-files/battle-tower-export-1225.json'))['mons']}
L = [[m['name'], 1 if m.get('shiny') else 0, m['level'], m.get('rank') or 0, at.get(m['uid']) or 'PC'] for m in r]
json.dump({'at': int(time.time() * 1000) - 4 * 60000, 'list': L, 'auto': False, 'candy': {'rare': 235, 'big': 15}}, open('fixture.json', 'w'))
from collections import Counter; print(len(L), Counter(x[4] for x in L))
