#!/usr/bin/env python3
# 5.1.12 "g633" (game v0.6.33, bundle app.b88fc5fa8a, Dec 25): what the update broke.
#  1 shiny offers: SHINY_SLOW / SHINY_MIN are lists by demand, demand comes from WorldTrade.shinyDemand; one shiny offer out at a time (SHINY_OFFERS)
#  2 Ghost / Dark +10% at night: WEATHER.nightHere's rule (chapters and Elite League by the clock, legendary zones only when the zone is a night one,
#    never in raids, the Tower, the Factory). In the sandbox the game leaves it out everywhere but night zones, so chapter, League and wild sims mark
#    their own copied steps as night (node.night, which only nightHere reads).
#  3 saved legendary odds remember the foe they were played against (FoeSig); a foe the game changed is played again
#  4 the game's "Update available!" window: its own Reload button, at the same safe moments as Mega's own updates
import sys
mega = sys.argv[1]; m = open(mega).read()
def rep(s, a, b, n=1):
    assert s.count(a) == n, (s.count(a), a[:120]); return s.replace(a, b)

# --- 1 shiny offers
m = rep(m, "d = sf(() => wt.delayMin(m, want), null), dem = d == null ? 0 : d <= 5 ? 3 : d <= 20 ? 2 : 1, tx = ",
 "d = sf(() => wt.delayMin(m, want), null), dem = d == null ? 0 : typeof wt.shinyDemand === 'function' ? +sf(() => wt.shinyDemand(m, want), 0) || 0 : d <= 5 ? 3 : d <= 20 ? 2 : 1, by = (v) => +(Array.isArray(v) ? v[dem] : v) || 0, tx = ")
m = rep(m, "t0 = Math.max(+c.SHINY_MIN || 0, d * (+c.SHINY_SLOW || 1)) * N;", "t0 = Math.max(by(c.SHINY_MIN), d * (by(c.SHINY_SLOW) || 1)) * N; // v0.6.33: lists by demand")
m = rep(m, "  const owned = (id, shiny) => (S().mons || []).filter((m) => +m.id === +id && !!m.shiny === !!shiny);\n", """  // the game's own limits (v0.6.33, OnlineTrade "full"): OFFERS out in all, and SHINY_OFFERS of them shiny
  function slots(shiny) {
    const c = E.get('CONFIG')?.WORLD_TRADE || {}, L = [S().tradeOut, ...(S().worldOuts || [])].filter(Boolean), max = Math.max(1, +c.OFFERS || 1), free = max - L.length;
    if (!shiny || !(+c.SHINY_OFFERS > 0)) return { max, out: L.length, free: Math.max(0, free) };
    const n = L.filter((o) => o.mon?.shiny).length; return { max: Math.min(max, +c.SHINY_OFFERS), out: n, free: Math.max(0, Math.min(free, +c.SHINY_OFFERS - n)) };
  }
  const owned = (id, shiny) => (S().mons || []).filter((m) => +m.id === +id && !!m.shiny === !!shiny);
""")
m = rep(m, "  return { tiles, offers, board, left, onClick, onChange, read, fee,", "  return { tiles, offers, board, left, slots, onClick, onChange, read, fee,")
m = rep(m, "outs = (S().worldOuts || []).length, MAX = 3, sh = !!ui.sh;", "sh = !!ui.sh, SL = slots(sh), outs = SL.out, MAX = SL.max;")
m = rep(m, "chip(`Offer ${Math.min(MAX, outs + 1)} of ${MAX}`)", "chip(`${sh ? 'Shiny ' : ''}Offer ${Math.min(MAX, outs + 1)} of ${MAX}`)")
m = rep(m, "const ok = outs < MAX && (sh || d <= 60)", "const ok = SL.free > 0 && (sh || d <= 60)")
m = rep(m, "chip(`${outs} of ${MAX} Out`, outs >= MAX ? 'warn' : 'mute')", "chip(`${outs} of ${MAX} ${sh ? 'Shiny ' : ''}Out`, SL.free ? 'mute' : 'warn')")
m = rep(m, "    if ((S().worldOuts || []).length >= 3) return 'not posted - you already have 3 offers out';", "    { const a = Trade5.slots(false), z = Trade5.slots(true); if (!a.free) return `not posted - you already have ${a.max} offers out`; if (m.shiny && !z.free) return `not posted - the game allows ${z.max} shiny offer${z.max === 1 ? '' : 's'} at a time, and yours is out`; }")
m = rep(m, "slots = Math.max(0, (+C().OFFERS || 3) - (S().worldOuts || []).length), GV", "slots = Trade5.slots(true).free, GV")
m = rep(m, " *  - posting: same fee, at most 3 offers out (save.worldOuts)", " *  - posting: same fee, at most 3 offers out (save.worldOuts), 1 of them shiny since v0.6.33")

# --- 2 night
m = rep(m, "  function attack(att, def, k, wx) {", """  // v0.6.33: where the night bonus counts (WEATHER.nightHere). legend = the fight is in a legendary zone
  function nightFor(zone) {
    if (typeof G().WEATHER?.nightHere !== 'function' || !zone) return isNight();
    if (zone.raid) return false;
    if (!zone.legend) return isNight();
    const z = G().LegendZones?.get(zone.id); return !!z && !!(z.night || z.when === 'night' || z.moon);
  }
  function attack(att, def, k, wx, night = isNight()) {""")
m = rep(m, "(isNight() ? C().NIGHT_DAMAGE?.[mv.type] ?? 1 : 1)", "(night ? C().NIGHT_DAMAGE?.[mv.type] ?? 1 : 1)")
m = rep(m, "level: z.level || 100, static: true, wb: !!z.wb };", "level: z.level || 100, static: true, legend: true, wb: !!z.wb };")
i = m.index("  function setup(team, foeId, zone = zoneOf(foeId)) {"); j = m.index("  // one fight. trace (optional)", i); t = m[i:j]
t = rep(t, "const c = C(), LZ = c.LEGEND_ZONE", "const nt = nightFor(zone), c = C(), LZ = c.LEGEND_ZONE")
assert t.count(", wx)") == 6, t.count(", wx)"); t = t.replace(", wx)", ", wx, nt)"); m = m[:i] + t + m[j:]
m = rep(m, "return { CARRIER_V: 5, gymNow, isNight,", "return { CARRIER_V: 5, gymNow, isNight, nightFor, attack,")
i = m.index("const GameSim = (() => {"); j = m.index("\n})();", i); t = m[i:j]
t = rep(t, "  const sealLog = () => blocked.slice();\n", """  const sealLog = () => blocked.slice();
  // v0.6.33: in a sandbox the game counts the night bonus only on a step marked night (WEATHER.nightHere). The real chapter and Elite League
  // fights count it by the clock, so the copy's own steps are marked at night. Nothing else in the game reads node.night.
  const nightSteps = (ad) => { try { if (typeof E.get('WEATHER')?.nightHere === 'function' && E.get('DAYTIME').phase()?.key === 'night') for (const n of ad.nodes || []) if (n) n.night = true; } catch (__e) { __h('36-gamesim:night', __e); } };
""")
t = rep(t, "      ok = A.startLeague(reg, tier) !== false && !!ad.league;\n      if (!ok) return;\n", "      ok = A.startLeague(reg, tier) !== false && !!ad.league;\n      if (!ok) return;\n      nightSteps(ad);\n")
t = rep(t, "      ad.node = from; ok = true;\n", "      ad.node = from; ok = true; nightSteps(ad);\n", 2)
m = m[:i] + t + m[j:]
m = rep(m, "            ad.node = wn[Math.floor(Math.random() * wn.length)]; ad.battle = null;\n", "            ad.node = wn[Math.floor(Math.random() * wn.length)]; ad.battle = null;\n            try { if (a.WEATHER && typeof a.WEATHER.nightHere === 'function' && a.DAYTIME.phase().key === 'night') ad.nodes.forEach(function (nd) { if (nd) nd.night = true; }); } catch (e) {} // v0.6.33: as in the real chapter\n")

# --- 3 saved odds and the foe they were played against
m = rep(m, "const Legends = (() => {\n", """// the foe as the game has it now: its stats, its attacks, its zone's HP and power, normal and Elite. A saved result keeps this mark.
const FoeSig = {
  V633: [717, 718, 719, 720], // changed by v0.6.33 (Yveltal, Zygarde, Diancie, Hoopa and its forms): older results have no mark
  of(id) {
    try {
      const E = Engine, G = E.get('Game'), LZ = E.get('LegendZones'), z = LZ.get(+id), d = G.DEX[+id]; if (!z || !d) return null;
      const kn = [1, 2, 3, 4, 5].map((t) => { try { const k = LZ.eliteKnobs(+id, null, t); return [k?.hp, k?.power]; } catch { return 0; } });
      const mv = (G.learnOf({ id: +id, level: 100 }) || []).map(([lv, k]) => [lv, k, G.movePower(k) || 0]);
      const s = JSON.stringify([z.hp, z.power, z.formKnobs || 0, d.types, d.stats, kn, mv]); let h = 0; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return h.toString(36);
    } catch (__e) { __h('foesig', __e); return null; }
  },
  // was = the mark on the saved result: true = the foe has changed since
  old(id, was) { const now = this.of(id); if (!now) return false; if (was) return was !== now; let b = +id; try { b = +Engine.get('FORMS').baseOf(+id) || b; } catch (__e) { __h('foesig2', __e); } return this.V633.includes(+id) || this.V633.includes(b); },
  // once after the start: results of a changed foe go, results without a mark get one
  sweep() {
    const gone = new Set(), nm = (id) => Casing.names(Engine.get('Game.DEX')?.[id]?.name || '#' + id);
    const go = (key, idOf, drop) => { const all = JSON.parse(localStorage.getItem(key) || '{}'); for (const [k, v] of Object.entries(all)) { const id = idOf(k); if (!id || !v) continue; if (this.old(id, v.fs)) { drop(k); gone.add(id); } } };
    try { go('mega-sim', (k) => +k, (k) => Legends.dropSim(k)); go('mega-elite-sims', (k) => +(/^L(\\d+):/.exec(k)?.[1] || 0), (k) => EliteSim.drop(k)); Legends.mark(); EliteSim.mark(); } catch (__e) { __h('foesig3', __e); }
    if (gone.size) Log.add(`The game changed ${[...gone].map(nm).join(', ')}: their old odds are gone and get played again when needed`);
  },
};
setTimeout(() => FoeSig.sweep(), 40_000);
const Legends = (() => {
""")
m = rep(m, "engine: !!(r.engine || r.final?.engine), steps: r.final?.steps || null, lv };", "engine: !!(r.engine || r.final?.engine), steps: r.final?.steps || null, lv, fs: FoeSig.of(id) };")
m = rep(m, "  return { list: listAll, zones: list, roamers, get, sims, saveSim, dropSim, realFor };", "  function mark() { const all = sims(); let n = 0; for (const [id, v] of Object.entries(all)) if (v && !v.fs) { const f = FoeSig.of(id); if (f) { v.fs = f; n++; } } if (n) try { localStorage.setItem(SIM_KEY, JSON.stringify(all)); } catch (__e) { __h('55-legends:mark', __e); } }\n  return { list: listAll, zones: list, roamers, get, sims, saveSim, dropSim, mark, realFor };")
m = rep(m, "    if (!sim.lv && Date.now() - (+sim.at || 0) > 3 * 86400e3) return", "    if (FoeSig.old(id, sim.fs)) return 'the game changed its strength since';\n    if (!sim.lv && Date.now() - (+sim.at || 0) > 3 * 86400e3) return")
m = rep(m, "  const put = (k, v) => { saved[k] = { ...v, at: Date.now() }; store(); return saved[k]; };\n  const drop = (k) => { delete saved[k]; store(); };\n  const yieldNow",
 "  const foeOf = (k) => +(/^L(\\d+):/.exec(k)?.[1] || 0);\n  const put = (k, v) => { saved[k] = { ...v, at: Date.now(), ...(foeOf(k) ? { fs: FoeSig.of(foeOf(k)) } : {}) }; store(); return saved[k]; };\n  const drop = (k) => { delete saved[k]; store(); };\n  const mark = () => { let n = 0; for (const [k, v] of Object.entries(saved)) if (v && !v.fs && foeOf(k)) { const f = FoeSig.of(foeOf(k)); if (f) { v.fs = f; n++; } } if (n) store(); };\n  const yieldNow")
i = m.index("const EliteSim = (() => {"); j = m.index("\n})();", i); k = m.rindex("  return {", i, j); m = m[:k] + "  return { mark," + m[k+len("  return {"):]

# --- 4 the game's own update window
m = rep(m, "  const autoOn = () => { try { return JSON.parse(localStorage.getItem('mega-upd-auto') ?? 'true'); }", """  // the game's "Update available!" window (.up-modal) can't be closed and holds up the friend gifts: Mega presses its one button (the game saves,
  // then reloads) when Mega's own update could reload too. At most once in 30 minutes.
  const GKEY = 'mega-game-reload';
  function gameReload() {
    const w = document.querySelector('#modal-root.open .up-modal'), b = w ? [...w.querySelectorAll('.modal-actions button')] : [];
    if (b.length !== 1 || b[0].disabled || w.querySelector('input, select, textarea, .cl-saves') || !w.querySelector('.sup-banner')) return false;
    if (autoOn() === false || !safe() || Date.now() - (+localStorage.getItem(GKEY) || 0) < 30 * 60_000) return false;
    try { localStorage.setItem(GKEY, String(Date.now())); } catch (__e) { __h('79-update:game', __e); return false; }
    try { Log.add('The game has an update: Mega pressed its Reload button'); } catch (__e) { __h('79-update:game2', __e); }
    try { Decisions.save(); } catch (__e) { __h('79-update:game3', __e); }
    b[0].click(); return true;
  }
  const autoOn = () => { try { return JSON.parse(localStorage.getItem('mega-upd-auto') ?? 'true'); }""")
m = rep(m, "setInterval(autoReload, 60_000);", "setInterval(autoReload, 60_000); setInterval(gameReload, 30_000);")
m = rep(m, "  return { boot, check, install, reloadNow,", "  return { boot, check, install, gameReload, reloadNow,")
if 'window.__MEGA = { VERSION, FoeSig,' not in m: m = rep(m, 'window.__MEGA = { VERSION,', 'window.__MEGA = { VERSION, FoeSig,')
open(mega, 'w').write(m)
