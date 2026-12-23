# Mega 5.1.3: the Spiky-eared Pichu egg (src/spiky5.js): Auto-Cycle puts a Pikachu or Raichu in for the winning egg number.
#   python3 p518.py <mega.user.js> <helper index.html>
import sys, os
mega, hel = sys.argv[1:3]; H = os.path.dirname(os.path.abspath(__file__)) + '/'
def rep(s, a, b, n=1):
    c = s.count(a)
    if c != n: raise SystemExit(f'p518: expected {n} of {a[:80]!r}, found {c}')
    return s.replace(a, b)
m = open(mega).read()
a = "/* ---------------------------------------------------------------------------------------------\n * 5.0.9 Breed for Elite Sheets"
m = rep(m, a, open(H + 'spiky5.js').read() + a)
# Auto-Cycle: ours in for the winning number, out again after it
m = rep(m, "  function prep() {\n    if (!st.on ||", """  // 5.1.3: the Spiky-eared Pichu number is close: our shinies out, a Pikachu or Raichu in (true = the winning egg will be its egg)
  function spiky() {
    const k = SpikyPlan.next(), mine = () => inCare().find((m) => m.uid === st.spk), others = st.boarded.filter((u) => u !== st.spk && inCare().some((m) => m.uid === u));
    if (others.length) { const keep = st.boarded.filter((u) => !others.includes(u)); st.boarded = others; const t = unboard(`the Spiky-eared Pichu egg is #${k}`); st.boarded = [...st.boarded, ...keep]; save(); if (t) log(t); }
    if (SpikyPlan.ready()) return true;
    if (mine()) { const r = safe(() => G().fromPension(st.spk), { error: 'no' }); if (r && r.error) { logOnce(`couldn't move ${nm(mine())} (${r.error})`); return false; } st.boarded = st.boarded.filter((u) => u !== st.spk); st.spk = null; save(); }
    if (inCare().length >= slots()) { SpikyPlan.tellOnce('full' + k, 'Take a Pokémon out of the Day Care', `The Spiky-eared Pichu egg is #${k} and the Day Care is full. Mega needs one place for a Pikachu or Raichu.`); return false; }
    for (const m of SpikyPlan.parents()) {
      const r = safe(() => G().toPension(m.uid, SpikyPlan.place(k)), { error: 'no' }); if ((r && r.error) || !inCare().some((x) => x.uid === m.uid)) continue;
      st.boarded.push(m.uid); st.spk = m.uid; save(); safe(() => E.call('Game.save')); log(`boarded ${nm(m)} for the Spiky-eared Pichu egg #${k}`); break;
    }
    return SpikyPlan.ready();
  }
  function spikyDone() { if (!st.spk) return; const all = st.boarded; st.boarded = all.filter((u) => u === st.spk); const t = unboard('the Spiky-eared Pichu number went by'); st.boarded = [...all.filter((u) => u !== st.spk), ...st.boarded]; if (!st.boarded.includes(st.spk)) st.spk = null; save(); if (t) log(t); }
  function prep() {
    if (st.on && !busy() && SpikyPlan.active()) { if (safe(() => E.read('Game.pensionHasDitto', false), false)) spiky(); return ''; }
    if (!st.on ||""")
m = rep(m, "    running = true;\n    try {\n      const eggs = (P().eggs || []).length, full = eggs >= cap();\n      safe(() => askPlain());", "    running = true;\n    try {\n      const eggs = (P().eggs || []).length, full = eggs >= cap(), spk = SpikyPlan.active();\n      if (!spk) { spikyDone(); safe(() => askPlain()); }")
m = rep(m, "      // 1. full: our shinies come out", """      if (spk) {
        if (!spiky() || full || safe(() => DayCare.filling(), false) || !['berry-oran', 'berry-pecha', 'berry-sitrus'].some((k) => +(S().items || {})[k] > 0)) return;
        const r = await DayCare.fill(); if (r && r.ok) log(`filled the incubator (standing OK): ${r.laid.length} egg${r.laid.length === 1 ? '' : 's'}, stopped: ${r.why}`);
        safe(() => SpikyPlan.watch()); if (!SpikyPlan.active()) spikyDone(); return;
      }
      // 1. full: our shinies come out""")
m = rep(m, "    if (!st.on || running || !safe(() => E.ready(), false)) return;", "    if (safe(() => E.ready(), false)) safe(() => SpikyPlan.watch());\n    if (!st.on || running || !safe(() => E.ready(), false)) return;")
# a fill stops where the layers have to change, so no berry lays the winning egg from the wrong parent
m = rep(m, "    let why = '';\n    try {\n      if (!E.read('Game.pensionHasDitto', false))", "    let why = ''; const spk = () => DcCycle.on() && SpikyPlan.active(), spk0 = spk();\n    try {\n      if (!E.read('Game.pensionHasDitto', false))")
m = rep(m, "why = 'the incubator is full'; break; }\n        // 4.0.0-beta.10", "why = 'the incubator is full'; break; }\n        if (spk() !== spk0) { why = spk0 ? 'the Spiky-eared Pichu number is done' : 'a Pikachu or Raichu goes in first, for the Spiky-eared Pichu egg'; break; }\n        if (spk0 && !SpikyPlan.ready()) { why = 'the next eggs wait for a Pikachu or Raichu (Spiky-eared Pichu)'; break; }\n        // 4.0.0-beta.10")
m = rep(m, "    const skp = pk.filter((p) => p.why && p.m).slice(0, 3);", "    const spkR = safe(() => SpikyPlan.row(C5, esc), ''); if (spkR) h += R5('Spiky Pichu', spkR);\n    const skp = pk.filter((p) => p.why && p.m).slice(0, 3);")
m = rep(m, "window.__MEGA = { VERSION,", "window.__MEGA = { VERSION, SpikyPlan,")
open(mega, 'w').write(m); print('p518 spiky-eared Pichu ok')
