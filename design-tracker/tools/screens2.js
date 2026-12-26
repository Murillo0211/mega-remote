// ---------- 2.0 look: guide index, tier lists, Pokémon with tiers ----------

// Guide sections, in the order the strip shows them
const SECTIONS = [
  ['fights', 'Shiny Fights', (g) => /Shiny Fights/.test(g.group)],
  ['ug', 'Underground', (g) => !!g.ug],
  ['level', 'Leveling', (g) => !!g.farm],
  ['boss', 'World Boss', (g) => /World Boss/.test(g.group)],
];
const everyGuide = () => [...FARMS, ...GUIDES];
const sectionOf = (g) => (SECTIONS.find(([, , f]) => f(g)) || SECTIONS[0])[0];
const builtIn = (g) => Math.max(...(g.farm ? [0] : g.teams.map((t) => t.mons.filter((p) => built(slotOf(g, p))).length)));
const sizeOf = (g) => (g.farm ? 6 : g.teams[0].mons.length);
const soon = (g) => g.opens && Date.now() < Date.parse(g.opens) + 864e5;
const BACK = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg>';
const seg = (items, on, key) => `<div class="seg" role="tablist">${items.map(([k, t, n]) => `<button class="${k === on ? 'on' : ''}" data-${key}="${k}">${esc(t)}${n != null ? `<span class="n">${n}</span>` : ''}</button>`).join('')}</div>`;
const meter = (n, of) => `<span class="meter"><i style="width:${of ? (n / of) * 100 : 0}%" class="${n === of ? 'full' : ''}"></i></span>`;

// A tile per guide: name, built count, open / caught
function guideTile(g) {
  if (g.farm) {
    const lead = mons.length ? carrierOf(g) : null;
    return `<button class="tile" data-guide="${g.id}"><span class="tn">${esc(g.title)}</span><span class="ts">${esc(g.sub)}</span><span class="tc">${lead ? `<span class="c o">Carrier ${esc(lead.n)}</span>` : ''}${showing(g) ? '<span class="c a">In Game</span>' : ''}</span></button>`;
  }
  const n = builtIn(g), of = sizeOf(g), caught = g.mon && copies(g.mon, 1).length;
  const area = g.ug ? (TIERS.find((t) => t.id === 'ug').areas.find((a) => a.area === g.chip) || {}).foes : '';
  return `<button class="tile" data-guide="${g.id}"><span class="tn">${esc(g.chip)}</span>${area ? `<span class="ts">${esc(area)}</span>` : ''}<span class="tb">${meter(n, of)}<span class="tx">${n} of ${of} Built</span></span><span class="tc">${opens(g)}${caught ? '<span class="c o">Caught</span>' : ''}${mine.show?.guide === g.id ? '<span class="c a">In Game</span>' : ''}</span></button>`;
}

function guideList() {
  const q = gQuery.trim().toLowerCase();
  const head = `<div class="top"><h1>Guides</h1><span class="c">${everyGuide().length}</span></div>
    <div class="findbar"><input class="find gfind" type="search" placeholder="Find a Fight or a Pokémon" aria-label="Find a guide" autocomplete="off" autocorrect="off" spellcheck="false" value="${esc(gQuery)}"></div>`;
  if (q) {
    const hits = everyGuide().map((g) => {
      const name = (g.title + ' ' + g.chip).toLowerCase().includes(q);
      const has = g.farm ? g.carriers.find((n) => n.toLowerCase().includes(q)) : g.teams.flatMap((t) => t.mons).find((p) => p.n.toLowerCase().includes(q))?.n;
      return name || has ? { g, has: name ? '' : has } : null;
    }).filter(Boolean);
    return head + `<div class="card list">${hits.map(({ g, has }) => `<button class="lrow" data-guide="${g.id}"><span class="k"><span class="nm">${esc(g.farm ? g.title : g.chip)}</span><span class="m">${esc(SECTIONS.find(([k]) => k === sectionOf(g))[1])}${has ? ` · Uses ${esc(has)}` : ''}</span></span>${g.farm ? '' : `<span class="c ${builtIn(g) === sizeOf(g) ? 'o' : ''}">${builtIn(g)} of ${sizeOf(g)}</span>`}<span class="chev">›</span></button>`).join('') || '<div class="row first m">No Guide Has That</div>'}</div>`;
  }
  const counts = Object.fromEntries(SECTIONS.map(([k]) => [k, everyGuide().filter((g) => sectionOf(g) === k).length]));
  const list = everyGuide().filter((g) => sectionOf(g) === gSection);
  const top = list.filter(soon).sort((a, b) => Date.parse(a.opens) - Date.parse(b.opens));
  const rest = list.filter((g) => !top.includes(g)).sort((a, b) => (builtIn(b) / sizeOf(b)) - (builtIn(a) / sizeOf(a)) || a.chip.localeCompare(b.chip));
  return head + seg(SECTIONS.map(([k, t]) => [k, t, counts[k]]), gSection, 'section')
    + (top.length ? `<h2 class="lbl">Opens Soon</h2><div class="tiles">${top.map(guideTile).join('')}</div>` : '')
    + `<h2 class="lbl">${gSection === 'fights' ? 'Most Built First' : gSection === 'ug' ? 'By Area' : 'Plans'}</h2><div class="tiles">${rest.map(guideTile).join('')}</div>`;
}

// The guide itself: a back bar, then the team
function guidePage(g) {
  const bar = `<div class="back"><button class="bk" data-guides>${BACK}Guides</button><span class="c">${esc(SECTIONS.find(([k]) => k === sectionOf(g))[1])}</span></div>`;
  if (g.farm) return bar + farmScreen(g);
  const best = g.ug ? g.teams.indexOf(ugTeam(g)) : 0;
  const at = Math.min(mine.team[g.id] ?? best, g.teams.length - 1);
  const t = g.teams[at];
  const slots = t.mons.map((p) => ({ p, m: slotOf(g, p) }));
  const done = slots.filter((s) => built(s.m)).length;
  const banned = t.mons.filter((p) => p.ban || p.only);
  const banKey = (p, move) => [g.id, at, p.n, move].join('|');
  const left = t.mons.flatMap((p) => (p.ban || []).map((b) => banKey(p, b))).filter((k) => !mine.bans[k]).length;
  const ax = g.id.startsWith('ax-');
  const rules = ax
    ? [['Taste Lowers Sp. Atk', 'Ban the Special Attacks'], ['Attack ≈ Sp. Atk', 'Ban Nothing'], ['Only Poisons or Burns', 'Keep That Move + One Attack'], ['Always', 'Leave One Damaging Move']]
    : g.ug ? [['Underground', 'Don\'t Ban Moves (Dec 4)']] : null;
  const on = showing(g, at);
  const area = g.ug && TIERS.find((x) => x.id === 'ug').areas.find((a) => a.area === g.chip);
  const stat = t.floor ? [`${t.floor}`, 'Average Floor'] : [`${t.win}%`, ax ? 'Wins the Shiny Fight' : `One Win Every ${t.secs} Sec`];
  return `${bar}
    <div class="hero"><div class="ht"><span class="title">${esc(g.title)}</span>${opens(g)}</div>
      <div class="hs"><span class="stat">${stat[0]}</span><span class="m">${stat[1]}</span>${area ? `<span class="c">${esc(area.foes)}</span>` : ''}</div>
      <div class="src">${g.link ? `<a href="${esc(g.link)}">${esc(g.src)}</a>` : esc(g.src)} · ${esc(g.by)}</div></div>
    ${g.teams.length > 1 ? seg(g.teams.map((x, i) => [String(i), x.name]), String(at), 'team') : ''}
    <div class="card"><div class="hd"><h2>Team</h2><span class="c ${done === slots.length ? 'o' : 'a'}">${done} of ${slots.length} Built</span></div>${
      slots.map(({ p, m }) => {
        const alt = !m && otherPlate(p);
        return `<div class="row"><span class="k">${who(m || p, m)}${p.up ? `<span class="taste">+${STATS[p.up]}</span>` : ''}${alt ? `<div class="m">You Have ${esc(alt.n)}</div>` : ''}</span><span class="v">${m ? `${p.s && !m.s ? '<span class="c">Not Shiny</span>' : ''}${on ? step(m) : built(m) ? '<span class="c o">Built</span>' : ''}${place(m)}` : `<span class="c w">${alt ? 'Other Plate' : 'Not Owned'}</span>`}</span></div>`;
      }).join('')}
      ${!mons.length ? '' : g.ug
    ? `<div class="row"><span class="k">Borders in the Underground</span><button class="btn sm" data-ug>${mine.ugOff ? 'Turn On' : 'Turn Off'}</button></div>`
    : on ? `<div class="row">${frame('prep', 'Blue Border')}<span class="k m">On in Game</span><button class="btn sm" data-hide>Stop</button></div>
      ${g.mon ? `<div class="row"><span class="k">Ready for Raid</span><button class="btn sm ${mine.ready[g.id] === at ? 'go' : ''}" data-ready>${mine.ready[g.id] === at ? 'Ready' : 'Mark Ready'}</button></div>` : ''}`
      : '<button class="btn wide go" data-show>Prep This Team</button>'}</div>
    <div class="card"><div class="hd ${banned.length || rules ? '' : 'only'}"><h2>Moves to Ban</h2>${banned.length ? (left ? `<span class="c w">${left} Left</span>` : '<span class="c o">Done</span>') : `<span class="c">${ax ? 'None in Guide' : 'Not in Guide'}</span>`}</div>${
      banned.map((p) => `<div class="bans"><div>${who(p)}</div>${p.only ? `<div class="m">Ban All Except ${esc(p.only.join(', '))}</div>` : ''}${(p.ban || []).map((b) => `<label class="ban"><input type="checkbox" data-ban="${esc(banKey(p, b))}" ${mine.bans[banKey(p, b)] ? 'checked' : ''}><span>${esc(b)}</span></label>`).join('')}</div>`).join('')}
      ${rules ? `<details><summary>Axsiom's Rules</summary>${rules.map(([k, v]) => `<div class="row"><span class="k m">${esc(k)}</span><span class="v">${esc(v)}</span></div>`).join('')}</details>` : ''}</div>
    <div class="card"><div class="hd only"><h2>Auto Switch</h2><span class="c">Not in Guide</span></div></div>`;
}

// ---------- Tier lists ----------
const TIER_COLOR = { S: '#ff7f7f', A: '#ffb36b', B: '#ffdf6b', C: '#a6e37a', D: '#7fbfff', F: '#a9a9c8' };
const tierName = (n) => TIER_ALIAS[n] || n;
// Your best copy for a tier list name (Arceus and Genesect: any plate or drive)
const bestFor = (n) => {
  const g = tierName(n);
  const pool = /^(Arceus|Genesect)$/.test(g) ? mons.filter((m) => m.n === g || m.n.startsWith(g + ' (')) : mons.filter((m) => m.n === g);
  return [...pool].sort((a, b) => b.s - a.s || better(a, b))[0];
};
const tierOf = (m) => {
  for (const t of TIERS) for (const [k, , list] of t.tiers || []) if (list.some((n) => { const g = tierName(n); return m.n === g || (/^(Arceus|Genesect)$/.test(g) && m.n.startsWith(g + ' (')); })) return { t, k };
  for (const t of TIERS) for (const [label, list] of t.tops || []) { const i = list.findIndex((n) => tierName(n) === m.n); if (i >= 0) return { t, k: `#${i + 1}`, label }; }
  return null;
};
const pill = (n) => {
  const m = bestFor(n);
  if (tierMine && !m) return '';
  return `<span class="pill ${m ? (built(m) ? 'built' : 'own') : 'none'}"><span class="pn">${esc(n)}</span>${m ? `${m.s ? STAR : ''}${built(m) ? '<span class="ok">✓</span>' : `${rank(m.r)}<span class="lv">${m.l}</span>`}` : ''}</span>`;
};
const ranked = (list) => `<div class="ranked">${list.map((n, i) => { const p = pill(n); return p ? `<div class="rr"><span class="rn">${i + 1}</span>${p}</div>` : ''; }).join('')}</div>`;

function tierScreen() {
  const t = TIERS.find((x) => x.id === tierTab) || TIERS[0];
  const owned = (list) => list.filter((n) => bestFor(n)).length;
  const all = [...(t.tiers || []).flatMap((x) => x[2]), ...(t.tops || []).flatMap((x) => x[1])];
  const uniq = [...new Set(all)];
  const head = `<div class="top"><h1>Tier Lists</h1><span class="c a">destryyy · Dec 25</span></div>`
    + seg(TIERS.map((x) => [x.id, x.chip]), t.id, 'tier')
    + `<div class="srcbar"><div><span class="nm">${esc(t.title)}</span><div class="m">${esc(t.what)} · ${esc(t.setup)}</div></div><a class="btn sm" href="${esc(t.link)}">Post</a></div>
    <div class="srcline"><span class="c">${esc(t.by)}</span><span class="c">${esc(t.date)}</span><span class="c">Game ${esc(t.game)}</span><span class="sp"></span>${mons.length ? `<button class="chip sm ${tierMine ? 'on' : ''}" data-mine>${tierMine ? 'Mine Only' : 'All'} · ${owned(uniq)} of ${uniq.length} Owned</button>` : ''}</div>`;
  let body = '';
  if (t.tiers) body += `<div class="tl">${t.tiers.map(([k, label, list]) => { const ps = list.map(pill).join(''); return `<div class="tr"><div class="tk" style="background:${TIER_COLOR[k]}"><b>${k}</b><span>${esc(label)}</span></div><div class="tp">${ps || '<span class="m">None Owned</span>'}</div></div>`; }).join('')}</div>`;
  if (t.areas) body += t.areas.map((a) => {
    const g = GUIDES.find((x) => x.ug && x.chip === a.area);
    return `<div class="card"><div class="hd"><h2>${esc(a.area)}</h2><span class="m sm">${esc(a.foes)}</span></div>${a.teams.map((x) => `<div class="ugt"><div class="ugh"><span class="nm">${esc(x.label)}</span>${x.best ? '<span class="c o">His Pick</span>' : ''}<span class="sp"></span><span class="stat sm">${x.floor}</span><span class="m">Floor</span></div><div class="tp">${x.mons.map(([n, up]) => pill(n).replace('</span></span>', `</span>${up ? `<span class="taste">+${STATS[up]}</span>` : ''}</span>`) || `<span class="pill none"><span class="pn">${esc(n)}</span></span>`).join('')}</div></div>`).join('')}${g ? `<button class="btn wide" data-guide="${g.id}">Open ${esc(a.area)} Guide</button>` : ''}</div>`;
  }).join('');
  if (t.tops) body = t.tops.map(([label, list]) => `<div class="card"><div class="hd"><h2>${esc(label)}</h2><span class="c">${owned(list)} of ${list.length} Owned</span></div>${ranked(list)}</div>`).join('') + body;
  if (t.start) body += `<div class="card"><div class="row first"><span class="k">Start Floor</span><span class="v">${esc(t.start.replace('Start at ', ''))}</span></div></div>`;
  if (t.notes) body += `<div class="card"><div class="hd"><h2>His Rules</h2></div>${t.notes.map(([k, v]) => `<div class="row"><span class="k m">${esc(k)}</span><span class="v">${esc(v)}</span></div>`).join('')}</div>`;
  return head + body;
}
