/* ---------------------------------------------------------------------------------------------
 * 5.0.10 Guide Trades (Jimmy, Dec 22 2026: "setup trade's daily with what is missing from the guides. Like right now I traded for a
 * slowpoke"). Every day: which shiny to ask for, which spare shiny to give, and the chance it is taken. The needs are the ones
 * Breed for Elite Sheets uses (SheetBreed.needs: the exact form a sheet asks for; Elite Prep's teams first); an earlier stage that
 * evolves into it counts. A need he can already evolve or hatch, or has on offer, is not asked for again.
 * Game rules (v0.6.311 bundle, trade screen Qa/He and WorldTrade): an offer asks for the same tier as the shiny given; how fast it
 * goes = WorldTrade.delayMin(give, want): up to 5 min = High Demand, up to 20 = In Demand, up to 60 = Low, over 60 = nobody.
 * CONFIG.WORLD_TRADE.SHINY_TICK / _FIRST / _DECAY / _P / _TARGET / _AFTER / _SURE set the rolls (High Demand is always taken).
 * An offer nobody takes comes back after 3 h with its fee, and does not use the day's trade (countShiny runs only when it is taken).
 * Nothing is pressed here: Post / Trade go through Trade5Act after his tap and one confirm.
 * --------------------------------------------------------------------------------------------- */
// the Pokémon Mega must leave alone: Elite Prep's members and the Trainee Override picks
function keptMons() {
  const u = new Map(), sf = (f) => { try { return f(); } catch (e) { __h('kept', e); return null; } };
  for (const b of sf(() => ElitePrep.list) || []) for (const r of sf(() => ElitePrep.rows(b)) || []) if (r.m?.uid != null) u.set(r.m.uid, 'in Elite Prep');
  for (const x of sf(() => TraineePins.slots()) || []) if (x != null && !u.has(x)) u.set(x, 'in Trainee Override');
  return u;
}
const GuideTrades = (() => {
  const E = Engine, sf = (f, d = null) => { try { const v = f(); return v === undefined ? d : v; } catch (e) { __h('guide5', e); return d; } };
  const TS = ['Common', 'Uncommon', 'Rare+'], DEM = ["Won't Be Taken", 'Low Demand', 'In Demand', 'High Demand'], TOLD = 'mega-guide-told';
  const G = () => E.get('Game'), S = () => E.get('Game.S') || {}, D = () => E.get('Game.DEX') || {}, W = () => E.get('WorldTrade'), C = () => E.get('CONFIG')?.WORLD_TRADE || {};
  const tier = (id) => Math.min(2, +sf(() => W().tier(+id), 2)), pick = {}; // want -> the copy he chose to give instead
  let memo = null;
  // the chance an offer posted now is taken before it comes back, from the game's own numbers, and the minutes to even odds
  function chance(m, want) {
    const L = Array.from({ length: 21 }, (_, i) => roll(m, want, 1 + (i / 10 - 1) * (+C().JITTER || 0))), p = L.reduce((n, x) => n + x.p, 0) / L.length; // the game shifts the first wait by up to JITTER either way
    return { dem: L[0].dem, p, mid: p >= 0.5 ? L[10].mid : null };
  }
  function roll(m, want, N) {
    const c = C(), wt = W(), d = sf(() => wt.delayMin(m, want), null), dem = d == null ? 0 : d <= 5 ? 3 : d <= 20 ? 2 : 1, tx = +c.SHINY_TICK?.[dem] || 0;
    if (!tx) return { dem, p: 0, mid: null };
    const at = Date.now(), end = at + ((+c.SHINY_LIFE || 180) - 5) * 6e4, tp = +c.SHINY_TICK_P?.[dem] || 0, tf = c.SHINY_TICK_FIRST?.[dem] ?? tp, tr = +c.SHINY_TICK_DECAY || 0;
    const tt = c.SHINY_TARGET?.[dem] ? at + c.SHINY_TARGET[dem] * 6e4 : Infinity, ta = c.SHINY_AFTER ?? 1, sure = !!c.SHINY_SURE?.[dem], t0 = Math.max(+c.SHINY_MIN || 0, d * (+c.SHINY_SLOW || 1)) * N;
    let left = 1, mid = null, t = at;
    for (let k = 0; k < 500; k++) {
      t += (k === 0 ? t0 : tx) * 6e4 / (wt.speed(t) || 1);
      if (sure && t > Math.min(tt, end)) { mid ??= Math.min(tt, end); left = 0; break; }
      if (t > end) break;
      left *= 1 - Math.min(1, Math.max(tp, tf * tr ** k) * (t > tt ? ta : 1)); if (left <= 0.5) mid ??= t;
    }
    return { dem, p: 1 - left, mid: mid && Math.max(1, Math.round((mid - at) / 6e4)) };
  }
  const later = (id, d = 0) => [id, ...(d > 4 ? [] : (E.get('EVOLUTIONS') || {})[id] || []).flatMap((e) => later(+e.to, d + 1))];
  // the shinies he can give: never an Elite Prep member, a Trainee Override pick, a team member, a ranked one, or the only copy of
  // one a sheet needs or that evolves into a missing one. grade 0 = he keeps another copy of it, 1 = his last copy, on no list
  // how many of a species the sheets still need: the regular one, one for each Mega he lacks, one for each missing form it evolves into
  function reserve(id, needs, W0, have) {
    const B = (x) => +sf(() => E.get('FORMS').baseOf(+x), x) || +x;
    return (W0.has(+id) ? 1 : 0) + [...W0.keys()].filter((x) => +x !== +id && CopyId.isMega(x) && B(x) === +id && !have.has(+x)).length + needs.filter((r) => +r.base !== +id && SheetBreed.path(id, r.base)?.length).length;
  }
  function gives(needs) {
    const kept = keptMons(), W0 = SheetBreed.wants(), last = sf(() => G().roadLastUid(), null), team = new Set(S().team || []), n = new Map(), out = [];
    const sh = (S().mons || []).filter((m) => m?.shiny); const out0 = new Set((sf(() => E.call('Game.tradingMons'), []) || []).map((x) => x?.uid)); for (const m of everyMon().filter((x) => x.shiny && !out0.has(x.uid))) n.set(+m.id, (n.get(+m.id) || 0) + 1);
    const breed = new Map(); for (const r of sf(() => dcShinyRows()?.rows, []) || []) for (const m of r.sh) breed.set(m.uid, r.sh.length + r.eggs);
    for (const m of sh) {
      if (kept.has(m.uid) || team.has(m.uid) || +m.rank > 0 || sf(() => G().tradeBlock(m, { last }), 'x')) continue;
      const copies = n.get(+m.id) || 1, res = reserve(m.id, needs, W0, n), dup = copies > Math.max(1, res);
      if (res && !dup) continue;
      if (breed.has(m.uid) && breed.get(m.uid) <= 2) continue; // Shiny Breeding Priorities wants two of this family
      if (!dup && later(+m.id).some((id) => sf(() => TierList.of(id), null))) continue; // it, or what it evolves into, is on a tier list
      if (Trade5Act.lookalike(m)) continue; // the game's list could not tell them apart
      out.push({ m, grade: dup ? 0 : 1, copies, spare: dup ? copies - Math.max(1, res) : 0, fee: Trade5.fee(m), t: tier(m.id) });
    }
    return out;
  }
  const wallet = (m) => +sf(() => G().walletMoney(G().groupOf(m.reg)), S().money) || 0;
  function plan() {
    if (memo && Date.now() - memo.at < 10_000) return memo.v;
    const N = SheetBreed.needs(), Dx = D(), needs = [], evolve = [], no = [], offer = [];
    const outs = (S().worldOuts || []).filter((o) => o?.mon?.shiny && o.want).map((o) => +o.want), eggs = shinyEggIds().slice(), taken = new Set();
    for (const r of N) {
      // one shiny (or egg, or offer) fills one need: a single Ralts is a Gardevoir or a Gallade, not both
      if (r.pre && !taken.has(r.pre.uid)) { taken.add(r.pre.uid); evolve.push(r); continue; }
      const eg = eggs.findIndex((e) => SheetBreed.path(e, r.base)); if (eg >= 0) { eggs.splice(eg, 1); evolve.push({ ...r, egg: true }); continue; }
      const on = outs.findIndex((id) => SheetBreed.path(id, r.base)); if (on >= 0) { offer.push({ ...r, ask: outs.splice(on, 1)[0] }); continue; }
      const fam = [...new Set([r.base, ...(sf(() => G().familyOf(r.base), []) || []).map(Number)])];
      const stages = fam.filter((id) => id < 1e4 && Dx[id] && !Dx[id].legendary && !Dx[id].mythical && !Dx[id].unique && sf(() => G().questTrade(id, true), false) && sf(() => G().tierIndex(id), 9) <= 2).map((id) => ({ id, steps: SheetBreed.path(id, r.base), t: tier(id), known: !!sf(() => G().normalCaught(id), false) })).filter((x) => x.steps);
      if (!stages.length) { no.push(r); continue; }
      needs.push({ ...r, stages });
    }
    const left = Trade5.left(), slots = Math.max(0, (+C().OFFERS || 3) - (S().worldOuts || []).length), GV = gives(N), used = new Set(), spent = new Map(), room = left.slice(), today = [], wait = [];
    const free = (x) => !used.has(x.m.uid) && (x.grade || (spent.get(+x.m.id) || 0) < x.spare);
    const board = (sf(() => Trade5.board().list, []) || []).filter((o) => o.give_shiny && o.give_id);
    for (const r of needs) {
      let best = null; const opts = [];
      for (const s of r.stages) { if (room[s.t] <= 0) continue;
        // a trainer's offer on the board now: certain, so it wins
        for (const o of board) if (+o.give_id === s.id) for (const g of GV) if (g.t === s.t && free(g) && (o.want_id ? +o.want_id === +g.m.id : !(o.have || []).includes(+g.m.id) && !o.min)) { const v = 2 - g.grade * 0.3; if (!best || v > best.v) best = { v, s, g, o, c: { p: 1 } }; }
        if (s.known) for (const g of GV) if (g.t === s.t && +g.m.id !== s.id && free(g)) { const c = chance(g.m, s.id); if (c.p < 0.15) continue; /* it would hold one of the 3 offers for 3 h for next to nothing */ const v = c.p - g.grade * 0.3 - s.t * 0.03 - s.steps.length * 0.01 - Math.min(0.02, sf(() => W().score(g.m.id), 0) * 0.005); const x = { v, s, g, c }; opts.push(x); if (!best || v > best.v) best = x; }
      }
      if (best && !best.o && pick[best.s.id]) { const y = opts.find((z) => z.s.id === best.s.id && z.g.m.uid === pick[best.s.id]); if (y) best = y; }
      if (!best) { wait.push(r); continue; }
      room[best.s.t]--; used.add(best.g.m.uid); spent.set(+best.g.m.id, (spent.get(+best.g.m.id) || 0) + 1);
      today.push({ ...r, ...best, opts: opts.filter((z) => z.s.id === best.s.id).sort((a, b) => b.v - a.v).slice(0, 12) });
    }
    // what is left, day by day: each day's limit per tier, cheapest stage first
    const caps = sf(() => W().caps(), [5, 2, 1]) || [5, 2, 1], q = wait.map((r) => ({ r, s: r.stages.slice().sort((a, b) => a.t - b.t || b.steps.length * -1 + a.steps.length)[0] })), days = [];
    for (let d = 0; d < 60 && q.length; d++) { const rm = caps.slice(), day = []; for (let i = 0; i < q.length;) { if (rm[q[i].s.t] > 0) { rm[q[i].s.t]--; day.push(q.splice(i, 1)[0]); } else i++; } if (!day.length) break; days.push(day); }
    const v = { today, wait, days, evolve, offer, no, left, caps, slots, needs: N.length, all: N, gives: GV };
    memo = { at: Date.now(), v }; return v;
  }
  // the Wish to swap in for the first need with no trade today: only on his tap, the one going out is named
  const wishes = () => (Array.isArray(S().tradeWish) ? S().tradeWish : []).filter((w) => w.shiny);
  function wish(P) {
    const L = wishes(), max = +C().WISH_MAX || 5, covers = (w) => P.all.some((r) => SheetBreed.path(+w.id, r.base)); // a Wish a sheet needs is never the one to go
    const r = [...P.wait, ...P.today].find((x) => x.stages.some((s) => s.known) && !L.some((w) => x.stages.some((s) => s.id === +w.id))); if (!r) return null;
    const s = r.stages.filter((x) => x.known).sort((a, b) => a.t - b.t || a.steps.length - b.steps.length)[0];
    if (L.length < max) return { r, id: s.id, out: null };
    const out = L.slice().reverse().find((w) => !covers(w)); return out ? { r, id: s.id, out: +out.id } : null;
  }
  const T5 = { main: 'Main', A: 'Team A', B: 'Team B', 'old-main': 'Old Main', 'old-A': 'Old Team A', 'old-B': 'Old Team B' };
  const clean = (id) => sf(() => Casing.names(D()[id]?.name || '#' + id), '#' + id);
  const money = (n) => `₽${Math.round(+n || 0).toLocaleString()}`, pct = (p) => (p >= 0.9995 ? '100%' : `${Math.round(p * 100)}%`);
  const askOf = (x) => `${clean(x.g.m.id)} ✨ Lv ${x.g.m.level} for ${clean(x.s.id)} ✨`;
  function tile(esc) {
    const P = plan(), chip = (t, k = '') => `<span class="n5c${k ? ' ' + k : ''}">${t}</span>`, nm = (id) => esc(clean(id)), sp = (id) => `<img class="t5sp" src="${E.sprite(id)}" width="28" height="28">`;
    const forOf = (r) => { const u = r.uses[0], more = r.uses.length - 1; return chip(`${nm(u.foe)} · ${T5[u.k]}${u.sw ? ' · Swap' : ''}`, u.prep ? 'gold' : '') + (more > 0 ? chip(`+${more} Team${more === 1 ? '' : 's'}`, 'mute') : ''); };
    const goal = (r, id) => (r.miss.length === 1 && +r.miss[0] === +id ? '' : chip(`For ${r.miss.map(nm).join(' + ')}`, 'ok'));
    let b = ''; const rows = [];
    const post = P.today.filter((x) => !x.o), can = post.filter((x) => wallet(x.g.m) >= x.g.fee).slice(0, P.slots);
    for (const x of P.today) { const g = x.g, okM = wallet(g.m) >= g.fee, lab = (y) => `${nm(y.g.m.id)} ✨ Lv ${y.g.m.level} · ${pct(y.c.p)}`, keep = chip(g.grade ? 'Last Copy' : `Spare ×${g.spare}`, g.grade ? 'warn' : 'ok');
      const give = x.o || x.opts.length < 2 ? chip(`Give ${nm(g.m.id)} ✨ Lv ${g.m.level}`) + keep : `<select class="sel g5sel" data-act="tr5-gg" data-k="${x.s.id}">${x.opts.map((y) => `<option value="${esc(y.g.m.uid)}"${y.g.m.uid === g.m.uid ? ' selected' : ''}>Give ${lab(y)}</option>`).join('')}</select>${keep}`;
      const odds = x.o ? chip('On the Board Now', 'live') : chip(`${pct(x.c.p)} Taken${x.c.mid ? ` · ~${x.c.mid} min` : ''}`, x.c.dem === 3 ? 'ok' : 'acc');
      const btn = x.o ? `<button class="btn sm${okM ? ' gold' : ''}" data-act="tr5-accept" data-oid="${esc(x.o.id)}" data-uid="${esc(g.m.uid)}" data-cp="${esc(CopyId.sig(g.m))}" data-gt="${g.grade ? 'last' : 'spare'}" data-fee="${g.fee}" data-ask="${esc(`Trade your ${askOf(x)} Lv ${x.o.give_lv}? Fee ${money(g.fee)}.`)}"${okM ? '' : ' disabled'}>Trade</button>`
        : `<button class="btn sm" data-act="tr5-post" data-want="${x.s.id}" data-uid="${esc(g.m.uid)}" data-cp="${esc(CopyId.sig(g.m))}" data-gt="${g.grade ? 'last' : 'spare'}" data-sh="1" data-fee="${g.fee}" data-ask="${esc(`Post an offer: your ${askOf(x)}? Fee ${money(g.fee)}.${g.grade ? ` It is your last shiny ${clean(g.m.id)}.` : ''}`)}"${okM && P.slots ? '' : ' disabled'}>Post</button>`;
      rows.push(`<div class="t5mon tr5row g5row">${sp(x.s.id)}<div class="t5mb"><div class="t5mt"><b>${nm(x.s.id)} ✨</b>${chip(TS[x.s.t], x.s.t === 2 ? 'gold' : x.s.t === 1 ? 'acc' : '')}${goal(x, x.s.id)}${forOf(x)}</div><div class="t5mt tr5sub">${give}${odds}${chip(`Fee ${money(g.fee)}`, okM ? 'mute' : 'warn')}</div></div>${btn}</div>`); }
    b += rows.slice(0, 3).join('');
    if (!P.today.length) b += `<div class="n5r"><span class="k">Today</span><span class="v">${chip(!P.needs ? 'Nothing Missing' : !P.left.some(Boolean) ? "Today's Trades Used" : !P.wait.length ? 'Nothing Left to Ask For' : 'No Spare Shiny to Give', P.needs && P.wait.length ? 'warn' : 'ok')}</span></div>`;
    if (can.length > 1) { const list = can.map((x) => ({ want: x.s.id, uid: x.g.m.uid, cp: CopyId.sig(x.g.m), gt: x.g.grade ? 'last' : 'spare', sh: 1, fee: x.g.fee }));
      b += `<div class="t5act"><button class="btn gold" data-act="tr5-postall" data-list="${esc(JSON.stringify(list))}" data-ask="${esc(`Post ${can.length} offers?\n\n${can.map((x) => `Your ${askOf(x)} · ${money(x.g.fee)}${x.g.grade ? ' · last copy' : ''}`).join('\n')}\n\nFees in all: ${money(can.reduce((n, x) => n + x.g.fee, 0))}.`)}">Post ${can.length === post.length ? 'All' : 'the First'} ${can.length}</button>${chip('Not Taken in 3 h · Shiny and Fee Come Back', 'mute')}</div>`; }
    if (rows.length > 3) b += `<details class="c5fold" data-k="g5more"><summary class="n5l">Later Today · ${rows.length - 3}</summary>${rows.slice(3).join('')}</details>`;
    const row = (k, v) => `<div class="n5r"><span class="k">${k}</span><span class="v t5chips">${v}</span></div>`;
    if (P.offer.length) b += row('On Offer', P.offer.map((r) => chip(`${nm(r.ask)} ✨`, 'live')).join(''));
    if (P.evolve.length) b += `<div class="g5ev"><div class="n5l">You Have It · Evolve</div><div class="t5chips t5left">${P.evolve.slice(0, 6).map((r) => chip(`${r.egg ? 'Shiny Egg' : nm(r.pre.id) + ' ✨'} → ${nm(r.miss[0])}${r.miss.length > 1 ? ` +${r.miss.length - 1}` : ''}`, 'ok')).join('')}${P.evolve.length > 6 ? chip(`+${P.evolve.length - 6}`, 'mute') : ''}</div></div>`;
    const w = wish(P); if (w) b += row('Wish', `${chip(`${nm(w.id)} ✨ · For ${w.r.miss.map(nm).join(' + ')}`, 'acc')}<button class="btn sm g5w" data-act="tr5-wish" data-id="${w.id}" data-out="${w.out || ''}" data-ask="${esc(w.out ? `Swap your Wish ${clean(w.out)} ✨ for ${clean(w.id)} ✨?` : `Add ${clean(w.id)} ✨ to your Wishes?`)}">${w.out ? `Swap Out ${nm(w.out)}` : 'Add'}</button>`);
    if (P.days.length) b += `<details class="c5fold" data-k="g5days"><summary class="n5l">Next Days · ${P.wait.length}</summary><div class="t5days">${P.days.slice(0, 10).map((d, i) => `<div class="t5dblk"><div class="n5l">${i ? `Day ${i + 1}` : 'Next Reset'}</div><span class="t5chips t5left">${d.map((y) => chip(`<b>${nm(y.s.id)}</b>${+y.s.id === +y.r.base && y.r.miss.length === 1 && +y.r.miss[0] === +y.s.id ? '' : ` · ${y.r.miss.map(nm).join(' + ')}`}`, y.s.t === 2 ? 'gold' : y.s.t === 1 ? 'acc' : '')).join('')}</span></div>`).join('')}</div></details>`;
    return `<section class="n5t t5full g5"><div class="n5h"><h3>Guide Trades Today</h3>${chip('Chances · Game Code', 'mute')}</div>${b}</section>`;
  }
  function swapWish(id, out) {
    if (window.__mega5TradeBusy || document.querySelector('#screen-trade.active')) return 'Wish not changed - the Trades screen is open';
    const s = S(), L = Array.isArray(s.tradeWish) ? s.tradeWish.slice() : []; id = +id; out = +out || 0;
    if (L.some((w) => +w.id === id && w.shiny)) return 'that Wish is already on your list';
    if (out) { const i = L.findIndex((w) => +w.id === out && w.shiny); if (i < 0) return 'Wish not changed - your Wishes changed since the card was drawn'; L.splice(i, 1); }
    else if (L.filter((w) => w.shiny).length >= (+C().WISH_MAX || 5)) return 'Wish not changed - all your Wish slots are full';
    L.push({ id, shiny: true }); s.tradeWish = L; sf(() => E.call('Game.save')); memo = null; sf(() => TradePlan.reset());
    return `Wish: ${clean(id)} ✨ added${out ? `, ${clean(out)} ✨ taken off` : ''} (your tap)`;
  }
  // one phone alert a day, after the game's reset, when there is a guide trade to post
  function tell() {
    if (!sf(() => E.ready(), false) || S().adv?.league) return;
    const next = +sf(() => E.call('Raids.nextDay'), 0) || 0; if (!next) return; const day = String(next);
    if (localStorage.getItem(TOLD) === day) return;
    memo = null; const P = plan(); if (!P.today.length) return;
    try { localStorage.setItem(TOLD, day); } catch (e) { __h('guide5:told', e); }
    sf(() => Notify.send('ready', `Guide Trades: ${P.today.length} Today`, `${P.today.slice(0, 4).map((x) => `${clean(x.s.id)} ✨ for ${clean(x.g.m.id)} ✨`).join(' · ')}. Open Trades to post them.`));
  }
  setInterval(() => sf(tell), 5 * 60_000);
  return { plan, tile, chance, gives, 
    // is this still the trade the card showed: that shiny still free to give, not his last copy unless the card said so, and the one asked for still missing
    old(uid, want, said) {
      SheetBreed.clear(); memo = null; const P = plan(), g = P.gives.find((x) => x.m.uid === uid), nm = (id) => clean(id);
      if (!g) return 'that shiny is not spare any more'; if (said === 'spare' && g.grade) return `it is your last shiny ${nm(g.m.id)} now`;
      if (![...P.today, ...P.wait].some((r) => r.stages.some((s) => s.id === +want))) return `you already have ${nm(want)} ✨, or it is on offer`; return '';
    },
    swapWish, tell, choose(want, uid) { pick[+want] = uid; memo = null; }, clear() { memo = null; } };
})();
