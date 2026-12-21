/* ---------------------------------------------------------------------------------------------
 * 5.0 Day Care (Command Center): tiles and one-line rows, no explainer text.
 * Same information as 4.0.19's Day Care: Incubator (eggs, Fill, Hatch, berries, Auto-Collect), Auto-Cycle,
 * Day Care Parents, Shiny Odds (the game's PENSION numbers), Shiny Breeding Priorities.
 * Every button keeps its 4.0.19 data-act, so the click code and its confirms are unchanged.
 * --------------------------------------------------------------------------------------------- */
{
  const care4 = Views.daycare;
  const sf = (f, d = null) => { try { const v = f(); return v === undefined ? d : v; } catch { return d; } };
  const chip = (t, k = '') => `<span class="n5c${k ? ' ' + k : ''}">${t}</span>`;
  const bar = (p, k = '') => `<span class="n5bar${k ? ' ' + k : ''}"><i style="width:${(Math.max(0, Math.min(1, p)) * 100).toFixed(1)}%"></i></span>`;
  const tile = (h3, body, x = {}) => `<section class="n5t${x.cls ? ' ' + x.cls : ''}"><div class="n5h"><h3>${h3}</h3>${x.right || ''}</div>${body}</section>`;
  const row = (k, v) => `<div class="n5r"><span class="k">${k}</span><span class="v">${v}</span></div>`;
  const at = (t) => new Date(t).toLocaleString([], { weekday: 'short', hour: 'numeric', minute: '2-digit' });
  const odds = (r) => `1/${Math.round(1 / r)}`;

  function incubator(esc, E, S, P, C, dc, mine, nm) {
    const it = S.items || {}, cnt = (k) => +it[k] || 0, cap = dc.max || +C.INCUBATOR || 4, room = Math.max(0, cap - dc.used);
    const ready = dc.eggs.filter((e) => e.ready).length, hatched = +(S.stats?.hatched ?? 0);
    let layers = sf(() => (E.read('Game.pensionLayers', []) || []).map((x) => x.mon || x), []) || [];
    const shPar = layers.some((m) => m.shiny), filling = sf(() => DayCare.filling(), false);
    let b = `<div class="n5mets c5m3"><div><b>${+P.bx || 0} of ${+C.SHINY_BERRY_MAX || 4}</b><span>Belue Charges</span></div><div><b>${ready}</b><span>Ready</span></div><div><b>${hatched.toLocaleString()}</b><span>Hatched</span></div></div>`;
    b += '<div class="c5eggs">';
    if (!dc.eggs.length) b += `<div class="n5r"><span class="k">Eggs</span><span class="v">${chip('None', 'mute')}</span></div>`;
    for (const e of dc.eggs) {
      const m = mine.find((x) => x.uid === e.uid), sh = m?.shiny, pct = e.ready ? 1 : 1 - e.left / Math.max(1, e.hatchAt - e.laidAt);
      const tag = sh ? chip('✨ Shiny', 'ok') : sh === false ? chip('Normal', 'mute') : m ? chip(`${odds(m.odds)}${m.sp ? ' · Shiny Parent' : ''}${m.bx ? ' · Belue' : ''}`, m.sp || m.bx ? 'gold' : 'mute') : '';
      b += `<div class="c5egg"><img src="${E.sprite(e.id)}" width="30" height="30" style="${e.ready ? '' : 'filter:grayscale(1);opacity:.55'}"><div class="c5eb"><div class="c5et"><b>${nm(e.id)}</b>${tag}</div>${e.ready ? '' : `<div class="c5ep">${bar(pct)}<span>${DayCare.left(e.left)} · ${at(e.hatchAt)}</span></div>`}</div>${e.ready ? `<button class="btn sm" data-act="m-egg-hatch" data-uid="${esc(e.uid)}">Hatch</button>` : ''}</div>`;
    }
    b += '</div>';
    const fill = !room && !filling ? '' : `<button class="btn${room && !filling ? ' gold' : ''} c5w" data-act="egg-fill" data-ask="Fill the incubator? Mega feeds Oran Berries, then Pecha, then Sitrus, and gives Ditto a Belue Berry before each egg, until the incubator is full." ${room && !filling ? '' : 'disabled'}>${filling ? 'Filling…' : room ? `Fill Incubator (${room} Egg${room === 1 ? '' : 's'})` : 'Incubator Full'}</button>`;
    const all = ready > 1 ? `<button class="btn c5w" data-act="m-egg-hatch" data-uid="">Hatch All Ready (${ready})</button>` : '';
    b += `<div class="c5btns">${all}${fill}</div>`;
    b += `<div class="n5l">Berries Fed</div><div class="c5chips">${chip(`Oran <b>${cnt('berry-oran')}</b>`, 'berry')}${chip(`Pecha <b>${cnt('berry-pecha')}</b>`, 'berry')}${chip(`Sitrus <b>${cnt('berry-sitrus')}</b>`, 'berry')}${chip(`Belue <b>${cnt('belue-berry')}</b> · ${shPar ? 'Each Egg' : 'Kept'}`, shPar ? 'gold' : 'berry')}</div>`;
    b += `<div class="c5chips"><label class="s5tog"><input type="checkbox" data-act="egg-auto" ${sf(() => DayCare.autoOn(), false) ? 'checked' : ''}> Auto-Collect</label></div>`;
    return tile('Incubator', b, { right: chip(`${dc.used} of ${cap}`, dc.full ? 'warn' : 'acc') });
  }

  function parents(esc, E, P, C, dc, nm) {
    const mons = (P.mons || []).map((x) => x?.mon || x).filter(Boolean);
    const layers = sf(() => (E.read('Game.pensionLayers', []) || []).map((x) => x.mon || x), []) || [];
    const eggOf = (id) => { const L = C.LAYS || {}; if (L[id] != null) return +L[id]; const f = sf(() => E.get('Game').familyOf(+id), []) || []; return +(f[0] ?? id); };
    let b = '';
    if (!mons.length) b += row('Parents', chip('None', 'mute'));
    mons.forEach((m, i) => {
      const lays = layers.some((l) => +l.id === +m.id && !!l.shiny === !!m.shiny), ditto = +m.id === 132;
      b += `<div class="n5r c5par"><span class="c5n">${i + 1}</span><span class="v c5pn"><b>${nm(m.id)}</b>${MT(m)}${m.level ? ` <span class="lv">Lv ${m.level}</span>` : ''}</span>${ditto ? chip('Needed for Eggs', 'acc') : lays ? chip(`Lays ${nm(eggOf(m.id))}`, 'ok') : chip('Can\'t Lay', 'mute')}</div>`;
    });
    if (dc.laying) {
      const per = (+C.EGG_MIN || 240) * 60_000, goal = +P.eggGoal || per, prog = +P.egg || 0;
      b += `<div class="n5r"><span class="k">Next Egg</span><span class="v c5ne">${bar(prog / goal)}<span>${dc.full ? 'Waiting for a Free Slot' : dc.nextEgg != null ? DayCare.left(dc.nextEgg) : ''}</span></span></div>`;
    }
    return tile('Day Care Parents', b, { right: chip(`${mons.length} In · ${layers.length} Can Lay`, 'mute') });
  }

  function shinyOdds(E, C) {
    const base = EggPredict.rate(0, 0), par = EggPredict.rate(2, 0), mult = +C.SHINY_BERRY_MULT || 2;
    const layers = sf(() => (E.read('Game.pensionLayers', []) || []).map((x) => x.mon || x), []) || [], shPar = layers.filter((m) => m.shiny).length;
    let b = `<div class="n5mets"><div><b>${odds(base)}</b><span>Normal Parent</span></div><div><b>${odds(base * mult)}</b><span>Normal + Belue</span></div><div class="c5hi"><b>${odds(par)}</b><span>Shiny Parent</span></div><div class="c5hi"><b>${odds(par * mult)}</b><span>Shiny Parent + Belue</span></div></div>`;
    b += row('Shiny Parents Laying', shPar ? chip(`${shPar} of ${layers.length}`, 'ok') : chip(`0 of ${layers.length} · Shiny Parent = ${Math.round(par / base)}×`, 'warn'));
    b += row('Belue', `1 Charge per Egg · Holds ${+C.SHINY_BERRY_MAX || 4}`);
    b += row('Decided', 'When the Egg Hatches');
    return tile('Shiny Odds', b, { right: chip('Game Code', 'mute') });
  }

  // tier labels, short: "Shiny Mega Raids (Megas) · tier S · score 92" -> "Mega Raids · S · 92"
  const short = (l) => String(l || '').replace(/^Shiny Mega Raids \((Megas|Pokémon)\)/, 'Mega Raids').replace(/ tier list\b/, ' List').replace(/ · tier (\S+) · score (\d+)/, ' · $1 · $2').replace(/ raid team$/, ' Raid Team');
  function priorities(esc) {
    const X = sf(() => dcShinyRows(), null); if (!X) return '';
    const { E, D, rows, need, none, done } = X;
    const fam = {}; for (const r of rows) (fam[r.egg] ||= []).push(D[r.base].name);
    const own = (m) => `${esc(Casing.names(D[m.id]?.name || ''))} ✨${+m.rank > 0 ? RK(m.rank) : ' <span class="dim">Unranked</span>'} <span class="lv">Lv ${m.level}</span>`;
    const line = (r, i) => {
      const rest = (r.own || []).filter((m) => !m.shiny).length;
      const shared = fam[r.egg].length > 1 ? ` · Shared With ${esc(fam[r.egg].filter((n) => n !== D[r.base].name).join(', '))}` : '';
      return `<div class="c5fam">${i != null ? `<span class="c5n">${i + 1}</span>` : ''}<img src="${E.sprite(r.base)}" width="30" height="30"><div class="c5fb">
        <div class="c5ft"><b>${esc(Casing.names(D[r.base].name))}</b><span class="c5fo">${r.sh.length ? r.sh.map(own).join(' · ') : '<span class="dim">No Shiny</span>'}</span>${r.inCare ? chip('In Day Care', 'live') : ''}${r.eggs ? chip(`${r.eggs} Shiny Egg${r.eggs > 1 ? 's' : ''}`, 'ok') : ''}${rest ? chip(`+${rest} Normal`, 'mute') : ''}</div>
        <div class="c5chips">${chip(`${esc(r.megasOn[0].name)} · ${esc(short(r.megasOn[0].labels[0]))}`)}${chip(`${esc(D[r.base].name)} · ${esc(short(r.self.labels[0]))}`)}${chip(`Eggs: ${esc(D[r.egg]?.name || '')}${shared}`, 'mute')}</div></div></div>`;
    };
    let b = '';
    if (need.length) b += `<div class="n5l">Board These · 1 Shiny Each</div><div class="c5fams">${need.map(line).join('')}</div>`;
    else b += row('Board These', chip('All Have 2 Shinies', 'ok'));
    if (none.length) b += `<details class="c5fold"><summary class="n5l">No Shiny Yet · ${none.length} · Find in Trades</summary><div class="c5fams">${none.map((r) => line(r)).join('')}</div></details>`;
    if (done.length) b += `<details class="c5fold"><summary class="n5l">Done · ${done.length}</summary><div class="c5chips">${done.map((r) => chip(`✓ ${esc(D[r.base].name)} · ${r.sh.length + r.eggs}${r.eggs ? ` (${r.eggs} Egg)` : ''}`, 'ok')).join('')}</div></details>`;
    return tile('Shiny Breeding Priorities', b, { cls: 'c5pri', right: `<span class="c5chips">${chip(`Board ${need.length}`, 'gold')}${chip(`No Shiny ${none.length}`, 'mute')}${chip(`Done ${done.length}`, 'ok')}</span>` });
  }

  function view(w, esc) {
    if (!w.ok) return care4(w, esc);
    const E = Engine, S = E.get('Game.S') || {}, P = S.pension || {}, C = E.get('CONFIG')?.PENSION || {};
    const nm = (id) => esc(sf(() => Casing.names(E.get('Game.DEX')?.[id]?.name || '#' + id), '#' + id));
    const dc = DayCare.info(), mine = sf(() => EggPredict.eggs(), []) || [];
    const ready = dc.eggs.filter((e) => e.ready).length;
    let h = '';
    if (ready) h += `<div class="n5need"><span class="lbl">Needs You</span><span class="s">${ready} Egg${ready === 1 ? '' : 's'} Ready to Hatch</span><button class="btn gold sm" data-act="m-egg-hatch" data-uid="">${ready > 1 ? 'Hatch All' : 'Hatch'}</button></div>`;
    const cyc = sf(() => DcCycle.card(esc), '') || '';
    h += `<div class="n5g">${sf(() => incubator(esc, E, S, P, C, dc, mine, nm), '')}${cyc}</div>`;
    h += `<div class="n5g">${sf(() => parents(esc, E, P, C, dc, nm), '')}${sf(() => shinyOdds(E, C), '')}</div>`;
    h += sf(() => priorities(esc), '');
    return h;
  }
  Views.daycare = (w, esc) => { try { return view(w, esc); } catch (e) { __h('care5', e); return care4(w, esc); } };
}
