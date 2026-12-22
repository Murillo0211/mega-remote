// bench: during a zone fight, Now's team box must show the fight's team (battle allies / the task's zone team), the boss
// and the engine win %, not the farming team (5.0.3). MEGA=.. HELPER=.. GAME=.. OUT=dir WAIT=s node tests/t-nowfight.js
const { start } = require('/home/claude/bench/bench.js'); const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => { const B = await start({ mega: process.env.MEGA, helper: process.env.HELPER, game: process.env.GAME }); await sleep(9000);
  if (process.env.SETUP) console.log('setup', JSON.stringify(await B.mac.evaluate((FOE) => { const M = window.__MEGA, LZ = M.Engine.get('LegendZones'); const process = { env_FOE: FOE };
    // pick an Elite zone this save can fight now, queue it, pause the rest (bench save copy only)
    const ids = Object.keys(LZ.ZONES || {}).map(Number).filter((id) => { try { const z = LZ.get(id); return z && !z.mega && !z.chromaOf && LZ.eliteShown(z) && LZ.eliteOpen(z) && LZ.eliteCan(id, (+LZ.eliteBest(id) || 0) + 1) && (+LZ.eliteBest(id) || 0) < 5; } catch { return false; } });
    for (const g of M.Plan.goals) g.paused = true;
    const foe = +process.env_FOE || ids[0]; if (foe) M.Plan.add('elite', { foe, upTo: 6 }); const g = M.Plan.goals.find((x) => x.type === 'elite' && +x.foe === foe); if (g) g.paused = false;
    return { candidates: ids.slice(0, 8), foe, mr: (() => { try { return M.Engine.get('MegaRaid').boss(); } catch { return null; } })() }; }, +process.env.FOE || 0)));
  const probe = () => B.mac.evaluate(() => { const M = window.__MEGA, E = M.Engine, S = E.get('Game').S, a = S.adv || {};
    const nm = (u) => { const m = typeof u === 'string' ? E.read('Game.getMon', null, u) : u; return m ? E.get('Game').DEX[m.id]?.name : String(u); };
    const run = M.Plan.goals.filter((g) => !g.done).map((g) => ({ type: g.type, foe: g.foe, st: M.Plan.live(g.id)?.state, team: (M.Plan.live(g.id)?.team?.uids || []).map(nm) })).filter((x) => x.st === 'running');
    return { zone: a.zone ? { id: a.zone.id, foe: a.zone.foe, elite: a.zone.elite, tier: a.zone.tier, mcap: a.zone.mcap } : null, allies: (a.battle?.allies || []).filter(Boolean).map(nm), foes: (a.battle?.enemies || []).map((e) => nm(e)), farm: (S.team || []).map(nm), run }; });
  let p = null; const until = Date.now() + (+process.env.WAIT || 240) * 1000;
  while (Date.now() < until) { p = await probe(); if (p.zone && p.allies.length) break; await sleep(3000); }
  console.log('state', JSON.stringify(p));
  await B.phone.setViewportSize({ width: 390, height: 844 }); await B.phoneGo('now'); await sleep(3000);
  const ph = await B.phone.evaluate(() => { const t = [...document.querySelectorAll('#main .n5t')].find((x) => /Team/.test(x.querySelector('h3')?.textContent || '')); return t ? t.innerText.replace(/\s+/g, ' ').slice(0, 400) : null; });
  console.log('phone team box:', ph);
  if (process.env.OUT) { await B.phone.screenshot({ path: process.env.OUT + '/phone-now-fight.png', fullPage: false }); await B.mac.setViewportSize({ width: 1440, height: 900 }); await sleep(800); await B.mac.screenshot({ path: process.env.OUT + '/mac-now-fight.png' }); }
  console.log('errors', JSON.stringify(B.errors).slice(0, 400)); await B.stop(); })().catch((e) => { console.error(e); process.exit(1); });
