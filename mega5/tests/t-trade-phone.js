// bench: press Trade on the phone (Helper), answer its confirm, and check Mega made the trade (save copy only)
// MEGA=.. HELPER=.. GAME=.. node tests/t-trade-phone.js
const { start } = require('/home/claude/bench/bench.js'); const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => { const B = await start({ mega: process.env.MEGA, helper: process.env.HELPER, game: process.env.GAME }); await sleep(9000);
  const ev = (f, a) => B.mac.evaluate(f, a);
  await ev(() => localStorage.setItem('mega-tr5', JSON.stringify({ f: { missing: false, shiny: false, tier: false, fits: true, hide: false, pay: true } })));
  const before = await ev(() => ({ taken: (window.__MEGA_NS.Game.S.worldTaken || []).length, money: window.__MEGA_NS.Game.S.money, mons: window.__MEGA_NS.Game.S.mons.length }));
  await B.phoneGo('tplan'); await sleep(6000); await B.phoneGo('tplan'); await sleep(4000);
  // as Jimmy would: turn Missing Only off on the phone so rows show on a small board
  if (await B.phone.evaluate(() => !!document.querySelector('#main [data-act="tr5-f"][data-k="missing"].acc'))) { await B.phone.locator('#main [data-act="tr5-f"][data-k="missing"]').first().tap(); await sleep(5000); }
  console.log('mac offers', JSON.stringify(await ev(() => { const T = window.__MEGA.Trade5; const L = T.board().list.map((o) => T.read(o, T.board().mine)); return { n: L.length, can: L.filter((x) => x.can).length, fits: L.filter((x) => x.can && x.fits).length }; })));
  const row = await B.phone.evaluate(() => { const b = document.querySelector('#main [data-act="tr5-accept"]'); if (!b) return null; b.setAttribute('data-bench-t', '1'); return { oid: b.dataset.oid, uid: b.dataset.uid, fee: b.dataset.fee, row: (b.closest('.tr5row') || b.parentElement).innerText.replace(/\s+/g, ' ').slice(0, 200) }; });
  console.log('phone row', JSON.stringify(row)); if (!row) console.log(await B.phone.evaluate(() => [...new Set([...document.querySelectorAll('#main [data-act]')].map((e) => e.dataset.act))].join(',') + '\n' + document.querySelector('#main').innerText.slice(0, 1500))); if (!row) { console.log('FAIL no Trade button on phone'); await B.stop(); process.exit(1); }
  const r = await B.tap('[data-bench-t="1"]', { confirm: true });
  console.log('tap ->', JSON.stringify({ ok: r.ok, why: r.why, asked: r.asked, answered: r.answered, toast: r.toast, macErrors: r.macErrors, phoneErrors: r.phoneErrors }));
  for (let i = 0; i < 30; i++) { await sleep(1000); const busy = await ev(() => !!window.__mega5TradeBusy); if (!busy && i > 3) break; }
  const after = await ev((uid) => ({ taken: (window.__MEGA_NS.Game.S.worldTaken || []).length, money: window.__MEGA_NS.Game.S.money, gone: !window.__MEGA_NS.Game.S.mons.some((m) => String(m.uid) === uid), screen: document.querySelector('.screen.active')?.id, modal: !!document.querySelector('#modal-root.open') }), row.uid);
  console.log('before', JSON.stringify(before), 'after', JSON.stringify(after));
  console.log('log', JSON.stringify(await ev(() => { try { return window.__MEGA.Log.lines.slice(-5).map((l) => l.text); } catch { return null; } })));
  const ok = (after.taken > before.taken || after.gone || after.money < before.money) && !after.modal && after.screen !== 'screen-trade';
  console.log(ok ? 'PASS phone trade' : 'FAIL phone trade'); console.log('errors', JSON.stringify(B.errors).slice(0, 600)); await B.stop(); process.exit(ok ? 0 : 1); })().catch((e) => { console.error(e); process.exit(1); });
