// unit: KoTally (5.0.4 rev 2) - a fight that ends before the card is opened still seeds today's earlier 5.0.3-scored fights.
// node tests/t-kotally-unit.js <built mega user.js>
const fs = require('fs'); const src = fs.readFileSync(process.argv[2], 'utf8');
const i = src.indexOf('const KoTally='), j = src.indexOf('const Recorder=', i); const mod = src.slice(i, j);
const store = {}; global.localStorage = { getItem: (k) => store[k] ?? null, setItem: (k, v) => { store[k] = String(v); }, removeItem: (k) => { delete store[k]; } };
const __h = (s, e) => { console.log('ERR', s, e); };
const now = Date.now(), m = 60_000, FOE = 73801;
const prior = [ { foeId: FOE, at: now - 50 * m, cap0: 1, outcome: 'ko' }, { foeId: FOE, at: now - 40 * m, cap0: 2, outcome: 'wipe' }, { foeId: FOE, at: now - 30 * m, cap0: 2, outcome: 'ko' }, { foeId: FOE, at: now - 70 * m, outcome: 'ko' } /* 5.0.2, unscored */ ];
const fresh = { foeId: FOE, at: now - 1 * m, cap0: 3, outcome: 'ko' };
const Recorder = { all: async (foe) => [...prior, fresh].filter((f) => +f.foeId === +foe) }; // put() stored the new fight before add()
const KoTally = new Function('localStorage', '__h', 'Recorder', mod + '; return KoTally;')(global.localStorage, __h, Recorder);
(async () => { await KoTally.add(fresh); const t = KoTally.get(FOE); console.log(JSON.stringify(t));
  await KoTally.add(fresh); const t2 = KoTally.get(FOE); // same fight again: no double count
  const ok = t && t.ko === 3 && t.wipe === 1 && t.since === now - 50 * m && t2.ko === 3 && t2.wipe === 1;
  console.log(ok ? 'PASS first fight after the update seeds earlier scored fights; no double count' : 'FAIL'); process.exit(ok ? 0 : 1); })();
