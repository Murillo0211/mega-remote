/* ---------------------------------------------------------------------------------------------
 * 5.0 trade presses (Jimmy, Dec 21 2:34 AM PT: "Mega presses, after your confirm"). Only from Jimmy's tap + one confirm
 * (Mac confirm box or the phone's sheet); never on its own. The game keeps its trade functions private, so Mega opens the
 * game's own Trades screen, presses the same buttons a player would, checks the game's own confirmation says exactly what
 * Jimmy approved (the Pokémon he gives, its level, the fee), presses, then closes the screen. Anything unexpected = stop,
 * close, report; nothing traded. While it runs, Mega holds its updates and restarts (the trade-window rule).
 * Game v0.6.292 screen (read Dec 21): tabs [data-ot-tab] "" / "1" / "mine"; search #ot-q; species rows .ot-grow[data-id];
 * offer drawer .ot-dr with .ot-tile[data-oid]; dialogs #modal-root.open .modal (confirm .ot-dlg, pickers .ot-pickdlg with
 * button.ot-cell, primary button ignores presses for 0.7 s); Create: .ot-box.add / #ot-post; Withdraw: [data-wd="<id>"].
 * --------------------------------------------------------------------------------------------- */
const Trade5Act = (() => {
  const E = Engine, sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const S = () => E.get('Game.S') || {}, D = () => E.get('Game.DEX') || {}, nm = (id) => D()[id]?.name || '#' + id;
  const txt = (el) => (el?.textContent || '').replace(/\s+/g, ' ').trim();
  const vis = (el) => !!el && el.getClientRects().length > 0;
  const modal = () => { const r = document.querySelector('#modal-root.open'); return r ? r.querySelector('.modal') : null; };
  const money = (n) => Math.round(+n || 0).toLocaleString('en-US');
  const rx = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  let busy = false;
  async function until(fn, ms = 8000) { const t0 = Date.now(); for (;;) { const v = fn(); if (v) return v; if (Date.now() - t0 > ms) return null; await sleep(150); } }
  const setInput = (el, v) => { el.value = v; el.dispatchEvent(new Event('input', { bubbles: true })); };
  async function closeAll() {
    for (let i = 0; i < 5; i++) { const d = modal(); if (!d) break; const x = d.querySelector('.dc-x') || [...d.querySelectorAll('.modal-actions .btn.ghost')].pop(); if (x) x.click(); else document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })); await sleep(350); }
    const dx = document.querySelector('.ot-dr .dc-x'); if (vis(dx)) { dx.click(); await sleep(300); }
  }
  // why Mega must not press now (an Elite League fight, a window already open, the screen open by hand, Game Mode)
  function blocked() {
    const a = S().adv || {};
    if (a.league) return 'an Elite League fight is running';
    if (modal()) return 'a game window is open';
    if (typeof Gifts !== 'undefined' && Gifts.info()?.running) return 'Friend Gifts is sending or opening';
    if (document.querySelector('#screen-trade.active')) return 'the Trades screen is already open';
    if (typeof GameMode !== 'undefined' && (() => { try { return GameMode.on(); } catch { return false; } })()) return 'Game Mode is on';
    if (E.get('Cloud')?.hold) return 'the game has trades on hold';
    return null;
  }
  // open the Trades screen, run the steps, always close it again and go back to where the game was
  async function onScreen(label, steps) {
    if (busy) return `not ${label} - another trade is running`;
    const why = blocked(); if (why) return `not ${label} - ${why}`;
    busy = true; window.__mega5TradeBusy = true;
    const prev = E.get('App')?.current || 'adventure';
    try {
      try { E.get('App').show('trade'); } catch (e) { return `not ${label} - the game would not open its Trades screen`; }
      if (!await until(() => vis(document.querySelector('#screen-trade.active [data-ot-tab]')), 8000)) return `not ${label} - the Trades screen did not open`;
      await sleep(400);
      return await steps();
    } catch (e) { return `not ${label} - ${e?.message || e}`; }
    finally { await closeAll(); try { E.get('App').show(prev); } catch (__e) { __h('tr5:back', __e); } busy = false; window.__mega5TradeBusy = false; }
  }
  async function tab(k) { const b = document.querySelector(`#screen-trade [data-ot-tab="${k}"]`); if (!b) throw new Error('the game has no such tab'); if (!b.classList.contains('on')) { b.click(); await sleep(500); } }
  // the picker cell for this exact Pokémon: name + level (+ rank and shiny when copies look alike)
  function cellFor(d, m) {
    const lvOf = (x) => +(/Lv\.?\s*(\d+)/.exec(x.querySelector('.ot-cell-l')?.textContent || x.textContent)?.[1] || 0);
    const c = [...d.querySelectorAll('button.ot-cell')].filter((x) => +x.querySelector('img[data-id]')?.dataset.id === +m.id && lvOf(x) === +m.level && !!x.querySelector('.shiny-ico') === !!m.shiny);
    const rk = m.rank ? (['', 'I', 'II', 'III', 'IV', 'V'][m.rank] || '') : '';
    const rkOf = (x) => { const b = [...x.querySelectorAll('b, span')].map((e) => e.textContent.trim()).find((t) => /^(I|II|III|IV|V)$/.test(t)); return b || ''; };
    return c.find((x) => rkOf(x) === rk) || null;
  }
  // 5.0.10: the game's list shows only species, shiny, level and rank. When another copy looks the same but is not (kept for a team, a taste, a
  // favorite), Mega can't prove which one it would press, so that Pokémon is not offered and never traded.
  function lookalike(m) {
    const kept = keptMons(), team = new Set(S().team || []), tst = (x) => JSON.stringify(x.taste ?? null), care = new Set((S().pension?.mons || []).map((x) => (x?.mon || x)?.uid));
    const o = everyMon().filter((x) => x.uid !== m.uid && +x.id === +m.id && !!x.shiny === !!m.shiny && +x.level === +m.level && (+x.rank || 0) === (+m.rank || 0));
    for (const x of o) { const why = (kept.has(x.uid) && 'is ' + kept.get(x.uid)) || (team.has(x.uid) && !team.has(m.uid) ? 'is on your team' : '') || (care.has(x.uid) && !care.has(m.uid) ? 'is in the Day Care' : '') || (!!x.fav !== !!m.fav ? 'has a different favorite mark' : '') || (tst(x) !== tst(m) ? 'has a different taste' : ''); if (why) return why; }
    return '';
  }
  // the copy the card showed (same form, shiny and rank; it may have levelled up since) and free to go; '' = fine. Run on the tap and again right before the game's list is pressed
  function wrong({ uid, cp, gt }) {
    const why = CopyId.changed(uid, cp); if (why) return why.replace(' · Nothing Spent', '');
    const m = (S().mons || []).find((x) => x.uid === uid); if (!m) return 'that Pokémon is not in your PC any more';
    const k = keptMons().get(uid); if (k) return `your ${nm(m.id)} is ${k}`;
    const l = lookalike(m); if (l) return `another ${nm(m.id)} Lv ${m.level} looks the same in the game's list, and that one ${l}`;
    if (gt) { GuideTrades.clear(); SheetBreed.clear(); if (!GuideTrades.spare(uid)) return `your ${nm(m.id)} is not spare any more`; }
    return '';
  }
  const feeIn = (t) => +((t.match(/Trade fee\s*([\d,]+)\s*₽/i) || [])[1] || '').replace(/,/g, '');
  async function accept({ oid, uid, fee, cp, gt }) {
    const bad = wrong({ uid, cp, gt }); if (bad) return `not traded - ${bad}`;
    const o = (Trade5.board().list || []).find((x) => x.id === oid); if (!o) return 'not traded - the offer is gone';
    const m = (S().mons || []).find((x) => x.uid === uid); if (!m) return 'not traded - that Pokémon is not in your PC any more';
    if (S().tradeIn) return 'not traded - a trade is already waiting in the game';
    const f = Trade5.fee(m); if (f !== +fee) return `not traded - the fee is now ₽${money(f)}, not ₽${money(fee)}`;
    const money0 = +S().money || 0, taken0 = (S().worldTaken || []).length;
    return onScreen('traded', async () => {
      await tab(o.give_shiny ? '1' : '');
      const q = document.querySelector('#ot-q'); if (q) { setInput(q, nm(o.give_id)); await sleep(500); }
      const cellSel = `#screen-trade button.ot-sp[data-k="${+o.give_id}:${o.give_shiny ? 1 : 0}"]`;
      let row = await until(() => document.querySelector(cellSel), 2500), showed = false;
      if (!row) { const hid = document.querySelector('#screen-trade .ot-hid'); if (hid) { hid.click(); showed = true; await sleep(600); row = await until(() => document.querySelector(cellSel), 3000); } }
      const tidy = async () => { if (showed) document.querySelector('#screen-trade [data-clear="owned"]')?.click(); if (q) setInput(q, ''); await sleep(200); };
      if (!row) { await tidy(); return `not traded - the game does not list ${nm(o.give_id)} offers right now`; }
      row.click();
      const tile = await until(() => document.querySelector(`.ot-dr .ot-tile[data-oid="${CSS.escape(oid)}"]`), 6000);
      if (!tile) { await closeAll(); await tidy(); return "not traded - the game's board no longer shows this offer"; }
      tile.click();
      for (let step = 0; step < 4; step++) {
        const d = await until(() => modal(), 8000); if (!d) return 'not traded - the game did not show its trade window';
        if (d.classList.contains('ot-pickdlg')) { const bad2 = wrong({ uid, cp }), c = cellFor(d, m); if (bad2) return `not traded - ${bad2}`; if (!c) return `not traded - the game did not offer your ${nm(m.id)} Lv ${m.level}`; c.click(); await sleep(700); continue; }
        if (!d.classList.contains('ot-dlg')) return 'not traded - the game showed an unexpected window: ' + txt(d).slice(0, 80);
        const t = txt(d);
        if (!new RegExp(`you give your ${rx(nm(m.id))} Lv\\. ${m.level}(?!\\d)`, 'i').test(t)) return `not traded - the game wanted a different Pokémon (${(t.match(/you give your ([^.]+Lv\. \d+)/i) || [])[1] || '?'})`;
        if (feeIn(t) !== f) return `not traded - the game's fee is ₽${money(feeIn(t))}, not ₽${money(f)}`;
        const go = [...d.querySelectorAll('.modal-actions .btn.primary')].pop(); if (!go || go.disabled) return 'not traded - not enough money for the fee';
        await sleep(900); go.click(); break;
      }
      const ok = await until(() => (S().worldTaken || []).length > taken0 || !(S().mons || []).some((x) => x.uid === uid) || +S().money < money0, 15000);
      await sleep(800); await closeAll(); await tidy();
      if (!ok) return 'pressed Trade - no result yet; look at the Trades screen';
      try { E.call('Game.save'); } catch (__e) { __h('tr5:save1', __e); }
      Log.add(`Trades: traded your ${nm(m.id)}${m.shiny ? ' ✨' : ''} Lv ${m.level} to ${o.owner_name} for ${nm(o.give_id)}${o.give_shiny ? ' ✨' : ''} (fee ₽${money(f)}, your tap)`);
      return `traded: your ${nm(m.id)} Lv ${m.level} for ${nm(o.give_id)}${o.give_shiny ? ' ✨' : ''}`;
    });
  }
  async function post({ want, uid, sh, fee, cp, gt }) {
    const bad = wrong({ uid, cp, gt }); if (bad) return `not posted - ${bad}`;
    const m = (S().mons || []).find((x) => x.uid === uid); if (!m) return 'not posted - that Pokémon is not in your PC any more';
    if ((S().worldOuts || []).length >= 3) return 'not posted - you already have 3 offers out';
    const f = Trade5.fee(m); if (f !== +fee) return `not posted - the fee is now ₽${money(f)}, not ₽${money(fee)}`;
    const outs0 = (S().worldOuts || []).length;
    return onScreen('posted', async () => {
      await tab(+sh ? '1' : '');
      const add = await until(() => { const b = document.querySelector('#screen-trade #ot-post, #screen-trade .ot-box.get.add, #screen-trade .ot-box.add'); return vis(b) ? b : null; }, 5000);
      if (!add) return 'not posted - the game has no "create an offer" button right now';
      add.click();
      let d = await until(() => { const x = modal(); return x?.classList.contains('ot-pickdlg') ? x : null; }, 6000);
      if (!d) return 'not posted - the species list did not open';
      const inp = d.querySelector('input'); if (inp) { setInput(inp, nm(want)); await sleep(500); }
      const sp = [...d.querySelectorAll('button.ot-cell')].find((x) => +x.querySelector('img[data-id]')?.dataset.id === +want);
      if (!sp) return `not posted - ${nm(want)} can't be asked for`;
      const d1 = d; sp.click(); await sleep(800);
      d = await until(() => { const x = modal(); return x && x !== d1 ? x : null; }, 6000);
      if (d?.classList.contains('ot-pickdlg')) { const i2 = d.querySelector('input'); if (i2) { setInput(i2, nm(m.id)); await sleep(500); } const bad2 = wrong({ uid, cp }), c = cellFor(d, m); if (bad2) return `not posted - ${bad2}`; if (!c) return `not posted - the game did not offer your ${nm(m.id)} Lv ${m.level} (same rarity as ${nm(want)})`; c.click(); await sleep(800); }
      d = await until(() => { const x = modal(); return x && !x.classList.contains('ot-pickdlg') && x.classList.contains('ot-dlg') ? x : null; }, 6000);
      if (!d) return 'not posted - the game did not show its confirmation';
      const t = txt(d);
      if (!new RegExp(`${rx(nm(m.id))} leaves your`, 'i').test(t)) return 'not posted - the game wanted to post a different Pokémon';
      if (feeIn(t) !== f) return `not posted - the game's fee is ₽${money(feeIn(t))}, not ₽${money(f)}`;
      const go = [...d.querySelectorAll('.modal-actions .btn.primary')].pop(); if (!go || go.disabled) return 'not posted - not enough money for the fee';
      await sleep(900); go.click();
      const ok = await until(() => (S().worldOuts || []).length > outs0, 10000);
      if (!ok) return 'pressed Offer - no result yet; look at the Trades screen';
      Log.add(`Trades: posted your ${nm(m.id)}${m.shiny ? ' ✨' : ''} Lv ${m.level} for ${nm(want)}${+sh ? ' ✨' : ''} (fee ₽${money(f)}, your tap)`);
      return `posted: your ${nm(m.id)} Lv ${m.level} for ${nm(want)}`;
    });
  }
  async function withdraw({ oid }) {
    const o = (S().worldOuts || []).find((x) => String(x.id) === String(oid)); if (!o) return 'not withdrawn - that offer is gone';
    return onScreen('withdrawn', async () => {
      await tab('mine');
      const b = await until(() => document.querySelector(`#screen-trade [data-wd="${CSS.escape(String(oid))}"]`), 5000);
      if (!b) return 'not withdrawn - the game does not show this offer';
      b.click();
      const d = await until(() => modal(), 6000); if (!d) return 'not withdrawn - the game did not ask';
      if (!/withdraw your offer/i.test(txt(d))) return 'not withdrawn - the game showed an unexpected window';
      const go = d.querySelector('.modal-actions .btn.danger'); if (!go) return 'not withdrawn - no Withdraw button';
      await sleep(900); go.click();
      const ok = await until(() => !(S().worldOuts || []).some((x) => String(x.id) === String(oid)), 8000);
      if (!ok) return 'pressed Withdraw - no result yet';
      Log.add(`Trades: withdrew your ${nm(o.mon?.id)} offer (your tap)`);
      return `withdrawn: your ${nm(o.mon?.id)} is back`;
    });
  }
  function run(act, data) {
    const p = act === 'tr5-accept' ? accept(data) : act === 'tr5-post' ? post(data) : act === 'tr5-withdraw' ? withdraw(data) : Promise.resolve('unknown');
    return p.then((r) => { Log.add(`Trades: ${r}`); try { UI.refresh(); } catch (__e) { __h('tr5:redraw', __e); } return r; });
  }
  return { run, accept, post, withdraw, blocked, lookalike, get busy() { return busy; } };
})();
