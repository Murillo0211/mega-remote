/* ---- Live Screen (Mega 5.1, Jimmy 2026-12-22): the game's real picture, live. window.LiveView draws it and sends the
   taps to the Mac over its own link; Helper opens it, keeps control alive, carries the yes to a spend over the paired
   link, and goes to Game Mode by itself when there's no picture in 8 s. ---- */
const LS = { on: false, ctl: false, got: false, t: 0, why: '', n: 0, at: 0, h: 0 };
const lsAsk = (name, args) => new Promise((res) => { const t = setTimeout(() => res({ r: 'error: your Mac did not answer' }), 12000); cmd(name, args, 'Live Screen', (r, d) => { clearTimeout(t); res({ r: String(r || ''), d }); }, true); });
const lsClean = (s) => String(s || '').replace(/^error:?\s*/, '');
function lsBox() { let b = $('#lsbox'); if (!b) { b = document.createElement('div'); b.id = 'lsbox'; document.body.appendChild(b); } b.innerHTML = '<div id="lsview"></div>'; return b; }
function lsOpen() {
  if (LS.on) return; if (!pair || !window.LiveView) { gmOpen(); return; }
  const n = ++LS.n; Object.assign(LS, { on: true, ctl: false, got: false, why: '' });
  const box = lsBox(); document.body.classList.add('ls'); document.body.style.zoom = 1; const mine = () => LS.on && LS.n === n;
  const api = {
    offer: async (sdp) => { const { r, d } = await lsAsk('ls.offer', { sdp }); if (d?.sdp) return d.sdp; const why = d?.no || (r === 'unknown command' ? 'Mega on the Mac needs its update' : lsClean(r)) || 'no answer'; if (mine() && !LS.got) { LS.why = why; lsGame(why); } throw new Error(why); },
    ready: () => { if (!mine()) return; LS.got = true; clearTimeout(LS.t); },
    ok: async (id) => lsClean((await lsAsk('ls.ok', { id })).r) || 'no answer',
    confirm: (text) => askConfirm(text),
    control: async (on) => { if (!mine()) return false; if (!on) { lsHold(false); await lsAsk('ls.off', {}); return true; } const { r } = await lsAsk('ls.hold', {}); if (!mine()) { cmd('ls.off', { end: 1 }, '', null, true); return false; } if (r !== 'ok') throw new Error(lsClean(r)); lsHold(true); return true; },
    toast: (t) => toast(t), exit: () => lsClose(), gameMode: () => lsGame(''), now: () => lsNow(),
  };
  LS.t = setTimeout(() => { if (mine() && !LS.got) lsGame(LS.why || 'no picture from the Mac'); }, 8000);
  try { LiveView.mount(box.querySelector('#lsview'), api); } catch (e) { lsGame(e.message); }
}
const lsHold = (on) => { LS.ctl = on; LS.at = Date.now(); LS.h++; };
/* Mega takes over by itself 45 s after the last sign of the phone. A phone that slept that long goes back to Watching; it never takes control again without a tap */
const lsYield = () => { lsHold(false); try { LiveView.released?.(); } catch (e) {} cmd('ls.off', {}, '', null, true); };
function lsKeep() { // every 20 s, and at once on waking: still here (looking, or holding control)
  if (!LS.on || !LS.got || document.hidden) return; if (LS.ctl && Date.now() - LS.at > 40000) lsYield();
  if (!LS.ctl) { cmd('ls.hold', { w: 1 }, '', null, true); return; }
  const h = LS.h, t = Date.now(); cmd('ls.hold', { k: 1 }, '', (r) => { if (!LS.on || LS.h !== h) return; if (r === 'gone') lsYield(); else if (r === 'ok') LS.at = Math.max(LS.at, t); }, true);
}
setInterval(lsKeep, 20000); document.addEventListener('visibilitychange', lsKeep);
function lsNow() { const o = $('#lsbox .lsnow'); if (o) { o.remove(); return; } const d = document.createElement('div'); d.className = 'lsnow'; d.innerHTML = snap?.stat || '<div class="card dim">No update from Mega yet.</div>'; d.onclick = (e) => { e.stopPropagation(); d.remove(); }; $('#lsbox')?.appendChild(d); }
function lsClose(quiet) {
  if (!LS.on) return; LS.on = false; LS.n++; clearTimeout(LS.t); lsHold(false);
  try { LiveView.unmount(); } catch (e) {} $('#lsbox')?.remove(); document.body.classList.remove('ls'); applyZoom();
  cmd('ls.off', { end: 1 }, '', null, true); if (!quiet) render();
}
function lsGame(why) { lsClose(true); if (why) toast(`Live Screen: ${why}. Game Mode instead.`); gmOpen(); }
