// 5.0.6: End of Night's own rank-ups and Now's "Candy Up time" button, with Mega + regular, shiny + not. Compares the save by uid.
//   node t-506n.js night|candy   (MEGA HELPER GAME)
const { start } = require('/home/claude/bench/bench.js'); const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const PART = process.argv[2]; let bad = 0; const ok = (n, c, x) => { if (!c) bad++; console.log(c ? 'PASS' : 'FAIL', n, x === undefined ? '' : typeof x === 'string' ? x : JSON.stringify(x)); };
(async () => {
  const B = await start({ mega: process.env.MEGA, helper: process.env.HELPER, game: process.env.GAME }); await sleep(6000);
  const setup = (ranks, lv) => B.mac.evaluate(([ranks, lv]) => {
    const M = window.__MEGA, E = M.Engine, G = E.get('Game'), S = E.get('Game.S'), D = E.get('Game.DEX'), F = E.get('FORMS'), id = {}; for (const k of Object.keys(D)) id[D[k].name] ??= +k;
    const FA = ['Altaria', 'Blastoise', 'Gyarados', 'Garchomp', 'Tyranitar'], base = (x) => +F.baseOf(+x) || +x, fam = new Set(FA.map((n) => id[n]));
    S.mons = S.mons.filter((m) => !/^tc/.test(m.uid) && (S.team.includes(m.uid) || !fam.has(base(m.id)))); for (const m of S.mons) if (fam.has(base(m.id))) { m.id = 129; m.shiny = false; }
    FA.forEach((n, i) => ['Mega ' + n, 'Mega ' + n, n, n].forEach((nn, j) => { const m = G.makeMon(id[nn], lv[j], { shiny: j % 2 === 0 }); m.shiny = j % 2 === 0; m.rank = ranks[j]; m.level = lv[j]; m.uid = `tc${i}${j}`; S.mons.push(m); }));
    for (const t of ['normal', 'fire', 'water', 'grass', 'electric', 'ice', 'fighting', 'poison', 'ground', 'flying', 'psychic', 'bug', 'rock', 'ghost', 'dragon', 'dark', 'steel', 'fairy']) for (let q = 0; q < 6; q++) S.under.gems[`${t}:${q}`] = 400;
    return { ids: FA.map((n) => id[n]) };
  }, [ranks, lv]);
  const snap = () => B.mac.evaluate(() => { const S = window.__MEGA.Engine.get('Game.S'), D = window.__MEGA.Engine.get('Game.DEX'); return { m: Object.fromEntries(S.mons.map((m) => [m.uid, { n: D[m.id]?.name, sh: !!m.shiny, r: m.rank || 0, l: m.level }])), g: { ...S.under.gems }, b: { ...(S.items || {}) } }; });
  const diff = (a, b) => ({ m: Object.keys(a.m).filter((u) => (/^tc/.test(u) || (a.m[u]?.r !== b.m[u]?.r)) && JSON.stringify(a.m[u]) !== JSON.stringify(b.m[u])).map((u) => [u, a.m[u], b.m[u]]), g: Object.keys({ ...a.g, ...b.g }).filter((k) => (a.g[k] || 0) !== (b.g[k] || 0)).map((k) => [k, (b.g[k] || 0) - (a.g[k] || 0)]), b: Object.keys({ ...a.b, ...b.b }).filter((k) => (a.b[k] || 0) !== (b.b[k] || 0)).map((k) => [k, (b.b[k] || 0) - (a.b[k] || 0)]) });
  if (PART === 'night') for (const [name, ranks] of [['Mega higher', [4, 3, 1, 0]], ['regular higher', [0, 1, 2, 3]]]) {
    await setup(ranks, [100, 100, 100, 100]);
    // keep only test copies able to rank, so the 5 picks are ours; other list picks are put at Lv 50 in this throwaway copy
    const lists = await B.mac.evaluate(() => { const M = window.__MEGA, S = M.Engine.get('Game.S'); S.under.slots = []; M.Plan.setRunning?.(false); for (const m of S.mons) if (!/^tc/.test(m.uid) && m.level >= 100) m.level = 60; return M.GemFocus.watchRows().filter((r) => /^tc/.test(r.m.uid)).map((r) => [r.list, r.name, r.m.uid]); });
    console.log(name, 'on the lists:', JSON.stringify(lists));
    const a = await snap();
    const res = await B.mac.evaluate(async () => { const M = window.__MEGA; for (const g of M.Plan.goals) if (g.type === 'under') g.paused = true; const g = { id: 'n', type: 'night' }; const n0 = M.Log.lines.length; const r = await M.GoalTypes.night.step(g); return { r, res: g.result, log: M.Log.lines.filter((l) => /End of Night/.test(l.text)).slice(-7).map((l) => l.text) }; });
    const d = diff(a, await snap()); console.log(res.log.join('\n')); console.log('changed:', JSON.stringify(d));
    ok(`${name}: something ranked`, d.m.length > 0, String(d.m.length)); ok(`${name}: only regular shiny copies changed (never a Mega)`, d.m.every(([u, x]) => /^tc\d2$/.test(u) && x.sh && !/^Mega/.test(x.n)), d.m.map((x) => x[0]).join());
    ok(`${name}: +1 rank each, back to Lv 5`, d.m.every(([, x, y]) => y.r === x.r + 1 && y.l === 5 && y.n === x.n));
    const need = d.m.reduce((t, [, x]) => t + x.r + 1, 0); ok(`${name}: gems spent = the ranks' cost`, -d.g.reduce((t, x) => t + x[1], 0) === need, `${need}`);
    ok(`${name}: log names each one`, d.m.every(([, x]) => res.log.some((l) => l.includes(`ranked up ${x.n} ✨`)))); ok(`${name}: candies untouched`, !d.b.length, d.b);
  }
  if (PART === 'candy') for (const [name, pick, mode] of [['Mega Blastoise ✨', 'tc10', 'press'], ['Blastoise ✨', 'tc12', 'press'], ['Altaria ✨', 'tc02', 'press'], ['Mega Altaria ✨', 'tc00', 'press'], ['Mega Blastoise ✨ (form changed)', 'tc10', 'swap'], ['Altaria ✨ (form changed)', 'tc02', 'swap']]) {
    await setup([4, 3, 1, 2], [92, 93, 92, 93]);
    const s = await B.mac.evaluate((pick) => { const M = window.__MEGA, S = M.Engine.get('Game.S'); localStorage.removeItem('mega-candy-ack'); const bag = S.items; for (const k of ['exp-candy-xl', 'exp-candy-big', 'exp-candy-l', 'exp-candy-m', 'exp-candy-s', 'rare-candy']) bag[k] = 900; const l = S.team.filter((u) => !/^tc/.test(u)).slice(0, 5); S.team.splice(0, S.team.length, ...l, pick); for (const g of M.Plan.goals) if (g.type === 'discord' && ['axsiom','xp'].includes(g.spot) && !g.done) { g.job = g.job || {}; g.job.uids = [pick]; } window.__asked = []; window.confirm = (t) => { window.__asked.push(t); return true; }; const P = M.CandyUp.plans([]); return { team: [...S.team], sw: P?.sw, party: P?.rows.filter((r) => r.party).map((r) => r.m.uid) }; }, pick);
    const nowTab = () => B.mac.evaluate(() => { const r = document.querySelector('#mega-alakazam').shadowRoot; [...r.querySelectorAll('button')].filter((x) => /^\s*Now\s*$/.test(x.textContent || '')).forEach((b) => b.click()); });
    let btn = null; for (let i = 0; i < 30 && !btn; i++) { if (i % 5 === 0) await nowTab(); await sleep(1000); btn = await B.mac.evaluate((u) => { const r = document.querySelector('#mega-alakazam').shadowRoot, b = r.querySelector(`[data-act="candy-ack"][data-uid="${u}"]`)?.parentElement.querySelector('[data-act="candy-feed"]'); return b ? { t: b.parentElement.innerText.replace(/\s+/g, ' '), ask: b.dataset.ask } : null; }, pick); }
    ok(`${name}: alert on Now`, !!btn, btn || s); if (!btn) continue;
    const a = await snap(); await B.mac.evaluate(([u, mode]) => { const r = document.querySelector('#mega-alakazam').shadowRoot, b = r.querySelector(`[data-act="candy-ack"][data-uid="${u}"]`).parentElement.querySelector('[data-act="candy-feed"]'); if (mode === 'swap') { const S = window.__MEGA.Engine.get('Game.S'), m = S.mons.find((x) => x.uid === u), t = S.mons.find((x) => x.uid === u.slice(0, 3) + (+u[3] ^ 2)); [m.id, t.id] = [t.id, m.id]; } b.click(); }, [pick, mode]); await sleep(1500);
    const c = await snap(); if (mode === 'swap') for (const [u, x] of Object.entries(a.m)) x.n = c.m[u]?.n; const d = diff(a, c), al = await B.mac.evaluate(() => window.__asked);
    if (mode === 'swap') ok(`${name}: nothing spent`, !d.m.length && !d.b.length && !d.g.length, d); else { ok(`${name}: only this copy leveled`, d.m.length === 1 && d.m[0][0] === pick && d.m[0][2].r === d.m[0][1].r, d.m); ok(`${name}: only candies spent`, d.b.length > 0 && d.b.every((x) => x[1] < 0) && !d.g.length, d.b); ok(`${name}: confirm names it`, al.some((t) => t.includes(/^tc\d0/.test(pick) ? 'Mega ' : 'Regular ')), al); }
  }
  ok('no page errors', !(B.errors?.mac?.length), B.errors || ''); process.exit(bad ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
