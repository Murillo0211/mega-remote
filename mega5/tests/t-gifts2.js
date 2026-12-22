// 5.0.5 rev 2 (Helper Reviewer): slow server, empty answer, rejected answer, taps wait. MEGA HELPER GAME; part slow|empty|reject|wait
const { start } = require('/home/claude/bench/bench.js'); const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const PART = process.argv[2]; let bad = 0; const ok = (n, c, x = '') => { if (!c) bad++; console.log(`${c ? 'PASS' : 'FAIL'} [${PART}] ${n} · ${JSON.stringify(x)}`); };
const fr = (i, x = {}) => ({ uid: 'bench-f' + i, name: 'Ash#100' + i, status: 'accepted', since: '2026-12-01', pts: 10, sprite: 'red', ...x });
const L = [fr(0, { gin: true }), fr(1, { gin: true }), fr(2)];
(async () => { const B = await start({ mega: process.env.MEGA, helper: process.env.HELPER, game: process.env.GAME }); await sleep(6000);
  const ev = (f, a) => B.mac.evaluate(f, a);
  const st = () => ev(() => ({ ...window.__MEGA.Gifts.info(), dlg: !!document.querySelector('.modal.gift-dlg') }));
  await ev((L) => { const E = window.__MEGA.Engine; E.get('Cloud').friends.test(L); E.get('Game').S.fgDay = ''; window.__MEGA.Gifts.setAuto(false); }, L);
  const stub = (kind) => ev((kind) => { const F = window.__MEGA.Engine.get('Cloud').friends, o = F.openGifts.bind(F);
    F.openGifts = kind === 'slow' ? () => new Promise((r) => setTimeout(() => o().then(r), 25000)) : kind === 'empty' ? () => Promise.resolve({ data: { ok: true, opened: [] } }) : () => Promise.reject(new Error('bench reject')); return F.openGifts !== o; }, kind);
  const open = () => ev(() => window.__MEGA.Gifts.open('bench', true));
  if (PART === 'slow') { await stub('slow'); const p = open(); await sleep(18000); const m = await st(); ok('18 s: still opening, nothing claimed', m.running === 'open' && !m.last?.openAt, m.running); const r = await p, a = await st(); ok('opened after the answer, window closed', /Opened 2/.test(r) && !a.dlg && a.waiting === 0 && !a.err, r); }
  if (PART === 'none') { // no answer for 110 s, then a late one: Problem at ~90 s, the late gift window is closed
    await ev(() => { const F = window.__MEGA.Engine.get('Cloud').friends, o = F.openGifts.bind(F); F.openGifts = () => new Promise((r) => { window.__rel = () => o().then(r); }); });
    const t0 = Date.now(), r = await open(), s1 = Math.round((Date.now() - t0) / 1000); let a = await st(); ok('no answer: a Problem at about 90 s, not opening any more', /did not answer/.test(r) && s1 >= 88 && s1 < 100 && !a.running && !!a.err, [r, s1]);
    await sleep(5000); await ev(() => { window.__rel(); }); let seen = false; const t1 = Date.now(); for (let i = 0; i < 80; i++) { const d = (await st()).dlg; if (d) seen = true; else if (seen) break; await sleep(150); } a = await st(); ok('late gift window shown, then closed by Mega', seen && !a.dlg, Math.round((Date.now() - t1) / 1000)); }
  if (PART === 'empty') { await stub('empty'); const r = await open(), a = await st(); ok('0 opened is not claimed', !/Opened/.test(r) && !a.last?.openAt, r); }
  if (PART === 'reject') { await stub('reject'); const r = await open(), a = await st(); ok('a failed call is a Problem', /failed|could not/.test(r) && !!a.err && !a.last?.openAt, r); }
  if (PART === 'wait') {
    const both = () => ev(async () => [await window.__MEGA.Gifts.send('your tap'), await window.__MEGA.Gifts.open('your tap', true)]);
    await ev(() => { const S = window.__MEGA.Engine.get('Game').S; window.__l = S.adv.league; S.adv.league = window.__l || { bench: 1 }; }); let r = await both(); await ev(() => { window.__MEGA.Engine.get('Game').S.adv.league = window.__l; }); let a = await st(); ok('League: taps press nothing', r.every((x) => /League/.test(x)) && a.waiting === 2 && !a.sent, r);
    await ev(() => { const d = document.createElement('div'); d.className = 'ot-pickdlg'; d.id = 'bench-ot'; d.textContent = 'x'; document.body.append(d); }); r = await both(); a = await st(); ok('trade window: taps press nothing', r.every((x) => /trade/.test(x)) && a.waiting === 2 && !a.sent, r);
    const t = await ev(async () => { const r = document.querySelector('#mega-alakazam').shadowRoot; for (let i = 0; i < 2; i++) { [...r.querySelectorAll('button')].filter((x) => /^\s*Now\s*$/.test(x.textContent || '')).forEach((b) => b.click()); await new Promise((q) => setTimeout(q, 1200)); } return [...r.querySelectorAll('.n5t')].find((x) => /Friend Gifts/i.test(x.querySelector('h3')?.textContent || ''))?.innerText.replace(/\s+/g, ' '); }); ok('box says why, switch off', /trade window/i.test(t || ''), t);
    await ev(() => document.querySelector('#bench-ot').remove()); r = await both(); a = await st(); ok('works again after', /Sent/.test(r[0]) && /Opened 2/.test(r[1]) && !a.dlg, r); }
  if (PART === 'trade') {
    const auto = (f) => ev(async (f) => { window.__MEGA.Gifts.setAuto(true); await window.__MEGA.Gifts.tick(); const b = window.__MEGA.Gifts.busy(); return b; });
    await ev(() => { window.__mega5TradeBusy = true; }); let r = await auto(), a = await st(); ok('Mega trade press: automatic waits', /trade/.test(r) && !a.sent && a.waiting === 2, r);
    await ev(() => { window.__mega5TradeBusy = false; window.__MEGA.Engine.get('App').show('trade'); }); await sleep(1500); r = await auto(); a = await st(); ok('Trades screen open: automatic waits', /trade/.test(r) && !a.sent && a.waiting === 2, r);
    r = await ev(() => window.__MEGA.Gifts.send('your tap')); ok('Trades screen open: tap waits', /trade/.test(r), r); }
  if (PART === 'raid') { // real back-to-back Elite raid fights: a tap works, the automatic run uses a gap, the fights go on
    const z = await ev(() => { const M = window.__MEGA, E = M.Engine, LZ = E.get('LegendZones'), S = E.get('Game').S; for (const g of M.Plan.goals) g.paused = true; try { M.Plan.stop?.(); } catch {} for (const v of Object.values(S.elite || {})) if (v.t >= 5 && v.r) v.r.t = 5; const z = LZ.ZONES.find((z) => !z.mega && !z.wb && LZ.chromaStage(z.id) === 2); return E.get('Adventure').startZone(z.id, 6) && z.id; });
    const fight = () => ev(() => { const a = window.__MEGA.Engine.get('Game').S.adv; return { b: !!a.battle, turn: a.battle?.turn ?? -1, tries: a.zone?.tries, elite: a.zone?.elite }; });
    for (let i = 0; i < 60 && !((await fight()).turn > 1); i++) await sleep(300);
    const f0 = await fight(), r = await ev(async () => [window.__MEGA.Gifts.busy(), await window.__MEGA.Gifts.send('your tap')]); ok('mid-fight: a tap sends, automatic waits', /Elite fight/.test(r[0]) && /Sent/.test(r[1]) && f0.elite, [z, f0, r]);
    await ev(() => { window.__o = []; const o = window.__MEGA.Engine.get('Cloud').friends, k = o.openGifts.bind(o); o.openGifts = () => { window.__o.push(!!window.__MEGA.Engine.get('Game').S.adv.battle); return k(); }; window.__MEGA.Gifts.setAuto(true); window.__MEGA.Gifts.tick(); });
    let a; for (let i = 0; i < 150; i++) { a = await st(); if (a.last?.openAt && !a.running) break; await sleep(1000); } const at = await ev(() => window.__o); ok('automatic opened in a gap, window closed', a.last?.opened === 2 && !a.dlg && at.length === 1 && at[0] === false, { at, a });
    const id = () => ev(() => { const b = window.__MEGA.Engine.get('Game').S.adv.battle; if (!b) return ''; return (window.__bid ||= new WeakMap()).get(b) || (window.__bid.set(b, ++window.__bn || (window.__bn = 1)), window.__bn); }); const seen = new Set(); for (let i = 0; i < 160 && seen.size < 3; i++) { const v = await id(); if (v) seen.add(v); await sleep(500); } ok('new fights keep starting after', seen.size >= 3, [...seen]); }
  process.exit(bad ? 1 : 0); })().catch((e) => { console.log('FAIL Error', e.message); process.exit(1); });
