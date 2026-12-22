// bench (game v0.6.30): Friend Gifts tile, Send / Open on the phone and the Mac, the daily switch, auto send + open.
// Uses the game's own friends test list (Cloud.friends.test) - no server. Parts are independent (each its own bench):
//   MEGA=.. HELPER=.. GAME=.. [OUT=dir] node t-gifts.js look|phone|mac|auto      (tests/ns.sh runs them side by side)
const { start } = require('/home/claude/bench/bench.js'); const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const PART = process.argv[2] || 'look', O = process.env.OUT, T0 = Date.now(); let bad = 0;
const ok = (name, cond, extra = '') => { if (!cond) bad++; console.log(`${cond ? 'PASS' : 'FAIL'} [${PART} ${Math.round((Date.now() - T0) / 1000)}s] ${name}${extra ? ' · ' + extra : ''}`); };
const NAMES = ['Ash#1001', 'Misty#2002', 'Brock#3003', 'Dawn#4004', 'Cynthia#5005'];
const fr = (i, x = {}) => ({ uid: 'bench-f' + i, name: NAMES[i], status: 'accepted', since: '2026-12-01', pts: 10 * i, sprite: 'red', ...x });
const LIST = () => [fr(0, { gin: true }), fr(1, { gin: true }), fr(2), fr(3, { gout: true }), fr(4)]; // 2 gifts waiting, 4 can get one
(async () => { const B = await start({ mega: process.env.MEGA, helper: process.env.HELPER, game: process.env.GAME }); await sleep(6000);
  await B.mac.setViewportSize({ width: 1440, height: 900 }); await B.phone.setViewportSize({ width: 390, height: 844 });
  const info = () => B.mac.evaluate(() => window.__MEGA.Gifts.info());
  const set = (auto) => B.mac.evaluate(([L, auto]) => { const E = window.__MEGA.Engine; E.get('Cloud').friends.test(L); E.get('Game').S.fgDay = ''; if (auto != null) window.__MEGA.Gifts.setAuto(auto); }, [LIST(), auto]);
  const until = async (f, ms = 15000) => { const t = Date.now(); let v; while (!(v = await f()) && Date.now() - t < ms) await sleep(400); return v; };
  const macNow = async () => { for (let i = 0; i < 2; i++) { await B.mac.evaluate(() => { const r = document.querySelector('#mega-alakazam').shadowRoot; [...r.querySelectorAll('button')].filter((x) => /^\s*Now\s*$/.test(x.textContent || '')).forEach((b) => b.click()); }); await sleep(1200); } };
  const macBox = () => B.mac.evaluate(() => { const r = document.querySelector('#mega-alakazam').shadowRoot, el = [...r.querySelectorAll('.n5t')].find((x) => /Friend Gifts/i.test(x.querySelector('h3')?.textContent || '')); if (!el) return null; el.scrollIntoView({ block: 'center' }); const b = el.getBoundingClientRect(); return { x: b.x, y: b.y, width: b.width, height: b.height, t: el.innerText.replace(/\s+/g, ' ').trim() }; });
  const phBox = () => B.phone.evaluate(() => { const el = [...document.querySelectorAll('#main .n5t')].find((x) => /Friend Gifts/i.test(x.querySelector('h3')?.textContent || '')); if (!el) return null; el.scrollIntoView({ block: 'center' }); const b = el.getBoundingClientRect(); return { x: b.x, y: b.y, width: b.width, height: b.height, t: el.innerText.replace(/\s+/g, ' ').trim() }; });
  const press = async (w) => { const hit = await B.mac.evaluate((w) => { const r = document.querySelector('#mega-alakazam').shadowRoot, el = [...r.querySelectorAll('[data-act]')].find((e) => e.getClientRects().length && (e.innerText || '').replace(/\s+/g, ' ').includes(w)); if (!el) return false; el.click(); return true; }, w); await sleep(700); return hit; };
  const tap = (w) => B.phone.locator('#main [data-act]').filter({ hasText: w }).first().tap({ timeout: 8000 }).then(() => true).catch(() => false);
  const dlg = () => B.mac.evaluate(() => !!document.querySelector('.modal.gift-dlg'));
  await set(false);
  // the Mac panel at 2x, panel only
  const cdp = O && PART === 'look' ? await B.mac.context().newCDPSession(B.mac) : null;
  const shot = async (n) => { await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 2, mobile: false }); await macBox(); await sleep(300); const r = await cdp.send('Page.captureScreenshot', { format: 'png', clip: { x: 670, y: 0, width: 770, height: 900, scale: 1 } }); require('fs').writeFileSync(`${O}/${n}.png`, Buffer.from(r.data, 'base64')); };
  if (PART === 'look') { // the box as Jimmy will see it: daily switch on (the once-a-minute run is held for the shot)
    await B.mac.evaluate(() => { window.__MEGA.Gifts.setAuto(true); });
    const g = await info(); ok('box data', g.friends === 5 && g.can === 4 && g.waiting === 2 && g.auto && !g.sent, JSON.stringify(g));
    await macNow(); await B.phoneGo('now'); const m = await until(macBox), p = await until(async () => { const b = await phBox(); return b && b.t === m?.t ? b : null; }, 25000);
    ok('Mac box', m && /Send Gifts to All/.test(m.t) && /Open All · 2/.test(m.t) && /Every Day/.test(m.t), m?.t); ok('phone box = Mac box', !!p, (await phBox())?.t);
    if (O) { await macBox(); await shot('mac-1'); await phBox(); await B.phone.screenshot({ path: O + '/phone-1-before.png' }); }
    await set(false); await B.mac.evaluate(async () => { const G = window.__MEGA.Gifts; await G.send('bench'); await G.open('bench', true); G.setAuto(true); });
    await macNow(); await until(async () => /Sent Today/i.test((await macBox())?.t || '')); await B.phoneGo('now'); const p2 = await until(async () => { const m = (await macBox())?.t, p = (await phBox())?.t; return m && m === p && /Sent Today/i.test(p) && /None Waiting/i.test(p); }, 45000); await sleep(400);
    ok('after: Sent Today on both', !!p2, (await phBox())?.t);
    if (O) { await macBox(); await shot('mac-2'); await phBox(); await B.phone.screenshot({ path: O + '/phone-2-after.png' }); }
  }
  if (PART === 'phone') {
    await B.phoneGo('now'); await until(async () => /Send Gifts to All/.test((await phBox())?.t || ''), 25000);
    let t = await tap('Send Gifts to All'); let g = await until(async () => { const i = await info(); return i.sent ? i : null; }) || await info(); ok('phone Send', t && g.sent && g.last?.sent === 4, JSON.stringify(g.last));
    ok('phone shows Sent Today', await until(async () => /Sent Today/i.test((await phBox())?.t || ''), 25000), (await phBox())?.t);
    t = await tap('Open All'); g = await until(async () => { const i = await info(); return !i.waiting && !i.running && i.last?.opened ? i : null; }) || await info();
    ok('phone Open, gift window closed by Mega', t && g.last?.opened === 2 && !(await dlg()), JSON.stringify(g.last));
    t = await tap('Every Day'); ok('phone switch on', t && await until(async () => (await info()).auto));
  }
  if (PART === 'mac') {
    await macNow(); await until(macBox);
    ok('Mac Send', await press('Send Gifts to All') && await until(async () => (await info()).last?.sent === 4));
    await until(async () => /Open All/.test((await macBox())?.t || '')); ok('Mac Open leaves the gift window for you', await press('Open All') && await until(dlg) && (await sleep(4000), await dlg()));
    await B.mac.evaluate(() => document.querySelector('.modal.gift-dlg .modal-actions button')?.click()); await sleep(800);
    ok('Mac switch on', await press('Every Day') && (await info()).auto === true); ok('Mac switch off', await press('Every Day') && (await info()).auto === false);
  }
  if (PART === 'auto') {
    const tick = () => B.mac.evaluate(() => window.__MEGA.Gifts.tick()); let g;
    await tick(); g = await info(); ok('off: nothing by itself', !g.sent && g.waiting === 2);
    const S = (f) => B.mac.evaluate(f); await S(() => window.__MEGA.Gifts.setAuto(true));
    await S(() => { const a = window.__MEGA.Engine.get('Game').S.adv; window.__l0 = a.league; a.league = { reg: 'kanto', tier: 1 }; }); await tick(); g = await info(); ok('waits: League fight', !g.sent && /League/.test(g.busy), g.busy);
    await S(() => { window.__MEGA.Engine.get('Game').S.adv.league = window.__l0; const d = document.createElement('div'); d.className = 'ot-pickdlg'; d.id = 'bench-trade'; d.style.cssText = 'position:fixed;width:9px;height:9px'; document.body.appendChild(d); }); await tick(); g = await info(); ok('waits: trade window', !g.sent && /trade/.test(g.busy), g.busy);
    await S(() => { document.querySelector('#bench-trade').remove(); });
    g = await until(async () => { await tick(); const i = await info(); return i.sent && !i.waiting && !i.running ? i : null; }, 25000) || await info(); ok('auto sends, then opens', g.sent && !g.waiting && g.last?.opened === 2, JSON.stringify(g));
    const n = g.last.at; await tick(); ok('once a day only', (await info()).last.at === n);
  }
  ok('no page errors', !B.errors.mac.length && !B.errors.phone.length, JSON.stringify(B.errors).slice(0, 200)); await B.stop(); process.exit(bad ? 1 : 0); })().catch((e) => { console.error('FAIL', PART, e); process.exit(1); });
