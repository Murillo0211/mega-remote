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
# Jimmy, Dec 22 2026 8:57 PM PT: "My trades or offer should never show ranked pokemon. Ever". Nothing at Rank I or higher is ever something to give:
# not on Offers Now, Create Offer or the plan, not at the tap; and on the game's own Trades screen it is hidden (styling only, the game is not changed)
m = rep(m, "if (/^not /.test(r)) CopyId.fail('trade', r);", "if (/^(not |0 of )/.test(r)) CopyId.fail('trade', r);")
m = rep(m, "return (S().mons || []).filter((m) => m?.uid && !sf(() => g.tradeBlock(m, { last }), 'x'));", "return (S().mons || []).filter((m) => m?.uid && !(+m.rank > 0) && !sf(() => g.tradeBlock(m, { last }), 'x')); // never a ranked one")
m = rep(m, "mons.some((m) => m?.shiny && +safe(() => E.call('Game.tierIndex', +m.id), 9) === t", "mons.some((m) => m?.shiny && !(+m.rank > 0) && +safe(() => E.call('Game.tierIndex', +m.id), 9) === t")
m = rep(m, "    const k = keptMons().get(uid); if (k) return `your ${nm(m.id)} is ${k}`;", "    if (+m.rank > 0) return `your ${nm(m.id)} is ranked, and a ranked Pokémon is never traded`;\n    const k = keptMons().get(uid); if (k) return `your ${nm(m.id)} is ${k}`;")
m = rep(m, "      .mega-onlyspare .ot-cell:not(.mega-spare){display:none}", "      .ot-pickdlg .ot-cell:has(.rk-n),#screen-trade .ot-tile:not(.own):has(.ot-box.give .ot-lv b),.ot-dr .ot-tile:not(.own):has(.ot-box.give .ot-lv b),.ot-tile.npc.mega-rankgive{display:none!important}\n      .ot-dlg:not(.ot-pickdlg):has(.ot-bn-side.give .ot-bn-role b, .ot-pair .ot-box.give .ot-lv b) .modal-actions .btn.primary,.ot-dlg.mega-rankgive .modal-actions .btn.primary{display:none!important}\n      .mega-onlyspare .ot-cell:not(.mega-spare){display:none}")
m = rep(m, "  function scan() {\n    const dlg = [...document.querySelectorAll('.ot-pickdlg')]", """  // the town trainers' trades never show a rank (on the Trades screen, inside an offer drawer, and in their own confirm): one that would take
  // a ranked Pokémon is hidden, and a tap on it, or on its confirm, is stopped however fast it comes
  function townRanked(el) {
    const A = Engine.get('Adventure'), id = (c) => +el.querySelector(`.ot-box.${c} img[data-id]`)?.dataset.id; if (!A?.npcOffers || !A.spareMon) return null;
    const o = (A.npcOffers() || []).find((x) => +x.give === id('give') && +x.get === id('get') && !A.npcTradeDone(x)), m = o && A.spareMon(o); return +m?.rank > 0 ? m : null;
  }
  const TOWN = '.ot-dlg:not(.ot-pickdlg):has(.ot-pair .ot-box.give):not(:has(.ot-pair .ot-box.give .ot-lv))'; // only a town trade's confirm has no level on the give side
  function noRanked() {
    css();
    for (const t of document.querySelectorAll('.ot-tile.npc')) t.classList.toggle('mega-rankgive', !!townRanked(t));
    for (const d of document.querySelectorAll('#modal-root ' + TOWN)) d.classList.toggle('mega-rankgive', !!townRanked(d));
  }
  window.addEventListener('click', (e) => {
    try {
      const t = e.target?.closest?.('.ot-tile.npc'), b = !t && e.target?.closest?.('#modal-root .modal-actions .btn.primary'), d = b && b.closest(TOWN), m = (t || d) && townRanked(t || d);
      if (m) { e.preventDefault(); e.stopImmediatePropagation(); noRanked(); Log.add(`Trades: stopped a town trade - your ${Engine.get('Game.DEX')?.[m.id]?.name || 'Pokémon'} is ranked, and a ranked Pokémon is never traded`); return; }
      if (e.target?.closest?.('#screen-trade, .ot-dr, #modal-root')) for (const ms of [0, 60, 250]) setTimeout(() => { try { noRanked(); } catch (__e) { __h('tp:town1', __e); } }, ms);
    } catch (__e) { __h('tp:town', __e); }
  }, true);
  function scan() {
    noRanked();
    const dlg = [...document.querySelectorAll('.ot-pickdlg')]""")
CSS = ".c5fold{margin-top:8px}"; NEW = ".g5row{align-items:center} .g5 select.g5sel{flex:0 1 auto;width:auto;min-width:0;max-width:100%;height:26px!important;min-height:0!important;margin:0!important;padding:4px 24px 4px 9px!important;font-size:12px!important;line-height:16px!important;border-radius:13px} .g5 .n5r{flex-wrap:wrap} .g5 .n5r .k{flex:none} .g5 .t5act .n5c{flex:none} .g5ev{margin-top:10px} .g5ev .n5l{margin:0 0 5px} .g5 .n5c{white-space:normal} .g5w{width:auto;margin:0;flex:none} "
m = rep(m, CSS, NEW + CSS)
if h.count(CSS): h = rep(h, CSS, NEW + CSS)
# Helper Reviewer, 5.1.0 rev 1: game v0.6.311 calls the save question "Two games found" (.cl-modal, and "Keep the less advanced one?"), and
# "Delete my game" (.wipe-modal, Options > Account) was never on the list. Both stay on the Mac: Game Mode, its picture and the alert know them now
W = "two (?:saves|games) found|deux (?:sauvegardes|parties) trouv"
m = rep(m, "const BLOCK = /two saves|deux sauvegardes|", "const TWO = '.cl-modal', WIPE = '.wipe-modal,[data-act=reset]';\n  const BLOCK = /" + W + "|delete (?:my|your) game|effacer (?:ma|ta) partie|")
m = rep(m, "    const m = el.closest('#modal-root, .modal, [role=dialog]'); if (m && /two saves|deux sauvegardes/i.test(m.textContent || '')) throw new Error('\"Two saves found\" stays on the Mac');",
  "    const m = el.closest('#modal-root, .modal, [role=dialog]'); if (el.closest(TWO) || (m && /" + W + "/i.test(m.textContent || ''))) throw new Error('\"Two games found\" stays on the Mac');\n    if (el.closest(WIPE)) throw new Error('deleting your game stays on the Mac');")
m = rep(m, "return !!(m && BLOCK.test(m.textContent || '') && /two saves|deux sauvegardes/i.test(m.textContent || '')); };", "return !!(el.closest?.(TWO + ',.wipe-modal') || (m && /" + W + "/i.test(m.textContent || ''))); };")
m = rep(m, "if (/two saves|deux sauvegardes/i.test(txt)) {", "if (document.querySelector('.cl-modal') || /" + W + "/i.test(txt)) {")
m = rep(m, "The game is asking which save to keep (Two saves found).", "The game is asking which save to keep (Two games found).")
# Helper Reviewer, 5.0.10 rev 6: the phone said "Trade: ok" before the game had answered. The answer now waits for the game's real result
m = rep(m, "    const p = act === 'tr5-postall' ? postAll(data)", "    let q = null; const p = act === 'tr5-postall' ? postAll(data)")
m = rep(m, "    return p.then((r) => { GuideTrades.clear();", "    q = p.then((r) => { GuideTrades.clear();")
m = rep(m, "try { UI.refresh(); } catch (__e) { __h('tr5:redraw', __e); } return r; });", "try { UI.refresh(); } catch (__e) { __h('tr5:redraw', __e); } return r; }); last = q; return q;")
m = rep(m, "  function run(act, data) {\n    let q = null;", "  let last = null; // the trade running or just done (the phone waits for its result)\n  function run(act, data) {\n    let q = null;")
m = rep(m, "  return { run, accept, post, withdraw, blocked, lookalike, get busy() { return busy; } };", "  return { run, accept, post, withdraw, blocked, lookalike, get busy() { return busy; }, get last() { return last; } };")
m = rep(m, "    const at0 = Date.now();\n    asPhone(", "    const at0 = Date.now(), tr0 = Trade5Act.last;\n    asPhone(")
m = rep(m, "CopyId.last(Date.now() - at0 + 1) : ''; if (why) return 'error: ' + why;", """CopyId.last(Date.now() - at0 + 1) : ''; if (why) return 'error: ' + why;
    if (/^tr5-(accept|post|postall|withdraw)$/.test(act || '') && Trade5Act.last && Trade5Act.last !== tr0) {
      const r = String(await Promise.race([Trade5Act.last, new Promise((x) => setTimeout(() => x('still working in the game · look at the Trades screen'), 100_000))]));
      return /^(traded|posted|withdrawn): /.test(r) ? 'done: ' + r.replace(/\\b(traded|posted|withdrawn): /g, '') : 'error: ' + r;
    }""")
m = rep(m, "/^error: /.test(r0)) ? r0 : 'ok'; },", "/^(error|done): /.test(r0)) ? r0 : 'ok'; },")
m = rep(m, "(plain && res !== 'ok' && res != null && typeof res === 'string')", "(plain && res !== 'ok' && res != null && typeof res === 'string' && !/^done: /.test(res))")
assert h.count(r"String(res).replace(/^error:?\s*/, '')") == 2; h = h.replace(r"String(res).replace(/^error:?\s*/, '')", r"String(res).replace(/^(error|done):?\s*/, '')")
h = rep(h, "if (!quiet) toast(`Sent: ${label || name} - waiting for your Mac…`);", "const tw = name === 'ui.act' && { 'tr5-accept': 'Trading…', 'tr5-post': 'Posting…', 'tr5-postall': 'Posting…', 'tr5-withdraw': 'Withdrawing…' }[args.data?.act]; if (!quiet && pending.has(id)) toast(tw || `Sent: ${label || name} - waiting for your Mac…`, tw ? 110_000 : 4500);")
h = rep(h, "function toast(t) {", "function toast(t, ms = 4500) {"); h = rep(h, "toastT = setTimeout(() => (el.style.opacity = 0), 4500); }", "toastT = setTimeout(() => (el.style.opacity = 0), ms); }")
# an "any shiny" offer can ask for a minimum score (o.min): the game refuses less, so Mega no longer lists it (his shiny Bagon). A mystery shiny (give_id 0) has its tier in o.tier
m = rep(m, "const c = ctx(), got = o.give_id, sh = !!o.give_shiny, t = c.T(got);", "const c = ctx(), got = o.give_id, sh = !!o.give_shiny, t = got ? c.T(got) : +o.tier || 0, okMin = (m) => !o.min || +sf(() => W().score(+m.id), 0) >= o.min;")
m = rep(m, "c.shinies.filter((m) => c.T(m.id) === t && !(o.have || []).includes(+m.id)) : [];", "c.shinies.filter((m) => c.T(m.id) === t && !(o.have || []).includes(+m.id) && okMin(m)) : [];")
m = rep(m, "missing = sh ? !c.shinyOf(got) : !caught(got), tl", "missing = !got ? c.myst(t) : sh ? !c.shinyOf(got) : !caught(got), tl")
# a mystery shiny gives one from a family with no shiny yet, as long as the game still has one of that rarity (its own rule: caught before, may be traded as a shiny)
m = rep(m, "    return (cache.ctx = { cnt, byKey, team, T, shinyOf,", """    let fams = null; const mt = new Map(), myst = (t) => { if (mt.has(t)) return mt.get(t); const g = G(), all = (id) => { const b = +(sf(() => E.get('FORMS').baseOf(+id)) ?? id); return [+id, b, ...(sf(() => g.familyOf(b), []) || []).map(Number)]; };
      fams = fams || new Set([...(S().mons || []), ...(S().pension?.mons || []).map((x) => x?.mon || x)].filter((m) => m?.shiny).flatMap((m) => all(m.id)));
      const v = Object.keys(D()).map(Number).some((id) => id > 0 && id < 1e4 && T(id) === t && !fams.has(id) && +(sf(() => E.get('FORMS').baseOf(id)) ?? id) === id && sf(() => g.normalCaught(id), false) && sf(() => g.shinyTradeOk(id), false) && okSpecies(id)); mt.set(t, v); return v; };
    return (cache.ctx = { cnt, byKey, team, T, shinyOf, myst,""")
m = rep(m, "    const nm = (id) => esc(sf(() => Casing.names(D()[id]?.name || '#' + id), '#' + id));\n    const sp = (id) => `<img class=\"t5sp\" src=\"${E.sprite(id)}\" width=\"28\" height=\"28\">`;", "    const nm = (id) => (+id ? esc(sf(() => Casing.names(D()[id]?.name || '#' + id), '#' + id)) : 'Mystery Shiny');\n    const sp = (id) => (+id ? `<img class=\"t5sp\" src=\"${E.sprite(id)}\" width=\"28\" height=\"28\">` : '<span class=\"t5sp\" style=\"display:grid;place-items:center;width:28px;height:28px;font-weight:800\">?</span>');")
m = rep(m, "D = () => E.get('Game.DEX') || {}, nm = (id) => D()[id]?.name || '#' + id;", "D = () => E.get('Game.DEX') || {}, nm = (id) => (+id ? D()[id]?.name || '#' + id : 'Mystery Shiny');")
open(mega, 'w').write(m); open(hel, 'w').write(h); print('p513 daily ok')
