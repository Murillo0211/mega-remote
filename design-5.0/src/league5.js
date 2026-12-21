/* ---------------------------------------------------------------------------------------------
 * 5.0 Sim › Elite › Elite League and Sim › Story Gyms & League (Command Center): tiles, chips and rows, no
 * explainer text. Same data and buttons as 4.0.19.
 * --------------------------------------------------------------------------------------------- */
{
  const sf = (f, d = null) => { try { const v = f(); return v === undefined ? d : v; } catch { return d; } };
  const chip = (t, k = '') => `<span class="n5c${k ? ' ' + k : ''}">${t}</span>`;
  const row = (k, v, x = '') => `<div class="n5r"${x}><span class="k">${k}</span><span class="v">${v}</span></div>`;
  const ROM = ['', 'I', 'II', 'III', 'IV', 'V'];
  const pctS = (x) => (x >= 0.995 ? '99+' : x > 0 && x < 0.01 ? '<1' : Math.round(x * 100)) + '%';
  const col = (x) => (x >= 0.6 ? 'ok' : x >= 0.25 ? 'gold' : 'warn');
  const pips = (tiers, best, next) => `<div class="s5pips">${tiers.map((t) => `<i class="${t <= best ? 'done' : t === next ? 'next' : ''}">${ROM[t] || t}</i>`).join('')}</div>`;

  const lg4 = Views.eliteLeague;
  Views.eliteLeague = (esc) => {
    const L = LeagueInfo.league(); if (!L.length) return lg4(esc);
    const won = L.reduce((t, r) => t + r.best, 0), runs = EliteSim.leagueRunning;
    const rer = () => { const n = Date.now(); if (n - (Views.__lgRer || 0) < 2000 && EliteSim.leagueRunning.size) return; Views.__lgRer = n; setTimeout(() => { try { UI.refresh(); } catch (__e) { __h('league5:rer', __e); } }, 0); };
    const open = L.filter((r) => r.next);
    for (const r of open) if (!EliteSim.leagueFresh(r.key, r.next)) EliteSim.leagueQueue(r.key, r.next, rer);
    let h = `<section class="n5t s5el"><div class="n5h"><h3>Elite League · ${L.length}</h3></div><div class="s5mets"><div><span class="lbl">Tiers Won</span><b>${won} <span class="mute">of ${L.length * 5}</span></b><span class="n5bar"><i style="width:${(won / Math.max(1, L.length * 5) * 100).toFixed(1)}%"></i></span></div><div><span class="lbl">Each Tier Pays</span><b>Legendary Gem</b><span class="s">Tiers III + V: Frame</span></div></div>`;
    if (open.length) {
      const rows = open.map((r) => ({ r, s: EliteSim.leagueFresh(r.key, r.next) })).sort((a, b) => (b.s ? b.s.ko : -1) - (a.s ? a.s.ko : -1));
      h += `<div class="n5l">Easiest Next Tier</div>` + rows.map(({ r, s }) => row(`<b>${esc(r.name)}</b> <span class="mute">Tier ${ROM[r.next]}</span>`, s ? chip(pctS(s.ko), col(s.ko)) : runs.has(`${r.key}:${r.next}`) ? `<span class="mute">${runs.get(`${r.key}:${r.next}`)}%…</span>` : chip('Waiting', 'mute'))).join('');
    }
    h += `</section><div class="n5g">`;
    for (const r of L) {
      let t = `<section class="n5t"><div class="n5h"><h3>${esc(r.name)} League</h3>${pips(r.tiers, r.best, r.next)}</div>`;
      if (r.pending.length) t += `<div class="n5need" style="margin:0 0 6px"><span class="lbl">Pick Gem</span><span class="s">Tier ${r.pending.map((x) => ROM[x] || x).join(', ')} Won · In the Game</span></div>`;
      if (r.next) {
        t += row('Next', `Tier ${ROM[r.next]} → Legendary Gem${r.frame ? ' + Frame' : ''}`);
        t += `<div class="n5chips">${r.types.map((x) => chip(esc(LeagueInfo.cap(x)))).join('')}</div>`;
        const s = EliteSim.leagueFresh(r.key, r.next), k = `${r.key}:${r.next}`, nm = (u) => sf(() => Casing.names(Engine.get('Game.DEX')[Engine.read('Game.getMon', {}, u).id].name), '?');
        if (s) t += row(`Tier ${ROM[r.next]} Sim`, chip(`${pctS(s.ko)} Win All 5`, col(s.ko))) + `<div class="n5chips">${s.per.map((p) => chip(`${esc(p.leader)} <b>${pctS(p.win)}</b>`, col(p.win))).join('')}</div><div class="mute s5names">${s.uids.map((u) => esc(nm(u))).join(', ')}</div>`;
        else t += row(`Tier ${ROM[r.next]} Sim`, runs.has(k) ? `<span class="mute">${runs.get(k)}%…</span>` : chip('Waiting', 'mute'));
      } else t += row('Tiers', chip('All Won ✓', 'ok'));
      if (!r.next || !EliteSim.leagueFresh(r.key, r.next)) t += `<div class="n5chips">${r.members.map((m) => chip(`${esc(m.leader)}${m.champion ? ' ★' : ''} · ${esc(LeagueInfo.cap(m.type || ''))}`, 'mute')).join('')}</div>`;
      t += (sf(() => LeagueInfo.nightNote(r.key, esc), '') || '').replace(/\s*The version is set[^<]*\./, '');
      if (r.next) { const inPlan = Plan.goals.some((g) => !g.done && g.type === 'league' && g.reg === r.key), k2 = `G${r.key}:${r.next}`, run2 = Views.__eliteRun?.[k2], busy = run2 != null || runs.has(`${r.key}:${r.next}`);
        t += `<div class="q5acts" style="margin-top:10px"><button class="btn sm${inPlan ? '' : ' gold'}" data-act="league-add" data-reg="${r.key}" ${inPlan ? 'disabled' : ''}>${inPlan ? 'In Your Queue' : 'Add: Win Its Tiers'}</button><button class="btn sm" data-act="league-sim" data-reg="${r.key}" data-tier="${r.next}" ${busy ? 'disabled' : ''}>${busy ? `Simulating${run2 != null ? ` ${run2}%` : ''}…` : `Simulate Tier ${ROM[r.next]}`}</button></div>`; }
      h += t + `</section>`;
    }
    return h + `</div>`;
  };

  const st4 = Views.league;
  Views.league = (esc) => {
    const s = LeagueInfo.story(); if (!s) return st4(esc);
    const nm = (id) => esc(Engine.get('Game.DEX')?.[id]?.name || '#' + id);
    const sg = sf(() => (Plan.goals || []).find((g) => !g.done && g.type === 'story'), null), sl = sg ? sf(() => Plan.live(sg.id), null) : null;
    let h = `<section class="n5t s5el"><div class="n5h"><h3>Story · Next ${s.gym ? 'Gym' : 'Chapter'}</h3>${s.cap ? chip(`Level Cap ${s.cap}`) : ''}</div>`;
    if (s.travel) h += `<div class="n5big">${esc(s.reg?.name || '?')} <span class="mute">· ${esc(s.chapter)}</span></div>${row('You Are In', esc(s.cur?.name || '?'))}${row('Travel', chip('From the Game Map', 'warn'))}`;
    else if (s.gym) h += `<div class="n5big">${esc(s.gym.leader || 'Gym Leader')} <span class="mute">· ${esc(s.chapter)}</span></div>`;
    else h += `<div class="n5big">${esc(s.chapter)} <span class="mute">· No Gym</span></div>`;
    if (s.gym) {
      h += `<div class="n5chips">${chip(`${esc(Casing.title(s.gym.type || ''))} Type`)}${chip(`Power ×${(+s.gym.power || 1).toFixed(2)}`)}${s.gym.byStarter ? chip('Depends on Starter', 'mute') : ''}</div>`;
      h += `<div class="n5l">Leader's Team</div>` + s.foes.map((f) => row(`<b>${nm(f.id)}</b> <span class="lv">Lv ${f.level}</span>`, '')).join('');
      if (s.win != null) h += row('Your Team Now', chip(`${Math.round(s.win * 100)}%`, col(s.win)));
    }
    if (sl && (sl.line || sl.why)) h += row('Mega', `<span class="mute">${esc(String(sl.line || sl.why).slice(0, 70))}</span>`);
    h += `</section>`;
    if (s.gym && !s.travel && s.foes.length) {
      const P = sf(() => GymPlan.get(s.ch), null), B = sf(() => GymPlan.busy, null);
      let canTrain = false, p = `<section class="n5t s5el"><div class="n5h"><h3>Gym Plan · At Lv ${s.cap || 100}</h3><button class="btn sm" data-act="gymplan-run" data-ch="${s.ch}" ${B ? 'disabled' : ''}>${B ? 'Simulating…' : 'Simulate the Fight'}</button></div>`;
      if (!P) p += row('Plan', B ? `<span class="mute">Thinking · ${B.done} So Far</span>` : chip('Starting', 'mute'));
      else {
        const curSet = new Set(Engine.get('Game.S')?.team || []), same = P.plan.team.every((t) => t.kind === 'own' && curSet.has(t.uid));
        const keep = same || P.plan.ready && P.plan.team.every((t) => curSet.has(t.uid)) || (s.win != null && P.plan.win <= s.win + 0.03);
        p += row('Suggestion', keep ? chip('Keep Your Team', 'ok') : chip('A Better Team', 'acc'));
        const mets = [];
        if (s.win != null) mets.push([`${Math.round(s.win * 100)}%`, 'Team Now']);
        if (!keep) { mets.push([`${Math.round((P.plan.ready ? P.plan.win : (P.today ?? 0)) * 100)}%`, 'Suggested Now']); mets.push([`${Math.round(P.plan.win * 100)}%`, `At Lv ${P.cap || s.cap}`]); }
        if (P.plan.run && P.plan.run.survive != null) mets.push([`${Math.round(P.plan.run.survive * 100)}%`, `Reach Leader · ${Math.round(P.plan.run.arrive * 100)}% HP`]);
        p += `<div class="n5mets">${mets.map(([v, k]) => `<div><b>${v}</b><span>${k}</span></div>`).join('')}</div>`;
        const capM = (m) => sf(() => +Engine.read('Game.capFor', 0, m) || P.cap || s.cap || 100, P.cap || s.cap || 100);
        const planMons = P.plan.team.map((t) => (t.kind === 'own' ? Engine.read('Game.getMon', null, t.uid) : null)).filter(Boolean), atCap = planMons.filter((m) => m.level >= capM(m)).length;
        canTrain = atCap < planMons.length;
        if (planMons.length && canTrain && (sg?.levelFirst || !keep)) p += row(`Training to Lv ${P.cap || s.cap}`, `${atCap} of ${planMons.length}`) + planMons.filter((m) => m.level < capM(m)).map((m) => row(`<b>${nm(m.id)}</b>`, `Lv ${m.level} of ${capM(m)}`)).join('');
        if (!keep) p += `<div class="n5l">Suggested Team</div>` + P.plan.team.map((t) => { const own = t.kind === 'own' ? Engine.read('Game.getMon', null, t.uid) : null;
          return row(`<b>${nm(t.id)}</b>${own ? ` <span class="lv">Lv ${own.level}</span>` : ''}`, t.kind === 'catch' ? chip(`Catch · ${esc(t.where || '')}`, 'acc') : own && own.id !== t.id ? chip('Evolve', 'acc') : own && s.cap && own.level < s.cap && !P.plan.ready ? chip(`Level to ${s.cap}`, 'warn') : chip('Ready', 'ok')); }).join('');
        const nx = sf(() => GymPlan.nextGym(s.ch), null), NP = nx != null ? sf(() => GymPlan.saved[nx], null) : null;
        if (NP) { const c = NP.plan.team.filter((t) => t.kind === 'catch'); p += row(`Next · ${esc(NP.gym)}`, `${chip(`Best ${Math.round(NP.plan.win * 100)}%`, col(NP.plan.win))}${c.length ? ' ' + chip(`Catch ${c.map((t) => nm(t.base)).join(', ')}`, 'acc') : ''}`); }
        p += `<div class="mute n5sub">Planned ${new Date(P.at).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })} · Gym Simulator, 300 Fights</div>`;
      }
      if (sg) p += `<div class="q5acts" style="margin-top:10px"><button class="btn sm${sg.goFight ? '' : ' gold'}" data-act="gym-go" ${sg.goFight ? 'disabled' : ''}>${sg.goFight ? 'Fighting…' : 'Go Fight'}</button>${canTrain ? `<button class="btn sm" data-act="gym-train">${sg.levelFirst ? 'Training These' : 'Train These'}</button>` : ''}<button class="btn sm${sg.trainNewest ? ' on5' : ''}" data-act="gym-newest">Train in Newest Chapter: ${sg.trainNewest ? 'On' : 'Off'}</button></div>`;
      h += p + `</section>`;
    } else if (!s.gym && sg) h += `<section class="n5t s5el"><div class="q5acts"><button class="btn sm" data-act="gym-newest">Train in Newest Chapter: ${sg.trainNewest ? 'On' : 'Off'}</button></div></section>`;
    return h;
  };
}
