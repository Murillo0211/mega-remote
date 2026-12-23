// bench (game v0.6.30), Mega 5.0.6: node t-506.js pick|pins [OUT=dir]   (independent parts, see ns.sh)
const { start } = require('/home/claude/bench/bench.js'); const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const PART = process.argv[2], O = process.env.OUT; let bad = 0; const ok = (n, c, x = '') => { if (!c) bad++; console.log(`${c ? 'PASS' : 'FAIL'} [${PART}] ${n} · ${typeof x === 'string' ? x : JSON.stringify(x)}`); };
(async () => { const B = await start({ mega: process.env.MEGA, helper: process.env.HELPER, game: process.env.GAME }); await sleep(6000);
  await B.mac.setViewportSize({ width: 1440, height: 900 }); await B.phone.setViewportSize({ width: 390, height: 844 });
  const ev = (f, a) => B.mac.evaluate(f, a), until = async (f, ms = 20000) => { const t = Date.now(); let v; while (!(v = await f().catch(() => null)) && Date.now() - t < ms) await sleep(400); return v; };
  const root = `document.querySelector('#mega-alakazam').shadowRoot`;
  const pTap = (sel, i = 0) => B.phone.locator(sel).nth(i).tap({ timeout: 8000 }).then(() => true).catch(() => false);
  const cdp = O ? await B.mac.context().newCDPSession(B.mac) : null;
  const macShot = async (n) => { if (!O) return; await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 2, mobile: false }); await sleep(400); const r = await cdp.send('Page.captureScreenshot', { format: 'png', clip: { x: 670, y: 0, width: 770, height: 900, scale: 1 } }); require('fs').writeFileSync(`${O}/${n}.png`, Buffer.from(r.data, 'base64')); };
  const phShot = async (n) => { if (O) await B.phone.screenshot({ path: `${O}/${n}.png` }); };
  if (PART === 'pick') {
    const boss = 73811; // Mega Latios announced for next week; the sheet left open is another one
    const st = await ev((boss) => { const E = window.__MEGA.Engine, R = E.get('MegaRaid'); localStorage.setItem('mega-es-pick', '483'); let w = ''; try { const DF = E.get('DayFile'), f = DF.file; for (let k = 1; k < 9; k++) { const d = new Date(Date.now() + k * 864e5); if (d.toLocaleDateString('en-US', { weekday: 'short', timeZone: 'Europe/Paris' }) === 'Tue') { w = d.toLocaleDateString('en-CA', { timeZone: 'Europe/Paris' }); break; } } if (f) f.megaNext = { week: w, boss }; window.__df = { has: !!f, w, frozen: f && Object.isFrozen(f) }; } catch (e) { return String(e); } return { df: window.__df, now: R.boss?.(), n: R.next(), x: window.__MEGA.RaidGoal.info()?.x, p: !!window.__MEGA.RaidGoal.info()?.p }; }, boss); ok('announced: Mega Latios, no plan', st.x?.boss === boss && !st.p, st);
    const macNow = () => ev(() => { const r = document.querySelector('#mega-alakazam').shadowRoot; [...r.querySelectorAll('button')].filter((x) => /^\s*Now\s*$/.test(x.textContent || '')).forEach((b) => b.click()); });
    await macNow(); await sleep(1500);
    const tile = await until(() => ev(() => { const r = document.querySelector('#mega-alakazam').shadowRoot, b = r.querySelector('[data-act="rg-sheet"]'); if (!b) return null; b.scrollIntoView({ block: 'center' }); return b.closest('section,.n5t')?.innerText.replace(/\s+/g, ' ') + ' | ' + b.dataset.boss; })); ok('Now: Pick Team on the announced raid', /Mega Latios/i.test(tile || '') && /73811/.test(tile || ''), tile || 'no button'); await macShot('mac-now');
    await ev(() => document.querySelector('#mega-alakazam').shadowRoot.querySelector('[data-act="rg-sheet"]').click()); await sleep(2500);
    const shown = () => ev(() => { const r = document.querySelector('#mega-alakazam').shadowRoot, s = r.querySelector('select[data-act="es-pick"]'), v = s && s.getClientRects().length; return v ? s.value + ' ' + r.querySelector('.es5boss')?.innerText : ''; });
    const s1 = await until(shown); ok('Mac: opens on Mega Latios', /^73811 .*Mega Latios/.test(s1 || ''), s1 || 'none'); await macShot('mac-sheet');
    // same with the Elite League section left open and another sheet picked; now from the phone
    await ev(() => { localStorage.setItem('mega-es-pick', '483'); }); await B.phone.reload(); await sleep(3000);
    await until(async () => (await B.phone.locator('#main [data-act="rg-sheet"]').count()) > 0, 30000);
    await B.phone.locator('#main [data-act="rg-sheet"]').first().scrollIntoViewIfNeeded().catch(() => {}); await phShot('ph-now'); const t = await pTap('#main [data-act="rg-sheet"]');
    const s2 = await until(() => B.phone.evaluate(() => { const s = document.querySelector('#main select[data-act="es-pick"]'); return s && s.getClientRects().length ? s.value + ' ' + document.querySelector('#main .es5boss')?.innerText : ''; }), 30000); ok('phone: opens on Mega Latios', t && /^73811 .*Mega Latios/.test(s2 || ''), s2 || 'none'); await sleep(800); await phShot('ph-sheet');
    // every raid boss has its own sheet
    const all = await ev(async () => { const out = []; for (const b of window.__MEGA.Engine.get('MegaRaid').BOSSES) { window.__MEGA.UI?.pcAct?.({ act: 'rg-sheet', boss: String(b) }); const r = document.querySelector('#mega-alakazam').shadowRoot, x = r.querySelector('[data-act="rg-sheet"]'); out.push([b, localStorage.getItem('mega-es-pick')]); } return out; }); console.log('bosses', JSON.stringify(all));
  }
  if (PART === 'pins') {
    const pins = () => ev(() => ({ s: window.__MEGA.TraineePins.slots(), l: window.__MEGA.TraineePins.locks() }));
    const eshot = () => ev(() => { const w = document.querySelector('#mega-eprep').shadowRoot; return { cards: [...w.querySelectorAll('.e5m')].map((c) => c.innerText.replace(/\s+/g, ' ').trim()), n: w.querySelectorAll('[data-act="ep-pin"],[data-k^="pin|"]').length }; });
    await ev(() => { window.__alog = []; window.confirm = (t) => { window.__alog.push(t); return true; }; const P = window.__MEGA.TraineePins; for (let i = 0; i < 5; i++) P.set(i, null); window.__MEGA.ElitePrep.show(); }); await sleep(1500);
    console.log('cards', JSON.stringify((await eshot()).cards));
    const click = (f) => ev((f) => { const w = document.querySelector('#mega-eprep').shadowRoot, b = [...w.querySelectorAll('button')].find((x) => new RegExp(f).test(x.innerText)); if (!b) return ''; const c = b.closest('.e5m'); const n = c?.querySelector('b')?.innerText || ''; b.click(); return n || 'ok'; }, f);
    const scroll = () => ev(() => { const w = document.querySelector('#mega-eprep').shadowRoot, b = w.querySelector('.e5pin') || w.querySelector('[data-act="tpin-clear"]') || w.querySelector('[data-act="ep-pin"]'); b?.closest('.e5m')?.scrollIntoView({ block: 'center' }); });
    await scroll(); await macShot('mac-before');
    const who = await click('^Add to Trainee Override$'); await sleep(900); let p = await pins(); ok('Mac add: free slot 1, locked', p.s[0] && p.l[0] && p.s.filter(Boolean).length === 1, [who, p]);
    let e = await eshot(); ok('card shows its slot and Remove', e.cards.some((c) => c.includes(who) && /Trainee Override · Slot 1/i.test(c) && /Remove From Override/i.test(c)), e.cards.find((c) => c.includes(who)) || ''); await scroll(); await macShot('mac-added');
    await click('^Remove From Override$'); await sleep(900); p = await pins(); const al = await ev(() => window.__alog); ok('Mac remove: asks first (locked), then empty', p.s.every((x) => !x) && /Remove .* It is locked/.test(al[0] || ''), al);
    // full list of others
    await ev(() => { const M = window.__MEGA, P = M.TraineePins, ep = new Set(M.ElitePrep.list.flatMap((b) => (M.ElitePrep.rows(b) || []).filter((y) => y.m).map((y) => y.sp))), seen = new Set(); const L = M.Engine.read('Game.allMons', []).filter((m) => { const c = +M.Engine.read('Game.capFor', 100, m) || 100; if (m.level >= c || seen.has(m.id) || ep.has(m.id)) return false; seen.add(m.id); return true; }).sort((a, b) => (b.rank || 0) - (a.rank || 0)).slice(0, 5); L.forEach((m, i) => P.set(i, m.uid)); M.ElitePrep.show(); }); await sleep(900);
    const f0 = await pins(); const w2 = await click('^Add to Trainee Override$'); await sleep(900); p = await pins(); ok('full: nothing changed yet, asks which one', JSON.stringify(p.s) === JSON.stringify(f0.s), w2); e = await eshot(); console.log(e.cards.find((c) => /Which One/i.test(c)) || 'no box'); await scroll(); await macShot('mac-full');
    await ev(() => { const w = document.querySelector('#mega-eprep').shadowRoot; w.querySelectorAll('.e5pin [data-act="ep-pin"]')[2].click(); }); await sleep(900); p = await pins(); ok('replace slot 3 only', p.s[2] !== f0.s[2] && p.s.every((x, i) => i === 2 || x === f0.s[i]) && p.l[2], p); e = await eshot(); ok('box closed', !e.cards.some((c) => /Which One/i.test(c)));
    // phone
    await ev(() => { window.__MEGA.ElitePrep.close(); }); await B.phone.evaluate(() => { try { openEprep(); } catch (e) { console.log(e); } }); await until(async () => (await B.phone.locator('#main .e5m').count()) > 0, 30000); await sleep(1000);
    const px = (s) => B.phone.locator('#main ' + s);
    ok('phone tap Add (full)', await pTap('#main [data-k^="pin|"]')); await until(async () => (await px('.e5pin').count()) > 0); ok('phone box', (await px('.e5pin').count()) === 1, (await px('.e5pin').first().innerText().catch(() => '')).replace(/\s+/g, ' ')); await px('.e5pin').first().scrollIntoViewIfNeeded().catch(() => {}); await sleep(500); await phShot('ph-full');
    const b1 = await pins(); await pTap('#main .e5pin [data-act="ep-pin"]', 4); await until(async () => JSON.stringify((await pins()).s) !== JSON.stringify(b1.s)); p = await pins(); ok('phone replace slot 5', p.s[4] !== b1.s[4] && p.s.slice(0, 4).join() === b1.s.slice(0, 4).join(), p);
    await until(async () => (await px('[data-act="tpin-clear"]').count()) > 1); await px('[data-act="tpin-clear"]').first().scrollIntoViewIfNeeded().catch(() => {}); await phShot('ph-added');
    await pTap('#main [data-act="tpin-clear"]'); await sleep(600); const q = await B.phone.locator('[data-ok]').first().innerText().catch(() => ''); const b2 = await pins(); ok('phone remove asks', /^Remove /.test(q) && b2.s.every(Boolean), q); await pTap('[data-ok]'); await until(async () => (await pins()).s.some((x) => !x)); p = await pins(); ok('phone removed', p.s.filter(Boolean).length === 4, p);
    const wd = await B.phone.evaluate(() => document.documentElement.scrollWidth); ok('phone page not wider', wd <= 390, String(wd));
  }
  ok('no page errors', !(B.errs?.mac?.length || B.errs?.phone?.length), B.errs || ''); process.exit(bad ? 1 : 0);
})().catch((e) => { console.log('FAIL Error', e.stack.slice(0, 500)); process.exit(1); });
