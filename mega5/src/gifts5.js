// ---- 5.0.5 Friend Gifts (game v0.6.30 FriendGifts + Cloud.friends) ----
// Send Gifts to All / Open All, and (on by default) both by themselves once a day. A gift spends nothing.
// Never while an Elite or League fight is on, a trade window or a game window is open, or Game Mode is on.
const Gifts = (() => {
  const E = Engine, KEY = 'mega-gifts';
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const st = () => { try { return JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch { return {}; } };
  const put = (o) => { try { localStorage.setItem(KEY, JSON.stringify({ ...st(), ...o })); } catch (__e) { __h('gifts:save', __e); } };
  const FG = () => { try { return E.get('FriendGifts') || null; } catch { return null; } };
  const sf = (f, d) => { try { const v = f(); return v === undefined ? d : v; } catch { return d; } };
  const auto = () => st().auto !== false;
  const setAuto = (on) => { put({ auto: !!on }); Log.add(`Friend Gifts: send + open by itself ${on ? 'on' : 'off'}`); };
  const friends = () => sf(() => (E.get('Cloud')?.friends?.list || []).filter((f) => f.status === 'accepted'), []);
  // same check as Day Care and the Updater: a Mega trade press, the Trades screen, or a picker
  const tradeOpen = () => !!window.__mega5TradeBusy || !!document.querySelector('#screen-trade.active') || [...document.querySelectorAll('.ot-pickdlg')].some((d) => d.offsetParent || d.getClientRects().length);
  let running = '', backoff = 0;
  // tap: Jimmy pressed it. An Elite raid fight runs on by itself all day, so only the automatic run waits for a gap between those fights.
  const IN_FIGHT = 'an Elite fight is on';
  function busy(tap) {
    const a = E.get('Game.S')?.adv || {};
    if (a.league) return 'an Elite League fight is on';
    if (tradeOpen()) return 'a trade window is open';
    if (document.querySelector('#modal-root.open, #modal-root .modal')) return 'a game window is open';
    if (sf(() => GameMode.on(), false)) return 'Game Mode is on';
    if (!tap && a.battle && (+a.zone?.elite || a.zone?.tier)) return IN_FIGHT;
    return '';
  }
  function info() {
    const G = FG(); if (!G?.send) return null;
    return { friends: friends().length, can: sf(() => G.sendable().length, 0), sent: !!sf(() => G.sentToday(), false), waiting: sf(() => G.waiting().length, 0),
      auto: auto(), busy: busy(!auto()), running, last: st().last || null, err: st().err || null, loaded: !!sf(() => E.get('Cloud')?.friends?.loaded, false) };
  }
  const fail = (what) => { backoff = Date.now() + 10 * 60_000; put({ err: { at: Date.now(), what } }); Log.add(`Friend Gifts: ${what} - tries again in 10 min`); return what; };
  async function send(why) {
    const G = FG(); if (!G?.send) return 'not in this game version';
    if (running) return 'busy'; const w = busy(why === 'your tap'); if (w) return w; if (G.sentToday() && !G.sendable().length) return 'already sent today';
    const n0 = sf(() => G.sendable().length, 0); if (!n0) return 'no friend can get one right now';
    running = 'send';
    try {
      const r = await G.send();
      if (r?.error || !r?.data?.ok) return fail('could not reach the game server to send');
      const n = r.data.sent | 0; put({ last: { ...(st().last || {}), at: Date.now(), sent: n }, err: null });
      Log.add(`Friend Gifts: sent to ${n} friend${n === 1 ? '' : 's'} (${why})`);
      return `Sent to ${n}`;
    } catch (e) { return fail('send failed: ' + String(e?.message || e).slice(0, 60)); } finally { running = ''; }
  }
  // an answer after Mega gave up still opens the game's gift window: close that one too
  async function lateClose() { for (const t0 = Date.now(); Date.now() - t0 < 600000;) { await sleep(1000); const d = document.querySelector('.modal.gift-dlg'); if (d) { await sleep(2500); if (d.isConnected) d.querySelector('.modal-actions button')?.click(); return; } } }
  // close: the game's gift window waits for its button - Mega presses it when nobody is at the Mac (auto / a phone press)
  async function open(why, close = true) {
    const G = FG(); if (!G?.openAll) return 'not in this game version';
    if (running) return 'busy'; const w = busy(why === 'your tap'); if (w) return w; const n = sf(() => G.waiting().length, 0); if (!n) return 'nothing to open';
    running = 'open';
    try {
      let res = null, done = false, bad = null; const p = G.openAll().then((r) => { res = r; done = true; }, (e) => { bad = e || 'error'; done = true; });
      let dlg = null; for (const t0 = Date.now(); Date.now() - t0 < 90000 && !dlg && !done;) { await sleep(250); dlg = document.querySelector('.modal.gift-dlg'); }
      const items = dlg ? [...dlg.querySelectorAll('.fg-it')].map((x) => (x.textContent || '').replace(/\s+/g, ' ').replace(/\s*×/, ' ×').trim()).filter(Boolean) : [];
      const eggs = dlg ? [...dlg.querySelectorAll('.fg-egg')].map((x) => (x.textContent || '').replace(/\s+/g, ' ').trim()) : [];
      if (dlg && close) { await sleep(2500); const b = dlg.isConnected && dlg.querySelector('.modal-actions button'); if (b) b.click(); }
      await Promise.race([p, sleep(close ? 4000 : 1500)]); if (!dlg && !done) { if (close) lateClose(); return fail('the game server did not answer'); }
      if (bad) return fail('open failed: ' + String(bad?.message || bad).slice(0, 60)); if (res && (res.error || !res.data?.ok)) return fail('could not reach the game server to open');
      const k = res ? (res.data.opened || []).length : n; if (!k) { backoff = Date.now() + 10 * 60_000; return 'nothing to open'; }
      put({ last: { ...(st().last || {}), openAt: Date.now(), opened: k, items, eggs: eggs.length }, err: null });
      Log.add(`Friend Gifts: opened ${k} gift${k === 1 ? '' : 's'} (${why})${items.length ? ': ' + items.join(', ') : ''}${eggs.length ? ` + ${eggs.length} shiny egg` : ''}`);
      return `Opened ${k}`;
    } catch (e) { return fail('open failed: ' + String(e?.message || e).slice(0, 60)); } finally { running = ''; }
  }
  let lastTick = 0, soon = false; // once a minute; while Elite fights run back to back, look twice a second for the ~1 s gap between two
  async function tick() {
    soon = false;
    if (!auto() || running || Date.now() < backoff || !sf(() => E.ready(), false)) return;
    const G = FG(); if (!G?.send || !sf(() => E.get('Cloud')?.friends?.loaded, false)) return;
    if (!((!G.sentToday() && sf(() => G.sendable().length, 0)) || sf(() => G.waiting().length, 0))) return;
    const w = busy(); soon = w === IN_FIGHT; if (w) return;
    if (!G.sentToday() && sf(() => G.sendable().length, 0)) { await send('by itself'); if (Date.now() >= backoff) soon = sf(() => G.waiting().length, 0) > 0; return; }
    if (sf(() => G.waiting().length, 0)) await open('by itself', true);
  }
  setTimeout(() => { setInterval(() => { if (!soon && Date.now() - lastTick < 60_000) return; lastTick = Date.now(); tick().catch((e) => __h('gifts:tick', e)); }, 500); }, 20_000);
  return { info, send, open, auto, setAuto, busy, tick };
})();
