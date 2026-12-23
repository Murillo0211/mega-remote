/* ---------------------------------------------------------------------------------------------
 * 5.1.4 Candy Factory: the team comes from the game's engine
 * The trainers of a day are fixed by the game (day + floor), and every 5th floor heals the whole team, so today's
 * run can be played in the sealed copy before it starts. The quick estimate only makes the first shortlist; every
 * team after that is judged by real engine runs from floor 1, in the light copy (the six only: same floors, faster).
 * --------------------------------------------------------------------------------------------- */
const CandyLab = (() => {
  const RUNS = 20, BUDGET = 4 * 60_000, GOAL = 90;
  const avg = (f) => f.reduce((t, x) => t + x, 0) / (f.length || 1);
  let ids = null;
  const isMega = (m) => { if (!ids) ids = new Set((Engine.get('FORMS')?.LIST || []).filter((f) => f.mega || /primal/.test(f.slug || '')).map((f) => +f.id)); return ids.has(+m.id); };
  const legal = (t) => new Set(t.map((m) => Sim.species(m))).size === t.length && t.filter(isMega).length <= 1;
  // tops = teams (uids) to start from, cands = his Pokémon to try in every place, best first
  // -> { uids, n, med, bad, min, p90, floors, teams, runs } or null when the engine did not answer
  async function best(tops, cands, from, day, tell = () => {}) {
    const by = new Map(cands.map((m) => [m.uid, m])), seen = new Map(), t0 = Date.now(), base = GameSim.candyBase([...by.keys()], day); let runs = 0;
    // every 5th floor heals the whole team, so the search may start two stops below its level; the last word is played from floor 1
    let at0 = from;
    const play = async (t, n, whole) => {
      const k = (whole ? 'all|' : '') + t.map((m) => m.uid).sort().join(), f = seen.get(k) || [];
      if (f.length < n) { const r = await GameSim.candy(t.map((m) => m.uid), whole ? from : at0, n - f.length, day, base); if (!r) return f.length ? f : null; f.push(...r.floors); runs += r.n; seen.set(k, f); }
      return f;
    };
    const starts = tops.map((t) => t.map((u) => by.get(u))).filter((t) => t.every(Boolean) && legal(t));
    if (!starts.length) { const t = []; for (const m of cands) if (t.length < tops[0].length && legal([...t, m])) t.push(m); if (t.length === tops[0].length) starts.push(t); }
    let team = null, v = -1;
    for (const t of starts) { tell(`team ${seen.size + 1}`); const f = await play(t, 3); if (f && avg(f) > v) { v = avg(f); team = t; } }
    if (!team) return null;
    at0 = Math.max(from, Math.floor(v / 5) * 5 - 9);
    for (let round = 0; round < 3; round++) {
      let better = false;
      for (let i = 0; i < team.length; i++) for (const c of cands) {
        if (Date.now() - t0 > BUDGET) { round = 9; i = 9; break; }
        if (team.includes(c)) continue;
        const t = team.slice(); t[i] = c; if (!legal(t)) continue;
        tell(`${seen.size} teams, best floor ${Math.floor(v)}`);
        let f = await play(t, 1); if (!f || avg(f) <= v) continue;
        f = await play(t, 6); if (f && avg(f) > v + 0.15) { team = t; v = avg(f); better = true; }
      }
      if (!better) break;
    }
    tell('the best team once more');
    const f = await play(team, RUNS, true); if (!f || !f.length) return null;
    const s = f.slice().sort((x, y) => x - y), at = (p) => s[Math.min(s.length - 1, Math.floor(p * s.length))];
    return { uids: team.map((m) => m.uid), n: s.length, med: at(0.5), bad: at(0.25), min: s[0], p90: s.filter((x) => x >= GOAL).length / s.length, teams: seen.size, runs };
  }
  return { best, legal, GOAL };
})();
