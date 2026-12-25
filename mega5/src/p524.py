# Mega 5.1.9 (Jimmy, Dec 24 6:24 PM PT, "Let Mega borrow friends' Pokemon for Shiny Raids?": "Yes, when they help").
# Game v0.6.32 code: a Shiny Raid takes his own 2 + up to 4 lent ones (RAID.LENT, "f:" uids in eventTeams["raid:<reg>"]), then
# game trainers. FriendLend.offers() = what friends lend (never a legendary); lock(m) = its region's League not won, already used
# today, or 3 of that friend's used today (MAX). Raids.prepare (= the start) uses each one up until the daily reset. No price.
# The game's picker refuses the same being twice (holdsOne) and asks for the raid region's League (hereLock).
#   python3 p524.py <mega.user.js>
import sys
mega = sys.argv[1]
def rep(s, a, b, n=1):
    c = s.count(a)
    if c != n: raise SystemExit(f'p524: expected {n} of {a[:80]!r}, found {c}')
    return s.replace(a, b)
m = open(mega).read()

# --- the engine: a raid with extra borrowed ones, in the copy only
m = rep(m, "  async function raid(reg, mine, allies, n = 40, keep = null) {\n    const base = snapshot();", """  async function raid(reg, mine, allies, n = 40, keep = null, lend = null) {
    const base = snapshot(); if (lend?.length) { const t = (base.eventTeams ||= {}); t['raid:' + reg] = [...(t['raid:' + reg] || []), ...lend]; } // 5.1.9: friends' Pokémon to try""")

# --- how long the tries take: sec = seconds of fighting a win takes (CONFIG.STEP_MS a step), pauses between fights not counted
i = m.index("  function raidOnce(reg, mine, allies, base, keep = null) {"); j = m.index("  // ---- Elite League (2.16.3)", i); f = m[i:j]
f = rep(f, "  function raidOnce(reg, mine, allies, base, keep = null) {", "  let raidSteps = 0;\n  function raidOnce(reg, mine, allies, base, keep = null) {")
f = rep(f, "        const ev = A.step() || [];", "        raidSteps++; const ev = A.step() || [];")
f = rep(f, "    let w = 0, t0 = performance.now();", "    let w = 0, st = 0, t0 = performance.now();")
f = rep(f, "      const r = raidOnce(reg, mine, allies, base, keep);", "      raidSteps = 0; const r = raidOnce(reg, mine, allies, base, keep); st += raidSteps;")
f = rep(f, "    return { ko: w / n, left: L.length ? L[L.length >> 1] : 0, n };", "    return { ko: w / n, left: L.length ? L[L.length >> 1] : 0, n, sec: w ? st * (+E.get('CONFIG')?.STEP_MS || 650) / 1000 / w : Infinity }; // lost tries count in sec")
m = m[:i] + f + m[j:]
m = rep(m, "(e.ko === top.e.ko && e.left < top.e.left)) top = { p, set, e };", "(e.ko === top.e.ko && (e.left < top.e.left || (e.left === top.e.left && e.sec < top.e.sec)))) top = { p, set, e }; // 5.1.9: equal odds = the faster pair")

# --- the search
m = rep(m, "  async function raidPick(reg, boss, C, opts = {}) {\n", r"""  // 5.1.9: what friends lend that he can still use today. One in another team of his stays there, and so does its place in the 3 a day per friend
  function lendable(reg) {
    const FL = E.get('FriendLend'), key = RD().teamKey(reg), none = { list: [], his: [], room: () => false };
    try {
      if (!FL?.offers || FL.hereLock(reg)) return none;
      const mon = (u) => FL.mon(u), his = lentUp(key).filter((u) => mon(u) && !FL.lock(mon(u)));
      const other = new Set(Object.entries(S().eventTeams || {}).filter(([k]) => k !== key).flatMap(([, t]) => t || []).concat(S().road || []).filter((u) => String(u).startsWith('f:') && !his.includes(u)));
      const taken = new Set([...Object.keys(FL.st().used || {}), ...other, ...his]);
      const from = (u) => String(u).slice(2, String(u).lastIndexOf(':')), max = +FL.MAX || 3;
      const room = (u, more) => [...taken, ...more].filter((x) => from(x) === from(u)).length < max;
      return { his, room, list: FL.offers().filter((x) => x?.lent && !FL.lock(x) && !taken.has(x.uid) && room(x.uid, [])) };
    } catch (e) { __h('70-plan-13-raid:lendable', e); return none; }
  }
  const twin = (uids, mon) => { try { return !!E.get('Game').holdsOne(uids, mon); } catch { return false; } };
  // the helpers the game would use with these borrowed ones added (asked in a copy of the save)
  const helpersWith = (reg, lend) => { const x = structuredClone(S()), k = RD().teamKey(reg); (x.eventTeams ||= {})[k] = [...(x.eventTeams[k] || []), ...lend]; let L = []; GameSim.sandbox(x, () => { L = structuredClone(RD().lentGroups(reg) || []); }); return L.filter((g) => g.mons?.length); };
  // Mega borrows only when the game's engine wins clearly more often, or at least 10% faster (SPEED), with them; and as few as give that
  const SPEED = true;
  async function raidPick(reg, boss, C, opts = {}) {
    const base = await raidPick1(reg, boss, C, opts), lent = +C.LENT || 0;
    if (opts.fete || !base.engine || base.mine.length < 2 || (!SPEED && base.ko >= 0.97) || S().adv?.event?.raid || !lent || typeof RD().lentGroups !== 'function') return base;
    const L = lendable(reg), slots = lent - L.his.length; if (slots < 1 || !L.list.length) return base;
    try {
      const yieldNow = () => (gmCalm() ? GameMode.rest() : new Promise((ok) => setTimeout(ok, 0)));
      const zone = raidZone(boss), FL = E.get('FriendLend'), FG = E.get('FriendGifts'), own = base.mine.map((u) => E.read('Game.getMon', null, u)).filter(Boolean);
      const bonus = (x) => { try { return FG.bonus(FL.total(FL.friendOf(x.lent.from))) || 1; } catch { return 1; } };
      const now = raidHelpers(reg, false).flatMap((g) => g.mons.map((x) => ({ x, friend: g.friend })));
      const bot = (x, i, sm) => { const { lent: _l, ...o } = x; return { ...o, uid: `sim-b-${i}`, bot: true, statMult: sm }; };
      const kept = now.filter((h) => h.friend).map((h, i) => bot(h.x, 'k' + i, h.x.statMult ?? 1)), bots = now.filter((h) => !h.friend).map((h, i) => bot(h.x, 't' + i, h.x.statMult ?? (+C.BOT_STATS || 1)));
      const score = (add, runs) => { const h = [...kept, ...add.map((x, i) => bot(x, i, bonus(x)))]; try { const e = Sim.evaluate([...own, ...h, ...bots.slice(0, Math.max(0, lent - h.length))], +boss, runs, 7, null, zone); return +e.score || e.ko; } catch { return -1; } };
      // 1. Mega's quick model puts them in order: each next one is the best next to those before it
      const got = []; let left = L.list.slice(), tested = 0;
      while (got.length < slots) {
        const uids = [...base.mine, ...L.his, ...got.map((x) => x.uid)], r = [];
        for (const x of left) { if (twin(uids, x) || !L.room(x.uid, got.map((y) => y.uid))) continue; r.push({ x, sc: score([...got, x], 150) }); tested++; await yieldNow(); }
        if (!r.length) break;
        r.sort((a, b) => b.sc - a.sc); got.push(r[0].x); left = r.slice(1, 13).map((o) => o.x);
      }
      if (!got.length) return base;
      // 2. the game's engine: how many of them does it take?
      const few = base.ko >= 0.97; // he wins anyway: only the speed counts, and that needs fewer tries
      const by = []; for (let k = 1; k <= got.length; k++) { by.push((await GameSim.raid(reg, base.mine, [], few ? 16 : 30, null, got.slice(0, k).map((x) => x.uid))).sec); tested++; }
      const lend = got.slice(0, by.findIndex((v) => v <= Math.min(...by) * 1.05) + 1);
      // 3. his best 2 next to those; both teams' last check is 100 fresh tries (40 when only the speed counts), 200 when the odds are too close to call
      const w = await raidPick1(reg, boss, C, { ...opts, few, lend: lend.map((x) => x.uid) }); if (!w.engine) return base;
      let a = base, b = w, N = 100;
      const need = () => Math.max(0.03, 2 * Math.sqrt((a.ko * (1 - a.ko) + b.ko * (1 - b.ko)) / N)), odds = () => b.ko - a.ko >= need(); // more than chance can explain
      const mix = (x, y) => ({ ko: (x.ko + y.ko) / 2, sec: x.ko + y.ko ? ((x.ko && x.sec * x.ko) + (y.ko && y.sec * y.ko)) / (x.ko + y.ko) : Infinity });
      if (!few && !odds() && b.ko - a.ko >= 0.03) { a = mix(a, await GameSim.raid(reg, base.mine, [], 100)); b = mix(b, await GameSim.raid(reg, w.mine, [], 100, null, w.lend)); N = 200; }
      const fast = SPEED && a.ko >= 0.9 && b.ko >= a.ko - 0.02 && b.sec <= a.sec / 1.1; // with fewer wins the seconds a win takes swing with luck: there only the odds decide
      const D = E.get('Game.DEX'), pc = (v) => Math.round(v * 100) + '%', say = lend.map((x) => `${name(x.id)}${x.shiny ? ' ✨' : ''} Lv ${x.level}${x.rank ? ' Rank ' + (['', 'I', 'II', 'III', 'IV', 'V'][x.rank] || x.rank) : ''} from ${(String(x.lent.name || '').split('#')[0].replace(/[<>&"]/g, '').trim() || 'a friend')}`).join(', ');
      const sc = (v) => (isFinite(v) ? `${Math.round(v)} s` : 'no win'), vs = `${pc(a.ko)} wins, ${sc(a.sec)} a win without · ${pc(b.ko)}, ${sc(b.sec)} with`;
      if (odds() || fast) return { ...w, ko: b.ko, sec: b.sec, tested: base.tested + w.tested + tested, borrow: `borrowing ${say} · ${vs} (${few ? '100 and 40 tries' : N + ' tries each'} in the game's engine)` };
      return { ...base, ko: a.ko, sec: a.sec, tested: base.tested + w.tested + tested, borrow: `no friend's Pokémon borrowed, no clear gain · ${vs} ${say} (${few ? '100 and 40 tries' : N + ' tries each'} in the game's engine)` };
    } catch (e) { __h('70-plan-13-raid:borrow', e); return base; }
  }
  async function raidPick1(reg, boss, C, opts = {}) {
""")
m = rep(m, "fixed = opts.fete ? null : raidHelpers(reg, running);", "fixed = opts.fete ? null : opts.lend?.length ? helpersWith(reg, opts.lend) : raidHelpers(reg, running);")
m = rep(m, "best = { p: top.p, ko: fin.ko };", "best = { p: top.p, ko: fin.ko, sec: fin.sec };")
m = rep(m, "ko: best.ko, tested, engine, sig:", "ko: best.ko, sec: best.sec, tested, engine, sig:")
# the game's picker refuses the same being twice: his own 2 don't repeat a borrowed one
m = rep(m, "    const mult = +C.BOT_STATS || 0.9;\n    const bots = (() => {", "    if (!opts.fete && !S().adv?.event?.raid) { const f = [...lentUp(r.teamKey(reg)), ...(opts.lend || [])]; if (f.length) { const ok = cands.filter((x) => !twin(f, x)); if (ok.length >= 2) cands.splice(0, cands.length, ...ok); } }\n    const mult = +C.BOT_STATS || 0.9;\n    const bots = (() => {")
m = rep(m, "a.findIndex((q) => q.map((m) => m.uid).join() === p.map((m) => m.uid).join()) === i).slice(0, fixed ? 12 : 6);", "a.findIndex((q) => q.map((m) => m.uid).join() === p.map((m) => m.uid).join()) === i).slice(0, opts.lend?.length ? 4 : fixed ? 12 : 6);")
m = rep(m, "set.map((x) => x.b.key), 30, keep); tested++;", "set.map((x) => x.b.key), opts.few ? 16 : 30, keep, opts.lend); tested++;")
m = rep(m, "top.set.map((x) => x.b.key), 100, keep);", "top.set.map((x) => x.b.key), opts.few ? 40 : 100, keep, opts.lend);")
m = rep(m, "sig: fixed ? helperSig(fixed) : null,", "sig: fixed ? helperSig(opts.lend?.length ? raidHelpers(reg, false) : fixed) : null, lend: opts.lend || [], // sig = without Mega's own borrowing: a change of his is seen\n     ")

# --- the task: friend list from today first, borrowed ones go in at the very start only
m = rep(m, "        let homePick = null;\n        { const w = await GoalKit.gate(g, 'Shiny Raid',", "        await Gifts.lent();\n        let homePick = null;\n        { const w = await GoalKit.gate(g, 'Shiny Raid',")
m = rep(m, "      if (gmHeld()) return GM_SAY;\n      const mine = g.pick.mine.map(", """      if (g.pick.lend?.length) { const L = lendable(reg), free = new Set(L.list.map((x) => x.uid)); // still free? (used, no longer lent, or he put it in another team)
        if (g.pick.lend.some((u, i, a) => !free.has(u) || !L.room(u, a.slice(0, i)))) { g.pick = null; Plan.save(); return 'a borrowed Pokémon is no longer free - picking again'; } }
      if (gmHeld()) return GM_SAY;
      const mine = g.pick.mine.map(""")
m = rep(m, "      let ok = false; try { ok = E.call('Adventure.startRaid', reg); } catch (e) { Log.add('Shiny Raid: the game refused to start (' + (e?.message || e) + ')'); }\n", """      const tk = r.teamKey(reg), lend = g.pick.lend || []; if (lend.length) S().eventTeams[tk] = [...S().eventTeams[tk], ...lend];
      let ok = false; try { ok = E.call('Adventure.startRaid', reg); } catch (e) { Log.add('Shiny Raid: the game refused to start (' + (e?.message || e) + ')'); }
      if (!ok && lend.length) { S().eventTeams[tk] = S().eventTeams[tk].filter((u) => !lend.includes(u)); try { E.call('Game.save'); } catch (__e) { __h('70-plan-13-raid:unlend', __e); } }
""")
m = rep(m, "` : ''}`);\n      }\n      if (g.pick.lend?.length) {", "` : ''}`);\n        if (g.pick.borrow) Log.add('Shiny Raid: ' + g.pick.borrow);\n      }\n      if (g.pick.lend?.length) {")
m = rep(m, "for the 4 helpers the game adds: Pokémon you borrowed, then its trainers.", "and 4 helpers: Pokémon you borrowed, friends' Pokémon when they raise the win odds or win at least 10% faster, then the game's trainers.")

# --- Re-pick Team: the Log says who would be borrowed here too, and how long it really takes
m = rep(m, "    return `picked ${names} + ${pick.allyNames.join(' & ')} for when the raid starts", "    if (pick.borrow) Log.add('Shiny Raid: ' + pick.borrow);\n    return `picked ${names} + ${pick.allyNames.join(' & ')} for when the raid starts")
m = rep(m, "re-picking the team (about 10 s)…", "re-picking the team (can take a few minutes)…")

# --- the friend list has to be from today (the lent ones change at the reset)
m = rep(m, "  let lastTick = 0, soon = false; // once a minute; while Elite", "  // 5.1.9: for the Shiny Raid's borrowing\n  const lent = async () => { const C = sf(() => E.get('Cloud'), null); if (!C?.user || (fresh() && C.friends?.loaded)) return; await read(); };\n  let lastTick = 0, soon = false; // once a minute; while Elite")
m = rep(m, "  return { info, send, open, auto, setAuto, busy, tick };\n})();\n\nconst Dailies", "  return { info, send, open, auto, setAuto, busy, tick, lent };\n})();\n\nconst Dailies")

# --- leftover from the 5.1.8 review: the refill to 6 stays out while he is in control
m = rep(m, "      if (GoalTypes.holder()) return;\n      const S0 =", "      if (gmHeld() || GoalTypes.holder()) return;\n      const S0 =")
open(mega, 'w').write(m); print('p524 borrow ok')
