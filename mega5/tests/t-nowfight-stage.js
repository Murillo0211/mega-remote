// bench: stage a Mega Latias capture fight on the save copy (offline the bench can't open this week's raid) for one
// render, and shoot Now on the Mac and the phone (5.0.3 look check). MEGA=.. HELPER=.. GAME=.. OUT=dir
const { start } = require('/home/claude/bench/bench.js'); const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => { const B = await start({ mega: process.env.MEGA, helper: process.env.HELPER, game: process.env.GAME }); await sleep(10000);
  await B.mac.setViewportSize({ width: 1440, height: 900 }); await B.phone.setViewportSize({ width: 390, height: 844 }); await B.phoneGo('now'); await sleep(3000);
  const stage = async () => B.mac.evaluate(async () => { const M = window.__MEGA, E = M.Engine, G = E.get('Game'), S = G.S, FOE = 73801;
    const six = [[483, false], [282, true], [212, true], [589, true], [435, true], [376, true]].map(([id, sh]) => S.mons.find((m) => +m.id === id && !!m.shiny === sh) || S.mons.find((m) => +m.id === id)).filter(Boolean).map((m) => m.uid);
    let g = M.Plan.goals.find((x) => x.type === 'elite' && +x.foe === FOE); if (!g) { M.Plan.add('elite', { foe: FOE, upTo: 6 }); g = M.Plan.goals.find((x) => x.type === 'elite' && +x.foe === FOE); }
    for (const x of M.Plan.goals) x.paused = x !== g; g.paused = false;
    const live0 = M.Plan.live, adv0 = { zone: S.adv.zone, battle: S.adv.battle, chapter: S.adv.chapter };
    const boss = { uid: 'bench-boss', id: FOE, level: 100, shiny: false };
    M.Plan.live = (id) => (id === g.id ? { state: 'running', line: 'Catching Mega Latias · 1% a win', team: { uids: six, win: null, how: '' } } : live0(id));
    S.adv.zone = { id: FOE, foe: FOE, elite: 1, mcap: true, tries: 45 }; S.adv.battle = { allies: six, enemies: [boss], turn: 3, queue: [] };
    let html = ''; try { M.UI.refresh(); html = await M.UI.mvHtml('now'); } finally { M.Plan.live = live0; S.adv.zone = adv0.zone; S.adv.battle = adv0.battle; }
    return { html, six: six.length }; });
  // Mac: open Now's overview (not its Tasks sub-view)
  console.log('mac nav', await B.mac.evaluate(() => { const roots = [document, ...[...document.querySelectorAll('*')].filter((e) => e.shadowRoot).map((e) => e.shadowRoot)]; for (const r of roots) { const b = [...r.querySelectorAll('button')].find((x) => x.textContent.trim() === 'Tasks' && /on|acc/.test(x.className)); if (b) { const at = [...b.attributes].map((a) => a.name + '=' + a.value).join(' '); b.click(); return 'clicked ' + at; } } return 'no sub'; }));
  await sleep(1500);
  const r = await stage();
  // Mac: show the same staged Now html in Mega's panel body (Mega's own Now view html; the panel was on its Tasks picker)
  console.log('mac inject', await B.mac.evaluate((html) => { const roots = [...document.querySelectorAll('*')].filter((e) => e.shadowRoot).map((e) => e.shadowRoot); for (const r of roots) { const lab = [...r.querySelectorAll('*')].find((e) => e.children.length === 0 && /^Choose Task$/i.test(e.textContent.trim())); if (lab) { let body = lab; while (body.parentElement && !/body|main|content|view/i.test(body.parentElement.className + ' ' + body.parentElement.id)) body = body.parentElement; const host = body.parentElement || body; host.innerHTML = typeof html === 'string' ? html : html?.html || ''; return 'ok ' + host.className; } } return 'not found'; }, r.html));
  await sleep(300); await B.mac.screenshot({ path: process.env.OUT + '/mac-now-fight.png' });
  const team = await B.phone.evaluate((html) => { const m = document.querySelector('#main'); m.innerHTML = typeof html === 'string' ? html : html?.html || ''; const t = [...m.querySelectorAll('.n5t')].find((x) => /Team/.test(x.querySelector('h3')?.textContent || '')); return t ? t.innerText.replace(/\s+/g, ' ') : JSON.stringify(html).slice(0, 200); }, r.html);
  await B.phone.screenshot({ path: process.env.OUT + '/phone-now-fight.png' }); await B.phone.screenshot({ path: process.env.OUT + '/phone-now-fight-full.png', fullPage: true });
  const mac = await B.mac.evaluate(() => { const root = document.querySelector('#mega-alakazam-root')?.shadowRoot || document; const t = [...root.querySelectorAll('.n5t')].find((x) => /Team/.test(x.querySelector('h3')?.textContent || '')); return t ? t.innerText.replace(/\s+/g, ' ') : null; });
  console.log('mac team box:', mac); console.log('phone team box:', team);
  console.log('errors', JSON.stringify(B.errors).slice(0, 500)); await B.stop(); })().catch((e) => { console.error(e); process.exit(1); });
