/* ---------------------------------------------------------------------------------------------
 * 5.0.9 Breed for Elite Sheets (Jimmy, Dec 22 2026: "in the day care, under shiny breeding priorities, to also look at the elite
 * sheets, and find shiny pokemon i dont have for it, but i have another form ... i have a shiny poliwrath, so i can breed that, to
 * get a poliwag to evolve and get a politoed"). Suggestions only: nothing is boarded, and the Auto-Cycle's own list is unchanged.
 * For every shiny a sheet asks for (Axsiom's and Mega's teams and their swaps) that you don't have in that exact form:
 *  - an unranked shiny earlier stage you can spare: evolve it, no egg needed
 *  - else a shiny of the family that lays eggs (the game's Game.canLay): its egg, then the evolutions up to the form
 *  - a Mega whose regular shiny you own and no sheet needs: only its Mega Stone is missing, so it isn't listed (Elite Prep says so)
 * Egg species = the game's own order: PENSION.LAYS, FORMS.eggOf, the family's first stage.
 * --------------------------------------------------------------------------------------------- */
const SheetBreed = (() => {
  const E = Engine, sf = (f, d = null) => { try { const v = f(); return v === undefined ? d : v; } catch (e) { __h('breed5', e); return d; } };
  let memo = null;
  // the steps from one species to another: [{ from, to, level?, item?, party? }], [] = the same, null = can't
  function path(from, to) {
    const EV = E.get('EVOLUTIONS') || {}, seen = new Set([+from]); let edge = [[+from, []]];
    for (let g = 0; g < 5 && edge.length; g++) { const next = [];
      for (const [id, st] of edge) { if (id === +to) return st; for (const e of EV[id] || []) if (!seen.has(+e.to)) { seen.add(+e.to); next.push([+e.to, [...st, { from: id, ...e }]]); } }
      edge = next; }
    return null;
  }
  const eggOf = (id) => { const L = E.get('CONFIG')?.PENSION?.LAYS || {}; return +(L[id] ?? sf(() => E.get('FORMS').eggOf(+id)) ?? (E.get('Game').familyOf(+id) || [])[0] ?? id); };
  const stone = (mega) => (E.get('MEGA_GEMS') || []).find((x) => +x.mega === +mega)?.key || null;
  // every shiny the sheets ask for: form id -> where. prep = that team is in Elite Prep
  function wants() {
    const W = new Map(), prep = new Set((sf(() => ElitePrep.list, []) || []).map((b) => `${b.boss}|${b.team}`));
    const add = (x, use) => { if (!x?.shiny || x.normalLegend || !x.id) return; const k = +x.id; if (!W.has(k)) W.set(k, []); const L = W.get(k), o = L.find((u) => u.foe === use.foe && u.k === use.k && !u.sw === !use.sw); if (o) { o.prep ||= use.prep; return; } L.push(use); };
    for (const [foe, S] of Object.entries(eliteSheetAll())) for (const k of ['main', 'A', 'B', 'old-main', 'old-A', 'old-B']) {
      const old = k.startsWith('old-'), mine = prep.has(`${foe}|${k}`), T = sheetTeam(S, k);
      if (T && (!old || mine)) for (const x of T.team) add(x, { foe: +foe, k, prep: mine });
      const src = old ? S.old : S, rp = src?.repl?.[k.replace('old-', '')] || [];
      rp.forEach((r, i) => { const inP = prep.has(`${foe}|${k}+r${i}`); if (old && !inP) return; const t = sheetTeam(S, `${k}+r${i}`), x = t?.team.find((y) => +y.id === +r.to); if (x) add(x, { foe: +foe, k, sw: +r.from, prep: inP }); });
    }
    return W;
  }
  const rows = () => work().rows;   // what to breed or evolve (Day Care)
  const needs = () => work().needs; // every missing one, best first, pre = the shiny he can evolve into it (Guide Trades)
  function work() {
    if (memo && Date.now() - memo.at < 10_000) return memo.v;
    const D = E.get('Game.DEX') || {}, G = E.get('Game'), W = wants(), all = everyMon(), sh = all.filter((m) => m.shiny), eggs = shinyEggIds(), S = E.get('Game.S') || {};
    const isMega = (id) => CopyId.isMega(id), baseOf = (id) => (isMega(id) ? +sf(() => E.get('FORMS').baseOf(+id), id) || +id : +id);
    const have = (id) => sh.filter((m) => +m.id === +id), care = new Set((S.pension?.mons || []).map((x) => (x?.mon || x)?.uid));
    const prepR = (sf(() => ElitePrep.list, []) || []).flatMap((b) => sf(() => ElitePrep.rows(b), []) || []).filter((r) => r.m), prepU = new Set(prepR.map((r) => r.m.uid));
    // 5.0.10: an Elite Prep member that isn't Ready yet, or a Trainee Override pick, is never the one to board
    const train = new Set([...prepR.filter((r) => r.step !== 'ready').map((r) => r.m.uid), ...(sf(() => TraineePins.slots(), []) || []).filter((u) => u != null)]);
    // a copy to use: already in the Day Care first, then one no Elite Prep team needs, then the lowest rank and level
    const spare = (a, b) => care.has(b.uid) - care.has(a.uid) || prepU.has(a.uid) - prepU.has(b.uid) || (+a.rank || 0) - (+b.rank || 0) || a.level - b.level;
    const by = new Map();
    for (const [id, uses] of W) { if (!D[id] || have(id).length) continue;
      const base = baseOf(id);
      if (isMega(id) && have(base).length > (W.has(base) ? 1 : 0)) continue;
      const r = by.get(base) || { base, miss: [], uses: [] }; r.miss.push(id); for (const u of uses) r.uses.push({ ...u, id }); by.set(base, r); }
    const out = [], needs = [];
    for (const r of by.values()) {
      const inP = (id) => r.uses.some((u) => u.id === id && u.prep); r.miss.sort((a, b) => inP(b) - inP(a) || isMega(a) - isMega(b)); // Elite Prep's form first
      const prep = r.uses.filter((u) => u.prep).length, teams = r.uses.filter((u) => !u.sw).length;
      r.uses.sort((a, b) => !!b.prep - !!a.prep || !!a.sw - !!b.sw || String(a.k).localeCompare(String(b.k)) * -1);
      const need = { ...r, pre: null, score: (prep ? 1e4 : 0) + teams * 100 + (r.uses.length - teams) }; needs.push(need);
      const fam = sh.filter((m) => path(baseOf(m.id), r.base) || path(eggOf(m.id), r.base)); if (!fam.length) continue;
      // a ranked Pokemon never evolves (the game's own rule), so only an unranked one counts
      const pre = fam.filter((m) => { if (isMega(m.id) || +m.id === r.base || +m.rank > 0) return false; const p = path(m.id, r.base); return p?.length && have(m.id).length > (W.has(+m.id) ? 1 : 0); }).sort(spare)[0]; need.pre = pre || null;
      const par = fam.filter((m) => !train.has(m.uid) && path(eggOf(m.id), r.base) && sf(() => G.canLay(m), false)).sort(spare)[0];
      if (!pre && !par) continue;
      const m = pre || par, egg = pre ? null : eggOf(m.id), steps = path(pre ? m.id : egg, r.base);
      out.push({ ...r, kind: pre ? 'evolve' : 'breed', m, egg, steps, stones: r.miss.filter(isMega).map(stone).filter(Boolean), prep, teams, inCare: care.has(m.uid), inPrep: prepU.has(m.uid),
        eggs: eggs.filter((e) => path(e, r.base)).length, second: have(r.base).length > 0, score: need.score });
    }
    const by5 = (a, b) => b.score - a.score || a.base - b.base; out.sort(by5); needs.sort(by5);
    memo = { at: Date.now(), v: { rows: out, needs } }; return memo.v;
  }
  // the odds of a shiny egg from a shiny parent, as the game sets them (CONFIG.PENSION), plain and with a Belue Berry
  const odds = () => { const C = E.get('CONFIG')?.PENSION || {}, p = +C.SHINY_PARENT_RATE || 0.0625, x = +C.SHINY_BERRY_MULT || 2; return [Math.round(1 / p), Math.round(1 / (p * x))]; };
  return { rows, needs, wants, path, eggOf, odds, clear: () => { memo = null; } };
})();
