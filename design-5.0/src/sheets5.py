# 5.0 Elite Team Sheets: same data, new markup (tiles, one-line member rows with a status chip, stage chips,
# replacement rows with odds chips). Applied to the body of eliteSheetsCard.
def sheets5(m, rep):
    a = m.index('function eliteSheetsCard(esc) {'); b = m.index('\n}\n// beta.78', a)
    f = m[a:b]
    def line(prefix, new):
        nonlocal f
        i = f.index(prefix); j = f.index('\n', i)
        # a template that spans two lines (team): take through the next line too when asked
        f = f[:i] + new + f[j:]
    # member status: a chip instead of a sentence
    f = f.replace("  const rk = (m) => RK1(+m.rank || 0);", "  const rk = (m) => RK1(+m.rank || 0).replace('unranked', 'Unranked');")
    f = f.replace("""    const L = copies(id); if (!L.length) return '<span class="dim">○ not owned</span>';""",
                  """    const L = copies(id); if (!L.length) return '<span class="n5c mute">Not Owned</span>';""")
    f = f.replace("""      if (!bs) return `<span class="warn">◐ yours: ${rk(ba)} (not shiny) · no shiny yet</span>`;""",
                  """      if (!bs) return `<span class="n5c warn">No Shiny · Yours ${rk(ba)}</span>`;""")
    f = f.replace("""      return r >= 5 ? `<span class="ok" style="font-weight:800">✓ yours: ${RK1(5)} ✨</span>${other(bs) ? `<span class="dim">${other(bs)}</span>` : ''}` : `<span class="warn">◐ shiny: ${rk(bs)} ✨ · ${5 - r} rank${5 - r === 1 ? '' : 's'} to go${other(bs)}</span>`;""",
                  """      return r >= 5 ? `<span class="n5c ok">${RK1(5)} ✨ ✓</span>` : `<span class="n5c warn">✨ ${rk(bs)} · ${5 - r} to Go</span>`;""")
    f = f.replace("""    return r >= 5 ? `<span class="ok" style="font-weight:800">✓ yours: ${RK1(5)}${ba.shiny ? ' ✨' : ''}</span>` : `<span class="warn">◐ yours: ${rk(ba)}${ba.shiny ? ' ✨' : ''} · ${5 - r} rank${5 - r === 1 ? '' : 's'} to go</span>`;""",
                  """    return r >= 5 ? `<span class="n5c ok">${RK1(5)}${ba.shiny ? ' ✨' : ''} ✓</span>` : `<span class="n5c warn">${rk(ba)}${ba.shiny ? ' ✨' : ''} · ${5 - r} to Go</span>`;""")
    # the open panel: labels only
    f = f.replace("""<div>Working on: <b>${esc(nmm)}</b> ${RK1(r)} · Lv ${m.level}${shinyNeeded && m.shiny ? ' <span class="dim">(the shiny one - the sheet uses shinies)</span>' : ''}</div>${others.length ? `<div class="dim">Your other${others.length > 1 ? 's' : ''}: ${others.map((x) => `${esc(nm(x.id))}${x.shiny ? ' ✨' : ''} ${rk(x)}`).join(', ')}</div>` : ''}`;""",
                  """<div><b>${esc(nmm)}</b> ${RK1(r)} <span class="lv">Lv ${m.level}</span></div>${others.length ? `<div class="mute">Also: ${others.map((x) => `${esc(nm(x.id))}${x.shiny ? ' ✨' : ''} ${rk(x)}`).join(', ')}</div>` : ''}`;""")
    f = f.replace("""<div style="font-size:var(--t-s);padding:6px 0 4px 44px;border-left:2px solid var(--gold);margin:4px 0 4px 18px">""", """<div class="es5panel">""")
    f = f.replace("""return `<div class="dim" style="font-size:var(--t-s);padding:6px 0 2px 44px">You don't have one yet${D[id]?.legendary || D[id]?.mythical ? '' : ' - the Trades tab can tell you how to ask for it'}.</div>`;""",
                  """return `<div class="es5panel mute">Not Owned${D[id]?.legendary || D[id]?.mythical ? '' : ' · Trades Tab'}</div>`;""")
    f = f.replace("""    if (r >= 5) h += `<div class="ok" style="margin-top:4px">✓ ${RK1(5)} · done</div>`;""", """    if (r >= 5) h += `<div style="margin-top:4px"><span class="n5c ok">${RK1(5)} ✓</span></div>`;""")
    f = f.replace("""const vsNote = () => { if (saidVs) return ''; saidVs = true; return '<div class="dim" style="font-size:var(--t-xs);margin-top:4px">(+4) or (−4) = points vs the team without the swap.</div>'; };""",
                  """const vsNote = () => '';""")
    # team: taste short, moves-off count, one status chip; stage chips
    i = f.index('  const team = (T) =>'); j = f.index('\n  const repl = ', i)
    f = f[:i] + r"""  const tasteOf = (m) => { const p = String(m.taste || '').split(' · '); return { t: p[0] === 'neutral' ? 'Neutral' : p[0].replace(/\+20% /, '+').replace(/ \/ −20% /, ' −'), off: p.slice(1).join(' · ').replace(/ turned off$/, '') }; };
  const stages = (st) => `<div class="n5chips es5st">${ST.map(([w, l]) => `<span class="n5c${st[w] == null ? ' mute' : st[w] >= 0.6 ? ' ok' : st[w] >= 0.25 ? ' gold' : ' warn'}${w === 6 ? ' cap' : ''}">${w === 6 ? l : 'Elite ' + l} <b>${pc(st[w])}</b></span>`).join('')}</div>`;
  const team = (T) => stages(T.st) + `<div class="n5l">${doneN(T)} of ${T.team.length} Built</div>` + T.team.map((m, i) => { const k = `${T.key}:t${i}`, x = tasteOf(m), nOff = x.off ? x.off.split(', ').length : 0;
    return row(k, m.id, !m.normalLegend, `<div class="n5r es5m${openKey === k ? ' on' : ''}"><span class="k"><b>${esc(nm(m.id))}</b>${m.normalLegend ? ' <span class="n5c mute">Normal</span>' : ' ✨'} <span class="mute">${esc(x.t)}</span>${nOff ? ` <span class="n5c mute" title="${esc(x.off)}">${nOff} Move${nOff === 1 ? '' : 's'} Off</span>` : ''}</span><span class="v">${badge(m.id, !m.normalLegend)}<span class="mute es5car">${openKey === k ? '▴' : '▾'}</span></span></div>`) + (openKey === k && x.off ? `<div class="es5panel mute">Moves Off: ${esc(x.off)}</div>` : ''); }).join('');""" + f[j:]
    i = f.index('  const repl = '); j = f.index('\n', i)
    f = f[:i] + r"""  const repl = (L, base, legShiny, tk) => L.length ? L.map((r, i) => { const shinyNeeded = r.own ? !!r.m?.shiny : legShiny || !(D[r.to]?.legendary || D[r.to]?.mythical), k = `${tk}:r${i}`;
    const odds = r.st[6] == null && r.ax != null ? `<span class="n5c mute">Axsiom ${Math.round(r.ax)}%</span>${playing && SheetMaker.gx.row === `${tk}:${r.from}>${r.to}` ? ' <span class="n5c live">Playing</span>' : ''}` : `<span class="n5c${r.st[6] >= 0.6 ? ' ok' : r.st[6] >= 0.25 ? ' gold' : ' warn'}">Capture <b>${pc(r.st[6])}</b>${dpp(r.st[6], base[6])}</span>`;
    return row(k, r.to, shinyNeeded, `<div class="n5r es5r"><span class="k"><span class="mute">${esc(nm(r.from))} →</span> <b>${esc(nm(r.to))}</b>${r.own ? ` <span class="n5c mute">Your Box${r.m?.shiny ? '' : ' · Not Shiny'}</span>` : ''}</span><span class="v">${badge(r.to, shinyNeeded)}${odds}${tk && sheetTeam(S, `${tk}+r${i}`) ? buildBtn(`${tk}+r${i}`).replace(' gold', '').replace('margin:0;flex:none', 'margin:0;flex:none') : ''}</span></div>`)
      + (openKey === k && r.st[6] != null ? `<div class="es5panel mute">Elite IV ${pc(r.st[4])}${dpp(r.st[4], base[4])} · Elite V ${pc(r.st[5])}${dpp(r.st[5], base[5])} · Capture ${pc(r.st[6])} · Game's Engine, 200 Fights${r.ax != null ? ` · Axsiom ${Math.round(r.ax)}%` : ''}</div>` : ''); }).join('') : '<div class="n5r"><span class="k mute">None in Reach</span></div>';""" + f[j:]
    i = f.index('  const megas = '); j = f.index('\n', i)
    f = f[:i] + r"""  const megas = (L, base, tk) => L.map((r, i) => row(`${tk}:m${i}`, r.id, true, `<div class="n5r es5r"><span class="k"><b>${esc(nm(r.id))}</b> <span class="mute">${esc(r.note)}</span></span><span class="v">${badge(r.id, true)}<span class="n5c${r.st[6] >= 0.6 ? ' ok' : r.st[6] >= 0.25 ? ' gold' : ' warn'}">Capture <b>${pc(r.st[6])}</b>${dpp(r.st[6], base[6])}</span></span></div>`)).join('');""" + f[j:]
    i = f.index('  const axTag = '); j = f.index('\n', i)
    f = f[:i] + r"""  const axTag = (T) => T?.unchecked ? `<div class="n5chips"><span class="n5c">Axsiom's Guide</span><span class="n5c mute">His Sim ${Math.round(T.ax ?? 0)}%</span>${playing ? '<span class="n5c live">Playing Now</span>' : '<span class="n5c warn">Not Played Yet</span>'}</div>` : T?.src === 'axsiom' ? `<div class="n5chips"><span class="n5c">Axsiom's Guide</span><span class="n5c ok">Engine ${Math.round((T.st?.[6] || 0) * 100)}%</span>${T.ax != null ? `<span class="n5c mute">His Sim ${Math.round(T.ax)}%</span>` : ''}${T.was != null ? `<span class="n5c mute">Mega's Team ${Math.round(T.was * 100)}%</span>` : ''}</div>` : '';""" + f[j:]
    # sections become tiles
    i = f.index('  const sec = (t, tk, sub = \'\') => {'); j = f.index('\n  };\n', i) + len('\n  };\n')
    f = f[:i] + r"""  const sec = (t, tk, sub = '') => {
    if (!tk) return `</section><section class="n5t es5t"><div class="n5h"><h3>${t}</h3></div>${sub}`;
    const tag = rgHas ? (rgIs(tk) ? ' <span class="n5c ok">Raid Plan</span>' : ' <span class="n5c mute">Backup</span>') : '';
    const inP = (() => { try { return ElitePrep.has(S.id, tk); } catch { return false; } })();
    return `</section><section class="n5t es5t"><div class="n5h"><h3>${t}${tag}</h3>${inP ? `<button class="btn sm" data-act="ep-show">${rgIs(tk) ? 'Your Raid Plan ✓' : 'In Elite Prep ✓'}</button>` : `<button class="btn sm gold" data-act="ep-add" data-boss="${esc(String(S.id))}" data-team="${tk}">Build This Team</button>`}</div>${sub}`;
  };
""" + f[j:]
    # the card: header tile (picker, boss, maker + guide rows), then one tile per section
    i = f.index('  return `<div class="card" data-sec="el"><h3>Elite Team Sheets</h3>')
    f = f[:i] + r"""  const maker = (() => { try { const M = SheetMaker, q = M.queue(), sk = Object.keys(M.skipped()).length, wt = M.waiting(), cur = M.st.boss ? `${esc(D[M.st.boss]?.name || '')} · ${esc(M.st.phase)}` : M.on() ? 'Starting' : q.length ? 'Paused' : 'All Done';
      return `<div class="n5r"><span class="k"><b>Sheets</b> <span class="mute">${keys.length} Made · ${q.length} to Go${sk ? ` · ${sk} Skipped` : ''}${wt.length ? ` · ${wt.length} Wait for Zone` : ''} · ${cur}</span></span><span class="v">${q.length ? `<button class="btn sm" data-act="es-run">${M.on() ? 'Pause' : 'Make the Rest'}</button>` : ''}</span></div>`; } catch { return ''; } })();
  const guide = (() => { try { const X = SheetMaker.gx, n = Object.keys(AX_GUIDES).length; return `<div class="n5r"><span class="k"><b>Axsiom's Guides</b> <span class="mute">${n} Legends${X.on ? ` · Playing ${esc(X.cur || '…')} (${X.done + 1} of ${X.total})` : ''}</span></span><span class="v"><button class="btn sm" data-act="es-guide">${X.on ? 'Stop' : 'Check His Teams'}</button></span></div>`; } catch { return ''; } })();
  const checked = S.guide ? `<div class="n5r"><span class="k"><b>Checked</b> <span class="mute">${esc(new Date(S.guide.at).toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }))} · ${S.guide.res.map((r) => `${esc(r.name)} ${r.miss ? 'Missing' : r.fail ? 'Not Started' : `${Math.round((r.eng || 0) * 100)}%`}`).join(' · ')}</span></span><span class="v"></span></div>` : '';
  return `<div class="card es5" data-sec="el"><section class="n5t es5t"><div class="n5h"><h3>Elite Team Sheets</h3></div>
    <select class="sel" data-act="es-pick">${keys.map((x) => `<option value="${x}" ${ALL[x] === S ? 'selected' : ''}>Shiny ${esc(ALL[x].boss)}</option>`).join('')}</select>
    <div class="n5big es5boss">Shiny ${esc(S.boss)}</div>${checked}${maker}${guide}
    ${sec('Main Team · All Shiny', S.teams.main.team.length ? 'main' : '', axTag(S.teams.main))}${team({ ...S.teams.main, key: 'main' })}
    ${sec('Main Team · Replacements')}${repl(S.repl.main, S.teams.main.st, true, 'main')}
    ${sec('Team A · No Shiny Legendary', S.teams.A.team.length ? 'A' : '', axTag(S.teams.A))}${team({ ...S.teams.A, key: 'A' })}
    ${sec('Team A · Replacements')}${repl(S.repl.A, S.teams.A.st, false, 'A')}
    ${sec('Team B · No Shiny Legendary or Mega', S.teams.B.team.length ? 'B' : '', axTag(S.teams.B))}${team({ ...S.teams.B, key: 'B' })}
    ${sec('Team B · Replacements')}${repl(S.repl.B, S.teams.B.st, false, 'B')}
    ${S.megas.main.length ? sec('Mega Options · Main Team') + megas(S.megas.main, S.teams.main.st, 'mm') : ''}
    ${S.megas.A.length ? sec('Mega Options · Team A') + megas(S.megas.A, S.teams.A.st, 'ma') : ''}</section></div>`;"""
    return m[:a] + f + m[b:]
