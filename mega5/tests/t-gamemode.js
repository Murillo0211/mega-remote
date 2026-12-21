// bench: Game Mode on the phone (390 px) must use the whole screen; the 5.0 bottom bar must not cover the game's menu.
// MEGA=.. HELPER=.. GAME=.. OUT=dir node tests/t-gamemode.js
const { start } = require('/home/claude/bench/bench.js'); const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => { const B = await start({ mega: process.env.MEGA, helper: process.env.HELPER, game: process.env.GAME }); await sleep(9000);
  await B.phone.setViewportSize({ width: 390, height: 844 }); await B.phoneGo('now'); await sleep(2500);
  await B.phone.locator('[data-x="gm"]').first().tap(); await sleep(12000);
  const r = await B.phone.evaluate(() => { const nav = document.querySelector('#bnav'), w = document.querySelector('#gmwrap'), f = document.querySelector('#gmf');
    const nr = nav?.getBoundingClientRect(), fr = f?.getBoundingClientRect();
    return { gm: document.body.classList.contains('gm'), wrap: !!w, navShown: !!nav && getComputedStyle(nav).display !== 'none' && nr.height > 0, navTop: nr && Math.round(nr.top), frameBottom: fr && Math.round(fr.bottom), vh: innerHeight }; });
  if (process.env.OUT) await B.phone.screenshot({ path: process.env.OUT + '/phone-gamemode.png' });
  await B.phone.locator('[data-x="gmx"]').first().tap(); await sleep(4000);
  r.navBackAfterExit = await B.phone.evaluate(() => { const n = document.querySelector('#bnav'); return !!n && getComputedStyle(n).display !== 'none' && n.getBoundingClientRect().height > 0; });
  console.log(JSON.stringify(r)); const ok = r.gm && r.wrap && !r.navShown && r.frameBottom >= r.vh - 2 && r.navBackAfterExit;
  console.log(ok ? 'PASS Game Mode uses the whole screen' : 'FAIL bottom bar covers Game Mode'); console.log('errors', JSON.stringify(B.errors).slice(0, 400));
  await B.stop(); process.exit(ok ? 0 : 1); })().catch((e) => { console.error(e); process.exit(1); });
