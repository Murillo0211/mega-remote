/* ---------------------------------------------------------------------------------------------
 * 5.0 Trades (Command Center): Today tile (left today, market, your Wishes), Best Wishes + Daily Plan side by side,
 * Your Offers, Missing Shinies (two columns of one-line rows per tier), Can't Come From Trades.
 * Same information and the same data-act names as 4.0.19 (tp-apply + its confirm, tp-auto).
 * --------------------------------------------------------------------------------------------- */
{
  const tplan4 = Views.tplan;
  const sf = (f, d = null) => { try { const v = f(); return v === undefined ? d : v; } catch { return d; } };
  const chip = (t, k = '') => `<span class="n5c${k ? ' ' + k : ''}">${t}</span>`;
  const row = (k, v) => `<div class="n5r"><span class="k">${k}</span><span class="v">${v}</span></div>`;
  const tile = (h3, body, x = {}) => `<section class="n5t${x.cls ? ' ' + x.cls : ''}"><div class="n5h"><h3>${h3}</h3>${x.right || ''}</div>${body}</section>`;
  const nn2 = (t) => String(t || '').toLowerCase().replace(/[^a-z0-9]/g, '');
  const why5 = (s) => String(s || '').replace(/^Shiny Mega Raids tier (\S+)$/, 'Mega Raids · $1').replace(/^Elite Prep: /, 'Elite Prep · ').replace(/ pick$/, ' Pick');

  function view(w, esc) {
    if (!w.ok) return tplan4(w, esc);
    const E = Engine, P = TradePlan.build(), C = E.get('CONFIG')?.WORLD_TRADE || {}, D = E.get('Game.DEX') || {};
    const T = TradePlan.TIER, TS = ['Common', 'Uncommon', 'Rare+'];
    const sp = (id) => `<img class="t5sp" src="${E.sprite(id)}" width="28" height="28">`;
    const perDay = Math.round((+C.WISH_RATE || 0.032) * (+C.BOARD_SHINY || 0.2) * 1440);
    const S = E.get('Game.S') || {}, wishes = Array.isArray(S.tradeWish) ? S.tradeWish : [];
    const left = [0, 1, 2].map((t) => Math.max(0, (+P.caps[t] || 0) - (+P.used[t] || 0)));
    const acc = (t) => (P.acceptDay ? +P.acceptDay[t] || 0 : perDay * (+P.accept?.[t] || 0));
    const accRow = (n, t) => (P.newRule && t != null && !P.canGive?.[t] ? 'No Accepts Yet · Hold a Shiny of This Tier' : n >= 1 ? `~${Math.round(n * 10) / 10} Accepts per Wish a Day` : (() => { const k = Math.max(1, Math.round(1 / Math.max(n, 1e-6))); return k === 1 ? '1 Accept per Wish a Day' : `1 Accept per Wish / ${k} Days`; })());
    const forOf = (x) => (x.wants || []).filter((n) => nn2(n) !== nn2(x.name));
    // one Pokémon line: picture, name ✨, what it's for, the lists it's on
    const mon = (x, tier = true) => `<div class="t5mon">${sp(x.ask ?? x.root)}<div class="t5mb"><div class="t5mt"><b>${esc(x.name)} ✨</b>${tier ? chip(TS[x.tier] || '?', x.tier === 2 ? 'gold' : x.tier === 1 ? 'acc' : '') : ''}${x.form ? chip('Form', 'mute') : ''}${forOf(x).length ? chip(`For ${esc(forOf(x).slice(0, 3).join(', '))}`, 'ok') : ''}</div><div class="t5why">${x.why.slice(0, 3).map((s) => chip(esc(why5(s)), 'mute')).join('')}</div></div></div>`;
    const MK = P.market, MNAME = ['Quiet', 'Steady', 'Busy', 'Rush'];
    const hhmm = (at) => { const d = new Date(at), t = d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }), day = (x) => new Date(x).toDateString(); return day(at) === day(Date.now()) ? t : day(at) === day(Date.now() + 864e5) ? `Tomorrow ${t}` : `${d.toLocaleDateString([], { weekday: 'short' })} ${t}`; };
    const mkName = (h) => `${MNAME[h.lv] || '?'} ×${Math.round(h.mu * 10) / 10}`;
    const reset = +sf(() => E.call('Raids.nextDay'), 0) || 0;
    const tm = (x) => new Date(x).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
    let h = '';

    // ---- Today ----
    let t = `<div class="n5mets t5m3">${[2, 1, 0].map((i) => `<div><b>${left[i]} of ${P.caps[i]}</b><span>${T[i]} Left</span></div>`).join('')}</div>`;
    t += row('Your Wishes', wishes.length ? `<span class="t5chips">${wishes.map((x) => chip(`${esc(D[x.id]?.name || '#' + x.id)}${x.shiny ? ' ✨' : ''}`, 'acc')).join('')}</span>` : chip('None', 'mute'));
    if (MK) {
      t += row('Market', `${chip(mkName(MK.now), MK.now.lv >= 2 ? 'live' : 'mute')} Until ${hhmm(MK.now.at + 36e5)}`);
      t += row('Next Busy', MK.now.lv >= 2 ? chip('Now', 'live') : MK.next ? `${hhmm(MK.next.at)} · ${mkName(MK.next)}` : 'None in 24 h');
      t += row('Next Rush', MK.now.lv >= 3 ? chip('Now', 'live') : MK.rush ? hhmm(MK.rush.at) : 'None in 24 h');
      t += row('Best Time to Post', `${chip('Busy or Rush · ×2–×3 Accepts', 'gold')}`);
    }
    h += tile('Shiny Trades Today', t, { cls: 't5top', right: reset ? chip(`Resets ${tm(reset)}`, 'mute') : '' });

    // ---- Best Wishes + Daily Plan ----
    const applied = JSON.stringify(wishes.map((x) => +x.id + (x.shiny ? 's' : ''))) === JSON.stringify(P.wishes.map((x) => x.ask + 's'));
    let bw = P.wishes.length ? `<div class="t5cols">${P.wishes.map((x) => mon(x)).join('')}</div>` : row('Wishes', chip('Nothing Missing a Trade Can Give', 'ok'));
    bw += `<div class="t5act"><button class="btn${applied || !P.wishes.length ? '' : ' gold'}" data-act="tp-apply" ${applied || !P.wishes.length ? 'disabled' : ''} data-ask="${esc(`Set your 5 Wishes to: ${P.wishes.map((x) => x.name + ' ✨').join(', ')}?${wishes.length ? `\n\nThis replaces: ${wishes.map((x) => (D[x.id]?.name || x.id) + (x.shiny ? ' ✨' : '')).join(', ')}.` : ''}`)}">${applied ? 'Your Wishes Match the Plan' : 'Use These as My 5 Wishes'}</button>`;
    bw += `<label class="s5tog"><input type="checkbox" data-act="tp-auto" ${sf(() => TradePlan.auto(), false) ? 'checked' : ''}> Keep Wishes on Plan</label></div>`;
    const dayName = (d) => {
      if (!reset) return d === 0 ? 'Now' : `Reset ${d}`;
      if (d === 0) return `Now · Until ${tm(reset)}`;
      const at = reset + (d - 1) * 86400_000, x = new Date(at), today = new Date(), tom = new Date(); tom.setDate(today.getDate() + 1);
      const day = x.toDateString() === today.toDateString() ? 'Today' : x.toDateString() === tom.toDateString() ? 'Tomorrow' : x.toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' });
      return `${day} · From ${tm(at)}`;
    };
    const shown = P.days.slice(0, 7), more = P.days.slice(7).filter(Boolean);
    let dp = '<div class="t5days">' + shown.map((day, d) => !day ? `<div class="t5dblk"><div class="n5l">${dayName(d)}</div>${chip('All Used', 'mute')}</div>` : `<div class="t5dblk"><div class="n5l">${dayName(d)}</div>${day.filter((x) => x.asks.length).map((x) => `<div class="t5day"><span class="k">${TS[x.t]}</span><span class="t5chips">${x.asks.map((a) => { const f = forOf(a); return chip(`<b>${esc(a.name)}</b>${f.length ? ` · ${esc(f[0])}` : ''}`, x.t === 2 ? 'gold' : x.t === 1 ? 'acc' : ''); }).join('')}</span></div>`).join('')}</div>`).join('') + '</div>';
    if (more.length) dp += `<div class="t5more">Then ${more.length} More Day${more.length === 1 ? '' : 's'} · Mostly Rare+ (1 a Day)</div>`;
    h += tile('Best Wishes Now', bw, { cls: 't5full', right: chip('1 Rare+ · 2 Uncommon · 2 Common', 'mute') }) + tile('Daily Plan', dp, { cls: 't5full' });

    // ---- Your Offers (4.0.18: game v0.6.29's offer roll, walked ahead) ----
    { const R = sf(() => OfferRoll.list(), null), DEM = ['No Demand', 'Low Demand', 'In Demand', 'High Demand'], DK = ['mute', 'mute', 'acc', 'ok'];
      const want = (x) => { const id = x.want === 0 ? x.anyId : x.want; return id ? esc(D[id]?.name || '#' + id) : 'Anything'; };
      if (R) h += tile('Your Offers', R.length ? R.map((r) => { const x = r.t, now = Date.now();
        const when = r.capped ? chip(`Back ${hhmm(r.at)} · ${TS[r.tier] || ''} Limit Used`, 'warn') : r.taken ? (r.at <= now ? chip(`Taken ${hhmm(r.at)}`, 'ok') : chip(`Taken ~${hhmm(r.at)}`, 'live')) : chip(`Won't Be Taken · Back ${hhmm(x.expires)}`, 'mute');
        return `<div class="t5mon">${sp(x.mon.id)}<div class="t5mb"><div class="t5mt"><b>${esc(D[x.mon.id]?.name || '#' + x.mon.id)}${x.mon.shiny ? ' ✨' : ''}</b>${chip(`For ${want(x)}`)}${x.dem != null ? chip(DEM[x.dem], DK[x.dem]) : ''}</div><div class="t5why">${when}</div></div></div>`; }).join('') : row('Offers', chip('None Posted', 'mute')), { right: chip('Game Offer Roll · Exact', 'mute') });
    }

    // ---- Missing Shinies ----
    let ms = '';
    for (const ti of [2, 1, 0]) { const L = P.by[ti]; if (!L.length) continue; const days = Math.ceil(L.length / Math.max(1, P.caps[ti]));
      ms += `<div class="t5grp"><div class="n5l">${T[ti]} · ${L.length} Missing</div><span class="t5chips">${chip(`${P.caps[ti]} a Day`)}${chip(`${days} Day${days === 1 ? '' : 's'} Best Case`)}${chip(esc(accRow(acc(ti), ti)) + ' (Game)', 'mute')}</span></div><div class="t5cols">${L.map((x) => mon(x, false)).join('')}</div>`; }
    h += tile('Missing Shinies a Trade Can Give', ms || row('Missing', chip('None', 'ok')), { right: chip(`Shiny in ${P.have} of ${P.total} Families`, 'acc') });

    // ---- Can't Come From Trades ----
    if (P.no.length) {
      const forms = P.no.filter((x) => x.formOnly), legs = P.no.filter((x) => !x.formOnly);
      let c = '';
      if (forms.length) c += `<div class="n5l">Wild-Only Forms · Catch as Itself</div>${forms.map((x) => row(`<b>${esc(x.name)}</b>`, chip(esc(String(x.where || 'not found in the wild data').replace(/^\w/, (s) => s.toUpperCase())), 'mute'))).join('')}`;
      if (legs.length) c += `<div class="n5l">Legendaries and Mythicals · Shiny Raids, Elite Shiny Steps, Mega Raids</div><div class="t5chips t5left">${legs.map((x) => chip(esc(x.name))).join('')}</div>`;
      h += tile('Can\'t Come From Trades', c);
    }
    return h;
  }
  Views.tplan = (w, esc) => { try { return view(w, esc); } catch (e) { __h('tplan5', e); return tplan4(w, esc); } };
}
