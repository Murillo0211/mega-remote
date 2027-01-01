/* Numerical simulator only. PokeCatch Tools 6.16.36 by SeaL773.
   https://github.com/SeaL773/pokecatch-tools/blob/63907552316330c012a2c5cf2d63594061eadd3d/src/225-battle-core.js
   Lines 1–594, exported as a module. No userscript, game globals or page integration.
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
  // ---- The battle core ----
  // A fight's runs on plain numbers: the turns the battle port plays (world, 230-battle-port.js), action for action and
  // draw for draw, without its objects and events, so that a run of a legend's fight takes some 10 µs in place of
  // milliseconds. What a run depends on is read off the game once (btArena) and handed in as plain data: the constants
  // (K, btCoreK), the Pokémon (btFighter) and the fight, stage after stage.
  // runs plays a team (list, its Pokémon in their places) through a course on n runs, the dice of each given by 4
  // numbers (dice, awayDice's state), and writes 5 numbers a run into out: won (1), the share of the team's health left
  // (lost: how far it got), the game's steps, the turn orders a speed tie left unset (unset, in the port) and the turns
  // of the last fight. Given a tally, it adds 3 numbers up there for each of the team over all runs: the damage it does,
  // as the game's own meter counts it (what a burn or a poison takes is of the one that last inflicted it), its attacks
  // that do damage, and how many of these hit.
export function btCore(K) {
    // One core does for all fights on the same constants, as the browser makes faster code of functions there is one of
    const like = JSON.stringify(K);
    if (btCore.like === like) return btCore.core;
    const { CHART, EFF_MIN, EFF_MAX, GAP, CRIT, CRIT_MULT, ODDS, TEAM, WA, WS, WD, WP, THAW, FULL_PARA, SELF_HIT, STATUS_MOVE, PARA_TURNS, DOT_TURNS, BOSS_DOT, LOCK_MAX, LOCK_CD, PARA_BLOCK, RESISTED, RESIST_STEP, RESIST_FLOOR,
      FADE, STALL, ROUNDS, RAGE, RAGE_TEAM, COUNTER, BURST, ZONE_TOTAL, NIGHT_SLEEP, XP_ON, XP_BUDDY, AUTO, WAYS } = K;
    const BURN = 1, POISON = 2, PARA = 3, SLEEP = 4, FREEZE = 5, CONFUSED = 6, TRI = 7, MOST = 32, NO_MOVE = 1e3, DRAWS = 64;
    // The dice (sfc32, at state), DRAWS numbers at a time (drawn, the first of them used). What changes all the time and
    // is shared by functions is a var in here, as each read of a let costs a check whether it is set yet
    const state = new Int32Array(4), drawn = new Float64Array(DRAWS);
    var used = DRAWS;
    function draw() {
      let s0 = state[0], s1 = state[1], s2 = state[2], s3 = state[3];
      for (let i = 0; i < DRAWS; i++) {
        const x = (s0 + s1 | 0) + s3 | 0;
        s3 = s3 + 1 | 0; s0 = s1 ^ s1 >>> 9; s1 = s2 + (s2 << 3) | 0; s2 = (s2 << 21 | s2 >>> 11) + x | 0;
        drawn[i] = (x >>> 0) / 4294967296;
      }
      state[0] = s0; state[1] = s1; state[2] = s2; state[3] = s3;
      used = 0;
    }
    function rnd() { if (used === DRAWS) draw(); return drawn[used++]; }
    // n of them left unread
    function pass(n) { for (let i = 0; i < n; i++) { if (used === DRAWS) draw(); used++; } }

    // ---- What two Pokémon come to ----
    // Each Pokémon as the fight goes by it, made once for a course from what it is handed in as (raw). One of yours holds
    // what it comes to with each foe there (vs, by the foe's number, at; met), a foe the weather it is met under (W, by
    // type)
    const fighter = (raw, at, W, vs) => ({ raw, at, W, vs, hp: raw.hp, spe: raw.spe, boss: +raw.boss, er: raw.er, up: raw.up, burst: raw.burst, goal: raw.goal || 0, grows: +!!raw.next });
    // The course under way (lay): its stages, how many foes it has (foes) and those of yours that came so far (known)
    let trip = null;
    function yours(raw) { let f = trip.known.get(raw); if (!f) trip.known.set(raw, (f = fighter(raw, -1, null, new Array(trip.foes).fill(null)))); return f; }
    // An attacker's moves on a target, kept for all runs: how each works there, and by the status of either (cases, made
    // as it is met) what each is worth (worth: the most damage expected picks best) and what it does (blows). A Ditto
    // fights as its target's species does: yours as each of the foes' (as), a foe's (by its number, cp) as the one of
    // yours it meets tells (copy, of that one as sent: own)
    function typeEff(type, on) { let m = 1; for (const t of on) m *= CHART[type][t]; return m; }
    const copied = ({ kinds, by }, cp, lv) => { const [k, atk, spa, hp] = by[cp]; return { ...kinds[k], lv, atk, spa, hp }; };
    function pairOf(att, def, W, own) {
      const a = att.cp >= 0 && own.copy ? copied(own.copy, att.cp, att.lv) : att.as?.[def.id] || att, raw = Float64Array.from(a.moves, (m) => (m.tl ? 1 : typeEff(m.t, def.t)));
      return { a, d: def, W, raw, eff: raw.map((x) => Math.min(EFF_MAX, Math.max(EFF_MIN, x))), gap: GAP ** (a.lv - def.lv), cases: new Array(36).fill(null), ail: att.ail.filter((x) => typeEff(x.t, def.t) !== 0 && !def.no[x.s]), copied: a !== att, changing: null };
    }
    // Power on a pair of statuses and shares of health. A move that cures a status gets its bonus on the hit
    // and the sure knockout, not in the sum by which the move is picked.
    function boost(m, sa, sd, ha, hd) {
      if (m.low) { const n = Math.floor(48 * ha); for (const row of m.low) if (n <= row[0]) return row[1] / m.base; }
      if (m.share) return Math.max(1 / m.base, m.share === 1 ? ha : hd);
      return (m.half && hd <= 0.5) || (m.foe & (1 << sd)) || (m.self & (1 << sa)) ? m.fullAtk ? 2 / WA[sa] : 2 : 1;
    }
    const damage = (p, c, i, pow) => {
      const m = p.a.moves[i];
      if (m.variable) pow *= boost(m, c.sa, c.sd, c.ha, c.hd);
      return ((2 * p.a.lv / 5 + 2) * pow * (m.ph ? c.atk : c.spa) / (m.ph ? c.def : c.spd) / 50 + 2) * (m.tl ? 1 : m.st * p.W[m.t]) * p.eff[i] * p.gap;
    };
    function caseOf(p, sa, sd, ha = 1, hd = 1) {
      const { a, d } = p, L = 2 * a.lv / 5 + 2, full = ha === 1 && hd === 1;
      // The full-health cases stay. For changes of health keep only the last one, reusing its space.
      const c = (!full && p.changing) || { sa, sd, ha, hd, atk: 0, spa: 0, def: 0, spd: 0, pick: 0, worth: new Float64Array(a.n), blows: new Array(a.moves.length).fill(null), best: null, back: null, mid: null, sure: null, least: null, top: -1 };
      if (!full) {
        c.sa = sa; c.sd = sd; c.ha = ha; c.hd = hd;
        c.blows.fill(null); c.back = c.mid = null;
        p.changing = c;
      } else p.cases[sa * 6 + sd] = c;
      c.atk = a.atk * WA[sa]; c.spa = a.spa * WS[sa]; c.def = d.def * WD[sd]; c.spd = d.spd * WP[sd]; c.pick = a.none;
      let top = 0;
      for (let i = 0; i < a.n; i++) {
        const m = a.moves[i], k = m.variable && !m.cure ? boost(m, sa, sd, ha, hd) : 1;
        const v = c.worth[i] = (L * m.p * k * (m.ph ? c.atk : c.spa) / Math.max(1, m.ph ? c.def : c.spd) / 50 + 2) * (m.acc / 100 * m.st * p.W[m.t]) * p.eff[i];
        if (v > top) { top = v; c.pick = i; }
      }
      if (a.n && !(top > 0)) c.pick = a.struggle;
      c.best = blowOf(p, c, c.pick);
      return c;
    }
    // One move there: the damage it does before its roll, without a crit and with one (does, crit; of a move whose hits
    // differ each hit's, list), how many hits (n, below 0: drawn), its kind (0: does none, 1: does not work there, 2: one
    // hit, 3: several), and whether it does more than damage (more)
    function blowOf(p, c, i) {
      if (c.blows[i]) return c.blows[i];
      const m = p.a.moves[i], does = damage(p, c, i, m.hp);
      return (c.blows[i] = { m, kind: !(m.p > 0) ? 0 : p.eff[i] === 0 ? 1 : m.n ? 3 : 2, acc: m.acc, n: m.n, does, crit: does * CRIT_MULT, list: m.ps ? Float64Array.from(m.ps, (pow) => damage(p, c, i, pow)) : null, tl: m.tl, more: +!!(m.dr || m.fs || m.fire || m.cure) });
    }
    // The moves with the least damage each does there (least, the last does the most: top), in the order one that surely
    // knocks the target out is taken: the most accurate first, then the strongest, less those doing no more than one
    // before them
    function sureOf(p, c) {
      const M = p.a.moves, list = [];
      for (let i = 0; i < p.a.n; i++) if (p.eff[i] !== 0) list.push([i, Math.max(1, Math.floor(damage(p, c, i, M[i].lo) * 0.85))]);
      let top = 0;
      const some = list.sort(([x], [y]) => M[y].acc - M[x].acc || M[y].p - M[x].p).filter(([, dmg]) => dmg > top && (top = dmg));
      c.sure = some.map(([i]) => blowOf(p, c, i));
      c.least = Int32Array.from(some, ([, dmg]) => dmg);
      // Last, as it tells that the two before it are there
      c.top = top;
    }
    // What a legend strikes back with: its own counter, or its weakest move of another type than its own (moveFor), or
    // in some zones (mid) its middling one of its own (midMove)
    function backOf(p, c, mid) {
      const { a, raw } = p, M = a.moves, all = [], weaker = (x, y) => M[x].p - M[y].p;
      for (let i = 0; i < a.n; i++) if (raw[i] !== 0) all.push(i);
      const own = all.filter((i) => M[i].st !== 1).sort(weaker), rest = all.filter((i) => i !== c.pick), off = rest.filter((i) => M[i].st === 1);
      const i = a.counter >= 0 && raw[a.counter] !== 0 ? a.counter : a.counter < 0 && mid && own.length ? own[(own.length - 1) >> 1] : (off.length ? off : rest).sort(weaker)[0] ?? c.pick;
      return (c[mid ? 'mid' : 'back'] = blowOf(p, c, i));
    }
    // One of yours and a foe: each on the other (to, from), and their matchup at the foe's full health (full; weigh)
    function meeting(x, y) { return x.f.vs[y.f.at] = { to: pairOf(x.f.raw, y.f.raw, y.f.W, x.own.raw), from: pairOf(y.f.raw, x.f.raw, y.f.W, x.own.raw), full: -1, edge: 0.5, taken: 0.5, dealt: 0.5, weak: 0.5 }; }
    function met(x, y) { const b = x.f.vs[y.f.at]; return b !== null ? b : meeting(x, y); }
    // How many hits of its best move one needs on a target's health
    function hitsOn(p, health) {
      const c = p.cases[0] || caseOf(p, 0, 0), i = c.pick, m = p.a.moves[i];
      const per = m.p > 0 && p.eff[i] ? Math.max(1, Math.floor(damage(p, c, i, m.p) * 0.925)) * m.acc / 100 : 0;
      return per > 0 ? Math.max(1, health / per) : NO_MOVE;
    }
    // The hits one of yours stands over those it needs (edge), what one hit takes of either's health (taken, dealt), and
    // how weak it is to the foe's best move
    function weigh(b, health, full) {
      const stands = hitsOn(b.from, health), needs = hitsOn(b.to, full), i = b.from.cases[0].pick;
      b.full = full;
      b.edge = Math.log2(stands / needs);
      b.taken = 1 / stands;
      b.dealt = 1 / needs;
      b.weak = b.from.a.moves[i].p > 0 ? b.from.eff[i] : 0;
    }

    // ---- The fight on ----
    // Its Pokémon, each in a seat: yours first (to nA), then the foes (to nF), and what each stands at: who it is (f;
    // own: as sent), health and its most (whole numbers, as all damage is), status (st; slept, lost, bit, cap, lock: the
    // port's sleep, lost, bit, stCap and lockCd), who burnt or poisoned it (burnt), confusion, statuses landed (landed),
    // whether its next attack does not miss (sure), whether it still acts this turn (due) and is on the field (on). What
    // is asked at every turn is told as 0 or 1, as comparing numbers is quicker than asking whether something is true
    const seats = Array.from({ length: MOST }, (_, i) => ({ i, mine: 0, f: null, own: null, hp: 0, full: 0, st: 0, slept: 0, lost: 0, bit: 0, cap: 0, lock: 0, burnt: 0, conf: 0, landed: 0, sure: 0, due: 0, on: 0 }));
    // The seats on either side of the field (null: empty), the turn's order, yours still standing, and those to come in
    const [inA, inF, queue, field, want, there] = Array.from({ length: 6 }, () => new Array(MOST).fill(null));
    // By seat: its speed as the order goes by it, its matchup, its experience
    const spe = new Float64Array(MOST), edge = new Float64Array(MOST), xp = new Float64Array(MOST), sums = new Float64Array(128), resists = [];
    // What a hit adds to a legend's rage by how many of yours stand (since v0.6.354: the fewer, the more), and what fills
    // it: the game's TEAM / n and RAGE, ten times over, as whole numbers
    const ADDS = Array.from({ length: TEAM + 1 }, (_, n) => 10 * TEAM / (RAGE_TEAM ? Math.max(1, n) : TEAM)), FULL = 10 * RAGE;
    var S = null, power = 1, counter = 1, burst = 1, nA = 0, nF = 0, sentA = 0, sentF = 0, turn = 0, calm = 0, rage = 0, q = 0, qn = 0, over = 0, ties = 0, standing = -1, changed = 0, sorted = 0, tally = null;
    function isUp(from, to) { for (let i = from; i < to; i++) if (seats[i].hp > 0) return true; return false; }
    function caseAt(p, x, y) {
      if (p.a.varHp) {
        const ha = p.a.varHp & 1 ? Math.min(1, x.hp / (p.copied ? p.a.hp : x.full)) : 1, hd = p.a.varHp & 2 ? y.hp / y.full : 1;
        if (ha !== 1 || hd !== 1) {
          const c = p.changing;
          return c && c.sa === x.st && c.sd === y.st && c.ha === ha && c.hd === hd ? c : caseOf(p, x.st, y.st, ha, hd);
        }
      }
      const c = p.cases[x.st * 6 + y.st];
      return c !== null ? c : caseOf(p, x.st, y.st);
    }

    // Statuses: a boss's resistance growing with each landed, its sleep and freeze fading
    function resist(n) { while (resists.length <= n) resists.push(Math.max(RESIST_FLOOR, RESIST_STEP ** resists.length)); return resists[n]; }
    function chance(y, s) { return y.f.er * (RESISTED[s] ? resist(y.landed) : 1); }
    function open(y, s) { return s === CONFUSED ? y.conf === 0 : !(y.st > 0 || ((s === SLEEP || s === FREEZE) && y.lock > 0)); }
    function wake(x) {
      if (x.st === PARA) sorted = 0; else if (x.f.boss > 0) x.lock = LOCK_CD + 1;
      x.st = x.slept = x.lost = x.cap = x.bit = 0;
    }
    function inflict(y, s) {
      if (s === CONFUSED) y.conf = 2 + Math.floor(rnd() * 4);
      else { y.st = s; if (s === PARA) sorted = 0; y.lost = y.bit = y.cap = 0; if (s === SLEEP) y.slept = 1 + Math.floor(rnd() * 3); }
    }
    function landStatus(y, s, x) {
      inflict(y, s);
      if (s === BURN || s === POISON) y.burnt = x.i;
      if (!RESISTED[s]) return;
      const n = ++y.landed, f = y.f.boss > 0 && FADE[s], most = f?.length ? f[Math.min(n, f.length) - 1] : 0;
      if (most) { y.cap = most; if (s === SLEEP) y.slept = 1 + Math.floor(rnd() * most); }
    }
    function hurt(x, n) { x.hp = x.hp > n ? x.hp - n : 0; }
    // One down: its side's last ends the fight, else the next comes in
    function down(x) {
      if (x.hp > 0 || over > 0) return;
      changed = 1;
      if (x.mine > 0) { standing = -1; if (!isUp(0, nA)) over = 2; } else if (!isUp(nA, nF)) over = 1;
    }

    // Damage scaled, rounded as the game does, and one hit's: with its crit and its spread
    function scaled(n, k) { return Math.max(1, n * k + 0.5 | 0); }
    function one(does, crit) { return Math.max(1, (rnd() < CRIT ? crit : does) * (0.85 + rnd() * 0.15) | 0); }
    // One move's roll on a target, scaled (k), hits past the target's fall left out: the damage, 0 for a miss. by: the
    // one whose misses are kept, as one that missed does not miss its next attack
    function roll(b, by, y, k) {
      if (b.kind === 0) return 0;
      if (by !== null && by.sure > 0) by.sure = 0;
      else if (rnd() * 100 > b.acc) { if (by !== null) by.sure = 1; return 0; }
      return b.kind === 2 ? scaled(one(b.does, b.crit), k) : b.kind === 1 ? 0 : many(b, y, k);
    }
    function many(b, y, k) {
      let hits = b.n, sum = 0, left = y.hp;
      if (hits < 0) { hits = 2; let v = rnd(); for (let r = 0; r < ODDS.length && (v -= ODDS[r]) > 0; r++) hits = r + 3; }
      for (let h = 0; h < hits; h++) {
        const n = scaled(b.list ? one(b.list[h], b.list[h] * CRIT_MULT) : one(b.does, b.crit), k);
        if (left > 0) { left -= n; sum += n; }
      }
      return sum;
    }
    // What a move that did damage does besides: some of it back to a draining attacker (was: the target's health before),
    // then its status
    function after(x, y, m, was) {
      if (m.dr) {
        const got = Math.min(x.full - x.hp, Math.max(1, Math.ceil(x.full * m.dr)));
        if (was > 0 && x.hp > 0 && got > 0) x.hp += got;
      }
      if (!(y.hp > 0)) return;
      if (m.cure && (m.foe & (1 << y.st))) wake(y);
      if (y.st === FREEZE && m.fire) wake(y);
      if (!m.fs) return;
      let s = m.fs;
      if (s === TRI) { const v = Math.floor(rnd() * 3); s = v === 0 ? BURN : v === 1 ? PARA : FREEZE; }
      if (rnd() * 100 < m.fc * chance(y, s) && !y.f.raw.no[s] && open(y, s)) landStatus(y, s, x);
    }
    function ailOf(p, y) { for (let i = 0; i < p.ail.length; i++) if (open(y, p.ail[i].s)) return p.ail[i]; return null; }
    // An attack: the move that surely knocks the target out, else a status move by its odds, else the best
    function attack(x, y, p, k) {
      const c = caseAt(p, x, y);
      let b = null;
      if (c === p.changing) {
        for (const i of p.a.finish) if (p.eff[i] && scaled(Math.max(1, Math.floor(damage(p, c, i, p.a.moves[i].lo) * 0.85)), k) >= y.hp) { b = blowOf(p, c, i); break; }
      } else {
        if (c.top < 0) sureOf(p, c);
        if (scaled(c.top, k) >= y.hp && c.top > 0) { let j = 0; while (scaled(c.least[j], k) < y.hp) j++; b = c.sure[j]; }
      }
      if (b === null) {
        b = c.best;
        const s = p.ail.length ? ailOf(p, y) : null;
        if (s !== null && (rnd() < STATUS_MOVE || b.tl)) {
          if (rnd() * 100 < s.c * chance(y, s.s)) { landStatus(y, s.s, x); calm = 0; }
          return 0;
        }
      }
      const n = roll(b, x, y, k);
      if (tally !== null && x.mine > 0) { tally[3 * x.i] += n; tally[3 * x.i + 1]++; tally[3 * x.i + 2] += +(n > 0); }
      if (n > 0) {
        const was = y.hp;
        calm = 0;
        hurt(y, n);
        if (b.more > 0) after(x, y, b.m, was);
        down(y);
      }
      return n;
    }
    // Yours standing on the field, in their places (field), and how many: looked up again once one falls or comes in
    function mine() {
      if (standing < 0) { standing = 0; for (let i = 0; i < sentA; i++) { const x = inA[i]; if (x !== null && x.hp > 0) field[standing++] = x; } }
      return standing;
    }
    // The move a foe picks for the whole field: the most damage expected in all
    function bestOn(x, n) {
      const a = x.f.raw;
      let best = a.none, top = 0;
      for (let i = 0; i < a.n; i++) sums[i] = 0;
      for (let j = 0; j < n; j++) { const y = field[j], v = caseAt(met(y, x).from, x, y).worth; for (let i = 0; i < a.n; i++) sums[i] += v[i]; }
      for (let i = 0; i < a.n; i++) if (sums[i] > top) { top = sums[i]; best = i; }
      return a.n && !(top > 0) ? a.struggle : best;
    }
    function anyOf(n) { return field[rnd() * n | 0]; }
    // A foe striking a full field at once (aoe)
    function sweep(x, n) {
      const i = ailOf(met(field[0], x).from, field[0]) && rnd() < STATUS_MOVE ? -1 : bestOn(x, n), m = i < 0 ? null : x.f.raw.moves[i], k = power * (ZONE_TOTAL / n);
      if (!m || m.p <= 0) { const y = anyOf(n); attack(x, y, met(y, x).from, power); return; }
      for (let j = 0; j < n; j++) {
        const y = field[j], p = met(y, x).from, d = roll(blowOf(p, caseAt(p, x, y), i), null, y, k), was = y.hp;
        if (d > 0) { calm = 0; hurt(y, d); after(x, y, m, was); }
      }
      for (let j = 0; j < n; j++) down(field[j]);
    }
    // The legend's rage: hit, it strikes one back, or all of them once it is full. What scales these strikes is reckoned
    // as the fight begins (counter, burst)
    function strike(x, y, b, k) {
      const n = roll(b, x, y, k);
      if (n > 0) { calm = 0; hurt(y, n); if (b.m.cure && y.hp > 0 && (b.m.foe & (1 << y.st))) wake(y); }
    }
    function strikeBack() {
      let x = null;
      for (let i = 0; i < sentF && x === null; i++) if (inF[i] !== null && inF[i].hp > 0 && inF[i].f.boss > 0) x = inF[i];
      if (x === null || x.st === SLEEP || x.st === FREEZE) return;
      if (x.st === PARA && rnd() < PARA_BLOCK) return;
      const n = mine();
      rage += ADDS[n];
      if (n === 0) return;
      if (rage < FULL) {
        const y = anyOf(n), p = met(y, x).from, c = caseAt(p, x, y), b = S.mid > 0 ? c.mid : c.back;
        strike(x, y, b !== null ? b : backOf(p, c, S.mid), counter);
        down(y);
        return;
      }
      const own = x.f.burst, all = own < 0 ? bestOn(x, n) : -1;
      for (let j = 0; j < n; j++) {
        const y = field[j], p = met(y, x).from, c = caseAt(p, x, y);
        const i = own < 0 && j && (x.f.raw.varHp & 2 || x.f.raw.cures) ? bestOn(x, n) : all;
        strike(x, y, own < 0 ? blowOf(p, c, i) : p.raw[own] !== 0 ? blowOf(p, c, own) : c.best, burst);
      }
      rage = 0;
      for (let j = 0; j < n; j++) down(field[j]);
    }

    // The matchup of one of yours on the n foes there. On one: the hits it stands over those it needs. On several (since
    // v0.6.33): the hits it stands from them all at once over the fewest it needs on any of them, less where one's best
    // move is of a type it is weak to
    function edgeOn(x, n) {
      let taken = 0, dealt = 0, weak = 0;
      for (let j = 0; j < n; j++) {
        const y = there[j], b = met(x, y);
        if (b.full !== y.full) weigh(b, x.full, y.full);
        if (n === 1) return b.edge;
        taken += b.taken;
        dealt = Math.max(dealt, b.dealt);
        weak = Math.max(weak, b.weak);
      }
      return Math.log2(dealt / taken) - (weak >= 4 ? 1.5 : weak >= 2 ? 0.5 : 0);
    }
    function has(list, n, x) { for (let i = 0; i < n; i++) if (list[i] === x) return true; return false; }
    // The seats of a side (list, n of them) filled with those wanted, as many as it has room for (size): how many it has
    let came = 0;
    function fill(list, n, some, wanted, size) {
      if (n === 0) { for (; n < wanted; n++) { list[n] = some[n]; some[n].on = came = 1; } return n; }
      for (let i = 0; i < size; i++) {
        const cur = i < n ? list[i] : null;
        if (cur !== null && has(some, wanted, cur)) continue;
        let next = null;
        for (let j = 0; j < wanted && next === null; j++) if (!has(list, n, some[j])) next = some[j];
        if (next === null && cur === null) continue;
        while (n <= i) list[n++] = null;
        list[i] = next;
        if (cur !== null) { cur.on = cur.due = 0; if (cur.mine > 0) cur.conf = 0; }
        if (next !== null) { next.on = 1; came = 1; }
      }
      while (n && list[n - 1] === null) n--;
      return n;
    }
    // Who is on the field: yours by their matchup on the foes there, those already in a little ahead, the foes as they
    // come. Tells whether one came in, which takes a step of its own
    function sendIn() {
      changed = came = 0;
      standing = -1;
      // With all of both sides on the field already, the fallen only leave it
      if (sentA === nA && sentF === nF - nA) { for (let i = 0; i < nF; i++) { const x = seats[i]; if (!(x.hp > 0)) x.on = x.due = 0; } return 0; }
      sorted = 0;
      let foes = 0, n = 0;
      for (let i = nA; i < nF && foes < S.foeSlots; i++) if (seats[i].hp > 0) there[foes++] = seats[i];
      // The best of yours as they come, as many as there is room for
      for (let i = 0; i < nA; i++) {
        const x = seats[i];
        if (!(x.hp > 0)) continue;
        const v = edge[i] = AUTO && foes ? edgeOn(x, foes) + (x.on > 0 ? 0.1 : 0) : 0;
        let j = n < S.slots ? n++ : n;
        for (; j > 0 && edge[want[j - 1].i] < v; j--) if (j < n) want[j] = want[j - 1];
        if (j < n) want[j] = x;
      }
      sentA = fill(inA, sentA, want, n, S.slots);
      sentF = fill(inF, sentF, there, foes, S.foeSlots);
      return came;
    }
    // The turn's order, the fastest first, kept while nothing it turns on changes. A tie is drawn on as this browser's
    // sort compares (WAYS, sortAs in the port), and counted where that leaves the order unset (unset)
    function order() {
      q = 0;
      if (sorted > 0) return;
      sorted = 1;
      qn = 0;
      for (let i = 0; i < sentA; i++) if (inA[i] !== null && inA[i].hp > 0) line(inA[i]);
      for (let i = 0; i < sentF; i++) if (inF[i] !== null && inF[i].hp > 0) line(inF[i]);
      if (sorted === 0) tie();
    }
    // One more in the order, behind any as fast as it
    function line(x) {
      const v = spe[x.i] = x.f.spe * (x.st === PARA ? 0.25 : 1);
      let j = qn++;
      x.due = 1;
      while (j > 0 && spe[queue[j - 1].i] < v) { queue[j] = queue[j - 1]; j--; }
      queue[j] = x;
      if (j > 0 && spe[queue[j - 1].i] === v) sorted = 0;
    }
    function tie() {
      let n = 0;
      for (let i = 0; i < sentA; i++) if (inA[i] !== null && inA[i].hp > 0) queue[n++] = inA[i];
      for (let i = 0; i < sentF; i++) if (inF[i] !== null && inF[i].hp > 0) queue[n++] = inF[i];
      const way = WAYS[Math.min(n, WAYS.length - 1)], cmp = (x, y) => spe[y.i] - spe[x.i] || rnd() - 0.5;
      let i = 1;
      if (way === 'run' && n > 1) {
        const desc = cmp(queue[1], queue[0]) < 0;
        let prev = queue[1];
        for (i = 2; i < n; i++) { const o = cmp(queue[i], prev); if (desc ? o >= 0 : o < 0) break; prev = queue[i]; }
        if (desc) for (let x = 0, y = i - 1; x < y; x++, y--) { const t = queue[x]; queue[x] = queue[y]; queue[y] = t; }
      }
      for (; i < n; i++) {
        const x = queue[i];
        let lo = 0, hi = i;
        if (way === 'linear') for (lo = i; lo > 0 && cmp(queue[lo - 1], x) > 0;) lo--;
        else while (lo < hi) { const mid = lo + ((hi - lo) >> 1); if (cmp(x, queue[mid]) < 0) hi = mid; else lo = mid + 1; }
        for (let j = i; j > lo; j--) queue[j] = queue[j - 1];
        queue[lo] = x;
      }
      if (way === 'linear') return;
      for (let j = 0; j < n; j++) { let same = 0; for (let k = 0; k < n; k++) if (spe[queue[k].i] === spe[queue[j].i]) same++; if (same > (way === 'binary' ? 2 : 1)) { ties++; return; } }
    }
    // The foe one of yours goes for: a draw each, which tells nothing where there is but one
    function target(x) {
      if (sentF === 1) { pass(1); return inF[0]; }
      let y = null, top = -1;
      for (let i = 0; i < sentF; i++) {
        const z = inF[i];
        if (z === null || !(z.hp > 0)) continue;
        const p = met(x, z).to, c = caseAt(p, x, z), m = c.best.m, k = m.variable ? boost(m, x.st, z.st, x.hp / x.full, z.hp / z.full) : 1;
        const v = Math.max(0, m.p) * k * (m.tl ? 1 : p.eff[c.pick]) / Math.max(1, z.hp) * (0.95 + rnd() * 0.1);
        if (y === null || v > top) { top = v; y = z; }
      }
      return y;
    }
    // What one's status does first: whether it keeps it from acting (held; before, in the port)
    function held(x) {
      const s = x.st;
      if ((s === SLEEP || s === FREEZE) && x.f.boss > 0) {
        if (x.lost < Math.min(LOCK_MAX, x.cap || Infinity) && (s === SLEEP ? x.lost < x.slept : rnd() >= THAW)) { x.lost++; return true; }
        wake(x);
      } else if (s === SLEEP) {
        if (x.slept > 0) { x.slept--; return true; }
        x.st = 0;
      } else if (s === FREEZE) {
        if (rnd() >= THAW) return true;
        x.st = 0;
      } else if (s === PARA) { x.bit++; return rnd() < FULL_PARA; }
      return false;
    }
    // What its paralysis, its burn or its poison does last (after, in the port)
    function wear(x) {
      if (x.st === PARA) { const n = x.cap || PARA_TURNS; if (n && x.bit >= n) { x.st = x.bit = x.cap = 0; sorted = 0; } } else if (x.st === BURN || x.st === POISON) {
        const big = x.mine === 0 && (S.boss > 0 || x.f.boss > 0), turns = big ? BOSS_DOT : DOT_TURNS, n = Math.max(1, Math.floor(x.full / (big ? x.f.raw.hurt : 8)));
        calm = 0;
        if (tally !== null && x.mine === 0) tally[3 * x.burnt] += n;
        hurt(x, n);
        down(x);
        x.bit++;
        if (turns && x.bit >= turns && x.hp > 0) x.st = x.bit = 0;
      }
    }
    // One's action, and what a legend struck gives back
    function act(x) {
      let skip = false, done = 0;
      if (x.st > 0) skip = held(x);
      if (x.conf > 0 && !skip && --x.conf > 0 && rnd() < SELF_HIT) { calm = 0; hurt(x, x.f.raw.self); down(x); skip = true; }
      if (!skip) {
        if (x.mine > 0) { const y = target(x); done = attack(x, y, met(x, y).to, 1); } else {
          const n = mine();
          if (S.sweeps > 0 && n > 1) sweep(x, n); else { const y = anyOf(n); attack(x, y, met(y, x).from, power); }
        }
      }
      if (x.st !== 0 && over === 0 && x.hp > 0) wear(x);
      if (done > 0 && S.rages > 0 && over === 0) strikeBack();
    }

    // ---- A run ----
    // A course as the runs go by it, its foes made ready, each numbered by the weather it is met under
    const trips = new WeakMap();
    function lay(x) {
      const seen = x.skies.map(() => new Map());
      let foes = 0;
      const stages = x.stages.map((s) => {
        const of = seen[s.sky], foe = (raw) => { let f = of.get(raw); if (!f) of.set(raw, (f = fighter(raw, foes++, x.skies[s.sky], null))); return f; };
        return { ...s, boss: +s.boss, rages: +s.rages, mid: +s.mid, sweeps: +s.sweeps, foes: s.foes.map(foe), way: s.way && { ...s.way, list: s.way.list.map((e) => ({ w: e.w, f: e.f.map(foe) })) } };
      });
      const laid = { stages, foes, known: new Map() };
      trips.set(x, laid);
      return laid;
    }
    const lone = [null];
    // A stage's foes met, as the game's step sets the fight up: a wild one on a zone's way drawn first (way: wayFoe in
    // the port: the species, its level, its form, what making it draws, and whether it sleeps at night). A legend's
    // health and damage grow with your team (lift: the port's aura and meet), as it stands by then
    function begin(stage) {
      S = stage;
      const L = S.lift;
      let most = 0, back = S.back;
      power = S.power;
      if (L) {
        for (let i = 0; i < nA; i++) most += seats[i].f.up;
        const up = L.aura ? (most / nA) ** L.aura : 1, p = L.power * up ** 2 || 1;
        most = Math.floor(L.hp * (L.wide * (L.health * up)));
        power = L.on * p;
        back = L.back * p;
      }
      counter = back * COUNTER;
      burst = back * BURST;
      let foes = S.foes, naps = false;
      if (S.way) {
        let v = rnd() * S.way.total, f = S.way.list[0].f[0];
        for (const e of S.way.list) if ((v -= e.w) <= 0) { f = e.f[Math.floor(rnd() * e.f.length)]; break; }
        pass(S.way.draws + (f.raw.more ? 1 : 0));
        lone[0] = f;
        foes = lone;
        naps = f.raw.naps && rnd() < NIGHT_SLEEP;
      }
      nF = nA + foes.length;
      for (let i = 0; i < foes.length; i++) { const x = seats[nA + i]; x.f = foes[i]; x.hp = x.full = most || x.f.hp; x.st = x.slept = x.lost = x.bit = x.sure = x.cap = x.lock = 0; }
      for (let i = 0; i < nF; i++) { const x = seats[i]; x.on = x.due = x.conf = x.landed = 0; }
      if (naps) inflict(seats[nA], SLEEP);
      sentA = sentF = turn = calm = rage = over = 0;
      sendIn();
      order();
    }
    // The fight on to its end, for max steps at most: the steps taken; over then tells how: 1 the foes down, 2 yours,
    // 3 drawn out
    function play(max) {
      let steps = 0;
      while (over === 0 && steps < max) {
        steps++;
        if (changed > 0 && sendIn() > 0) continue;
        let x = null;
        do {
          if (q === qn) {
            turn++;
            for (let i = nA; i < nF; i++) if (seats[i].lock > 0) seats[i].lock--;
            if (++calm > STALL || turn > ROUNDS) { over = 3; return steps; }
            order();
          }
          x = queue[q++];
        } while (x.due === 0 || x.hp === 0);
        act(x);
      }
      return steps;
    }
    // Experience one of yours gets, and the levels it gains with it, where the fight can give it any (next: as it is a
    // level up, need: what that takes; gainXp in the port)
    let kos = 0;
    function feed(x, n) {
      const i = x.i, was = x.f;
      let f = was;
      for (xp[i] += n; f.grows > 0 && xp[i] >= f.raw.need; f = yours(f.raw.next)) xp[i] -= f.raw.need;
      if (f === was) return;
      x.f = f;
      x.full = f.hp;
      if (x.hp > 0) x.hp += f.hp - was.hp;
    }
    // A foe down that gives some (S.more): what each gets, then the candy of your companion, once enough are down (goal)
    // since its last (kos; the game's buddyKo)
    function gain(foe) {
      for (let i = 0; i < nA; i++) { const x = seats[i]; if (x.f.grows > 0) feed(x, Math.round(foe.raw.xp * (x.on > 0 ? XP_ON : 1) * (x.f.raw.buddy ? XP_BUDDY : 1) * S.more)); }
      for (let i = 0; i < nA; i++) { const x = seats[i]; if (x.f.goal && ++kos >= x.f.goal) { kos = 0; if (x.f.grows > 0) feed(x, x.f.raw.candy); } }
    }
    function share(from, to) { let left = 0, all = 0; for (let i = from; i < to; i++) { left += seats[i].hp; all += seats[i].full; } return left / (all || 1); }
    function heal() { for (let i = 0; i < nA; i++) { const x = seats[i]; x.hp = x.full; x.st = x.slept = x.lost = x.bit = x.conf = x.cap = 0; } }
    function runs(list, course, dice, n, out, o = 0, sums = null) {
      trip = trips.get(course) || lay(course);
      tally = sums;
      nA = list.length;
      // The course is let go of after the runs, one that fails too: the core is kept, and would keep all known of it
      try {
        for (let i = 0; i < MOST; i++) seats[i].mine = +(i < nA);
        for (let i = 0; i < nA; i++) seats[i].own = yours(list[i]);
        for (let r = 0; r < n; r++, o += 5) {
          for (let i = 0; i < 4; i++) state[i] = dice[4 * r + i];
          used = DRAWS;
          ties = 0;
          for (let i = 0; i < nA; i++) { const x = seats[i]; x.f = x.own; x.full = x.f.hp; x.sure = x.lock = 0; xp[i] = x.f.raw.xp; }
          heal();
          let steps = 0, won = 1, far = 0;
          kos = course.ko;
          for (let i = 0; i < trip.stages.length; i++) {
            const stage = trip.stages[i];
            if (stage.heal) heal();
            pass(stage.draws);
            begin(stage);
            steps += stage.steps + play(20000);
            // A fight drawn out goes to the side with more health left, its foe down as any other
            const down = over === 1 || (over === 3 && !stage.hard && share(0, nA) > share(nA, nF));
            if (down && S.more) gain(seats[nA].f);
            if (down || (over === 3 && stage.passes)) continue;
            won = 0;
            far = Math.min(1, Math.max(0, (stage.at + (1 - share(nA, nF))) / course.nodes));
            break;
          }
          out[o] = won; out[o + 1] = won ? share(0, nA) : far; out[o + 2] = steps; out[o + 3] = ties; out[o + 4] = turn;
        }
      } finally { trip = null; }
      return out;
    }
    btCore.like = like;
    return (btCore.core = { runs });
  }
