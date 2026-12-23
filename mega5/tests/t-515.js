// bench: Helper's bottom bar stays at the bottom on every screen, whatever scrolls, opens or closes (Mega 5.1.1).
// MEGA=.. HELPER=.. GAME=.. [SHOTS=dir] node tests/t-515.js [width height]
const { start } = require('/home/claude/bench/bench.js'); const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const W = +process.argv[2] || 390, HH = +process.argv[3] || 800, TOP = 47, BOT = 34;
(async () => { const B = await start({ mega: process.env.MEGA, helper: process.env.HELPER, game: process.env.GAME }); await sleep(15000);
  const P = B.phone, bad = []; let n = 0; const ck = (ok, t) => { n++; if (!ok) bad.push(t); };
  const cdp = await P.context().newCDPSession(P); await P.setViewportSize({ width: W, height: HH });
  await cdp.send('Emulation.setSafeAreaInsetsOverride', { insets: { top: TOP, bottom: BOT, left: 0, right: 0 } }).catch((e) => console.log('no insets', e.message));
  await cdp.send('Emulation.setEmulatedMedia', { features: [{ name: 'display-mode', value: 'standalone' }] }).catch((e) => console.log('no standalone', e.message));
  const look = () => P.evaluate(() => { const r = document.querySelector('#bnav').getBoundingClientRect(), p = document.querySelector('#page'), q = p.getBoundingClientRect(), last = document.querySelector('#main').lastElementChild?.getBoundingClientRect(); return { top: r.top, bot: r.bottom, h: r.height, w: r.width, vh: innerHeight, vw: innerWidth, sy: scrollY, pt: q.top, pb: q.bottom, y: p.scrollTop, max: p.scrollHeight - p.clientHeight, last: last ? last.bottom : 0, wide: p.scrollWidth - p.clientWidth, dh: document.documentElement.scrollHeight }; });
  const at = async (name) => { const s = await look(); ck(Math.abs(s.bot - s.vh) < 1 && s.h > 40 && Math.abs(s.w - s.vw) < 1 && s.sy === 0 && Math.abs(s.pb - s.top) < 1 && s.pt >= TOP - 1, name + ' ' + JSON.stringify(s)); return s; };
  const keys = await B.phoneScreens(); console.log('screens', keys.length, keys.join(' '));
  for (const k of keys) { await B.phoneGo(k); await P.evaluate(() => { document.querySelector('#page').scrollTop = 0; }); const a = await at(k + ' top');
    if (process.env.SHOTS) await P.screenshot({ path: `${process.env.SHOTS}/${W}-${k}.png` });
    await P.evaluate(() => { document.querySelector('#page').scrollTop = 1e6; window.scrollTo(0, 150); }); await sleep(120); const e = await at(k + ' end');
    ck(e.last <= e.top + 1, k + ' last card under the bar ' + JSON.stringify(e)); ck(a.wide <= 1, k + ' sideways ' + a.wide); }
  // a tap on the bar, a chip or a link opens the new screen at its top (Helper Reviewer, rev 1)
  await B.phoneGo('tplan'); await sleep(1500);
  for (const sel of ['#bnav button:nth-child(1)', '#bnav button:nth-child(2)', '#bnav button:nth-child(3)', '#bnav button:nth-child(4)', '#bnav button:nth-child(1)', '#tabs button:nth-child(2)', '#bnav button:nth-child(1)', '.snav button:nth-child(2)', 'header [data-x="eprep"]']) {
    await P.evaluate(() => { document.querySelector('#page').scrollTop = 600; }); await sleep(1000); const from = (await look()).y; await P.evaluate((q) => document.querySelector(q).click(), sel); await sleep(1300); const y = (await look()).y; ck(y === 0, `${sel} opened at ${y} (from ${from})`); }
  // a redraw keeps your place
  await B.phoneGo('tplan'); await sleep(1500); const keep = await P.evaluate(async () => { const p = document.querySelector('#page'); p.scrollTop = 400; await new Promise((r) => setTimeout(r, 1200)); const y = p.scrollTop; render(); await new Promise((r) => setTimeout(r, 900)); return [y, p.scrollTop, tab]; });
  ck(keep[0] === keep[1] && keep[0] > 100, 'place after a redraw ' + keep); console.log('place', JSON.stringify(keep));
  if (process.env.SHOTS) await P.screenshot({ path: `${process.env.SHOTS}/${W}-trades-mid.png` });
  // real finger scroll moves the page, not the bar
  const y0 = (await look()).y; { const tp = (type, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x: W / 2, y }] }); await tp('touchStart', HH * 0.75); for (let i = 1; i <= 20; i++) { await tp('touchMove', HH * 0.75 - i * 18); await sleep(16); } await tp('touchEnd'); } await sleep(500); const f = await at('finger'); ck(f.y > y0 + 150, `finger scroll ${y0} ${f.y}`);
  // text size
  for (const z of [0, 5]) { await P.evaluate((z) => { document.body.style.zoom = ZOOMS[z]; document.body.style.setProperty('--z', ZOOMS[z]); }, z); await sleep(200); await at('zoom ' + z); } await P.evaluate(() => applyZoom());
  // toast sits just above the bar
  const t = await P.evaluate(async () => { toast('Test'); await new Promise((r) => setTimeout(r, 400)); const a = document.querySelector('#toast').getBoundingClientRect(), b = document.querySelector('#bnav').getBoundingClientRect(); return [a.bottom, b.top]; }); ck(t[0] <= t[1] && t[0] > t[1] - 40, 'toast ' + t);
  // smaller screen and back (keyboard, turning the phone)
  await P.setViewportSize({ width: W, height: 420 }); await sleep(500); await at('short'); await P.setViewportSize({ width: HH, height: W }); await sleep(500); await at('turned'); await P.setViewportSize({ width: W, height: HH }); await sleep(500); await at('back');
  // Game Mode and Live Screen
  await P.locator('[data-x="gm"]').first().tap(); for (let i = 0; i < 45 && !/watching/i.test(await P.evaluate(() => document.querySelector('#gmst')?.textContent || '')); i++) await sleep(1000); const g = await P.evaluate(() => { const q = document.querySelector('#gmwrap').getBoundingClientRect(); return [getComputedStyle(document.querySelector('#bnav')).display, q.bottom, q.top, innerHeight, q.width, LS.on, !!document.querySelector('#lsbox'), !!document.querySelector('[data-x=gmls]'), document.querySelector('#gmf').contentDocument.body.innerText.length, document.querySelector('#gmst').textContent]; }); console.log('game mode', JSON.stringify(g));
  ck(g[0] === 'none' && Math.abs(g[1] - g[3]) < 1.5 && Math.abs(g[2] - TOP) < 1 && g[4] === W && !g[5] && !g[6] && !g[7] && g[8] > 50 && /watching/i.test(g[9]), 'game mode ' + g);
  await P.locator('[data-x="gmctl"]').tap(); await sleep(2500); const c1 = await P.evaluate(() => document.querySelector('#gmst').textContent); ck(/you control/i.test(c1), 'take control ' + c1);
  await P.locator('[data-x="gmx"]').first().tap(); await sleep(1500); await at('after Game Mode');
  // the add-on knocks: Mega does not answer, and nothing on the Mac folds
  const kn = await B.mac.evaluate(async () => { const c = new MessageChannel(); let got = null; c.port1.onmessage = (e) => { got = e.data; }; window.postMessage({ t: 'ls.hello', v: 1, nonce: 'abc' }, location.origin, [c.port2]); await new Promise((r) => setTimeout(r, 1500)); return got; }); ck(kn === null, 'add-on answered ' + JSON.stringify(kn));
  // the note to the Log: only when the bar really is off
  const note = await P.evaluate(async () => { const o = cmd, got = []; cmd = (...a) => { if (a[0] === 'k.note') got.push(a[1].t); }; keepBar(); const none = got.length; document.querySelector('#bnav').style.transform = 'translateY(-150px)'; keepBar(); keepBar(); document.querySelector('#bnav').style.transform = ''; cmd = o; return [none, got]; }).catch((e) => ['err', String(e)]);
  console.log('note', JSON.stringify(note)); ck(note[0] === 0 && note[1].length === 1 && /150 px off/.test(note[1][0]), 'note');
  console.log(bad.length ? 'FAIL ' + bad.length + ' of ' + n + '\n' + bad.join('\n') : `PASS ${n} checks at ${W}x${HH}`); console.log('errors', JSON.stringify(B.errors).slice(0, 500));
  await B.stop(); process.exit(bad.length ? 1 : 0); })().catch((e) => { console.error(e); process.exit(1); });
