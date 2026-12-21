# 5.0 Sim › Legendary Mega Raid: header tile, the plan (the same Raid tile as Now), backup stages as rows, suggested chips
def lmr5(m):
    a = m.index("  function card(esc) {\n    const r = R(), Dx = D(), x = info(), now = safe(() => r.boss(), null)")
    b = m.index("    return h + '</div>';\n  }\n  // for the phone", a) + len("    return h + '</div>';\n  }\n")
    new = r"""  function card(esc) {
    const r = R(), Dx = D(), x = info(), now = safe(() => r.boss(), null);
    const chip = (t, k = '') => `<span class="n5c${k ? ' ' + k : ''}">${t}</span>`, row = (k, v) => `<div class="n5r"><span class="k">${k}</span><span class="v">${v}</span></div>`;
    if (!r || !safe(() => r.unlocked(), false)) return `<section class="n5t"><div class="n5h"><h3>Legendary Mega Raid</h3></div>${row('Opens', 'After the Kalos League')}</section>`;
    const mine = E.read('Game.allMons', []) || [], ownsSp = (id) => mine.some((m) => baseOf(m.id) === baseOf(id));
    let h = '';
    if (now) { const st = +safe(() => r.nextStep(now), 0) || 0; h += `<section class="n5t"><div class="n5h"><h3>This Week</h3>${chip('Open', 'live')}</div><div class="n5big">${esc(nameOf(now))}</div>${row('Next', st === 7 ? 'Capture' : st === 0 ? chip('All Done', 'ok') : NAME[st])}${row('Open Until', esc(hr(opensAt() - 6 * 86_400_000)))}</section>`; }
    if (!x) return h + `<section class="n5t"><div class="n5h"><h3>Next Raid</h3></div>${row('Announced', 'Wednesday')}</section>`;
    h += `<section class="n5t"><div class="n5h"><h3>Next Week</h3>${x.owned ? chip('Entry ✓', 'ok') : chip(`Needs ${esc(x.baseName)}`, 'warn')}</div><div class="n5big">${esc(x.name)} <span class="mute">· ${esc(x.types)}</span></div>${row('Opens', esc(when(x.at)))}${row('Closes', esc(hr(x.at + 86_400_000)))}</section>`;
    const plan = (() => { try { return RaidGoal.raid()?.boss === x.boss && Views.__raidTile ? Views.__raidTile(esc) : ''; } catch (__e) { __h('lmrnext:plan', __e); return ''; } })();
    let bk = '';
    for (const s of ORDER) {
      const v = x.res?.st?.[s], isDone = x.done.has(s), live = x.busy && x.prog?.stage === s;
      const right = isDone ? chip('Done ✓', 'ok') : v ? chip(`${Math.round(v.w * 100)}%`, v.w >= 0.6 ? 'ok' : v.w >= 0.25 ? 'gold' : 'warn') : chip(live ? 'Searching' : !x.owned ? 'Waits for Entry' : x.busy ? 'In Line' : 'Not Searched', live ? 'live' : 'mute');
      bk += row(`<b>${NAME[s]}</b>${v && !isDone ? ` <span class="mute">${v.nm.map(esc).join(', ')}</span>` : ''}`, right);
    }
    const todo = ORDER.filter((s) => !x.done.has(s)), can = x.owned && todo.length && !x.busy;
    if (x.err && !x.busy) bk += `<div class="n5r"><span class="k warn">${esc(x.err)}</span></div>`;
    const btn = `<button class="btn sm" data-act="lmr-find" ${can ? '' : 'disabled'}>${x.busy ? `Searching${x.prog ? ` ${NAME[x.prog.stage]} (${x.prog.i} of ${x.prog.of})` : ''}…` : x.res ? 'Search Again' : 'Find Teams Now'}</button>`;
    const bTile = `<section class="n5t"><div class="n5h"><h3>${plan ? 'Backup · Engine Pick per Stage' : 'Every Stage'}</h3>${btn}</div>${bk}${x.res ? `<div class="mute n5sub">Searched ${esc(new Date(x.res.at).toLocaleString([], { weekday: 'short', hour: 'numeric', minute: '2-digit' }))} · Game's Engine</div>` : ''}</section>`;
    const tips = (safe(() => r.tips(x.boss), []) || []).map(Number).filter((id) => Dx[id]);
    const tTile = tips.length ? `<section class="n5t"><div class="n5h"><h3>Game's Suggestions · You Have ${tips.filter(ownsSp).length} of ${tips.length}</h3></div><div class="n5chips">${tips.map((id) => chip(esc(nameOf(id)) + (ownsSp(id) ? ' ✓' : ''), ownsSp(id) ? 'ok' : 'mute')).join('')}</div></section>` : '';
    return `<div class="n5g">${h}</div><div class="n5g">${plan || ''}${bTile}</div>${tTile}`;
  }
"""
    return m[:a] + new + m[b:]
