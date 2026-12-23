/* ---------------------------------------------------------------------------------------------
 * 5.0 Trades upgrades (Jimmy, Dec 20-21: all 8 ideas + Create Offer; Dec 21 2:34 AM PT: Mega presses the game's trade
 * screen buttons only after his tap + one confirm). Read from game v0.6.292 (Game Reader + bundle, Dec 21):
 *  - world offers = WorldTrade.board({regs, view, ok, mine, mineShiny, wish}), the same call the game's trade screen makes
 *    (regs = Game.regionOfDex of each open story region, ok = tradeable species), minus save.worldTaken
 *  - accepting costs round(Game.tradeFee(the Pokémon you give) / 2) from that Pokémon's region wallet (Game.walletMoney)
 *  - posting: same fee, at most 3 offers out (save.worldOuts), time to be taken = WorldTrade.delayMin(mon, want) min
 *    (nobody takes it above 60); shiny offers roll in ticks and live 180 min
 *  - shiny trades left today = WorldTrade.caps()[tier] - save.worldDay.ns[tier] (read only: never countShiny or day())
 * Nothing here changes the game; the presses live in Trade5.act (after the look is approved).
 * --------------------------------------------------------------------------------------------- */
const Trade5 = (() => {
  const E = Engine, KEY = 'mega-tr5';
  const sf = (f, d = null) => { try { const v = f(); return v === undefined ? d : v; } catch { return d; } };
  const G = () => E.get('Game'), S = () => E.get('Game.S') || {}, D = () => E.get('Game.DEX') || {}, W = () => E.get('WorldTrade');
  let ui = sf(() => JSON.parse(localStorage.getItem(KEY) || '{}'), {}) || {};
  ui = { f: { missing: true, shiny: false, tier: false, fits: false, hide: false, pay: true }, sort: 'deal', more: false, sh: false, want: 0, give: '', q: '', ...ui };
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(ui)); } catch (__e) { __h('tr5:save', __e); } };
  const TS = ['Common', 'Uncommon', 'Rare+'];
  const tierOf = (id) => Math.min(2, +sf(() => W().tier(+id), sf(() => G().tierIndex(+id), 0)) || 0);
  const paris = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris' }).format(new Date());
  // shiny trades you can still receive today, per tier (the game's caps minus today's count; read only)
  function left() {
    const caps = sf(() => W().caps(), [5, 2, 1]) || [5, 2, 1], d = S().worldDay, used = d && d.d === paris() ? d.ns || [0, 0, 0] : [0, 0, 0];
    // game v0.6.292: a shiny out counts on the tier of the shiny you GIVE, and only if posted today (o.day, Paris date)
    const today = paris(), outs = (S().worldOuts || []).filter((o) => o?.mon?.shiny && (o.day || today) === today);
    return [0, 1, 2].map((t) => Math.max(0, (+caps[t] || 0) - (+used[t] || 0) - outs.filter((o) => tierOf(o.mon.id) === t).length));
  }
  function tradeable() {
    const g = G(), last = sf(() => g.roadLastUid(), null);
    return (S().mons || []).filter((m) => m?.uid && !sf(() => g.tradeBlock(m, { last }), 'x'));
  }
  function okSpecies(id) {
    const x = D()[id]; if (!x || x.legendary || x.mythical || x.unique || x.mega) return false;
    return !!sf(() => G().questTrade(id, false), false);
  }
  let cache = null;
  function board() {
    const now = Date.now(); if (cache && now - cache.at < (cache.full ? 15_000 : 4_000)) return cache; // short at first: the game fills older minutes of the board in idle time
    const g = G(), w = W(); if (!g || !w) return { at: now, list: [], mine: [] };
    const regs = [...new Set((E.get('STORY')?.REGIONS || []).filter((t) => t.open && t.dex).map((t) => sf(() => g.regionOfDex(t.dex[0]))).filter(Boolean))];
    const mine = tradeable(), taken = new Set((S().worldTaken || []).map((x) => x.id));
    const list = sf(() => w.board({ regs, view: 'all', ok: okSpecies, mine: [...new Set(mine.map((m) => m.id))], mineShiny: [...new Set(mine.filter((m) => m.shiny).map((m) => m.id))], wish: S().tradeWish || [] }), []) || [];
    const prevN = cache?.list?.length || 0;
    cache = { at: now, list: list.filter((o) => o?.world && !taken.has(o.id) && Date.parse(o.expires_at) > now), mine };
    cache.full = prevN > 0 && Math.abs(cache.list.length - prevN) < prevN * 0.1;
    return cache;
  }
  const owned = (id, shiny) => (S().mons || []).filter((m) => +m.id === +id && !!m.shiny === !!shiny);
  const shinyGot = (id) => !!sf(() => G().shinyGot(+id), owned(id, true).length > 0);
  const caught = (id) => !!(S().dex?.[id]?.caught || S().dex?.[id]?.n || owned(id, false).length);
  const fee = (m) => Math.round((+sf(() => G().tradeFee(m), 0) || 0) / 2);
  const wallet = (m) => +sf(() => G().walletMoney(G().groupOf(m.reg)), S().money) || 0;
  // one offer, read for Jimmy: what you get, what you give (your copies, spares first), the fee, the tags.
  // Everything per-Pokémon is worked out once per board read (ctx), so ~4,000 offers read in a few ms.
  function ctx() {
    if (cache.ctx) return cache.ctx;
    const cnt = new Map(), byKey = new Map(), team = new Set(S().team || []), tier = new Map(), sg = new Map();
    for (const m of S().mons || []) { const k = m.id + (m.shiny ? 's' : ''); cnt.set(k, (cnt.get(k) || 0) + 1); }
    for (const m of cache.mine) { const k = m.id + (m.shiny ? 's' : ''); if (!byKey.has(k)) byKey.set(k, []); byKey.get(k).push(m); }
    const T = (id) => { if (!tier.has(id)) tier.set(id, tierOf(id)); return tier.get(id); };
    const shinyOf = (id) => { if (!sg.has(id)) sg.set(id, shinyGot(id)); return sg.get(id); };
    return (cache.ctx = { cnt, byKey, team, T, shinyOf, left: left(), shinies: cache.mine.filter((m) => m.shiny) });
  }
  function read(o) {
    const c = ctx(), got = o.give_id, sh = !!o.give_shiny, t = c.T(got);
    const cands = o.want_id ? c.byKey.get(o.want_id + (sh ? 's' : '')) || [] : sh ? c.shinies.filter((m) => c.T(m.id) === t && !(o.have || []).includes(+m.id)) : [];
    const pay = cands.map((m) => ({ m, last: (c.cnt.get(m.id + (m.shiny ? 's' : '')) || 0) <= 1, team: c.team.has(m.uid) }))
      .sort((a, b) => a.last - b.last || a.team - b.team || a.m.level - b.m.level);
    const use = pay[0] || null, missing = sh ? !c.shinyOf(got) : !caught(got), tl = sf(() => TierList.of(+got), null);
    const fits = !sh || c.left[t] > 0, f = use ? fee(use.m) : 0, can = !!use && !use.last && !use.team && wallet(use.m) >= f;
    const score = (missing ? 100 : 0) + (missing && tl ? 50 : 0) + (sh ? 20 : 0) + (can ? 30 : 0) - (use?.last ? 60 : 0) - (fits ? 0 : 80);
    return { o, got, sh, t, pay, use, missing, tl, fits, fee: f, can, score, ends: Date.parse(o.expires_at) };
  }
  function offers() {
    const B = board(); if (!B.reads) B.reads = B.list.map((o) => read(o)); let L = B.reads.slice();
    const F = ui.f;
    if (F.missing) L = L.filter((x) => x.missing);
    if (F.hide) L = L.filter((x) => !(x.sh ? ctx().shinyOf(x.got) : caught(x.got)));
    if (F.tier) L = L.filter((x) => x.tl);
    if (F.shiny) L = L.filter((x) => x.sh);
    if (F.fits) L = L.filter((x) => x.fits);
    if (F.pay) L = L.filter((x) => x.use);
    L.sort(ui.sort === 'ends' ? (a, b) => a.ends - b.ends : (a, b) => b.score - a.score || a.ends - b.ends);
    return { all: B.list.length, list: L };
  }
  const clock = (at) => new Date(at).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  const mins = (n) => (n >= 60 ? `${Math.floor(n / 60)} h${n % 60 ? ` ${Math.round(n % 60)} min` : ''}` : `${Math.max(1, Math.round(n))} min`);
  const money = (n) => `₽${Math.round(+n || 0).toLocaleString()}`;

  function tiles(esc) {
    const chip = (t, k = '') => `<span class="n5c${k ? ' ' + k : ''}">${t}</span>`;
    const nm = (id) => esc(sf(() => Casing.names(D()[id]?.name || '#' + id), '#' + id));
    const sp = (id) => `<img class="t5sp" src="${E.sprite(id)}" width="28" height="28">`;
    const tile = (h3, body, right = '') => `<section class="n5t t5full"><div class="n5h"><h3>${h3}</h3>${right}</div>${body}</section>`;
    const tog = (k, l) => `<button class="n5c${ui.f[k] ? ' acc' : ''}" data-act="tr5-f" data-k="${k}">${l}</button>`;
    let h = '';
    // ---- Offers Now ----
    { const { all, list } = offers(), show = ui.more ? list.slice(0, 60) : list.slice(0, 8);
      let b = `<div class="t5chips tr5f">${tog('missing', 'Missing Only')}${tog('hide', 'Hide Owned')}${tog('tier', 'On a Tier List')}${tog('shiny', 'Shiny')}${tog('fits', "Fits Today's Limit")}${tog('pay', 'Can Pay')}
        <span class="tr5gap"></span><button class="n5c${ui.sort === 'deal' ? ' acc' : ''}" data-act="tr5-sort" data-k="deal">Best Deal</button><button class="n5c${ui.sort === 'ends' ? ' acc' : ''}" data-act="tr5-sort" data-k="ends">Ends Soon</button></div>`;
      b += show.length ? show.map((x) => {
        const u = x.use, lock = !u ? chip('None to Give', 'mute') : u.last ? chip('Last Copy', 'warn') : u.team ? chip('On Team', 'warn') : chip(`Spare ×${x.pay.filter((p) => !p.last && !p.team).length}`, 'ok');
        const give = u ? `${nm(u.m.id)}${MT(u.m)} · Lv ${u.m.level}` : x.o.want_id ? nm(x.o.want_id) + (x.sh ? ' ✨' : '') : `Any ${TS[x.t]} Shiny`;
        const ask = u ? `Trade your ${words(give)} to ${x.o.owner_name} for ${words(nm(x.got))}${x.sh ? ' ✨' : ''} Lv ${x.o.give_lv}? Fee ${money(x.fee)}.` : '';
        return `<div class="t5mon tr5row">${sp(x.got)}<div class="t5mb"><div class="t5mt"><b>${nm(x.got)}${x.sh ? ' ✨' : ''}</b> <span class="lv">Lv ${x.o.give_lv}</span>${chip(TS[x.t], x.t === 2 ? 'gold' : x.t === 1 ? 'acc' : '')}${x.missing ? chip('Missing', 'live') : ''}${x.tl ? chip(esc(x.tl.short || 'Tier List'), 'acc') : ''}${x.sh && !x.fits ? chip('Limit Used', 'warn') : ''}</div>
          <div class="t5mt tr5sub">${chip(`Give ${give}`)}${lock}${u ? chip(`Fee ${money(x.fee)}`, 'mute') : ''}${chip(`Ends ${clock(x.ends)}`, 'mute')}</div></div>
          ${u ? `<button class="btn sm${x.can && x.fits ? ' gold' : ''}" data-act="tr5-accept" data-oid="${esc(x.o.id)}" data-uid="${esc(u.m.uid)}" data-cp="${esc(CopyId.sig(u.m))}" data-fee="${x.fee}" data-ask="${esc(ask)}"${x.can && x.fits ? '' : ' disabled'}>Trade</button>` : ''}</div>`;
      }).join('') : `<div class="n5r"><span class="k">Offers</span><span class="v">${chip('None Match', 'mute')}</span></div>`;
      if (list.length > show.length || ui.more) b += `<div class="t5act"><button class="btn sm" data-act="tr5-more">${ui.more ? 'Show Fewer' : `Show All ${list.length}`}</button></div>`;
      h += tile('Offers Now', b, chip(`${list.length} of ${all}`, 'mute'));
    }
    // ---- Create Offer ----
    { const B = board(), outs = (S().worldOuts || []).length, MAX = 3, sh = !!ui.sh;
      const wants = createWants(), want = +ui.want || wants[0]?.id || 0;
      const gives = want ? B.mine.filter((m) => !!m.shiny === sh && tierOf(m.id) === tierOf(want) && +m.id !== +want).map((m) => ({ m, n: owned(m.id, m.shiny).length, team: (S().team || []).includes(m.uid) }))
        .sort((a, b) => (a.n <= 1) - (b.n <= 1) || a.team - b.team || b.n - a.n || a.m.level - b.m.level) : [];
      const g = gives.find((x) => x.m.uid === ui.give) || gives.find((x) => x.n > 1 && !x.team) || null;
      let b = `<div class="t5chips"><button class="n5c${sh ? '' : ' acc'}" data-act="tr5-sh" data-v="0">Normal</button><button class="n5c${sh ? ' acc' : ''}" data-act="tr5-sh" data-v="1">Shiny</button></div>`;
      b += `<div class="tr5fld"><span class="n5l">You Want</span><select class="sel" data-act="tr5-want">${wants.slice(0, 80).map((x) => `<option value="${x.id}"${x.id === want ? ' selected' : ''}>${nm(x.id)}${sh ? ' ✨' : ''} · ${TS[tierOf(x.id)]}${x.tag ? ' · ' + esc(x.tag) : ''}</option>`).join('')}</select></div>`;
      b += `<div class="tr5fld"><span class="n5l">You Give</span><select class="sel" data-act="tr5-give">${gives.slice(0, 80).map((x) => `<option value="${esc(x.m.uid)}"${g && x.m.uid === g.m.uid ? ' selected' : ''}>${nm(x.m.id)}${x.m.shiny ? ' ✨' : ''}${x.m.rank ? ' ' + (ROMAN[x.m.rank] || '') : ''} · Lv ${x.m.level} · ${x.n <= 1 ? 'Last Copy' : x.team ? 'On Team' : `Spare ×${x.n - 1}`}</option>`).join('') || '<option>None of the Same Rarity</option>'}</select></div>`;
      if (g && want) {
        const d = sh ? null : +sf(() => W().delayMin(g.m, want), 0), f = fee(g.m);
        b += `<div class="t5chips">${chip(sh ? 'Taken: Rolls Every Few Min · Lives 3 h' : d > 60 ? "Won't Be Taken" : `Taken in ~${mins(d)}`, sh ? 'mute' : d > 60 ? 'warn' : 'ok')}${chip(`Offer ${Math.min(MAX, outs + 1)} of ${MAX}`)}${chip(`Fee ${money(f)}`, 'mute')}</div>`;
        const ask = `Post an offer: your ${words(nm(g.m.id))}${g.m.shiny ? ' ✨' : ''} Lv ${g.m.level} for ${words(nm(want))}${sh ? ' ✨' : ''}? Fee ${money(f)}.`;
        const ok = outs < MAX && (sh || d <= 60) && g.n > 1 && !g.team;
        b += `<div class="t5act"><button class="btn${ok ? ' gold' : ''}" data-act="tr5-post" data-want="${want}" data-uid="${esc(g.m.uid)}" data-cp="${esc(CopyId.sig(g.m))}" data-sh="${sh ? 1 : 0}" data-fee="${f}" data-ask="${esc(ask)}"${ok ? '' : ' disabled'}>Post Offer</button></div>`;
      }
      h += tile('Create Offer', b, chip(`${outs} of ${MAX} Out`, outs >= MAX ? 'warn' : 'mute'));
    }
    return h;
  }
  const words = (s) => String(s || '').replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
  // what to ask for: missing shinies on a list first (the Trades plan), then missing Pokédex entries, then the rest
  function createWants() {
    const mk = (ui.sh ? 's' : 'n') + '|' + ui.q; if (cache?.wants?.k === mk) return cache.wants.v;
    const v = createWants0(); if (cache) cache.wants = { k: mk, v }; return v;
  }
  function createWants0() {
    const sh = !!ui.sh, out = [], seen = new Set(), add = (id, tag) => { id = +id; if (!id || seen.has(id) || !okSpecies(id) || tierOf(id) > 2) return; seen.add(id); out.push({ id, tag }); };
    if (sh) { const P = sf(() => TradePlan.build(), null); for (const t of [2, 1, 0]) for (const x of P?.by?.[t] || []) add(x.ask ?? x.root, 'Missing'); }
    const ids = Object.keys(D()).map(Number).filter((id) => id < 1e4);
    for (const id of ids) if (!(sh ? shinyGot(id) : caught(id))) add(id, 'Missing');
    ids.map((id) => [id, String(D()[id]?.name || '')]).sort((a, b) => a[1].localeCompare(b[1])).forEach(([id]) => add(id, null));
    if (ui.q) { const q = ui.q.toLowerCase(); return out.filter((x) => (D()[x.id]?.name || '').toLowerCase().includes(q)); }
    return out;
  }
  function onClick(t) {
    const a = t.dataset.act, k = t.dataset.k;
    if (a === 'tr5-f') { ui.f[k] = !ui.f[k]; ui.more = false; }
    else if (a === 'tr5-sort') ui.sort = k === 'ends' ? 'ends' : 'deal';
    else if (a === 'tr5-more') ui.more = !ui.more;
    else if (a === 'tr5-sh') { ui.sh = t.dataset.v === '1'; ui.want = 0; ui.give = ''; }
    else return false;
    save(); return true;
  }
  function onChange(t) {
    const a = t.dataset.act;
    if (a === 'tr5-want') { ui.want = +t.value || 0; ui.give = ''; }
    else if (a === 'tr5-give') ui.give = String(t.value || '');
    else return false;
    save(); return true;
  }
  return { tiles, offers, board, left, onClick, onChange, read, fee, get ui() { return ui; } };
})();
