#!/usr/bin/env python3
# 5.1.11 "tower" (Jimmy's card, Dec 25 4:52 AM PT, "Let Mega turn Auto Switch on for Battle Tower runs?": "Yes, Mega does it").
# Game v0.6.32: with S.autoSwitch !== false the Tower sends the Pokemon that fits the foe best; Tower.newRun fields allMons +
# underMons, so an Underground team counts and there is nothing to wait for. Mega's farming tasks keep Auto Switch off and
# give his setting back when they finish: Mega's own note (g.restore.autoSwitch) decides what comes back after the run.
import sys
mega = sys.argv[1]; m = open(mega).read()
def rep(s, a, b, n=1):
    assert s.count(a) == n, (s.count(a), a[:120]); return s.replace(a, b)
i = m.index("// goal module: tower (takes shared helpers"); j = m.index("// goal module: raid, raidRepick", i); t = m[i:j]
t = rep(t, "  let tBusy = false;\n", """  let tBusy = false;
  // Auto Switch: on for the run, his setting back after it. held = the setting a farming task had put aside when the run began
  const heldNow = () => { const h = (Plan.goals || []).find((x) => !x.done && x.restore?.autoSwitch !== undefined); return h ? h.restore.autoSwitch : undefined; };
  function switchOn(g) {
    if (g.asw) return;
    const s = S(), held = heldNow(), was = s.autoSwitch;
    if (was !== false) return; // on already: nothing to change, nothing to put back
    g.asw = held === undefined ? { was } : { was, held };
    s.autoSwitch = true; try { E.call('Game.save'); } catch (__e) { __h('tower:as', __e); }
    Plan.save(); Log.add("Battle Tower: the game's Auto Switch is on for the run - your setting comes back after it");
  }
  function switchBack(g) {
    const a = g?.asw; if (!a) return; delete g.asw;
    const s = S();
    // he switched it off himself meanwhile, or a farming task ended and already gave his setting back: leave it
    if (s.autoSwitch !== false) { const v = a.held === undefined ? a.was : heldNow() === undefined ? a.held : a.was; if (v !== s.autoSwitch) { s.autoSwitch = v; try { E.call('Game.save'); } catch (__e) { __h('tower:as2', __e); } } }
    Plan.save(); Log.add(`Battle Tower: Auto Switch is ${s.autoSwitch === false ? 'off' : 'on'} again, as before the run`);
  }
  const onScreen = () => { const a = S().adv?.tower; return !!a && (a.kind || 'tower') === 'tower'; }; // the game leaves kind out for the Battle Tower (Adventure.startTower)
""")
t = rep(t, "(g.eng && g.eng.week === wk) || g.engTried === wk)", "(g.eng && g.eng.week === wk && g.eng.as) || g.engTried === wk + ' as')")
t = rep(t, "{ g.eng = { week: wk, off: true }; Plan.save(); return false; }", "{ g.eng = { week: wk, off: true, as: 1 }; Plan.save(); return false; }")
t = rep(t, "g.engTried = wk;", "g.engTried = wk + ' as';")
t = rep(t, "g.eng = { week: wk, n: r.n,", "g.eng = { week: wk, as: 1, n: r.n,")
t = rep(t, "      else g.eng = { week: wk, off: true };", "      else g.eng = { week: wk, off: true, as: 1 };")
t = rep(t, "(sealed copy) - floor ${r.med}", "(sealed copy, Auto Switch on) - floor ${r.med}")
t = rep(t, "    check(g) {\n", "    finish(g) { switchBack(g); },\n    check(g) {\n      if (g?.asw && !onScreen()) switchBack(g);\n")
t = rep(t, "      if (run && S().adv?.tower?.kind === 'tower') return `run in progress", "      if (run && onScreen()) { const rk = String(run.week ?? 1); if (standing !== 0 && !gmHeld() && g.joined !== rk) { g.joined = rk; switchOn(g); Plan.save(); } }\n      if (run && onScreen()) return `run in progress")
a = t.index("      // the dailies' gate (a new run only)"); b = t.index("        const wk = safe0(() => t.weekKey()); if (engine(g, wk)", a)
t = t[:a] + "      // no wait for the Underground teams: the game fields everything he owns, those included (Tower.newRun: allMons + underMons)\n      if (!run) {\n" + t[b:]
t = rep(t, "      let ok = false; try { ok = E.call('Adventure.startTower', false, 'tower'); }", "      switchOn(g); g.joined = String(run?.week ?? safe0(() => t.weekKey()) ?? 1);\n      let ok = false; try { ok = E.call('Adventure.startTower', false, 'tower'); }")
t = rep(t, "if (S().adv?.tower?.kind === 'tower' || ", "if (onScreen() || ")
m = m[:i] + t + m[j:]
m = rep(m, "    const r = await labRaw('tower', 0, 1, [], n, { ...snapLab() });", "    const r = await labRaw('tower', 0, 1, [], n, { ...snapLab(), autoSwitch: true }); // 5.1.11: Mega plays the run with Auto Switch on")
# Now's Dailies row (Helper Reviewer, Dec 25): Tower.left() = the Pokemon still standing in the run, not runs left, so before the week's run
# it said "done". The game lets him start more than one a week, Mega does one: open run = ready, a best of this week = done, else ready.
i = m.index("    { key: 'tower', icon: '🗼', name: 'Battle Tower', week: true, read() {"); j = m.index("    } },\n", i)
m = m[:i] + """    { key: 'tower', icon: '🗼', name: 'Battle Tower', week: true, read() {
      const T = E.get('Tower'); if (!T || !t(() => T.unlocked(), false)) return { state: 'off' };
      const S0 = E.get('Game.S') || {}, a = S0.adv?.tower, run = t(() => T.run(), null), wk = t(() => T.weekKey(), null);
      if (a && (a.kind || 'tower') === 'tower') return { state: 'run' };
      if (run) return { state: 'ready', line: `run open · floor ${run.floor}` };
      return S0.tower?.best && S0.tower.best.week === wk ? { state: 'done', line: `floor ${S0.tower.best.floor}` } : { state: 'ready', line: 'no run yet this week' };
""" + m[j:]
m = rep(m, 'window.__MEGA = { VERSION,', 'window.__MEGA = { VERSION, Dailies,')
open(mega, 'w').write(m); print('p528 tower ok')
