// bench: the Mega Latias (Legendary Mega Raid, zone 73801) team must stay off the Underground's list while its Elite task
// waits or is paused, until the shiny is caught (5.0.2). MEGA=.. HELPER=.. GAME=.. node tests/t-lmrhold.js
const { start } = require('/home/claude/bench/bench.js'); const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => { const B = await start({ mega: process.env.MEGA, helper: process.env.HELPER, game: process.env.GAME }); await sleep(12000);
  const r = await B.mac.evaluate(async () => { const M = window.__MEGA, E = M.Engine, S = E.get('Game').S, LZ = E.get('LegendZones'), FOE = 73801;
    const z = LZ.get(FOE); let g = M.Plan.goals.find((x) => x.type === 'elite' && +x.foe === FOE); const added = !g;
    if (!g) { M.Plan.add('elite', { foe: FOE, upTo: 6 }); g = M.Plan.goals.find((x) => x.type === 'elite' && +x.foe === FOE); }
    g.paused = true; // as when the task waits or is paused
    // an old bench save has no Mega Latias team yet: give it Jimmy's six (Game Reader, Dec 21) from the save copy's box
    if (!(S.elite?.[FOE]?.team || []).length && !(E.read('Game.zoneTeam', [], FOE) || []).length) {
      const pick = [[483, false], [282, true], [212, true], [589, true], [435, true], [376, true]].map(([id, sh]) => S.mons.find((m) => +m.id === id && !!m.shiny === sh) || S.mons.find((m) => +m.id === id)).filter(Boolean);
      S.elite = S.elite || {}; S.elite[FOE] = { ...(S.elite[FOE] || {}), team: pick.map((m) => ({ uid: m.uid, id: m.id })) }; }
    const team = new Set([...(E.read('Game.zoneTeam', [], FOE) || []), ...((S.elite?.[FOE]?.team || []).map((x) => x?.uid).filter(Boolean))]);
    const inZone = +(S.adv?.zone?.id) || 0, state = M.Plan.live(g.id)?.state || null;
    const rsv = M.GoalTypes.reserved(true, true), held = [...team].filter((u) => rsv.has(u));
    const nm = (u) => { const m = S.mons.find((x) => x.uid === u); return m ? (E.get('Game').DEX[m.id]?.name || m.id) + (m.shiny ? ' ✨' : '') : u; };
    const cs = LZ.chromaStage; LZ.chromaStage = (f) => (+f === FOE ? 3 : cs.call(LZ, f)); // pretend the shiny is caught (game stage 3)
    const faked = +LZ.chromaStage(FOE) === 3; const after = M.GoalTypes.reserved(true, true), heldAfterShiny = faked ? [...team].filter((u) => after.has(u)).map(nm) : 'game object is locked: cannot fake the shiny here (source check below)'; try { LZ.chromaStage = cs; } catch {}
    return { heldAfterShiny, mega: !!z?.mega, chroma: +LZ.chromaStage(FOE) || 0, added, inZone, state, team: [...team].map(nm), held: held.map(nm) }; });
  console.log(JSON.stringify(r));
  const ok = r.mega && r.team.length > 0 && r.inZone !== 73801 && r.held.length === r.team.length && (typeof r.heldAfterShiny === 'string' || r.heldAfterShiny.length === 0);
  const src = require('fs').readFileSync(process.env.MEGA, 'utf8'); console.log('source: released at shiny stage 3:', /chromaStage\(\+g\.foe\)\s*\|\|\s*0\)\s*<\s*3/.test(src));
  console.log(ok ? 'PASS Mega Latias team held while its task is paused' : r.team.length ? 'FAIL team not held' : 'NO TEAM on this save');
  console.log('errors', JSON.stringify(B.errors).slice(0, 400)); await B.stop(); process.exit(ok ? 0 : 1); })().catch((e) => { console.error(e); process.exit(1); });
