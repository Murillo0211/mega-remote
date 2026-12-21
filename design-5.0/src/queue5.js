/* ---------------------------------------------------------------------------------------------
 * 5.0 Queue (Command Center): a header bar, one card per task (number, name, status chip, one short line, the
 * prediction when there is one, Up / Down / Pause), the rest of each task's controls behind More, then Done and two
 * small tiles (When Idle, Done Today). No explainer text.
 * --------------------------------------------------------------------------------------------- */
{
  const q4 = Views.queue;
  const sf = (f, d = null) => { try { const v = f(); return v === undefined ? d : v; } catch { return d; } };
  const chip = (t, k = '') => `<span class="n5c${k ? ' ' + k : ''}">${t}</span>`;
  const words = (s) => String(s || '').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
  const cut = (s, n) => (s.length > n ? s.slice(0, n - 1) + '…' : s);

  function view(w, ui, esc) {
    if (!w.ok) return q4(w, ui, esc);
    const open = Plan.goals.filter((g) => !g.done), done = Plan.goals.filter((g) => g.done).sort((a, b) => (+b.done || 0) - (+a.done || 0));
    const st = (g) => (g.paused ? 'paused' : Plan.live(g.id)?.state || 'wait');
    const CH = { running: chip('Running', 'live'), ready: chip('Ready', 'ok'), queued: chip('Next', 'acc'), wait: chip('Waiting', 'mute'), paused: chip('Paused', 'warn') };
    let h = '';
    // header bar
    h += `<div class="q5bar"><div class="q5n"><b>${open.length}</b> To Do <span class="mute">· ${done.length} Finished</span></div><div class="q5b">${done.length ? `<button class="btn sm" data-act="plan-clear">Clear Finished</button>` : ''}<button class="btn sm gold" data-act="tab" data-tab="tasks">New Task</button></div></div>`;
    if (!Plan.running) h += `<div class="n5need"><span class="lbl">Stopped</span><span class="s">The queue isn't running</span><button class="btn gold sm" data-act="plan-run">Start Mega</button></div>`;
    else if (Plan.oldOn()) h += `<div class="n5need"><span class="lbl">4.x Is On</span><span class="s">The queue can't act</span><button class="btn sm" data-act="oldoff">Switch 4.x Off</button></div>`;
    if (!open.length) h += `<section class="n5t q5empty"><div class="n5big">Empty</div><button class="btn sm" data-act="tab" data-tab="tasks">Pick a Task</button></section>`;

    // one task card
    const card = (g, i, inner = false) => {
      const L = Plan.live(g.id) || { state: g.paused ? 'paused' : 'wait', why: '' }, s = st(g);
      const bg = GoalTypes[g.type]?.uses === 'background';
      const detail = [L.why, L.state === 'running' ? L.line : ''].filter(Boolean).join(' · ');
      const line = detail.split(' · ').map(words).filter((x) => x && !/\bBerry\b|\bLv \d+ of 100\b|\bcarrier\b|^\+\d+ more|runs alongside|^checking/i.test(x)).slice(0, 2).join(' · ');
      let pr = words(sf(() => Predict.line(g), '') || ''); if (/^No prediction/i.test(pr)) pr = '';
      const last = i === open.length - 1;
      const icon = (act, t, dis, tip) => `<button class="q5i" data-act="${act}" data-id="${g.id}" title="${tip}" ${dis ? 'disabled' : ''}>${t}</button>`;
      // what stays behind More: the task's own options, Top / Bottom, Remove
      let more = '';
      if (g.type === 'discord' && ['xp', 'mix', 'axsiom'].includes(g.spot)) more += `<div class="q5row"><span class="lbl">Carrier</span><select class="sel" data-act="disc-carrier" data-id="${g.id}"><option value="">The Fastest (Mega Picks)</option>${(sf(() => GoalTypes.carrierChoices(), []) || []).map((c) => `<option value="${c.uid}" ${g.carrier === c.uid ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select></div>`;
      if (g.type === 'under') more += `<div class="q5row">${ugSelects(g.from ?? 1, g.aim || 'deep', sf(() => Engine.get('Underground').starts(), [1]) || [1], 'ug-from', 'ug-aim', g.id)}</div>`;
      if (g.type === 'under' && g.preview && !g.preview.busy) more += `<div class="q5row ${g.preview.error ? 'warn' : ''}">${g.preview.error ? esc(g.preview.error) : `<span class="lbl">Would Send</span> ${esc(g.preview.team.join(', '))} · Floor ${g.preview.from}${g.preview.value ? ` · ${(g.preview.value || 0).toLocaleString()} Shards a Run` : ''}`}</div>`;
      if (g.type === 'region' && g.rows?.length) more += `<div class="q5row"><span class="lbl">Missing · ${g.rows.length}</span></div>${g.rows.slice(0, 40).map((r) => `<div class="n5r"><span class="k">${esc(sf(() => Casing.names(Engine.get('Game.DEX')[r.id].name), '#' + r.id))}</span><span class="v mute">${esc(cut(words(r.where || r.how || ''), 40))}</span></div>`).join('')}`;
      more += `<div class="q5acts">${g.type === 'under' ? `<button class="btn sm" data-act="ug-preview" data-id="${g.id}">Preview Team</button>` : ''}${g.type === 'raid' ? '<button class="btn sm" data-act="m-raid-repick">Re-pick Team</button>' : ''}<button class="btn sm" data-act="g-top" data-id="${g.id}" ${i === 0 ? 'disabled' : ''}>Move to Top</button><button class="btn sm" data-act="g-bottom" data-id="${g.id}" ${last ? 'disabled' : ''}>Move to Bottom</button><button class="btn sm danger" data-act="g-del" data-id="${g.id}">Remove</button></div>`;
      const isOpen = !!ui.openRows?.[g.id];
      return `<section class="q5t${s === 'running' ? ' on' : ''}${inner ? ' in' : ''}">
        <div class="q5h"><span class="q5p">${i + 1}</span><b class="q5name">${esc(Plan.label(g))}</b>${bg ? chip('Alongside', 'mute') : ''}${CH[s] || CH.wait}</div>
        ${line || pr ? `<div class="q5s">${line ? `<span>${esc(cut(line, 90))}</span>` : ''}${pr ? `<span><b>Prediction</b> ${esc(cut(pr, 110))}</span>` : ''}</div>` : ''}
        ${sf(() => NeedCard.render(g, L, esc), '')}
        <div class="q5c">${/zone 3 times|try anyway/.test(L.why || '') ? `<button class="btn sm gold" data-act="g-retry" data-id="${g.id}">${/try anyway/.test(L.why || '') ? 'Try Anyway' : 'Try Again'}</button>` : ''}${icon('g-up', '↑', i === 0, 'Up')}${icon('g-down', '↓', last, 'Down')}${icon('g-pause', g.paused ? '▶' : '❚❚', false, g.paused ? 'Resume' : 'Pause')}<button class="q5i q5m${isOpen ? ' on' : ''}" data-act="rows" data-id="${g.id}">More</button></div>
        ${isOpen ? `<div class="q5more">${more}</div>` : ''}
      </section>`;
    };

    // the Pokédex catch / evolve jobs fold into one card (as in 4.0.19)
    const isJob = (g) => g.type === 'wild' || (g.type === 'level' && g.forDex != null);
    const jobs = open.filter(isJob), fold = jobs.length >= 4;
    let jobsDone = false;
    open.forEach((g, i) => {
      if (fold && isJob(g)) {
        if (jobsDone) return; jobsDone = true;
        const run = jobs.find((x) => st(x) === 'running'), nW = jobs.filter((x) => st(x) === 'wait').length, nP = jobs.filter((x) => st(x) === 'paused').length;
        const isOpen = !!ui.openRows?.dexjobs;
        h += `<section class="q5t${run ? ' on' : ''}"><div class="q5h"><span class="q5p">${i + 1}</span><b class="q5name">Pokédex Catches & Evolutions · ${jobs.length}</b>${run ? CH.running : CH.wait}</div>
          <div class="q5s"><span>${esc([run ? `Now: ${Plan.label(run)}` : '', nW ? `${nW} Waiting` : '', nP ? `${nP} Paused` : ''].filter(Boolean).join(' · '))}</span></div>
          <div class="q5c"><button class="q5i q5m${isOpen ? ' on' : ''}" data-act="rows" data-id="dexjobs">${isOpen ? 'Hide' : 'Show All'}</button></div>
          ${isOpen ? `<div class="q5more">${jobs.map((x) => card(x, open.indexOf(x), true)).join('')}</div>` : ''}</section>`;
        return;
      }
      h += card(g, i);
    });

    // Done + two small tiles
    const low = [];
    if (done.length) low.push(`<section class="n5t"><div class="n5h"><h3>Finished · ${done.length}</h3></div>${done.slice(0, 10).map((g) => `<div class="n5r"><span class="k"><b>${esc(Plan.label(g))}</b></span><span class="v mute">${new Date(g.done).toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}</span></div>`).join('')}</section>`);
    low.push(`<button class="n5s" data-act="tab" data-tab="engine"><span class="lbl">When Idle</span><b>${Plan.idleOn ? 'Level Pokémon' : 'Nothing'}</b><span class="s">${Plan.idleOn ? 'On' : 'Off'} · Settings</span></button>`);
    const dt = (sf(() => Dailies.list(), []) || []).filter((x) => x.state === 'done');
    low.push(`<button class="n5s" data-act="tab" data-tab="now"><span class="lbl">Dailies Done</span><b>${dt.length}</b><span class="s">${esc(dt.map((x) => x.name).join(' · ') || 'None Yet')}</span></button>`);
    h += `<div class="q5low${done.length ? ' w' : ''}">${low.join('')}</div>`;
    return h;
  }
  Views.queue = (w, ui, esc) => { try { return view(w, ui, esc); } catch (e) { __h('queue5', e); return q4(w, ui, esc); } };
}
