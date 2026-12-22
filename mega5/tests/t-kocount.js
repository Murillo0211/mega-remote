// bench: Mega raid capture fight card (5.0.4): KOs = the game's capture count, wipes + KO rate = Mega's tally since the first
// scored fight. Stages a Mega Latias capture zone on the save copy. MEGA=.. HELPER=.. GAME=.. node tests/t-kocount.js
const { start } = require('/home/claude/bench/bench.js'); const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => { const B = await start({ mega: process.env.MEGA, helper: process.env.HELPER, game: process.env.GAME }); await sleep(10000);
  const r = await B.mac.evaluate(async () => { const M = window.__MEGA, S = M.Engine.get('Game').S, FOE = 73801;
    const day = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris' }).format(new Date());
    const since = Date.now() - 30 * 60_000;
    localStorage.setItem('mega-kotally', JSON.stringify({ [FOE]: { day, since, ko: 37, wipe: 9, last: Date.now() - 60_000 } }));
    S.elite = S.elite || {}; S.elite[FOE] = { ...(S.elite[FOE] || {}), mc: { tries: 211 } };
    const z0 = S.adv.zone, b0 = S.adv.battle; const put = () => { S.adv.zone = { id: FOE, foe: FOE, elite: 1, mcap: true, tries: 212 }; };
    put(); const iv = setInterval(put, 150); let html = '', txt = '';
    try { for (let i = 0; i < 4; i++) { await new Promise((ok) => setTimeout(ok, 6000)); html = await M.UI.mvHtml('now'); html = typeof html === 'string' ? html : html?.html || ''; const d = document.createElement('div'); d.innerHTML = html; const card = [...d.querySelectorAll('.card, section')].find((x) => /LEGENDARY MEGA RAID|Game Count/.test(x.textContent)); if (card) { txt = card.textContent.replace(/\s+/g, ' ').trim(); break; } } }
    finally { clearInterval(iv); S.adv.zone = z0; S.adv.battle = b0; }
    return { txt, since: new Date(since).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) }; });
  console.log(JSON.stringify(r));
  const ok = /211\s*KOs · Game Count/.test(r.txt) && new RegExp('9\\s*Wipes · Since ' + r.since.replace(/\s/g, '\\s')).test(r.txt) && /80%\s*KO Rate · 37 of 46 Since/.test(r.txt) && !/Capture tries so far/.test(r.txt) && /Catch Chance per Ball · Capture \(Game Rule\)\s*1%/.test(r.txt);
  console.log(ok ? 'PASS game KO count + tally since first scored fight' : 'FAIL'); console.log('errors', JSON.stringify(B.errors).slice(0, 400)); await B.stop(); process.exit(ok ? 0 : 1); })().catch((e) => { console.error(e); process.exit(1); });
