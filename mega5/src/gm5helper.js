// 5.1.2: a tap comes back with the new picture (one trip, not two), and only the parts that changed are sent.
// Mega names the price of anything that spends; it is pressed after your Yes. Mega took control back: watching again until you tap.
function gmBar(ms) {
  const st = $('#gmst'); if (st) st.textContent = `${GM.watch ? 'Watching · Mega Is Playing' : 'You Control · Mega Waits'}${ms == null ? '' : ` · ${(ms / 1000).toFixed(1)} s`}`;
  const cb = $('#gmctl'); if (cb) cb.textContent = GM.watch ? 'Take Control' : 'Give Back';
}
function gmLost() { if (GM.watch) return; GM.watch = true; GM.mine = false; $('#gmsheet') && ($('#gmsheet').innerHTML = ''); gmBar(); toast('Mega took control back. Tap Take Control to play'); }
function gmStale() { if (!GM.watch && GM.mine && Date.now() - GM.at > 40000) { gmLost(); cmd('gm.off', {}, '', null, true); GM.at = Date.now(); return true; } return false; }
document.addEventListener('visibilitychange', () => { if (GM.on && !document.hidden) { gmStale(); GM.busy = false; gmPull(true); } });
const gmAsk = () => ({ h: GM.h, ah: GM.ah, w: GM.watch ? 1 : 0, k: !GM.watch && GM.mine ? 1 : 0 });
function gmSend(name, args, done) {
  if (gmStale()) return; const t0 = Date.now(); GM.fast = t0 + 4000;
  cmd(name, { f: GM.f, ...args, ...gmAsk(), ...(name === 'gm.use' ? { k: GM.s ? gmAsk().k : args.k0 } : {}), fr: 1, t: t0 }, 'Tap', (r, d) => {
    if (!GM.on) return;
    if (/^error/.test(r || '')) toast('⚠ ' + r.replace(/^error:?\s*/, ''));
    else if (r === 'gone') gmLost();
    else if (d?.ask) { GM.at = Date.now(); askConfirm(d.ask).then((yes) => { if (yes && GM.on) gmSend('gm.ok', { id: d.id }, done); }); return; }
    else { if (d) gmGot(d, t0); else GM.h = ''; done?.(); }
    gmPull(true);
  }, true);
}
// one answer with a picture: true = shown (or nothing new)
function gmGot(d, t0) {
  GM.at = Date.now();
  if (d.s && d.s !== GM.s) { GM.s = d.s; GM.f = 0; GM.old.clear(); }
  if (d.gone) gmLost(); else if (!GM.watch && d.ctl) GM.mine = true;
  gmBar(Date.now() - t0); gmNow();
  if (d.s && d.f < GM.f) return; // an older picture that came in late
  GM.bt = d.bt || 0;
  if ('a' in d) { GM.arena = d.a; GM.ah = d.ah; gmArena(); }
  let cs = d.cs || null;
  if (d.r) { const b = GM.old.get(d.b); if (!b) { GM.h = ''; GM.due = true; return; } cs = []; for (const x of d.r) { if (typeof x === 'string') cs.push(x); else for (let i = 0; i < x[1]; i++) cs.push(b[x[0] + i]); } }
  else if (d.ch) { cs = (GM.cs || []).slice(0, d.n); for (const [i, v] of Object.entries(d.ch)) cs[+i] = v; if (cs.length !== d.n || cs.includes(undefined)) { GM.h = ''; GM.cs = null; return; } } // a Mac from before 5.1.2
  GM.f = d.f; if (d.same) return;
  const html = cs ? cs.join('') : d.html; if (html == null || !$('#gmf')?.contentDocument?.body) return;
  if (cs) { GM.cs = cs; GM.old.delete(d.h); GM.old.set(d.h, cs); if (GM.old.size > 6) GM.old.delete(GM.old.keys().next().value); }
  gmApply({ html, h: d.h });
}
function gmPull(now) {
  if (!GM.on || !GM.css) return; if (GM.busy) { if (now) GM.due = true; return; } // asked again as soon as this one lands
  gmStale(); GM.busy = true; GM.due = false; const t0 = Date.now(), n = GM.n = (GM.n || 0) + 1;
  cmd('gm.frame', { ...gmAsk(), d: 2 }, 'Game Mode', (r, d) => {
    if (GM.n === n) { GM.busy = false; GM.doneAt = Date.now(); } if (!GM.on) return;
    if (/^error/.test(r || '')) { GM.err = r; $('#gmst') && ($('#gmst').textContent = '⚠ ' + r); return; }
    if (d) gmGot(d, t0); if (GM.due) gmPull();
  }, true);
  setTimeout(() => { if (GM.busy && GM.n === n) GM.busy = false; }, 8500);
}
