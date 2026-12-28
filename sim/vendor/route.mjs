/* SeaL773, https://github.com/SeaL773/pokecatch-tools
   bd13f0ccf6ee6c388a6a6b65b0ef5ffb5682344e src/230-battle-port.js lines 1154–1197.
   Offline wrapper accepts synthetic rules and independent random samples only.
MIT License

Copyright (c) 2026 SeaL773

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
*/
export function routePlanner(UC,UG) {
    // A floor's foes' multiplier (Re) and rank odds (ue)
    function ugFloorMult(f) {
      const R = UC.FOE_RANKS;
      if (R) return 1 + Math.max(0, f - (R.FROM + UC.RANK_MAX * R.EVERY)) * (R.AFTER || 0);
      const deep = UC.DEEP_FROM || Infinity, deep2 = Math.max(deep, UC.DEEP2_FROM || Infinity), over = UC.DEEP_OVER ?? UC.OVER, flat = Math.ceil((100 - UC.LV0) / UC.STEP) + 1;
      return 1 + Math.max(0, Math.min(f, deep) - flat) * UC.OVER + Math.max(0, Math.min(f, deep2) - deep) * over + Math.max(0, f - deep2) * (UC.DEEP2_OVER ?? over);
    }
    function ugRanks(f) {
      const R = UC.FOE_RANKS;
      if (!R || f < R.FROM) return null;
      const x = (f - R.FROM) / R.EVERY, max = UC.RANK_MAX;
      if (x >= max) return { low: max, high: max, p: 1 };
      const hi = Math.floor(x) + 1;
      return { low: hi - 1, high: hi, p: x % 1 };
    }
    // The run's stops (Ce): each floor a wild trainer, some more deeper down, a camp by chance, a guard after a camp
    function ugPlan(pools, start, r) {
      const nodes = [], floorAt = [], foes = [], gfoes = {}, camps = [], ranks = {}, granks = {}, extra = {};
      const base = { name: UC.PLACE, scene: UC.SCENE, bg: 'cave' }, one = (list) => list[Math.floor(r() * list.length)];
      const entry = (id, f, rk) => (rk ? [id, UG.levelOf(f), rk] : [id, UG.levelOf(f)]);
      for (let f = 1; f <= UC.FLOORS; f++) {
        if (f < start) { foes.push(null); continue; }
        const foe = one(pools.wild);
        foes.push(foe);
        const R = ugRanks(f), rk = R ? (R.p >= 1 || R.low === R.high || r() < R.p ? R.high : R.low) : 0;
        if (rk) ranks[f] = rk;
        nodes.push({ ...base, type: 'trainer', trainer: 'Sauvage', sprite: 'hiker', team: [entry(foe, f, rk)], statMult: ugFloorMult(f) }); floorAt.push(f);
        const X = UC.EXTRA_FIGHTS, more = X && f > X.FROM ? X.MAX * Math.min(1, (f - X.FROM) / (X.TO - X.FROM)) : 0;
        for (let k = 0, n = Math.floor(more) + (more % 1 && r() < more % 1 ? 1 : 0); k < n; k++) {
          const id = one(pools.wild), rk2 = R ? (R.p >= 1 || R.low === R.high || r() < R.p ? R.high : R.low) : 0;
          (extra[f] ||= []).push(rk2 ? [id, rk2] : [id]);
          nodes.push({ ...base, type: 'trainer', trainer: 'Sauvage', sprite: 'hiker', team: [entry(id, f, rk2)], statMult: ugFloorMult(f) }); floorAt.push(f);
        }
        if (r() < UC.CAMP) { nodes.push({ ...base, type: 'heal', name: 'Campement' }); floorAt.push(f); camps.push(f); }
        if (UC.GUARD_EVERY && f % UC.GUARD_EVERY === 0) {
          nodes.push({ ...base, type: 'heal', name: 'Campement' }); floorAt.push(f);
          const id = one(pools.guard), rk3 = R?.high || 0;
          gfoes[f] = id;
          if (rk3) granks[f] = rk3;
          nodes.push({ ...base, type: 'trainer', trainer: 'Gardien', sprite: 'hiker', guard: true, team: [entry(id, f, rk3)], statMult: ugFloorMult(f) * UC.GUARD_MULT }); floorAt.push(f);
        }
      }
      return { nodes, floorAt, foes, gfoes, camps, ranks, granks, extra };
    }
  return ugPlan;
}
