/* ---------------------------------------------------------------------------------------------
 * 5.0 Berries (Command Center): a tile per boost slot, one row per berry (name · effect · count · time left),
 * tap a row to open Use / Fill / stock / Mega's own use. Day Care Berries is one tile.
 * Same information and the same data-act names as 4.0.19 (berry-open, berry-use + its confirm, berry-on, berry-keep,
 * berries, egg-fill, tab).
 * --------------------------------------------------------------------------------------------- */
{
  const berries4 = Views.berries;
  const sf = (f, d = null) => { try { const v = f(); return v === undefined ? d : v; } catch { return d; } };
  const chip = (t, k = '') => `<span class="n5c${k ? ' ' + k : ''}">${t}</span>`;
  const row = (k, v) => `<div class="n5r"><span class="k">${k}</span><span class="v">${v}</span></div>`;
  const tile = (h3, body, x = {}) => `<section class="n5t${x.cls ? ' ' + x.cls : ''}"><div class="n5h"><h3>${h3}</h3>${x.right || ''}</div>${body}</section>`;
  const SLOTS = [['capture', 'Catching'], ['rare', 'Rare Spawns'], ['dex', 'Missing Pokémon'], ['xp', 'XP'], ['money', 'Money'], ['shiny', 'Shiny'], ['roam', 'Roaming Legendaries'], ['horde', 'Hordes']];
  // the long effect (for the confirm, unchanged from 4.0.19) and the short one for the row
  const does = (v) => v.family === 'capture' ? `catch chance ×${v.mult}` : v.only === 'common' ? 'only Common species show up' : v.tier ? `${v.tier === 'rare' ? 'Rare' : 'Uncommon'} species ×${v.mult}` : v.family === 'dex' ? `Pokémon missing from your Pokédex ×${v.mult}` : v.family === 'xp' ? `XP ×${v.mult}` : v.family === 'money' ? `money ×${v.mult}` : v.family === 'shiny' ? `shiny chance ×${v.mult}` : v.family === 'roam' ? `roaming Legendaries ×${v.mult}` : v.family === 'horde' ? `Horde chance ×${v.mult}` : `${v.family} ×${v.mult}`;
  const eff = (v) => v.only === 'common' ? 'Common Only' : v.tier ? `${v.tier === 'rare' ? 'Rare' : 'Uncommon'} ×${v.mult}` : `×${v.mult}`;
  const lastsTxt = (L) => !L ? 'Starts Now · Needs 6 h' : L.up ? `Not Going Down · Last ${Math.round(L.hrs)} h` : `${L.days < 2 ? Math.round(L.days * 24) + ' h' : L.days >= 365 ? '1+ Year' : Math.round(L.days) + ' Days'} Left · −${L.perDay < 10 ? L.perDay.toFixed(1) : Math.round(L.perDay)}/Day`;

  function view(w, esc, prefs) {
    if (!w.ok) return berries4(w, esc, prefs);
    const E = Engine, C = E.get('CONFIG') || {}, BB = C.BUFF_BERRIES || {};
    const nm = (k) => sf(() => DexInfo.itemName(k) || k, k);
    const sn = (k) => String(nm(k)).replace(/ Berry$/, '');
    const cnt = (k) => +sf(() => E.read('Game.itemCount', 0, k), 0) || 0;
    const n = (x) => (+x || 0).toLocaleString();
    const at = (ms) => new Date(Date.now() + ms).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
    const span = (ms) => Berries.span(ms);
    const fams = [...SLOTS.map(([f]) => f), ...[...new Set(Object.values(BB).map((v) => v.family))].filter((f) => !SLOTS.some(([x]) => x === f))];
    const open = prefs?.berry || '', last = sf(() => Berries.last(), '');
    let running = 0, slots = 0, tiles = '';
    for (const fam of fams) {
      const keys = Object.keys(BB).filter((k) => BB[k].family === fam).sort((a, b) => (BB[a].rank || 0) - (BB[b].rank || 0) || BB[a].mult - BB[b].mult); if (!keys.length) continue;
      slots++;
      let body = '', on = null;
      for (const k of keys) {
        const i = Berries.tapInfo(k); if (!i) continue; if (i.same) { running++; on = i; }
        const p = Berries.pref(k), v = BB[k];
        body += `<button class="b5row${i.same ? ' on' : ''}${open === k ? ' open' : ''}" data-act="berry-open" data-k="${esc(k)}"><b>${esc(sn(k))}</b>${chip(esc(eff(v)), 'acc')}${p.off ? chip('Mega Off', 'mute') : ''}<span class="b5q">×${n(i.have)}</span>${i.same ? chip(`${esc(span(i.left))}`, 'live') : chip('Off', 'mute')}<span class="b5ar">${open === k ? '▾' : '▸'}</span></button>`;
        if (open !== k) continue;
        const after1 = i.left + i.one, afterN = i.left + i.can * i.one;
        const lose = i.other ? ` It replaces the ${nm(i.other.key)} that is running (${span(i.other.left)} left) - that time is lost.` : '';
        let o = '';
        if (i.other) o += `<div class="n5need b5in"><span class="lbl">Replaces</span><span class="s">${esc(nm(i.other.key))} · ${esc(span(i.other.left))} Left Is Lost</span></div>`;
        o += row('Running', i.same ? `${chip(`${esc(span(i.left))} Left`, 'live')} Ends ${esc(at(i.left))}` : 'No');
        o += row('Each Berry', `${esc(span(i.one))} · Stacks to ${esc(span(i.cap))}`);
        o += row('Does', esc(does(v).replace(/^\w/, (c) => c.toUpperCase())));
        o += `<div class="c5btns"><button class="btn gold" data-act="berry-use" data-k="${esc(k)}" data-n="1" ${i.can ? '' : 'disabled'} data-ask="${esc(`Use 1 ${nm(k)}?\n\n${does(v)} - it will run ${span(after1)} (ends ${at(after1)}).${lose}\nYou will have ${n(i.have - 1)} left.`)}">${!i.have ? 'None Left' : !i.room ? `At the Limit (${esc(span(i.cap))})` : i.same ? `Add ${esc(span(i.one))} · Use 1` : `Use 1 · ${esc(span(i.one))}`}</button>${i.can > 1 ? `<button class="btn" data-act="berry-use" data-k="${esc(k)}" data-n="${i.can}" data-ask="${esc(`Use ${i.can} ${String(nm(k)).replace(/Berry$/, i.can === 1 ? 'Berry' : 'Berries')}?\n\n${does(v)} - it will run ${span(afterN)} (ends ${at(afterN)}).${lose}\nYou will have ${n(i.have - i.can)} left.`)}">Fill to ${esc(span(afterN))} · Use ${i.can}</button>` : ''}</div>`;
        o += row('Stock', esc(lastsTxt(sf(() => BerryStock.lasts(k, i.have), null))));
        const src = sf(() => BerryStock.SRC[BerryStock.base(k)], '');
        if (src) o += row('Best Source', `<span class="b5src">${String(src).split(' · ').map((s) => chip(esc(s))).join('')}</span>`);
        o += `<div class="b5own"><label class="s5tog"><input type="checkbox" data-act="berry-on" data-k="${esc(k)}" ${p.off ? '' : 'checked'}> Mega May Use</label><label class="b5keep">Mega Keeps <input type="number" min="0" max="9999" inputmode="numeric" data-act="berry-keep" data-k="${esc(k)}" value="${p.keep}"></label></div>`;
        body += `<div class="b5open">${o}</div>`;
      }
      const label = (SLOTS.find(([f]) => f === fam) || [fam, fam])[1];
      tiles += tile(esc(label), body, { cls: 'b5slot' + (on ? ' b5on' : '') + (keys.includes(open) ? ' b5wide' : ''), right: keys.length > 1 ? chip('One at a Time', 'mute') : '' });
    }
    let h = '';
    h += `<section class="n5t b5top"><div class="n5mets b5m"><div><b>${running} of ${slots}</b><span>Slots Running</span></div><div><b>${n(Object.keys(BB).reduce((s, k) => s + cnt(k), 0))}</b><span>Boost Berries</span></div></div><div class="b5topr"><label class="s5tog"><input type="checkbox" data-act="berries" ${Berries.on ? 'checked' : ''}> Mega Uses Boost Berries</label></div>${last ? row('Last', esc(last)) : ''}</section>`;
    h += `<div class="n5g b5grid">${tiles}</div>`;

    // Day Care berries: the minutes come from the game's own table (CONFIG.PENSION.BERRIES), read live
    const P = E.get('Game.S')?.pension || {}, PB = C.PENSION?.BERRIES || {};
    const cap = +(P.open?.eggs ?? 0) || +C.PENSION?.INCUBATOR || 4, eggs = (P.eggs || []).length, room = Math.max(0, cap - eggs);
    const mins = (k) => { const b = PB[k] || {}; const m = +(b.min ?? b.mins ?? b.minutes ?? b.time ?? b.t ?? 0); return m > 0 ? `+${m} min` : 'Time'; };
    const dcK = [...Object.keys(PB), 'belue-berry'].filter((k, i, a) => a.indexOf(k) === i);
    const dlast = (k) => { const L = sf(() => BerryStock.lasts(k, cnt(k)), null); return !L ? '' : L.up ? chip('Not Going Down', 'mute') : chip(`${L.days < 2 ? Math.round(L.days * 24) + ' h' : L.days >= 365 ? '1+ Year' : Math.round(L.days) + ' Days'} Left`, 'mute'); };
    let d = dcK.map((k) => `<div class="b5row flat"><b>${esc(sn(k))}</b>${chip(k === 'belue-berry' ? 'Shiny ×2 · Ditto' : esc(mins(k)) + ' Next Egg', k === 'belue-berry' ? 'gold' : 'acc')}<span class="b5q">×${n(cnt(k))}</span>${dlast(k)}</div>`).join('');
    if (+P.bx > 0) d += row('Ditto', chip('Holding a Belue', 'ok'));
    d += `<div class="c5btns"><button class="btn${room && !DayCare.filling() ? ' gold' : ''}" data-act="egg-fill" data-ask="Fill the incubator? Mega feeds Oran Berries, then Pecha, then Sitrus, and gives Ditto a Belue Berry before each egg, until the incubator is full." ${room && !DayCare.filling() ? '' : 'disabled'}>${DayCare.filling() ? 'Filling…' : room ? `Fill Incubator (${room} Egg${room === 1 ? '' : 's'})` : 'Incubator Full'}</button><button class="btn" data-act="tab" data-tab="care">Open Day Care</button></div>`;
    h += tile('Day Care Berries', d, { right: chip(`Incubator ${eggs} of ${cap}${room ? '' : ' · Full'}`, room ? 'acc' : 'warn') });
    return h;
  }
  Views.berries = (w, esc, prefs) => { try { return view(w, esc, prefs); } catch (e) { __h('berries5', e); return berries4(w, esc, prefs); } };
}
