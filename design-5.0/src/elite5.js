/* ---------------------------------------------------------------------------------------------
 * 5.0 Sim › Elite › Elite Legendaries (Command Center): progress tiles, Easiest Next Tier as rows with odds chips,
 * the picked legendary as a tile (tier pips, next tier's numbers as chips, best team, two buttons). No explainer text.
 * --------------------------------------------------------------------------------------------- */
{
  const el4 = Views.elite;
  const sf = (f, d = null) => { try { const v = f(); return v === undefined ? d : v; } catch { return d; } };
  const chip = (t, k = '') => `<span class="n5c${k ? ' ' + k : ''}">${t}</span>`;
  const row = (k, v, x = '') => `<div class="n5r"${x}><span class="k">${k}</span><span class="v">${v}</span></div>`;
  const ROM = ['', 'I', 'II', 'III', 'IV', 'V'];
  Views.elite = (esc, ui = {}) => {
    const d = EliteInfo.elite(), nm = (id) => esc(Engine.get('Game.DEX')?.[id]?.name || '#' + id);
    if (!d.on || !d.rows.length) return el4(esc, ui);
    const pctS = (x) => (x >= 0.995 ? '99+' : x > 0 && x < 0.01 ? '<1' : Math.round(x * 100)) + '%';
    const col = (x) => (x >= 0.6 ? 'ok' : x >= 0.25 ? 'gold' : 'warn');
    const B = sf(() => EliteBoard.sum(), null);
    const beaten = d.rows.reduce((t, r) => t + r.best, 0), total = d.rows.length * d.tiers.length;
    const allQ = Plan.hasType('eliteall');
    let h = `<section class="n5t s5el"><div class="n5h"><h3>Elite Legendaries · ${d.rows.length}</h3><button class="btn sm${allQ ? '' : ' gold'}" data-act="eliteall-quick" ${allQ ? 'disabled' : ''}>${allQ ? 'All Elites Queued' : 'Add All Elites at 10%+'}</button></div>`;
    const bb = B?.best;
    h += `<div class="s5mets"><div><span class="lbl">Tiers Beaten</span><b>${beaten} <span class="mute">of ${total}</span></b><span class="n5bar"><i style="width:${(beaten / Math.max(1, total) * 100).toFixed(1)}%"></i></span></div>`
      + (B?.chroma ? `<div><span class="lbl">Shinies Caught</span><b>${B.caught} <span class="mute">of ${B.zones}</span></b><span class="n5bar"><i style="width:${(B.caught / Math.max(1, B.zones) * 100).toFixed(1)}%"></i></span></div>` : '')
      + `<div><span class="lbl">Next Best</span><b>${bb ? `${nm(bb.r.foe)} ${ROM[bb.r.next] || bb.r.next}` : '—'}</b><span class="s">${bb ? `${pctS(bb.ko)} · Game's Engine` : 'No Prediction Yet'}</span></div></div>`;
    if (B?.openS?.length) h += row('Shiny Open Now', esc(B.openS.slice(0, 6).join(', ') + (B.openS.length > 6 ? ` +${B.openS.length - 6}` : '')));
    // Easiest Next Tier
    const runs = EliteSim.leagueRunning, nx = d.rows.filter((r) => r.next);
    const rer = () => { const n = Date.now(); if (n - (Views.__elRer || 0) < 2500 && runs.size) return; Views.__elRer = n; setTimeout(() => { try { UI.refresh(); } catch (__e) { __h('elite5:rer', __e); } }, 0); };
    for (const r of nx) if (!EliteSim.legendFresh(r.id, r.next)) EliteSim.legendQueue(r.id, r.next, rer);
    if (nx.length) {
      const rows = nx.map((r) => ({ r, s: EliteSim.legendFresh(r.id, r.next) })).sort((a, b) => (b.s ? b.s.ko : -1) - (a.s ? a.s.ko : -1));
      const done = rows.filter((x) => x.s).length, shown = ui.eliteAll ? rows : rows.slice(0, 8);
      h += `<div class="n5l">Easiest Next Tier${done < rows.length ? ` · Simulating ${done} of ${rows.length}` : ''}</div>`;
      h += shown.map(({ r, s }) => { const k = `L${r.id}:${r.next}`, rw = r.reward === 'gem' ? `${esc(EliteInfo.gemLabel(r.gem).replace(/ · Legendary$/, ''))} Gem` : 'Frame';
        return row(`<b>${nm(r.foe)}</b> <span class="mute">Tier ${ROM[r.next] || r.next} → ${rw}</span>${!r.open ? ' ' + chip('Closed', 'mute') : !r.can ? ' ' + chip('Locked', 'mute') : ''}`, s ? chip(pctS(s.ko), col(s.ko)) : runs.has(k) ? `<span class="mute">${runs.get(k)}%…</span>` : chip('Waiting', 'mute'), ` data-act="elite-jump" data-id="${r.id}"`); }).join('');
      if (rows.length > 8) h += `<div class="mute n5more" data-act="elite-all">${ui.eliteAll ? 'Show Top 8' : `Show All ${rows.length}`}</div>`;
    }
    h += `</section>`;
    // the picked legendary
    const label = (r) => `${nm(r.foe)} · ${r.best} of ${d.tiers.length}${!r.next ? ' · Done' : !(r.open && r.can) ? (r.open ? ' · Locked' : ' · Closed') : Plan.goals.some((g) => !g.done && g.type === 'elite' && g.foe === r.id) ? ' · Queued' : ''}`;
    const pick = d.rows.find((r) => r.id === +ui.elitePick) || d.rows.find((r) => r.next && r.open && r.can) || d.rows.find((r) => r.next) || d.rows[0];
    const r = pick;
    let t = `<section class="n5t s5el"><select class="sel" data-act="elite-pick">${d.rows.map((x) => `<option value="${x.id}" ${x === pick ? 'selected' : ''}>${label(x)}</option>`).join('')}</select>`;
    t += `<div class="s5head"><div class="n5big">${nm(r.foe)}${r.foe !== r.id ? ' <span class="mute">· This Week\'s Form</span>' : ''}</div><div class="s5pips">${d.tiers.map((x) => `<i class="${x <= r.best ? 'done' : x === r.next ? 'next' : ''}">${ROM[x] || x}</i>`).join('')}</div></div>`;
    if (r.next) {
      t += row('Next', `Tier ${ROM[r.next] || r.next} → ${r.reward === 'gem' ? chip(`${esc(EliteInfo.gemLabel(r.gem))} Gem`, 'ok') : chip('Frame')}${r.open && r.can ? '' : ' ' + chip(r.open ? 'Locked for Now' : 'Zone Closed', 'warn')}`);
      t += `<div class="n5chips">${chip(`Status Moves −${Math.round((1 - (r.resist ?? 1)) * 100)}%`)}${chip(`Poison / Burn 1/${r.hurt ?? '?'}`)}${r.hpX ? chip(`HP ×${r.hpX.toFixed(1)}`) + chip(`Power ×${r.powX.toFixed(1)}`) : ''}</div>`;
      const k = `L${r.id}:${r.next}`, sim = EliteSim.get(k), run = Views.__eliteRun?.[k], inPlan = Plan.goals.some((g) => !g.done && g.type === 'elite' && g.foe === r.id);
      if (run != null) t += `<div class="n5prog"><b>${run}%</b> <span class="mute">Simulating Tier ${ROM[r.next]}</span><span class="n5bar"><i style="width:${run}%"></i></span></div>`;
      else if (sim) t += `<div class="n5l">Best Team · <b class="${sim.ko >= 0.6 ? 'ok' : 'warn'}">${Math.round(sim.ko * 100)}% KO</b></div>` + sim.uids.map((u) => { const m = Engine.read('Game.getMon', null, u); return m ? row(`<b>${nm(m.id)}</b>${MT(m)} <span class="lv">Lv ${m.level}</span>`, '') : ''; }).join('');
      else if (EliteSim.whyNo[k]) t += row('Simulation', `<span class="mute">${esc(String(EliteSim.whyNo[k]).slice(0, 60))}</span>`);
      t += `<div class="q5acts" style="margin-top:10px"><button class="btn sm" data-act="elite-sim" data-id="${r.id}" data-tier="${r.next}" ${run != null ? 'disabled' : ''}>${sim ? 'Simulate Again' : `Simulate Tier ${ROM[r.next]}`}</button><button class="btn sm${sim && sim.ko >= 0.3 && !inPlan ? ' gold' : ''}" data-act="elite-add" data-id="${r.id}" ${inPlan ? 'disabled' : ''}>${inPlan ? 'In Your Queue' : 'Add: Beat Its Tiers'}</button></div>`;
    } else t += row('Tiers', chip('All Beaten ✓', 'ok'));
    if (r.gem) t += row(`Its Gem Ranks Up · ${r.users.length}`, `<span class="mute">You Hold</span> <b>${r.gemHave}</b>`) + (r.users.length ? `<div class="mute s5names">${r.users.map(nm).join(', ')}</div>` : '');
    return h + t + `</section>`;
  };
}
