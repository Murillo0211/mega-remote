/* ---------------------------------------------------------------------------------------------
 * 5.0 Sim › Legendary (Command Center): picker + filters, then the legendary's tile, the best team (big KO number,
 * one line per Pokémon), the zone team now, and one gold button. No explainer text.
 * --------------------------------------------------------------------------------------------- */
{
  const sf = (f, d = null) => { try { const v = f(); return v === undefined ? d : v; } catch { return d; } };
  const chip = (t, k = '') => `<span class="n5c${k ? ' ' + k : ''}">${t}</span>`;
  const row = (k, v, x = '') => `<div class="n5r"${x}><span class="k">${k}</span><span class="v">${v}</span></div>`;
  const tile = (h3, body, right = '', cls = '') => `<section class="n5t${cls ? ' ' + cls : ''}"><div class="n5h"><h3>${h3}</h3>${right}</div>${body}</section>`;
  const leg4 = Views.legends;
  Views.legends = (w, ui, esc) => {
    if (!w.ok) return leg4(w, ui, esc);
    const all = Legends.list().filter((z) => +z.id === +ui.pick || !((ui.hideLocked && (z.state === 'locked' || z.state === 'sealed')) || (ui.hideCaught && z.state === 'done')));
    const order = { open: 0, closed: 1, locked: 2, done: 3 };
    const ST = { open: chip('Open', 'ok'), closed: chip('Closed Now', 'warn'), locked: chip('Locked', 'mute'), sealed: chip('Locked', 'mute'), done: chip('Caught', 'acc') };
    const name = (id) => esc(World.dex.name(id));
    const mon = (u) => Engine.read('Game.getMon', null, u);
    const pct = (x) => (x == null ? '?' : Math.round(x * 100) + '%');
    const mrow = (u) => { const m = typeof u === 'object' ? u : mon(u); return m ? row(`<b>${name(m.id)}</b>${MT(m)} <span class="lv">Lv ${m.level}</span>`, '') : row('<span class="mute">Away</span>', ''); };
    let h = `<div class="s5pick"><select class="sel" data-act="pick"><option value="">Choose a Legendary…</option>${[...all].sort((a, b) => order[a.state] - order[b.state] || a.id - b.id).map((z) =>
      `<option value="${z.id}" ${+ui.pick === z.id ? 'selected' : ''}>${esc(z.name)}${z.roam ? ' (Roaming)' : ''} · ${esc(z.region)} · ${z.state === 'done' ? 'Caught' : z.roam && z.state === 'open' ? 'Out Now' : z.state[0].toUpperCase() + z.state.slice(1)}</option>`).join('')}</select>
      <label class="s5tog"><input type="checkbox" data-act="leg-hide-locked" ${ui.hideLocked ? 'checked' : ''}> Hide Locked</label><label class="s5tog"><input type="checkbox" data-act="leg-hide-caught" ${ui.hideCaught ? 'checked' : ''}> Hide Caught</label></div>`;
    const sel = ui.pick ? Legends.get(ui.pick) : null;
    if (!sel) return h + `<section class="n5t"><div class="n5big">Pick a Legendary</div><div class="n5chips">${chip(`${all.filter((z) => z.state === 'open').length} Open`, 'ok')}${chip(`${all.filter((z) => z.state === 'done').length} Caught`, 'acc')}${chip(`${all.filter((z) => z.state === 'locked' || z.state === 'sealed').length} Locked`, 'mute')}</div></section>`;
    // the legendary
    let info = `<div class="n5big">${esc(sel.name)} <span class="mute">· Lv ${sel.level}</span></div><div class="n5chips">${sel.roam ? (sel.state === 'open' ? chip('Out Now', 'ok') : sel.state === 'closed' ? chip('Between Spots', 'warn') : ST[sel.state] || '') : ST[sel.state] || chip(esc(sel.state))}${sel.roam ? chip('Roaming', 'mute') : ''}</div>`;
    if (sel.roam) info += row('Fight', `Lv ${sel.level} · HP ×${sel.hp} · Power ×${sel.power}${sel.weather ? ' · ' + esc(sel.weather) : ''}`);
    info += row('When', esc(sel.when || '?'));
    if (sel.forms) {
      info += row('This Week', sel.allForms ? chip('Every Form Caught', 'ok') : sel.form ? `${esc(sel.formName || name(sel.form))}${Engine.read('Game.owns', false, sel.form) ? ' ' + chip('Caught', 'ok') : ''}` : '?');
      info += `<div class="n5chips">${sel.forms.map((f) => chip(`${esc(f.name.replace(/^.*\(|\)$/g, '') || f.name)}${f.owned ? ' ✓' : sel.form === f.id ? ' · This Week' : ''}`, f.owned ? 'ok' : sel.form === f.id ? 'acc' : 'mute')).join('')}</div>`;
    }
    if (sel.progress) {
      info += row('Unlock', sel.progress.have >= sel.progress.need ? chip('Done', 'ok') : `${sel.progress.have} of ${sel.progress.need}`);
      for (const l of sel.progress.lines) info += row(esc(l.text || ''), `<span class="${l.have >= l.need ? 'ok' : 'warn'}">${l.have} of ${l.need}</span>`);
    }
    // the best team
    const cur = sel.roam ? (Engine.get('Game.S')?.team || []).slice(0, 6) : Engine.read('Game.zoneTeam', [], sel.id) || [];
    const saved = Legends.sims()[sel.id], run = ui.simRun && ui.simRun.id === sel.id ? ui.simRun : null;
    let best = '';
    if (run && run.pct != null && !run.result && !run.error) best += `<div class="n5prog"><b>${run.pct}%</b> <span class="mute">Simulating</span><span class="n5bar"><i style="width:${run.pct}%"></i></span></div>`;
    else if (run && run.error) best += `<div class="bad">${esc(run.error)}</div>`;
    if (saved) {
      const stillLow = (saved.toLevel || []).filter((x) => (mon(x.uid)?.level ?? 100) < x.to);
      const mets = stillLow.length ? [[pct(saved.ko), 'Once Leveled'], [pct(saved.today), 'Today']] : [[pct(saved.ko), 'KO']];
      if (saved.current != null) mets.push([pct(saved.current), sel.roam ? 'Team Now' : 'Zone Team Now']);
      best += `<div class="n5mets">${mets.map(([v, k]) => `<div><b>${v}</b><span>${k}</span></div>`).join('')}</div>`;
      best += saved.uids.map(mrow).join('');
      if (stillLow.length) best += `<div class="n5l">Level First</div>` + stillLow.map((x) => row(`<b>${name(x.id)}</b>`, `Lv ${mon(x.uid)?.level ?? x.from} → ${x.to}`)).join('');
      if (ui.real && ui.real.id === sel.id && ui.real.sim) best += row('Real Record', ui.real.sim.fights ? `${ui.real.sim.ko} KO · ${ui.real.sim.lost} Lost` : chip('Not Fought Yet', 'mute'));
    } else if (!run) best += `<div class="mute n5sub">Not Searched Yet</div>`;
    best += `<label class="s5tog s5full"><input type="checkbox" data-act="asmax" ${ui.asMax ? 'checked' : ''}> As If All Were Lv 100</label>`;
    best += `<div class="q5acts" style="margin-top:8px"><button class="btn sm" data-act="sim" ${run && !run.result && !run.error ? 'disabled' : ''}>${saved ? 'Search Again' : 'Find Best Team'}</button>${saved ? '<button class="btn sm" data-act="use">Use This Team</button>' : ''}</div>`;
    let zone = cur.length ? cur.map(mrow).join('') : `<div class="mute n5sub">No Team Set</div>`;
    if (ui.real && ui.real.id === sel.id && ui.real.cur) zone += row('Real Record', ui.real.cur.fights ? `${ui.real.cur.ko} KO · ${ui.real.cur.lost} Lost (${pct(ui.real.cur.rate)})` : chip('No Fights Yet', 'mute'));
    // the queue
    let q = '';
    if (sel.state !== 'done') {
      const g = Plan.has(sel.id);
      q = g ? `<div class="n5need s5q"><span class="lbl">In Queue · #${Plan.goals.filter((x) => !x.done).indexOf(g) + 1}</span><span class="s">${esc(String((Plan.live(g.id)?.why || Plan.live(g.id)?.line || '')).slice(0, 70))}</span><button class="btn sm" data-act="tab" data-tab="plan">Open Queue</button></div>`
        : `<button class="btn gold s5go" data-act="leg-add">Add Catch ${esc(sel.name)} to Queue</button>`;
    }
    return h + q + `<div class="n5g">${tile(esc(sel.roam ? 'Roaming' : 'Zone'), info)}${tile('Best Team · Simulator', best)}</div><div class="n5g">${tile(sel.roam ? 'Your Team Now' : 'Zone Team Now', zone)}</div>`;
  };
}
