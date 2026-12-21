  // ---- the screen (5.0 look, Designer): Needs You round, one tile per team, a cell per Pokémon, labels only ----
  function view(esc) {
    if (!safe(() => E.ready(), false)) return '<div class="note">Waiting for the game engine.</div>';
    const all = mons(), aw = away(), line = safe(() => TraineePins.active(), []) || [], ovr = safe(() => TraineePins.slots().filter(Boolean), []) || [];
    const sp = (id, w = 40) => `<img src="${E.sprite(id)}" width="${w}" height="${w}">`;
    const C = (t, c) => `<span class="n5c ${c || ''}">${t}</span>`, row = (k, v) => `<div class="n5r"><span class="k">${k}</span><span class="v e5v">${v}</span></div>`;
    const sm = (a) => `<button class="btn sm"${a}>`;
    let h = '';
    if (!list.length) return `<section class="n5t"><div class="n5h"><h3>Teams</h3>${C('None Yet', 'mute')}</div>${row('Add One', C('Sim › Elite › Elite Team Sheets › Build This Team', 'mute'))}<div class="c5btns"><button class="btn gold" data-act="tab" data-tab="legends">Open Elite Team Sheets</button></div></section>`;
    // Needs You: the Rank-Up Round (after the 3 PM reset, before the dailies)
    { const Q = round(); if (Q.cs.length || Q.rs.length) {
      const pC = candNow('candy-all'), pR = candNow('rank-all');
      h += `<section class="n5t n5needs"><div class="n5h"><h3>Needs You · Rank-Up Round</h3>${C('After the 3 PM Reset', 'gold')}</div>`;
      if (Q.cs.length) {
        h += `<div class="n5l">Candy to Lv 100 · In This Order</div>` + Q.cs.map((x, i) => `<div class="n5r"><span class="c5n">${i + 1}</span><span class="k"><b>${esc(nm(x.m.id))}</b>${x.m.shiny ? ' ✨' : ''}${RK(+x.m.rank || 0)} Lv ${x.m.level}</span><span class="v">${C(esc(x.cu.give), 'mute')}</span></div>`).join('')
          + (Q.wait ? row('Waiting', C(`${Q.wait} More · Bag Runs Out First`, 'warn')) : '')
          + `<div class="c5btns"><button class="btn gold" data-act="ep-candy-all" data-sig="${esc(Q.sigC)}" data-ask="${esc(`Feed ${Q.cs.length} Pokémon to Lv 100, in this order? ${Q.cs.map((x) => `${nm(x.m.id)}: ${x.cu.give}`).join('; ')}. This uses the candies now.`)}">${pC ? `Confirm on the ${pC.mac ? 'phone' : 'Mac'}` : `Candy Up All (${Q.cs.length})`}</button>${pC ? `<button class="btn" data-act="ep-candy-cancel">Cancel</button>` : ''}</div>`;
      }
      if (Q.rs.length) {
        h += `<div class="n5l">Rank Up Now</div>` + Q.rs.map((x) => `<div class="n5r"><span class="k"><b>${esc(nm(x.m.id))}</b>${x.m.shiny ? ' ✨' : ''}${RK(+x.m.rank || 0)} Lv ${x.m.level}</span><span class="v">${C('To ' + RK1(x.pk.ro.next), 'acc')}${C(esc(x.pk.txt), 'mute')}</span></div>`).join('')
          + `<div class="c5btns"><button class="btn${Q.cs.length ? '' : ' gold'}" data-act="ep-rank-all" data-sig="${esc(Q.sigR)}" data-ask="${esc(`Rank up ${Q.rs.length} Pokémon? ${Q.rs.map((x) => `${nm(x.m.id)} to Rank ${ROMAN[x.pk.ro.next] || x.pk.ro.next} with ${x.pk.full}`).join('; ')}. Each goes back to Lv 5. This can't be undone.`)}">${pR ? `Confirm on the ${pR.mac ? 'phone' : 'Mac'}` : `Rank Up All (${Q.rs.length})`}</button>${pR ? `<button class="btn" data-act="ep-candy-cancel">Cancel</button>` : ''}</div>`;
      }
      h += `</section>`; } }
    const R = list.map((b) => ({ b, S: sheets()[b.boss], r: rows(b, all, aw) }));
    const where = new Map(); for (const x of R) for (const r of x.r || []) { const k = r.sp; if (!where.has(k)) where.set(k, []); where.get(k).push(x); }
    // "a · b · c <span class="dim">· src</span>" lines from other cards -> chips + a source chip
    const segs = (s) => String(s || '').split(' · ').map((t) => t.trim()).filter(Boolean);
    for (const x of R) {
      const { b, S, r } = x, key = kOf(b);
      if (!S || !r) { h += `<section class="n5t e5team"><div class="n5h"><h3>${esc(sheetTeamName(S, b.team))}</h3>${C('Sheet Gone', 'warn')}</div><div class="c5btns"><button class="btn" data-act="ep-remove" data-boss="${esc(b.boss)}" data-team="${esc(b.team)}" data-ask="Remove this team from Elite Prep?">Remove Team</button></div></section>`; continue; }
      const ready = r.filter((y) => y.step === 'ready').length, st = sheetTeam(S, b.team)?.st || {}, full = ready === r.length && r.length;
      h += `<section class="n5t e5team"><div class="n5h"><h3>Shiny ${esc(S.boss)} · ${esc(sheetTeamName(S, b.team))}</h3>${C(`${ready} of ${r.length} Ready`, full ? 'ok' : 'acc')}</div>
        <span class="n5bar${full ? ' full' : ''} e5bar"><i style="width:${Math.round((ready / Math.max(1, r.length)) * 100)}%"></i></span>`;
      h += (() => { try { const rx = RaidGoal.raid(); if (!rx || +rx.boss !== +b.boss) return ''; const pl = RaidGoal.plan(rx); return pl && pl.b.team === b.team ? row('Raid Plan', C('This Team', 'live') + C(rx.live ? 'Raid Open Now' : 'Opens ' + esc(RaidGoal.when(rx.at)), 'acc')) : pl ? row('Raid Plan', C('Backup', 'mute') + C('Plan: ' + esc(pl.name), 'mute')) : ''; } catch (__e) { __h('eprep:raidplan', __e); return ''; } })();
      h += row(`Fully Built ${RK1(5)} · Lv 100`, st[5] == null && st[6] == null ? C('Not Played Yet', 'mute') + C('Check His Teams on Its Sheet', 'mute')
        : `${C(st[5] == null ? 'Elite V Not Played' : `Elite V ${pc(st[5])}`, st[5] == null ? 'mute' : 'acc')}${C(st[6] == null ? 'Capture Not Played' : `Capture ${pc(st[6])}`, st[6] == null ? 'mute' : 'acc')}${C(`Engine · 200 Fights${S.at ? ' · ' + esc(S.at) : ''}`, 'mute')}`);
      { let tl = ''; try { tl = RaidGoal.todayLine(b, esc); } catch (__e) { __h('eprep:today', __e); }
        const mm = /As it is today: (.*?) <span class="dim">· (.*?)<\/span><\/div>/.exec(tl || '');
        if (mm) { const src = segs(mm[2]); h += row('Today', segs(mm[1]).map((t) => C(t, 'acc')).join('') + C(src.slice(0, 2).join(' · ').replace(/^game's engine/i, 'Engine'), 'mute')); } }
      const t = res[key];
      if (t) {
        const got = STG.filter(([w]) => t.by?.[w] != null);
        if (t.busy && !got.length) h += row('Your Copies', C(`Testing ${STG[t.done]?.[1] || ''}…`, 'live') + C(`Engine · ${t.n} Fights a Stage`, 'mute'));
        else if (!got.length) h += `<div class="n5need"><span class="lbl">Test</span><span class="s">${esc(t.err || 'No result yet.')}</span></div>`;
        else {
          h += row('Your Copies Now', got.map(([w, l]) => C(`${l} ${pc(t.by[w])}`, 'acc')).join('') + (t.busy ? C(`Testing ${STG[t.done]?.[1] || ''}…`, 'live') : '') + C(`Engine · ${t.n} Fights Each`, 'mute'));
          const P = [...(t.missing.length ? [C(`Plays Without ${t.missing.map((i) => esc(nm(i))).join(', ')}`, 'warn')] : []), ...((t.mega2 || []).length ? [C(`${t.mega2.map((i) => esc(nm(i))).join(', ')} Sits Out · One Mega a Team`, 'warn')] : []), ...(t.plain.length ? [C(`${t.plain.map((i) => esc(nm(i))).join(', ')} Plain Copy Plays`, 'mute')] : []), ...(AxMoves.txt(t.ax) ? [C(esc(AxMoves.txt(t.ax)), 'mute')] : [])];
          if (P.length) h += row('Played As', P.join(''));
          if (t.err) h += `<div class="n5need"><span class="lbl">Test</span><span class="s">${esc(t.err)}</span></div>`;
        }
      }
      const FT = safe(() => RaidGoal.fit(r), null), sat = new Set(FT ? FT.out : []);
      h += `<div class="n5l">Team</div><div class="r5grid e5grid">`;
      const after = [];
      for (let i = 0; i < r.length; i++) {
        const y = r[i], rk = `${key}:${i}`, isOpen = !!open[rk], m = y.m;
        const also = (where.get(y.sp) || []).filter((z) => z !== x).map((z) => `${z.S?.boss || ''} ${sheetTeamName(z.S, z.b.team)}`);
        const chips = [];
        const STEP = { get: ['Get It', 'warn'], level: ['Leveling', 'acc'], rank: ['Rank Up', 'gold'], taste: ['Taste', 'gold'], ready: ['Ready', 'ok'] }[y.step] || [y.step, 'mute'];
        chips.push(C(STEP[0], STEP[1]));
        if (!m) chips.push(y.plain ? C(`Not Shiny Yet · Yours ${RK1(+y.plain.rank || 0)} Lv ${y.plain.level}`, 'mute') : C('Not Yours Yet', 'mute'));
        else if (y.step !== 'taste' && y.step !== 'ready') chips.push(C(y.taste.closed ? 'Taste Not Open' : y.taste.ok ? 'Taste ✓' : 'Taste –', 'mute'));
        let btn = '';
        if (y.step === 'get') {
          if (y.legend) chips.push(C(`Not From Trades · Catch a Legendary${y.shinyNeeded ? ' (Shiny Stage)' : ''}`, 'mute'));
          else if (y.shinyNeeded) { const w = wishFor(y.sp);
            if (w.no) chips.push(C(esc(w.no[0].toUpperCase() + w.no.slice(1)), 'mute'));
            else if (w.on) chips.push(C('On Trade Wishes ✓', 'ok'), C(`Asks ${esc(nm(w.ask))} ✨`, 'mute'));
            else if (w.full) chips.push(C('Wishes Full · First in Daily Plan', 'mute'));
            else { btn = `${sm(` data-act="ep-wish" data-id="${y.sp}" data-ask="${esc(`Put ${nm(w.ask)} ✨ on your Trade Wishes (for ${nm(y.sp)})?${w.out ? ` It replaces ${nm(w.out.w.id)}${w.out.w.shiny ? ' ✨' : ''}.` : ''}`)}"`)}Add to Trade Wishes</button>`; chips.push(C(`Asks ${esc(nm(w.ask))} ✨`, 'mute')); }
          }
        } else if (y.step === 'level') {
          const pos = line.indexOf(m.uid) + 1, cu = !y.away ? safe(() => CandyUp.one(m.uid, EP), null) : null, pc0 = cu && cu.give ? candNow(m.uid) : null;
          if (cu && cu.give) {
            btn = `${sm(` data-act="ep-candy" data-uid="${esc(m.uid)}" data-sig="${esc(cu.sig)}" data-ask="${esc(`Feed ${nm(m.id)} ${cu.give}? Lv ${m.level} to ${cu.to}${cu.rare ? ' (Rare Candy last, only on levels worth 5 Big Candies or more)' : ''}. ${cu.over > 0 ? `${cu.over.toLocaleString()} XP past Lv ${cu.cap} is lost` : `Nothing goes past Lv ${cu.cap}`}. This uses the candies now.`)}"`)}${pc0 ? `Confirm on the ${pc0.mac ? 'phone' : 'Mac'}` : `Candy Up · Lv ${cu.to}`}</button>${pc0 ? `${sm(' data-act="ep-candy-cancel"')}Cancel</button>` : ''}`;
            chips.push(C(esc(cu.give), 'mute'), C(cu.to >= cu.cap ? (cu.over > 0 ? `${cu.over.toLocaleString()} XP Lost` : 'Nothing Lost') : `To Lv ${cu.to}`, cu.over > 0 && cu.to >= cu.cap ? 'warn' : 'mute'));
            if (pc0) chips.push(C(`Confirmed on the ${pc0.mac ? 'Mac' : 'Phone'}`, 'ok'));
          }
          if (cu && cu.keepTxt) chips.push(C(esc(String(cu.keepTxt).replace(/^keeps your ([\d,]+) Rare Cand(?:y|ies) \(Rare starts at Lv (\d+)\)$/i, 'Keeps $1 Rare · Rare From Lv $2')), 'mute'));
          if (y.away) chips.push(C((E.get('Game.S')?.pension?.mons || []).some((q) => (q?.mon || q)?.uid === m.uid) ? 'In the Day Care · Take It Out First' : 'In the Underground', 'warn'));
          else if (pos) { chips.push(C(`Trainee #${pos}`, 'ok')); if (ovr.includes(m.uid)) chips.push(C('Your Pick', 'acc')); if (pos > 5) chips.push(C('Waits for a Slot', 'mute')); }
          else chips.push(C('Joins the Next Farming Team', 'mute'));
        } else if (y.step === 'rank' && awayTxt(m.uid)) {
          chips.push(C(esc(awayTxt(m.uid)), 'warn'));
        } else if (y.step === 'rank' && y.lv >= 100 && safe(() => rankPick(m)?.k, null)) {
          const pk = rankPick(m), sg = `${y.rank}|${pk.split}`, pr = candNow('rank:' + m.uid);
          btn = `${sm(` data-act="ep-rank" data-uid="${esc(m.uid)}" data-sig="${esc(sg)}" data-ask="${esc(`Rank up ${nm(m.id)} (Lv 100) to Rank ${ROMAN[pk.ro.next] || pk.ro.next} with ${pk.full}? It goes back to Lv 5 and levels again. This can't be undone.`)}"`)}${pr ? `Confirm on the ${pr.mac ? 'phone' : 'Mac'}` : `Rank Up to ${ROMAN[pk.ro.next] || pk.ro.next}`}</button>${pr ? `${sm(' data-act="ep-candy-cancel"')}Cancel</button>` : gemMulti(pk.ro) ? `${sm(` data-act="ep-open" data-k="${esc(rk)}"`)}${isOpen ? 'Close' : 'Choose Gems'}</button>` : ''}`;
          chips.push(C(esc(pk.txt), 'mute'));
          if (pr) chips.push(C(`Confirmed on the ${pr.mac ? 'Mac' : 'Phone'}`, 'ok'));
        } else if (y.step === 'rank') {
          const ro = y.ro;
          if (ro && !ro.why) btn = `${sm(` data-act="ep-open" data-k="${esc(rk)}"`)}${isOpen ? 'Close' : `Rank Up · ${ro.need} Gem${ro.need === 1 ? '' : 's'}`}</button>`;
          else chips.push(C(ro ? `Rank Up: ${esc(ro.why)}` : 'Gems Not Readable Yet', 'warn'));
        } else if (y.step === 'taste') {
          btn = `${sm(` data-act="ep-open" data-k="${esc(rk)}"`)}${isOpen ? 'Close' : `Set Taste · +${esc(y.taste.stat || '')}`}</button>`;
        }
        if (sat.has(y)) chips.push(C('Mega Stone · Sits Out (One Mega a Team)', 'warn'));
        for (const a of also) chips.push(C('Also in ' + esc(a), 'mute'));
        h += `<div class="r5m e5m e5-${esc(y.step)}">${sp(y.id)}<div class="r5b"><div class="r5t"><span class="r5n"><b>${esc(nm(y.id))}</b>${y.shinyNeeded ? ' ✨' : ''}${m ? `${RK(y.rank)} Lv ${y.lv}<span class="e5cap">/${y.cap}</span>` : ''}</span></div><div class="r5s">${chips.join('')}</div></div>${btn ? `<div class="r5a">${btn}</div>` : ''}</div>`;
        if (isOpen && m && y.step === 'rank') after.push(`<div class="r5box e5open"><div class="n5l">${esc(nm(m.id))} · Rank Up</div>${tlRankPanel(m, 'ep|' + m.uid, esc)}</div>`);
        if (isOpen && m && y.step === 'taste') after.push(`<div class="r5box e5open"><div class="n5l">${esc(nm(m.id))} · Taste</div>${esTaste(m, esc).html}</div>`);
      }
      h += `</div>` + after.join('');
      try { const A = AxMoves.state(S, b.team, r); if (A.mons.length) h += moves5(A, b, S, esc, C, row); } catch (__e) { __h('eprep:moves', __e); }
      const busy = t && t.busy;
      let addShown = false;
      if (full) {
        const q = taskFor(b), uids = r.map((y) => y.m.uid), same = q && q.fixed && q.fixed.join() === uids.join(), next = q && q.fixedNext && q.fixedNext.uids.join() === uids.join(), op = fightOpen(b.boss);
        if (next) h += row('Queue', C('In Your Queue ✓', 'ok') + C('Swaps In After This Fight', 'mute'));
        else if (same) h += row('Queue', C('In Your Queue ✓', 'ok') + C('This Exact Team', 'mute'));
        else if (op.open) { addShown = true; h += row('Queue', q ? C(`Swaps Into Elite ${esc(S.boss)}`, 'acc') + (inFight(b.boss) ? C('After This Fight', 'mute') : '') : C(`Elite ${esc(S.boss)} · Up to Tier 5 + Shiny Raid`, 'acc')); }
        else h += row('Queue', C(`All ${r.length} Ready`, 'ok') + C(`Opens: ${esc(op.why)}`, 'mute'));
        if (addShown) h += `<div class="c5btns"><button class="btn gold" data-act="ep-task" data-boss="${esc(b.boss)}" data-team="${esc(b.team)}">${q ? 'Use This Team in the Queue' : 'Add to Queue'}</button></div>`;
      }
      { const tm = taskMsg[key]; if (tm && Date.now() - tm.at < 120_000) h += row('Last Tap', C(esc(tm.m), tm.bad ? 'warn' : 'ok')); }
      h += `<div class="c5btns"><button class="btn${busy ? ' dimb' : addShown ? '' : ' gold'}" data-act="ep-test" data-boss="${esc(b.boss)}" data-team="${esc(b.team)}" ${busy ? 'disabled' : ''}>${busy ? 'Testing…' : 'Test My Version'}</button><button class="btn" data-act="ep-remove" data-boss="${esc(b.boss)}" data-team="${esc(b.team)}" data-ask="${esc(`Remove Shiny ${S.boss} · ${sheetTeamName(S, b.team)} from Elite Prep? Its Pokémon leave the trainee line and the Trades plan. Nothing else changes.`)}">Remove Team</button></div></section>`;
    }
    return h;
  }
  // Axsiom's move list for a team: one row of counts, then one row per Pokémon in a fold
  function moves5(A, b, S, esc, C, row) {
    const key = kOf(b), d = `data-boss="${esc(b.boss)}" data-team="${esc(b.team)}"`, tm = mvMsg[key];
    const W = { off: ['Off ✓', 'ok'], on: ['On', 'warn'], last: ['Stays On · Last Attack', 'mute'], none: ['Not Its Move', 'mute'] };
    const head = !A.total ? C(`${A.wait} on Pokémon Not Yours Yet`, 'mute')
      : `${C(`${A.off} of ${A.total} Off`, A.on ? 'acc' : 'ok')}${A.on ? C(`${A.on} Still On`, 'warn') : ''}${A.later ? C(`${A.later} Not Learned Yet`, 'mute') : ''}${A.last ? C(`${A.last} Must Stay On`, 'mute') : ''}${A.wait ? C(`${A.wait} Not Yours Yet`, 'mute') : ''}`;
    const rowsH = A.mons.map((o) => row(`<b>${esc(nm(o.id))}</b>${!o.have ? ' · Not Yours Yet' : o.away ? ' · Away' : ''}`, o.moves.map((mv) => mv.st === 'wait' ? C(esc(mv.name), 'mute') : C(`${esc(mv.name)} · ${mv.st === 'later' ? `Lv ${mv.lv}` : W[mv.st]?.[0] || mv.st}`, mv.st === 'later' ? 'mute' : W[mv.st]?.[1] || 'mute')).join(''))).join('');
    return `<div class="n5l">Axsiom's Moves</div>${row('Switched Off', head)}<details class="e5mv"><summary>Which Moves</summary>${rowsH}</details>`
      + (tm && Date.now() - tm.at < 120_000 ? (tm.bad ? `<div class="n5c warn" style="display:block;white-space:normal;margin:4px 0">Last Tap · ${esc(tm.m)}</div>` : row('Last Tap', C(esc(String(tm.m).split(' · ')[0]), 'ok'))) : '')
      + (A.on || A.undo ? `<div class="c5btns">${A.on ? `<button class="btn" data-act="ep-moves" data-off="1" ${d} data-say="Switch off Axsiom's moves">Switch Off (${A.on})</button>` : ''}${A.undo ? `<button class="btn" data-act="ep-moves" data-off="0" ${d} data-say="Give back Axsiom's moves">Give Back (${A.undo})</button>` : ''}</div>` : '');
  }
