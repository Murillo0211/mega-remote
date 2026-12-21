# 5.0 Pokédex + PC (Jimmy approved Trades, Dec 21 1:09 AM PT): new markup for Mirror's dexGrid, box and detail, the
# Pokédex search box, and DexView's header. Same data-act / data-mq / data-msel names, so the click code is unchanged.
def _swap(m, start, end_marker):
    i = m.index(start); assert m.count(start) == 1, start
    j = m.index(end_marker, i)
    return i, j

DEXGRID = r'''  function dexGrid(w, esc) {
    const regs = (w.regions || []).filter((r) => r.open && r.dex); if (!regs.length) return '';
    const R = regs.find((r) => r.key === ui.dex.reg) || regs[regs.length - 1]; ui.dex.reg = R.key;
    const owned = E.read('Game.ownedMons', []) || [], shiny = new Set(owned.filter((m) => m.shiny).map((m) => +m.id));
    const hunts = new Set(Plan.goals.filter((g) => !g.done && ['shinyWild', 'shinyBreed'].includes(g.type)).map((g) => +(g.target || g.foe)));
    const ids = DexInfo.regionIds(R.key), reg = (id) => World.dex.registered(id);
    // beta.31: counts as the game counts them (species), forms on their own
    const spIds = DexInfo.speciesIds(R.key), spSet = new Set(spIds), fIds = ids.filter((id) => !spSet.has(id));
    const list = ids.filter((id) => ui.dex.f === 'all' || (ui.dex.f === 'missing' && !reg(id) && spSet.has(id)) || (ui.dex.f === 'formmiss' && !reg(id) && !spSet.has(id)) || (ui.dex.f === 'notown' && reg(id) && spSet.has(id) && !ownsNow(id)) || (ui.dex.f === 'noshiny' && !shiny.has(+id)) || (ui.dex.f === 'shiny' && shiny.has(+id)) || (ui.dex.f === 'hunt' && hunts.has(+id)));
    const F = [['all', 'All'], ['missing', 'Missing'], ['notown', 'Not Owned'], ['formmiss', 'Missing Forms'], ['noshiny', 'No Shiny Yet'], ['shiny', '✨ Have Shiny'], ['hunt', '🎯 Hunting']];
    const pill = (r) => { const l = DexInfo.speciesIds(r.key), n = l.filter(reg).length; return `<button class="d5reg${r.key === R.key ? ' on' : ''}${n >= l.length ? ' full' : ''}" data-act="m-dex-reg" data-v="${r.key}"><b>${esc(r.name)}</b><span>${n} of ${l.length}</span><i style="width:${(100 * n / Math.max(1, l.length)).toFixed(1)}%"></i></button>`; };
    const nS = spIds.filter(reg).length, nSh = ids.filter((id) => shiny.has(+id)).length;
    const cell = (id) => `<div class="d5c${reg(id) ? '' : ' un'}" data-act="dexinfo" data-id="${id}">${shiny.has(+id) ? '<span class="d5k">✨</span>' : hunts.has(+id) ? '<span class="d5k">🎯</span>' : ''}<img src="${E.sprite(id)}" loading="lazy"><b>${esc(nmRaw(id))}</b><span>#${id % 10000}</span></div>`;
    return `<section class="n5t d5head"><div class="d5regs">${regs.map(pill).join('')}</div>
      <div class="n5mets d5m"><div><b>${nS} of ${spIds.length}</b><span>${esc(R.name)} Species</span></div>${fIds.length ? `<div><b>${fIds.filter(reg).length} of ${fIds.length}</b><span>Forms · Extra</span></div>` : ''}<div><b>${nSh}</b><span>✨ Shiny</span></div><div><b>${hunts.size}</b><span>🎯 Hunting</span></div></div>
      <div class="d5f">${F.map(([k, l]) => `<button class="n5c${ui.dex.f === k ? ' acc' : ''}" data-act="m-dex-f" data-v="${k}">${l}</button>`).join('')}</div></section>
      <section class="n5t"><div class="n5h"><h3>${esc(R.name)} · ${(F.find(([k]) => k === ui.dex.f) || F[0])[1]}</h3><span class="n5c mute">${list.length} Shown</span></div>
      <div class="d5grid">${list.slice(0, ui.dex.show).map(cell).join('') || '<span class="n5c mute">Nothing Here</span>'}</div>
      ${list.length > ui.dex.show ? `<button class="btn d5more" data-act="m-dex-more">Show More (${list.length - ui.dex.show})</button>` : ''}
      <div class="d5key"><span class="n5c mute">Dark = Not Registered</span><span class="n5c mute">✨ Shiny</span><span class="n5c mute">🎯 Hunting</span></div></section>`;
  }
'''

BOX = r'''  function box(esc) {
    const B = ui.box, all = boxRows(), q = B.q.trim().toLowerCase();
    let list = all.filter(({ m, where }) => (!q || nmRaw(m.id).toLowerCase().includes(q)) && (!B.type || (D()[m.id]?.types || []).includes(B.type))
      && (B.f === 'all' || (B.f === 'shiny' && m.shiny) || (B.f === 'l100' && m.level >= 100) || (B.f === 'under100' && m.level < 100) || (B.f === 'ranked' && m.rank) || (B.f === 'busy' && where)));
    const SO = { level: (a, b) => b.m.level - a.m.level || (b.m.rank || 0) - (a.m.rank || 0), newest: (a, b) => (b.m.caughtAt || 0) - (a.m.caughtAt || 0), rank: (a, b) => (b.m.rank || 0) - (a.m.rank || 0) || b.m.level - a.m.level, name: (a, b) => nmRaw(a.m.id).localeCompare(nmRaw(b.m.id)) || b.m.level - a.m.level, dex: (a, b) => (a.m.id % 10000) - (b.m.id % 10000) || a.m.id - b.m.id };
    list.sort(SO[B.sort] || SO.level);
    const ic = { t: ['⚔️', 'Team'], u: ['⛏️', 'Underground'], d: ['🥚', 'Day Care'] };
    const F = [['all', 'All'], ['shiny', '✨ Shiny'], ['l100', 'Lv 100'], ['under100', 'Under 100'], ['ranked', 'Ranked'], ['busy', 'Team / Away']];
    let h = detail(esc);
    h += `<section class="n5t p5head"><div class="n5mets p5m"><div><b>${all.length.toLocaleString()}</b><span>Pokémon</span></div><div><b>${all.filter((x) => x.m.shiny).length}</b><span>✨ Shiny</span></div><div><b>${all.filter((x) => x.m.level >= 100).length}</b><span>Lv 100</span></div><div><b>${all.filter((x) => x.m.rank).length}</b><span>Ranked</span></div></div>
      <div class="p5bar"><input class="q" data-mq="box" list="box-list" autocomplete="off" value="${esc(B.q)}" placeholder="Search by Name"><datalist id="box-list">${[...new Set(all.map(({ m }) => nmRaw(m.id)))].sort().map((n) => `<option value="${esc(n)}"></option>`).join('')}</datalist>
      <select class="sel" data-msel="sort">${[['level', 'Sort: Level'], ['newest', 'Sort: Newest'], ['rank', 'Sort: Rank'], ['name', 'Sort: Name'], ['dex', 'Sort: Pokédex No.']].map(([k, l]) => `<option value="${k}" ${B.sort === k ? 'selected' : ''}>${l}</option>`).join('')}</select>
      <select class="sel" data-msel="type"><option value="">All Types</option>${TYPES.map((t) => `<option value="${t}" ${B.type === t ? 'selected' : ''}>${cap1(t)}</option>`).join('')}</select></div>
      <div class="d5f">${F.map(([k, l]) => `<button class="n5c${B.f === k ? ' acc' : ''}" data-act="m-box-f" data-v="${k}">${l}</button>`).join('')}</div></section>
      <section class="n5t"><div class="n5h"><h3>PC Box</h3><span class="n5c mute">${list.length.toLocaleString()} Shown</span></div>
      <div class="p5list">${list.slice(0, B.show).map(({ m, where, buddy }) => `<div class="p5r${B.sel === m.uid ? ' on' : ''}" data-act="m-box-open" data-uid="${esc(m.uid)}"><img src="${E.sprite(m.id)}" loading="lazy"><span class="p5n"><b>${esc(nmRaw(m.id))}</b>${MT(m)}</span><span class="lv">Lv ${m.level}</span>${buddy ? '<span class="p5w" title="Buddy">💛</span>' : ''}${ic[where] ? `<span class="p5w" title="${ic[where][1]}">${ic[where][0]}</span>` : ''}</div>`).join('') || '<span class="n5c mute">Nothing Matches</span>'}</div>
      ${list.length > B.show ? `<button class="btn d5more" data-act="m-box-more">Show More (${list.length - B.show})</button>` : ''}</section>`;
    return h;
  }
  function detail(esc) {
    const uid = ui.box.sel; if (!uid) return '';
    const S0 = S(), care = (S0.pension?.mons || []).map((x) => x?.mon || x).filter(Boolean);
    const under = E.read('Game.underMons', []) || [];
    const m = E.read('Game.getMon', null, uid) || care.find((x) => x.uid === uid) || under.find((x) => x.uid === uid);
    if (!m) { ui.box.sel = null; return ''; }
    const d = D()[m.id] || {}, st = E.read('Game.statsOf', null, m) || {}, cap = +E.read('Game.capFor', 100, m) || 100;
    const where = (S0.team || []).includes(uid) ? 'On Your Team' : under.some((x) => x.uid === uid) ? 'In the Underground' : care.some((x) => x.uid === uid) ? 'In the Day Care' : 'In Your PC';
    const stats = ['hp', 'atk', 'def', 'spa', 'spd', 'spe'].map((k) => Math.round(+st[k] || 0)), mx = Math.max(...stats, 1), names = ['HP', 'Atk', 'Def', 'SpA', 'SpD', 'Spe'];
    const lvGoal = Plan.goals.some((g) => !g.done && g.type === 'level' && (g.uids || []).includes(uid));
    const team = (S0.team || []).map((u) => E.read('Game.getMon', null, u)).filter(Boolean);
    const c = (t, k = '') => `<span class="n5c${k ? ' ' + k : ''}">${t}</span>`;
    return `<section class="n5t p5sel"><div class="p5hero">${sp(m.id, 64)}<div class="p5hb"><div class="p5hn"><b>${esc(d.name || '#' + m.id)}</b>${MT(m)} <span class="lv">Lv ${m.level}</span>${S0.buddy?.uid === uid ? ' 💛' : ''}</div><div class="p5chips">${(d.types || []).map((t) => c(cap1(t), 'acc')).join('')}${d.genus ? c(esc(d.genus), 'mute') : ''}${c(where, where === 'In Your PC' ? 'mute' : 'live')}</div></div><button class="btn sm p5x" data-act="m-box-close">✕</button></div>
      <div class="p5two"><div>${row('Level', `${m.level}${cap > m.level ? ` · Cap ${cap}` : ''}`)}${row('Rank', m.rank ? RK(m.rank) : 'Unranked')}${m.where ? row('Caught', `${esc(Casing.names(m.where))}${m.caughtAt ? ` · ${new Date(m.caughtAt).toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' })}` : ''}`) : ''}${m.ot ? row('From', esc(m.ot)) : ''}</div>
      <div class="p5stats">${stats.map((v, i) => `<div class="p5s"><span>${names[i]}</span><span class="n5bar"><i style="width:${(100 * v / mx).toFixed(0)}%"></i></span><b>${v}</b></div>`).join('')}</div></div>
      ${where === 'In Your PC' ? (team.length < 6 ? `<button class="btn gold n5go" data-act="m-box-team" data-uid="${esc(uid)}" data-out="">Add to Team</button>`
        : `<div class="n5l">Put in Team · Replace</div><div class="p5team">${team.map((t) => `<div class="p5r" data-act="m-box-team" data-uid="${esc(uid)}" data-out="${esc(t.uid)}"><img src="${E.sprite(t.id)}"><span class="p5n"><b>${esc(nmRaw(t.id))}</b></span></div>`).join('')}</div>`) : ''}
      ${m.level < cap ? (lvGoal ? row('Level Up', c('In Your Queue', 'live')) : `<button class="btn n5go" data-act="m-box-level" data-uid="${esc(uid)}">Level to ${cap}</button>`) : ''}</section>`;
  }
'''

HERO = r'''    o += `<section class="n5t d5hero"><img src="${Engine.sprite(id)}" width="88" height="88"><div class="d5hb"><div class="d5hn"><b>${esc(h.name)}</b><span class="lv">#${D[id]?.num ?? id}</span></div>
      <div class="d5hc">${h.types.map((t) => `<span class="n5c acc">${esc(String(t).replace(/^\w/, (c) => c.toUpperCase()))}</span>`).join('')}${h.legendary ? '<span class="n5c gold">Legendary</span>' : h.mythical ? '<span class="n5c gold">Mythical</span>' : ''}${h.registered ? '<span class="n5c ok">Registered</span>' : `<span class="n5c warn">Not Registered${h.state && h.state !== 'unknown' ? ' · ' + esc(h.state) : ''}</span>`}${h.owned ? `<span class="n5c">You Own ${h.owned}</span>` : ''}${!h.registered && DexInfo.availableNow(id) ? `<span class="n5c live">${esc(DexInfo.availableNow(id))}</span>` : ''}</div></div></section><!--dex-yours-->`;
'''

def mirror5(m, rep):
    i, j = _swap(m, "  function dexGrid(w, esc) {\n", "  function shinyCard(id, esc) {")
    m = m[:i] + DEXGRID + m[j:]
    i, j = _swap(m, "  function box(esc) {\n    const B = ui.box", "  function putInTeam(uid, out) {")
    m = m[:i] + BOX + m[j:]
    # DexView header
    a = "    o += `<div class=\"card\"><div style=\"display:flex;gap:14px;align-items:center\">\n      <img src=\"${Engine.sprite(id)}\" width=\"96\""
    i = m.index(a); assert m.count(a) == 1
    j = m.index("<!--dex-yours-->`;\n", i) + len("<!--dex-yours-->`;\n")
    m = m[:i] + HERO + m[j:]
    m = rep(m, 'placeholder="Search a Pokémon - tap one to see how to get it"', 'placeholder="Search a Pokémon"')
    m = rep(m, """    h += `<div class="note"><span class="ok">Green frame</span> = can be caught right now (wild under the current time and weather, a special encounter whose conditions are met, or an open legendary zone).</div>`;\n""", "")
    k = "    h += `<div class=\"note dim\">Counts are the game's: a region's species"
    i = m.index(k); j = m.index("\n", i) + 1; m = m[:i] + m[j:]
    m = rep(m, '<button class="btn sm" data-act="dexback" style="margin:0 0 10px">‹ Back to the Pokédex</button>', '<button class="btn sm d5back" data-act="dexback">‹ Pokédex</button>')
    return m

SHINY = r'''  function shinyCard(id, esc) {
    let sw = { owned: false, ways: [] }; try { sw = GoalTypes.shinyWays(+id); } catch (__e) { __h('67-mirror:152', __e); }
    const hunt = Plan.goals.find((g) => !g.done && ['shinyWild', 'shinyBreed'].includes(g.type) && +(g.target || g.foe) === +id);
    let h = `<div class="card d5shiny"><h3>✨ Shiny ${esc(nmRaw(id))}</h3>`;
    if (sw.owned) h += row('Shiny', '<span class="n5c ok">You Have One</span>');
    else if (hunt) h += row('Hunting', `<span class="n5c live">${esc(Plan.label(hunt))}</span>`);
    else if (!sw.ways.length) h += row('Ways', '<span class="n5c mute">None Yet · Not in the Wild, No Shiny to Breed</span>');
    else sw.ways.forEach((w, i) => { h += `<div class="d5way"><div class="d5wh"><span class="n5c ${i ? 'mute' : 'gold'}">${sw.ways.length > 1 ? (i ? 'Or' : 'Fastest') : 'Way'}</span>${w.hours ? `<span class="n5c">Avg ${hm(w.hours * 3.6e6)}${w.phase ? ` · ${esc(w.phase)}` : ''}</span>` : ''}</div><div class="d5wt">${esc(Casing.names(w.text))}</div>
      ${w.way === 'raid' ? `<button class="btn n5go" data-act="m-shiny-add" data-id="${id}" data-way="${i}">Use the Shiny Raid</button>` : `<button class="btn${i ? '' : ' gold'} n5go" data-act="m-shiny-add" data-id="${id}" data-way="${i}">Hunt Shiny</button>`}</div>`; });
    return h + `</div>`;
  }
'''

def mirror5b(m, rep):
    i, j = _swap(m, "  function shinyCard(id, esc) {\n", "  function shinyAdd(id, way) {")
    m = m[:i] + SHINY + m[j:]
    # Discord tier lists on a Pokémon's page: one row per Pokémon, its lists as chips (sheet · tier · score)
    m = rep(m, """  const li = (x) => `<div style="margin-top:6px"><b>${esc(x.name)}</b>${x.labels.length ? x.labels.map((l) => `<div class="ok" style="font-size:var(--t-s)">${esc(l)}</div>`).join('') : '<div class="dim" style="font-size:var(--t-s)">Not on any Discord tier list</div>'}</div>`;""",
        """  const sh5 = (l) => String(l || '').replace(/^Shiny Mega Raids \\((Megas|Pokémon)\\)/, 'Mega Raids').replace(/ tier list\\b/, ' List').replace(/ · tier (\\S+) · score (\\d+)/, ' · $1 · $2');
  const li = (x) => `<div class="d5tl"><b>${esc(x.name)}</b><span class="d5tc">${x.labels.length ? x.labels.map((l) => `<span class="n5c ok">${esc(sh5(l))}</span>`).join('') : '<span class="n5c mute">Not on a List</span>'}</span></div>`;""")
    m = rep(m, """    ${d.self.length ? d.self.map(li).join('') : '<div class="dim">This Pokémon and its evolutions are not on any Discord tier list.</div>'}
    ${d.megas.length ? `<div class="bslot" style="margin-top:10px">Mega${d.megas.length > 1 ? 's' : ''}</div>${d.megas.map(li).join('')}` : '<div class="dim" style="font-size:var(--t-s);margin-top:8px">No Mega in this family.</div>'}</div>`;""",
        """    ${d.self.length ? d.self.map(li).join('') : '<div class="d5tl"><b>Family</b><span class="d5tc"><span class="n5c mute">Not on a List</span></span></div>'}
    ${d.megas.length ? `<div class="n5l">Mega${d.megas.length > 1 ? 's' : ''}</div>${d.megas.map(li).join('')}` : '<div class="d5tl"><b>Mega</b><span class="d5tc"><span class="n5c mute">None in Family</span></span></div>'}</div>`;""")
    m = rep(m, "  let h = `<div class=\"card\"><h3>Yours · ${all.length} cop", "  let h = `<div class=\"card d5yours\"><h3>Yours · ${all.length} cop")
    return m

def mirror5c(m, rep):
    # Pokédex search hits: the same cells as the grid, with Registered / Catch Now / Missing as a chip
    return rep(m, """      else h += `<div class="grid">${hits.map((p) => tile(p.id, World.dex.registered(p.id) ? '<br><span class="ok">✓</span>' : '<br><span class="dim">missing</span>')).join('')}</div>`;""",
        """      else h += `<section class="n5t"><div class="n5h"><h3>Search · ${esc(prefs.q)}</h3><span class="n5c mute">${hits.length} Found</span></div><div class="d5grid">${hits.map((p) => { const r = World.dex.registered(p.id), now = r ? null : DexInfo.availableNow(p.id); return `<div class="d5c${r ? '' : ' un'}" data-act="dexinfo" data-id="${p.id}"><img src="${Engine.sprite(p.id)}" loading="lazy"><b>${esc(p.name || '#' + p.id)}</b>${r ? '<span class="n5c ok">✓</span>' : now ? '<span class="n5c live">Catch Now</span>' : '<span class="n5c mute">Missing</span>'}</div>`; }).join('')}</div></section>`;""")
