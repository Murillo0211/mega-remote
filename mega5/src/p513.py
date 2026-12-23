# Mega 5.0.10 piece "daily" (Jimmy, Dec 22 2026: "setup trade's daily with what is missing from the guides"): Guide Trades Today on the
# Trades tab (src/guide5.js), and Day Care Auto-Cycle never boards an Elite Prep member or a Trainee Override pick.
#   python3 p513.py <mega.user.js> <helper index.html>
import sys, os
mega, hel = sys.argv[1:3]; H = os.path.dirname(os.path.abspath(__file__)) + '/'
def rep(s, a, b, n=1):
    c = s.count(a)
    if c != n: raise SystemExit(f'p513: expected {n} of {a[:80]!r}, found {c}')
    return s.replace(a, b)
m = open(mega).read(); h = open(hel).read()
a = "/* ---------------------------------------------------------------------------------------------\n * 5.0 Day Care (Command Center): tiles and one-line rows, no explainer text."
m = rep(m, a, open(H + 'guide5.js').read() + a)
m = rep(m, "    h += sf(() => Trade5.tiles(esc), '');\n", "    h += sf(() => GuideTrades.tile(esc), '');\n    h += sf(() => Trade5.tiles(esc), '');\n")
# the taps: Post All and the Wish swap ask first, on the Mac or on the phone's own sheet
m = rep(m, "if (/^tr5-(accept|post|withdraw)$/.test(act)) { if (!t.dataset.sure && !window.confirm(t.dataset.ask || 'Trade?')) return; Trade5Act.run(act, { ...t.dataset }); }",
        "if (/^tr5-(accept|post|postall|withdraw|wish)$/.test(act)) { if (!t.dataset.sure && !window.confirm(t.dataset.ask || 'Trade?')) return; if (act === 'tr5-wish') Log.add(`Trades: ${GuideTrades.swapWish(t.dataset.id, t.dataset.out)}`); else Trade5Act.run(act, { ...t.dataset }); }")
m = rep(m, "    if (a === 'tr5-want') {", "    if (a === 'tr5-gg') { GuideTrades.choose(t.dataset.k, String(t.value || '')); return true; }\n    if (a === 'tr5-want') {")
L = "'tr5-accept', 'tr5-post', 'tr5-withdraw',"; L2 = "'tr5-accept', 'tr5-post', 'tr5-postall', 'tr5-wish', 'tr5-withdraw',"
m = rep(m, L, L2); h = rep(h, L, L2)
h = rep(h, "/^tr5-(f|sort|more|sh|want|give)$/", "/^tr5-(f|sort|more|sh|want|give|gg)$/")
# Post All: one after the other, each with every check of a single Post; the first that fails stops the rest
m = rep(m, "  function run(act, data) {\n    const p = act === 'tr5-accept'", """  async function postAll({ list }) {
    let L = []; try { L = JSON.parse(list || '[]'); } catch { L = []; } const done = [];
    for (const x of L.slice(0, 3)) { const r = await post(x); if (!/^posted/.test(r)) return `${done.length} of ${L.length} posted, then stopped: ${r}`; done.push(r); await sleep(1200); }
    return done.join(' · ') || 'nothing to post';
  }
  function run(act, data) {
    const p = act === 'tr5-postall' ? postAll(data) : act === 'tr5-accept'""")
m = rep(m, "return p.then((r) => { Log.add(`Trades: ${r}`);", "return p.then((r) => { GuideTrades.clear(); SheetBreed.clear(); Log.add(`Trades: ${r}`); if (/^not /.test(r)) CopyId.fail('trade', r);")
# Helper Reviewer, rev 3: a trade or Wish swap stopped at the tap said "ok" on the phone. It says why now; only a stop from that same tap counts.
m = rep(m, "Log.add(`Trades: ${GuideTrades.swapWish(t.dataset.id, t.dataset.out)}`);", "{ const r = GuideTrades.swapWish(t.dataset.id, t.dataset.out); Log.add(`Trades: ${r}`); if (!/^Wish: /.test(r)) CopyId.fail('trade', r); }")
m = rep(m, "    asPhone(() => { if (d.kind === 'change' && changeH)", "    const at0 = Date.now();\n    asPhone(() => { if (d.kind === 'change' && changeH)")
m = rep(m, "if (/^(taste-|candy-feed)/.test(act || '') && CopyId.last(1500)) return 'error: ' + CopyId.last(1500);", "const why = /^(taste-|candy-feed|tr5-)/.test(act || '') ? CopyId.last(Date.now() - at0 + 1) : ''; if (why) return 'error: ' + why;")
# Day Care Auto-Cycle: the shiny copy to board is one nothing else needs
m = rep(m, "    return X.need.map((r) => { const m = r.sh[0], inC", "    const kept = keptMons(); // 5.0.10: Elite Prep members and Trainee Override picks stay out\n    return X.need.map((r) => { const m = r.sh.find((x) => !kept.has(x.uid)) || r.sh[0], inC")
m = rep(m, "inC ? '' : team.has(m.uid) ? 'in your team'", "inC ? '' : kept.has(m.uid) ? kept.get(m.uid) : team.has(m.uid) ? 'in your team'")
m = rep(m, "SheetMaker, SheetBreed,", "SheetMaker, SheetBreed, GuideTrades,")
CSS = ".c5fold{margin-top:8px}"; NEW = ".g5row{align-items:center} .g5 select.g5sel{flex:0 1 auto;width:auto;min-width:0;max-width:100%;height:26px!important;min-height:0!important;margin:0!important;padding:4px 24px 4px 9px!important;font-size:12px!important;line-height:16px!important;border-radius:13px} .g5 .n5r{flex-wrap:wrap} .g5 .n5r .k{flex:none} .g5 .t5act .n5c{flex:none} .g5ev{margin-top:10px} .g5ev .n5l{margin:0 0 5px} .g5 .n5c{white-space:normal} .g5w{width:auto;margin:0;flex:none} "
m = rep(m, CSS, NEW + CSS)
if h.count(CSS): h = rep(h, CSS, NEW + CSS)
open(mega, 'w').write(m); open(hel, 'w').write(h); print('p513 daily ok')
