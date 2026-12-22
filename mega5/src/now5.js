/* ---------------------------------------------------------------------------------------------
 * 5.0 Now (Command Center): one screen of tiles and one-line rows, no explainer text.
 * The 4 top tiles (Right Now / Next / raid / Needs You) come from statusHtml; this draws the body below them.
 * Same information as 4.0.19's Now, regrouped: Needs You, Working On + Team, Queue + Raid, Today tiles,
 * Dailies, then Rewards / Coming Up / Priorities / Underground / Day Care / Journey / Pokédex.
 * --------------------------------------------------------------------------------------------- */
{
  const now4 = Views.now;
  const sf = (f, d = null) => { try { const v = f(); return v === undefined ? d : v; } catch { return d; } };
  const left = (ms) => { const m = Math.max(0, Math.round(ms / 60000)); return m < 60 ? `${m} min` : m < 48 * 60 ? `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ''}` : `${Math.floor(m / 1440)} d ${Math.floor((m % 1440) / 60)} h`; };
  const clock = (t) => new Date(t).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  const dayClock = (t) => new Date(t).toLocaleString([], { weekday: 'short', hour: 'numeric', minute: '2-digit' });
  const big = (x) => (x >= 1e9 ? (x / 1e9).toFixed(2) + ' B' : x >= 1e6 ? (x / 1e6).toFixed(1) + ' M' : x >= 1e4 ? Math.round(x / 1e3) + ' k' : Math.round(x).toLocaleString());
  const chip = (t, k = '') => `<span class="n5c${k ? ' ' + k : ''}">${t}</span>`;
  const bar = (p, k = '') => `<span class="n5bar${k ? ' ' + k : ''}"><i style="width:${(Math.max(0, Math.min(1, p)) * 100).toFixed(1)}%"></i></span>`;
  const tile = (h3, body, x = {}) => `<section class="n5t${x.cls ? ' ' + x.cls : ''}"${x.act || ''}><div class="n5h"><h3>${h3}</h3>${x.right || ''}</div>${body}</section>`;
  const row = (k, v, x = '') => `<div class="n5r"${x}><span class="k">${k}</span><span class="v">${v}</span></div>`;
  const words = (s) => String(s || '').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();

  function view(w, esc, fmtIn) {
    if (!w.ok || NoGame.on()) return now4(w, esc, fmtIn);
    const E = Engine, S = E.get('Game.S') || {}, D = E.get('Game.DEX') || {};
    const nm = (id) => esc(sf(() => Casing.names(D[id]?.name || '#' + id), '#' + id));
    const mon = (m) => `<b>${nm(m.id)}</b>${MT(m)} <span class="lv">Lv ${m.level}</span>`;
    const live = (g) => Plan.live(g.id) || {}, open = Plan.goals.filter((g) => !g.done);
    let h = '';

    // ---- paused: one amber bar ----
    if (!Plan.running) h += `<div class="n5need"><span class="lbl">Paused</span><span class="s">Nothing in your queue is running</span><button class="btn gold sm" data-act="plan-run">Resume</button></div>`;

    // ---- Needs You: one row each, one gold button ----
    const need = [];
    if (Plan.oldOn()) need.push({ t: 'Alakazam 4.x Is On', s: 'Queue can\'t act', b: ['Open Queue', 'data-act="tab" data-tab="plan"'] });
    for (const g of open) { const L = live(g); if (/error|could not|refused|zone 3 times|did not|stuck/i.test((L.why || '') + ' ' + (L.line || ''))) need.push({ t: esc(Plan.label(g)), s: esc(words(L.why || L.line).slice(0, 60)), b: ['Open', 'data-act="tab" data-tab="plan"'] }); }
    sf(() => { const pend = E.get('LegendZones')?.leaguePending?.() || []; if (pend.length) need.push({ t: 'Pick Your Legendary Gem', s: pend.map((p) => `${esc(p.reg)} Tier ${p.tier}`).join(', ') }); });
    for (const f of sf(() => Guard.failures(), []) || []) need.push({ t: 'Safety Check', s: `${esc(f.label)} · Paused` });
    const miss = sf(() => E.audit().missing, []) || []; if (miss.length) need.push({ t: 'Game Update', s: `${miss.length} Functions Missing` });
    sf(() => { const n = +w.dailies.underground?.finished || 0; if (n) need.push({ t: 'Underground', s: `${n} Back`, b: ['Collect', 'data-act="tab" data-tab="plan"'] }); });
    const dc = sf(() => DayCare.info(), null), eggsReady = dc ? dc.eggs.filter((e) => e.ready).length : 0;
    if (eggsReady) need.push({ t: 'Day Care', s: `${eggsReady} Egg${eggsReady === 1 ? '' : 's'} Ready`, b: [eggsReady > 1 ? 'Hatch All' : 'Hatch', 'data-act="m-egg-hatch" data-uid=""'] });
    for (const p of sf(() => Problems.all(), []) || []) if (p.you) need.push({ t: esc(words(p.what)), s: esc(words(p.did).slice(0, 50)) });
    if (need.length) {
      let gold = false;
      h += `<section class="n5t n5needs"><div class="n5h"><h3>Needs You · ${need.length}</h3></div>${need.map((n) => {
        const btn = n.b ? `<button class="btn sm${gold ? '' : ' gold'}" ${n.b[1]}>${n.b[0]}</button>` : ''; if (n.b) gold = true;
        return `<div class="n5r"><span class="k"><b>${n.t}</b> <span class="mute">${n.s}</span></span><span class="v">${btn}</span></div>`; }).join('')}</section>`;
    }

    // ---- Working On + Team ----
    const scrGoal = open.find((g) => !g.paused && GoalTypes[g.type]?.uses !== 'background' && ['running', 'ready'].includes(live(g).state));
    const a = S.adv || {}, ST = E.get('STORY');
    let where = '';
    if (w.screen?.kind === 'zone') where = `${nm(w.screen.id)} Zone`;
    else if (a.tower) where = a.tower.kind === 'candy' ? 'Candy Factory' : 'Battle Tower';
    else if (a.raid || a.event?.raid) where = esc(sf(() => RaidCount.label(a.event), 'Raid'));
    else if (a.chapter != null) where = `${esc(sf(() => Casing.names(ST.CHAPTERS[a.chapter].name), 'Chapter ' + a.chapter))} · Stop ${(+a.node || 0) + 1} of ${(a.nodes || []).length || '?'}`;
    const foes = (a.battle?.enemies || []).filter((e) => e && e.id != null);
    let work = '', team = '', teamTitle = '', teamRight = null;
    if (scrGoal) {
      const L = live(scrGoal);
      let p = sf(() => GoalTypes[scrGoal.type]?.progress?.(scrGoal), null);
      if (!p) { const m = /(?<!stop\s*)(?<![\d,])₽?([\d,]+)\s*(?:\/|of)\s*₽?([\d,]+)/i.exec(L.line || L.why || ''); if (m) { const x = +m[1].replace(/,/g, ''), y = +m[2].replace(/,/g, ''); if (y > 0 && x <= y) p = { have: x, need: y }; } }
      const lvTask = scrGoal.type === 'discord' && ['xp', 'axsiom', 'mix'].includes(scrGoal.spot);
      work += `<div class="n5big">${esc(Plan.label(scrGoal))}</div>`;
      if (where) work += `<div class="mute n5sub">${where}${foes.length ? ` · vs ${foes.map((e) => nm(e.id)).join(', ')}` : ''}</div>`;
      if (p) work += `<div class="n5prog"><b>${p.money ? '₽' : ''}${(+p.have).toLocaleString()}</b> <span class="mute">of ${p.money ? '₽' : ''}${(+p.need).toLocaleString()}${p.unit ? ' ' + esc(p.unit) : ''}</span>${bar(p.have / p.need)}</div>`;
      const mets = [];
      if (lvTask) { const X = sf(() => GoalTypes.xpRateOf(scrGoal), null); if (X) mets.push([X.perH != null ? big(X.perH) : '…', 'XP / Hour'], [`${(X.ms / 3.6e6).toFixed(1)} h`, 'Trained']); }
      if (scrGoal.type === 'discord' && ['axsiom', 'mix'].includes(scrGoal.spot)) { const T = sf(() => GoalTypes.runTake(scrGoal), null); if (T) { const hrs = Math.max(1 / 60, (Date.now() - T.since) / 3.6e6); mets.push([`₽${big(T.money)}`, 'This Run'], [`₽${big(T.money / hrs)}`, 'Per Hour']); } }
      if (mets.length) work += `<div class="n5mets">${mets.map(([v, k]) => `<div><b>${v}</b><span>${k}</span></div>`).join('')}</div>`;
      const B = Object.values(S.buffs || {}).filter((b) => b && b.until > Date.now());
      if (B.length) work += `<div class="n5chips">${B.map((b) => chip(`${esc(String(b.key).replace(/-berry$/, '').split('-').map((x) => x[0].toUpperCase() + x.slice(1)).join(' '))} <span class="mute">${left(b.until - Date.now())}</span>`, 'berry')).join('')}</div>`;
      const alert = sf(() => CandyAlert.box(esc), ''); if (alert) work += alert;
      // the team: carriers then trainees, one line each
      if (lvTask) {
        const R = sf(() => GoalTypes.trainRows(scrGoal), []) || [], tr = new Set(R.map((r) => r.uid));
        const carriers = (S.team || []).filter((u) => !tr.has(u)).map((u) => E.read('Game.getMon', null, u)).filter(Boolean);
        team = carriers.map((m) => `<div class="n5r"><span class="k">${mon(m)}</span><span class="v">${chip('Carrier', 'acc')}</span></div>`).join('')
          + R.map((r) => `<div class="n5r n5tr"><span class="k">${mon(r)}</span>${bar(r.pct)}<span class="v mute">${r.eta == null ? '' : r.eta <= 0 ? '✓' : esc(GoalTypes.etaText(r.eta).replace(/^~/, ''))}</span></div>`).join('');
      }
      // 5.0.3 (Jimmy 2026-12-21, Mega Latias raid: "the team displayed isn't the team, the KO rate isn't being recorded"):
      // a fight shows the team the game really uses (the battle's allies, else the task's zone team from teamInfo),
      // the Boss with HP, and the engine's win % (real KOs: the fight card below, Mirror.fightCard)
      if (!lvTask) {
        const T = L.team || null, bt = a.battle || {}, inFight = foes.length > 0 && (bt.allies || []).filter(Boolean).length > 0;
        const uids = inFight ? bt.allies.filter(Boolean) : (T?.uids || []);
        const zoneTask = ['elite', 'legend', 'wboss', 'mraid', 'roam'].includes(scrGoal.type);
        if ((zoneTask || a.zone) && (inFight || uids.length)) {
          const hp = (m) => { const mx = +E.read('Game.maxHp', 0, m) || 0, c = +E.read('Game.curHp', 0, m) || 0; return mx ? Math.max(0, Math.min(1, c / mx)) : null; };
          const hpRow = (m, cls = '') => { const f = inFight ? hp(m) : null; return `<div class="n5r n5tr${cls}"><span class="k">${mon(m)}</span>${f == null ? '' : bar(f, f > 0.5 ? 'ok' : f > 0.2 ? 'warn' : 'bad') + `<span class="v mute">${Math.round(f * 100)}%</span>`}</div>`; };
          const mine = uids.map((u) => (typeof u === 'string' ? E.read('Game.getMon', null, u) : u)).filter(Boolean);
          let x = '';
          if (inFight) x += `<div class="n5l">${foes.length > 1 ? 'Opponents' : 'Boss'}</div>` + foes.map((e) => hpRow(e)).join('') + `<div class="n5l">Team</div>`;
          x += mine.map((m) => hpRow(m)).join('');
          // the engine's win % for the step being fought: teamInfo's, else (a Mega raid's capture has no tier field) the Elite task's own sim key
          let win = T?.win ?? null, stepTxt = a.zone?.tier ? `Tier ${['', 'I', 'II', 'III', 'IV', 'V'][+a.zone.tier] || a.zone.tier}` : '';
          if (win == null && scrGoal.type === 'elite') { const k = sf(() => GoalTypes.elite.simKey(scrGoal), null), r = k && sf(() => EliteSim.get(k.key), null); if (r?.engine && typeof r.ko === 'number') { win = r.ko; stepTxt = k.next === 7 ? 'Catch' : k.next === 6 ? 'Shiny Catch' : `Tier ${['', 'I', 'II', 'III', 'IV', 'V'][k.next] || k.next}`; } }
          if (win != null) x += `<div class="n5r"><span class="k">Engine Win %${stepTxt ? ' · ' + stepTxt : ''}</span><span class="v">${chip(`${Math.round(win * 100)}%`, win >= 0.6 ? 'ok' : win >= 0.3 ? 'warn' : 'bad')}</span></div>`;
          team = x; teamTitle = `Fight Team · ${mine.length}`; teamRight = '';
        }
      }
    } else work = `<div class="n5big">${Plan.running ? 'Idle' : 'Paused'}</div>${where ? `<div class="mute n5sub">${where}</div>` : ''}`;
    if (!team) { const T = (S.team || []).map((u) => E.read('Game.getMon', null, u)).filter(Boolean); team = T.map((m) => `<div class="n5r"><span class="k">${mon(m)}</span><span class="v">${S.buddy?.uid === m.uid ? chip('Buddy') : ''}</span></div>`).join(''); }
    const st = Plan.running ? chip('Running', 'live') : chip('Paused', 'warn');
    h += `<div class="n5g">${tile('Working On', work, { right: st })}${tile(teamTitle || `Team · ${(S.team || []).length}`, team || '<div class="mute">Empty</div>', { right: teamRight ?? '<button class="btn sm" data-act="team-edit">Change</button>' })}</div>`;
    { const mf = sf(() => Mirror.fightCard(esc), ''); if (mf) h += mf; }

    // ---- Queue + Raid ----
    const sOf = (g) => { const s = g.paused ? 'paused' : live(g).state; return s === 'running' ? chip('Running', 'live') : s === 'ready' ? chip('Ready', 'ok') : s === 'paused' ? chip('Paused', 'mute') : chip('Waiting', 'mute'); };
    const q = open.filter((g) => GoalTypes[g.type]?.uses !== 'background' || live(g).state === 'running').slice(0, 5);
    const qRows = q.map((g) => { let pr = sf(() => Predict.line(g), '') || ''; pr = words(pr); if (/^No prediction/i.test(pr)) pr = '';
      return `<div class="n5r n5q"><span class="k"><b>${esc(Plan.label(g))}</b>${pr ? `<span class="mute n5pr">${esc(pr.length > 70 ? pr.slice(0, 68) + '…' : pr)}</span>` : ''}</span><span class="v">${sOf(g)}</span></div>`; }).join('');
    const qTile = tile(`Queue · ${open.length}`, (qRows || '<div class="mute">Empty</div>') + (open.length > q.length ? `<div class="mute n5more">+ ${open.length - q.length} More</div>` : ''), { right: '<button class="btn sm" data-act="tab" data-tab="plan">Open</button>' });
    h += `<div class="n5g">${qTile}${raidTile(esc)}</div>`;

    // ---- Today: small tiles ----
    const d = w.dailies || {}, ug = d.underground, wb = d.worldBoss || {};
    const st5 = [];
    const T = (k, v, s, act, cls) => st5.push(`<button class="n5s${cls ? ' ' + cls : ''}" ${act || ''}><span class="lbl">${k}</span><b>${v}</b><span class="s">${s || '&nbsp;'}</span></button>`);
    if (ug) T('Underground', ug.left == null ? '?' : `${ug.left} of ${ug.perDay}`, `${+ug.running || 0} of ${+ug.slotsMax || 0} Bays${ug.finished ? ` · ${ug.finished} Back` : ug.nextBack ? ` · ${left(+ug.nextBack - Date.now())}` : ''}`, 'data-act="task-open" data-k="under"', ug.finished ? 'need' : '');
    if (dc) T('Day Care', `${dc.used} of ${dc.max || '?'}`, eggsReady ? `${eggsReady} Ready` : dc.nextEgg != null ? `Egg in ${sf(() => DayCare.left(dc.nextEgg), '')}` : dc.full ? 'Full' : 'Eggs', 'data-act="tab" data-tab="care"', eggsReady ? 'need' : '');
    { const B = Object.values(S.buffs || {}).filter((b) => b && b.until > Date.now()); T('Berries', `${B.length} On`, B.length ? `Ends ${clock(Math.min(...B.map((b) => b.until)))}` : 'None', 'data-act="tab" data-tab="berries"'); }
    if (d.tower) T('Battle Tower', S.tower?.best?.floor ? `Floor ${S.tower.best.floor}` : 'Not Run', `Resets in ${left(+d.tower.weekEnds - Date.now())}`, 'data-act="task-open" data-k="tower"');
    T('Money', `₽${big(+sf(() => History.homeMoney(), S.money || 0))}`, (() => { const sm = sf(() => History.sideMoney(), null); return sm ? `${esc(sm.name)} ₽${big(sm.money)}` : ''; })());
    { const rs = sf(() => Dailies.resetAt(), 0); if (rs) T('Reset', clock(rs), `In ${left(rs - Date.now())}`); }
    h += `<div class="n5st">${st5.join('')}</div>`;

    // ---- Dailies ----
    sf(() => {
      const DL = Dailies.list(); if (!DL.length) return;
      const rs = Dailies.resetAt(), wk = sf(() => +E.get('Tower').weekEnds(), 0);
      const lab = (x) => {
        if (x.state === 'ready') return chip('Ready', 'gold');
        if (x.state === 'run') return chip('Running', 'live');
        if (x.state === 'wait') return chip('Waiting', 'warn');
        if (x.state === 'load') return chip('Checking', 'mute');
        const at = 'at' in x ? x.at : x.week ? wk : x.key === 'fete15' ? 0 : rs;
        return at ? chip(`In ${left(at - Date.now())}`, 'mute') : x.state === 'done' ? chip('Done', 'ok') : chip('Not Now', 'mute');
      };
      const nR = DL.filter((x) => x.state === 'ready').length;
      h += tile(`Dailies${nR ? ` · ${nR} Ready` : ''}`, DL.map((x) => {
        const inQ = Plan.goals.some((g) => !g.done && !g.paused && g.type === x.key);
        const sub = x.state === 'load' ? '' : x.state === 'done' ? '' : words(x.line).replace(/^Loading.*$/i, '');
        return `<div class="n5r" data-act="task-open" data-k="${x.key}"><span class="k"><b>${esc(x.name)}</b>${sub ? ` <span class="mute">${esc(sub.length > 48 ? sub.slice(0, 46) + '…' : sub)}</span>` : ''}</span><span class="v">${x.state === 'ready' && !inQ ? chip('Not Queued', 'warn') : ''}${lab(x)}</span></div>`; }).join(''), { cls: 'n5wide' });
    });

    // ---- 5.0.5 Friend Gifts: one gold button (Send), Open All, the daily switch ----
    sf(() => {
      const g = typeof Gifts !== 'undefined' ? Gifts.info() : null; if (!g) return;
      const rs = sf(() => Dailies.resetAt(), 0);
      const sendV = g.running === 'send' ? chip('Sending', 'live') : g.sent ? chip('Sent Today', 'ok') : g.can ? `<button class="btn gold sm" data-act="fg-send">Send Gifts to All</button>` : chip(g.loaded ? 'None to Send' : 'Signing In', 'mute');
      const openV = g.running === 'open' ? chip('Opening', 'live') : g.waiting ? `<button class="btn sm" data-act="fg-open">Open All · ${g.waiting}</button>` : chip('None Waiting', 'mute');
      const L = g.last || {}, when = (t) => (new Date(t).toDateString() === new Date().toDateString() ? clock(t) : dayClock(t)), n = (k) => `${k} Friend${k === 1 ? '' : 's'}`;
      const did = g.sent ? (L.sent ? `${n(L.sent)} · ${when(L.at)}` : '') : `${g.can} of ${n(g.friends)}`;
      let b = row(`<b>Send</b> <span class="mute">${did}</span>`, sendV) + row(`<b>Received</b>${L.opened ? ` <span class="mute">Opened ${L.opened} · ${when(L.openAt)}</span>` : ''}`, openV);
      if (L.items?.length) b += row('Last Gifts', `<span class="mute">${esc(L.items.slice(0, 4).join(' · '))}</span>`);
      if (g.err && Date.now() - g.err.at < 3_600_000) b += row('Problem', `<span class="warn">${esc(words(g.err.what))}</span>`);
      else if (g.auto && g.busy && (g.can || g.waiting)) b += row('Waiting', `<span class="mute">${esc(g.busy.replace(/^./, (c) => c.toUpperCase()))}</span>`);
      b += `<button class="p5sw${g.auto ? ' on' : ''}" data-act="fg-auto"><i></i><span>Send + Open Every Day</span></button>`;
      h += tile('Friend Gifts', b, { cls: 'n5wide', right: rs ? chip(`Resets ${clock(rs)}`, 'mute') : '' });
    });

    // ---- lower grid ----
    const low = [];
    // Best Next Rewards
    sf(() => {
      const R = nowRewards(), pc = (x) => (x >= 0.995 ? '99+' : x > 0 && x < 0.01 ? '<1' : Math.round(x * 100)) + '%';
      let r = '';
      if (R.tiers.length) r += `<div class="n5l">Easiest Tiers</div>` + R.tiers.slice(0, 3).map((t) => row(`${esc(t.what)} <span class="mute">→ ${esc(t.reward)}</span>`, `${t.queued ? chip('Queued', 'acc') : ''}<b class="${t.pct >= 0.6 ? 'ok' : t.pct >= 0.25 ? 'warn' : 'bad'}">${pc(t.pct)}</b>`, t.queued ? ' data-act="tab" data-tab="plan"' : ` data-act="rw-ask" data-k="${t.key}"`)).join('');
      else r += row('Easiest Tiers', chip('Not Rated', 'mute'), ' data-act="tab" data-tab="legends"');
      if (R.ready.length) r += `<div class="n5l">Ready to Rank Up · ${R.ready.length}</div>` + R.ready.slice(0, 4).map((c) => row(`<b>${esc(c.name)}</b>${MT(c.m)}`, `→ ${RK(c.next).trim()}`, ' data-act="tab" data-tab="rank"')).join('') + (R.ready.length > 4 ? `<div class="mute n5more" data-act="tab" data-tab="rank">+ ${R.ready.length - 4} More</div>` : '');
      if (R.shop.length) r += `<div class="n5l">Gem Shop Today</div>` + R.shop.map((x) => row(`${esc(x.label.replace(/ Gem$/, ''))} <span class="mute">${esc(x.mons.slice(0, 2).join(', '))}</span>`, `<span class="${x.ok ? 'ok' : 'mute'}">${x.price ? x.price.toLocaleString() + ' Shards' : ''}</span>`)).join('');
      low.push(tile('Best Next Rewards', r));
    });
    // Coming Up
    sf(() => {
      const U = Upcoming.list(); if (!U.length) return;
      const r1 = (x) => row(`<span class="mute">${Upcoming.verb(x) === 'fight' ? 'Fight' : Upcoming.verb(x) === 'event' ? 'Event' : 'Catch'}</span> <b>${esc(Upcoming.what(x))}</b>`, `${x.queued ? chip('Queued', 'acc') : ''}${x.now ? chip('Now', 'ok') : `<span class="mute">${clock(x.at)}</span>`}`,
        x.kind === 'fete' ? ' data-act="task-open" data-k="fete15"' : x.kind === 'noel' ? ' data-act="task-open" data-k="noel"' : x.queued ? ' data-act="tab" data-tab="plan"' : ` data-act="rw-ask" data-k="u${x.kind}${x.id}"`);
      const Td = U.filter((x) => x.day === 'today'), Tm = U.filter((x) => x.day === 'tomorrow');
      low.push(tile('Coming Up', `<div class="n5l">Today</div>${Td.length ? Td.map(r1).join('') : row('Nothing New', '')}<div class="n5l">Tomorrow</div>${Tm.length ? Tm.map(r1).join('') : row('Nothing New', '')}`));
    });
    // Priorities: the head of each, numbered
    sf(() => { const P = Priorities.rows(); if (!P.length) return;
      low.push(tile('Priorities', P.map((x, i) => { const t = String(x.t || ''), cut = t.search(/: | - | \(/), hd = cut > 0 ? t.slice(0, cut) : t; return `<div class="n5r"><span class="k"><span class="n5n">${i + 1}</span>${RKT(esc(hd))}</span><span class="v"></span></div>`; }).join(''))); });
    // Ready for Candy
    sf(() => {
      const g = Plan.goals.find((x) => !x.done && x.type === 'discord' && (x.spot === 'xp' || x.candyAt));
      const R = g && GoalTypes.CANDY_RULE ? GoalTypes.candyReady(g) : []; if (!R.length) return;
      const P = sf(() => GoalTypes.candyPlan(g), null), by = new Map((P?.rows || []).map((x) => [x.uid, x]));
      low.push(tile(`Ready for Candy · ${R.length}`, R.slice(0, 6).map((r) => { const x = by.get(r.uid), give = x ? [x.big && `${x.big} Big`, x.xl && `${x.xl} XL`, x.rare && `${x.rare} Rare`].filter(Boolean).join(' + ') : '';
        return row(mon(r), give ? `<span class="ok">${give}</span>` : `<span class="mute">${big(r.left)} XP</span>`); }).join('') + (P ? row('You Have', `${P.have.big} Big · ${P.have.xl} XL · ${P.have.rare} Rare`) : ''), { right: '<button class="btn sm" data-act="tab" data-tab="rank">Candy Up</button>' }));
    });
    // Underground bays
    sf(() => {
      const U = E.get('Underground'); if (!U) return;
      const slots = sf(() => U.slots(), []) || [], max = +sf(() => U.slotsMax(), slots.length) || slots.length, now = Date.now();
      const TH = { flooded: 'Flooded', volcanic: 'Volcanic', crystal: 'Crystal', dark: 'Shadowy', ancient: 'Ancient', galleries: 'Tunnels' };
      let r = '';
      for (let i = 0; i < Math.max(4, max); i++) {
        const s = slots[i];
        if (i >= max) { r += row(`<b>Bay ${i + 1}</b>`, chip('Locked', 'mute')); continue; }
        if (!s) { r += row(`<b>Bay ${i + 1}</b>`, chip('Empty', 'mute')); continue; }
        const p = sf(() => U.progress(s), null), done = now >= s.end || p?.done, from = +s.from || 1, reach = s.res?.floors != null ? from - 1 + +s.res.floors : null;
        r += `<div class="n5r n5tr"><span class="k"><b>Bay ${i + 1}</b> <span class="mute">${esc(TH[s.theme] || s.theme || '')} · Floor ${done ? '' : `${p?.floor ?? '?'} → `}${reach ?? '?'}</span></span>${done ? '' : bar((now - s.start) / Math.max(1, s.end - s.start))}<span class="v">${done ? chip('Back', 'gold') : `<span class="mute">${left(s.end - now)}</span>`}</span></div>`;
      }
      low.push(tile('Underground', r, { right: '<button class="btn sm" data-act="task-open" data-k="under">Task</button>' }));
    });
    // Day Care eggs
    if (dc && (dc.used || dc.mons.length)) {
      let r = dc.eggs.map((e) => { const sh = sf(() => EggPredict.eggs().find((x) => x.uid === e.uid)?.shiny, null);
        return `<div class="n5r n5tr"><span class="k"><b>${nm(e.id)}</b>${sh ? ' ✨' : ''} <span class="mute">Egg</span></span>${e.ready ? '' : bar(1 - e.left / Math.max(1, e.hatchAt - e.laidAt))}<span class="v">${e.ready ? chip('Ready', 'gold') : `<span class="mute">${sf(() => DayCare.left(e.left), '')}</span>`}</span></div>`; }).join('');
      if (dc.mons.length) r += `<div class="n5l">Staying</div>` + dc.mons.map((m) => row(mon(m), '')).join('');
      low.push(tile(`Day Care · ${dc.used} of ${dc.max || '?'}`, r, { right: '<button class="btn sm" data-act="tab" data-tab="care">Open</button>' }));
    }
    // Region Journey
    sf(() => { const J = Journey.info(); if (!J) return;
      low.push(tile('Region Journey', `<div class="n5big">${esc(J.region)} <span class="mute">· Step ${J.cur + 1} of ${J.steps.length}</span></div><div class="n5steps">${J.steps.map((x, k) => `<span class="n5step${x.done ? ' done' : k === J.cur ? ' cur' : ''}"><i>${x.done ? '✓' : k + 1}</i>${esc(x.label.replace(/^Elite Challenges and the Weekly Mega Raid$/, 'Elite + Mega Raid'))}</span>`).join('')}</div>${J.line ? `<div class="mute n5sub">${esc(words(J.line))}</div>` : ''}`)); });
    // Pokédex by region
    sf(() => {
      const c = Views.__nowDex && Date.now() - Views.__nowDex.at < 30_000 ? Views.__nowDex : (Views.__nowDex = { at: Date.now(), regs: w.regions.filter((r) => r.open && r.dex).map((r) => { const ids = DexInfo.speciesIds(r.key); return { name: r.name || r.key, have: ids.filter((id) => World.dex.registered(id)).length, total: ids.length }; }) });
      if (!c.regs.length) return;
      low.push(tile('Pokédex', c.regs.map((r) => `<div class="n5r n5tr"><span class="k"><b>${esc(r.name)}</b></span>${bar(r.have / Math.max(1, r.total), r.have >= r.total ? 'full' : '')}<span class="v mute">${r.have} of ${r.total}</span></div>`).join(''), { act: ' data-act="tab" data-tab="dexg"' }));
    });
    const stk = sf(() => Stuck.card(esc), ''); if (stk) low.unshift(stk);
    h += `<div class="n5g">${low.join('')}</div>`;
    return h;
  }

  // the weekly Mega raid as a tile: countdown, steps, plan rows, ready-by, odds, one gold button
  function raidTile(esc) {
    const I = sf(() => RaidGoal.info(), null); if (!I) return '';
    const NAME = { 7: 'Capture', 1: 'Elite I', 2: 'Elite II', 3: 'Elite III', 4: 'Elite IV', 5: 'Elite V', 6: 'Shiny' }, ORDER = [7, 1, 2, 3, 4, 5, 6];
    const { x, p, st } = I, boss = esc(sf(() => Casing.names(Engine.get('Game.DEX')[x.boss].name), 'Mega Raid'));
    const pc = (v) => `${Math.round(v * 100)}%`;
    let b = `<div class="n5big">${x.live ? `Closes in ${left(I.left)}` : left(I.left)} <span class="mute">· ${esc(dayClock(x.live ? x.ends : x.at))}</span></div>`;
    b += `<div class="n5chips">${ORDER.map((s) => { const todo = st.todo.includes(s), odds = I.O?.by?.[s]; return chip(`${NAME[s]}${odds && todo ? ` <b>${pc(odds.w)}</b>` : ''}`, todo ? (odds ? 'acc' : 'mute') : 'ok'); }).join('')}</div>`;
    if (!st.todo.length) return tile(`${boss} Raid`, b + row('Done', chip('Caught ✨', 'ok')));
    if (!p) return tile(`${boss} Raid`, b + row('Plan', chip('No Plan', 'warn')), { right: '<button class="btn sm" data-act="tab" data-tab="legends">Pick Team</button>' });
    b += `<div class="n5l">${esc(p.name)} · ${p.ready} of ${p.of} Ready</div>`;
    for (const m of I.mem) {
      let who = `<b>${esc(m.name)}</b>`, what = '';
      if (m.kind === 'level') { who += ` ${RK1(m.rank)} <span class="lv">Lv ${m.lv}</span>`; what = [m.canRank ? chip('Rank Up', 'ok') : '', m.hrs != null ? `<span class="mute">~${m.hrs < 48 ? Math.round(m.hrs) + ' h' : Math.round(m.hrs / 24) + ' d'}</span>` : '', x.live || m.fits == null ? '' : m.fits ? chip('Fits', 'ok') : chip('Too Slow', 'warn')].filter(Boolean).join(' '); }
      else if (m.kind === 'taste') { who += ` ${RK1(5)} <span class="lv">Lv 100</span>`; what = chip('Taste Not Set', 'warn'); }
      else what = chip(/not shiny/.test(m.text) ? 'Not Shiny Yet' : 'Not Owned', 'warn');
      b += row(who, what);
    }
    if (!x.live) { const miss = I.mem.filter((m) => m.block), late = I.mem.filter((m) => m.kind === 'level' && m.fits === false);
      b += row(`Ready by ${esc(new Date(x.at).toLocaleString([], { weekday: 'short', hour: 'numeric' }))}`, !I.mem.length ? chip('Ready', 'ok') : miss.length || late.length ? chip('Not Yet', 'warn') : chip('On Track', 'ok')); }
    if (!I.O && !I.busy) b += row('Capture Chance', chip('Not Played Yet', 'mute'));
    else if (I.C?.n50) b += row('Caught Within', `<b>${I.C.n50}</b> <span class="mute">fights (half the time) · game's engine</span>`);
    b += `<button class="btn${I.busy ? '' : ' gold'} n5go" data-act="rg-test" data-say="Play my plan" data-done="Playing your plan in the sealed copy" ${I.busy ? 'disabled' : ''}>${I.busy ? `Playing ${NAME[I.prog?.s] || ''} (${I.prog?.i || 1} of ${I.prog?.of || 1})…` : I.O ? 'Play My Plan Again' : 'Play My Plan Now'}</button>`;
    return tile(`${boss} Raid`, b, { right: '<button class="btn sm" data-act="ep-show">Elite Prep</button>' });
  }

  Views.__raidTile = raidTile;
  Views.now = (w, esc, fmtIn) => { try { return view(w, esc, fmtIn); } catch (e) { __h('now5', e); return now4(w, esc, fmtIn); } };
}
