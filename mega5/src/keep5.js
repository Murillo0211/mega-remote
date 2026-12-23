/* ---------------------------------------------------------------------------------------------
 * 5.1.2 (Jimmy, Dec 22 2026: "Trade offers should also not recommend offering pokemon that are on the tier list, unless I have a spare.")
 * A Pokémon is held back when it, a Mega of it, or anything it evolves into is on one of Mega's tier lists (or asked for shiny by an
 * Elite sheet) and no copy would be left for that. Shiny and non-shiny copies count separately; a Mega counts as its own form.
 * Copies kept of one species = one for itself if it is listed + one for each listed Mega and later stage he doesn't own in that form.
 * The best copies are the kept ones (Elite Prep, Trainee Override and team first, then rank, then level); the rest are spare.
 * --------------------------------------------------------------------------------------------- */
const TradeKeep = (() => {
  const E = Engine, sf = (f, d = null) => { try { const v = f(); return v === undefined ? d : v; } catch (e) { __h('keep5', e); return d; } };
  let memo = null;
  function build() {
    const EV = E.get('EVOLUTIONS') || {}, F = E.get('FORMS'), D = E.get('Game.DEX') || {}, S = E.get('Game.S') || {}, megas = new Map(), copies = new Map(), done = new Map();
    for (const f of F?.LIST || []) if (D[f.id] && CopyId.isMega(f.id)) { const b = +f.base; if (!megas.has(b)) megas.set(b, []); megas.get(b).push(+f.id); }
    const out = new Set((sf(() => E.call('Game.tradingMons'), []) || []).map((x) => x?.uid)), sheets = sf(() => SheetBreed.wants(), new Map()) || new Map(), kept = keptMons(), team = new Set(S.team || []);
    const key = (id, sh) => id + (sh ? 's' : 'n');
    for (const m of everyMon()) { if (out.has(m.uid)) continue; const k = key(+m.id, m.shiny); if (!copies.has(k)) copies.set(k, []); copies.get(k).push(m); }
    const first = (m) => (kept.has(m.uid) ? 2 : 0) + (team.has(m.uid) ? 1 : 0);
    for (const L of copies.values()) L.sort((a, b) => first(b) - first(a) || (+b.rank || 0) - (+a.rank || 0) || b.level - a.level);
    const later = (id, d = 0) => [id, ...(d > 4 ? [] : EV[id] || []).flatMap((e) => later(+e.to, d + 1))];
    // where this exact form is listed: a tier list's name, or an Elite sheet (shinies)
    const where = (id, sh) => sf(() => TierList.own(id), null) || (sh && sheets.has(+id) ? 'Elite Team Sheets' : null);
    // for one species: how many copies to keep, and the list that asks for it first
    function rule(id, sh) {
      const k = key(id, sh); if (done.has(k)) return done.get(k); let n = 0, why = null;
      for (const x of new Set(later(+id))) for (const y of [x, ...(megas.get(x) || [])]) { const w = where(y, sh); if (!w || (y !== +id && copies.get(key(y, sh))?.length)) continue; n++; why ||= { id: y, list: w }; }
      const L = copies.get(k) || [], r = { n, why, hold: new Set(L.slice(0, n).map((m) => m.uid)), spare: Math.max(0, L.length - n) }; done.set(k, r); return r;
    }
    return { rule };
  }
  const now = () => { if (!memo || Date.now() - memo.at > 10_000) memo = { at: Date.now(), v: build() }; return memo.v; };
  const of = (m) => now().rule(+m.id, !!m.shiny);
  // null = free to give; else { id, list }: what it is kept for
  const held = (m) => sf(() => { const r = of(m); return r.hold.has(m.uid) ? r.why : null; }, null);
  const spare = (m) => sf(() => of(m).spare, 0);
  const say = (m) => { const h = held(m); if (!h) return ''; const n = (id) => Casing.names(E.get('Game.DEX')?.[id]?.name || '#' + id); return `${+h.id === +m.id ? 'on' : `it becomes ${n(h.id)}, on`} ${h.list}`; };
  return { held, spare, say, clear() { memo = null; } };
})();

