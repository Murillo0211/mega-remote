# Mega 5.0.9 (Jimmy, Dec 22 2026): Day Care > Shiny Breeding Priorities also reads the Elite Team Sheets (src/breed5.js).
#  A new list on top, "Breed for Elite Sheets": a shiny a sheet asks for that he doesn't have, and the shiny he owns to get it
#  from: who to board, the egg, each evolution with its level or item (and how many he has), and the teams that ask for it.
#  Suggestions only: the Auto-Cycle keeps boarding from its own list.
#   python3 p510.py <mega.user.js> <helper index.html>
import sys, os
mega, hel = sys.argv[1:3]; H = os.path.dirname(os.path.abspath(__file__)) + '/'
def rep(s, a, b, n=1):
    c = s.count(a)
    if c != n: raise SystemExit(f'p510: expected {n} of {a[:80]!r}, found {c}')
    return s.replace(a, b)
m = open(mega).read()
a = "/* ---------------------------------------------------------------------------------------------\n * 5.0 Day Care (Command Center): tiles and one-line rows, no explainer text."
m = rep(m, a, open(H + 'breed5.js').read() + "\n" + a)
m = rep(m, "    const { E, D, rows, need, none, done } = X;\n    const fam = {};", """    const { E, D, rows, need, done } = X;
    // 5.0.9: what the Elite Team Sheets ask for. A family already under Board These keeps its one line there, with the teams on it
    const SB = sf(() => SheetBreed.rows(), []) || [], inNeed = new Set(need.map((r) => +r.base)), sheet = SB.filter((r) => !inNeed.has(r.base)), onNeed = new Map(SB.filter((r) => inNeed.has(r.base)).map((r) => [r.base, r]));
    const covered = new Set(sheet.map((r) => r.base)), none = X.none.filter((r) => !covered.has(+r.base));
    const dn = (id) => esc(Casing.names(D[id]?.name || '#' + id)), T5 = { main: 'Main', A: 'Team A', B: 'Team B', 'old-main': 'Old Main', 'old-A': 'Old Team A', 'old-B': 'Old Team B' };
    const use = (u) => chip(`${dn(u.foe)} · ${T5[u.k]}${u.sw ? ` · Swap for ${dn(u.sw)}` : ''}`, u.prep ? 'gold' : '');
    const uses = (r, n) => r.uses.slice(0, n).map(use).join('') + (r.uses.length > n ? chip(`+${r.uses.length - n} Team${r.uses.length - n === 1 ? '' : 's'}`, 'mute') : '');
    const cnt = (k) => +(E.get('Game.S')?.items || {})[k] || 0;
    const item = (k) => `${esc(sf(() => DexInfo.itemName(k), k))} <span class="${cnt(k) ? 'dim' : 'warn'}">(You: ${cnt(k)})</span>`;
    const step = (s) => { const t = sf(() => DexInfo.timeOf(s.to), null), how = [s.item ? item(s.item) : s.party ? `${dn(s.party)} in Your Team` : +s.level > 1 ? `Lv ${s.level}` : 'Level Up', t ? Casing.title(String(t)) : '', s.weather ? esc([].concat(s.weather).map((w) => sf(() => DexInfo.wxName(w), w)).join(' or ')) : ''].filter(Boolean).join(' · '); return `<span class="c5st"><b>${dn(s.to)}</b> ${how}</span>`; };
    const sline = (r, i) => {
      const p = [r.kind === 'breed' ? `<span class="c5st"><b>${dn(r.egg)}</b> Egg</span>` : '', ...r.steps.map(step), ...r.stones.map((k) => `<span class="c5st"><b>${dn(r.miss.find((x) => CopyId.isMega(x)))}</b> ${item(k)}</span>`)].filter(Boolean).join('<i class="c5ar">→</i>');
      return `<div class="c5fam c5sb">${i != null ? `<span class="c5n">${i + 1}</span>` : ''}<img src="${E.sprite(r.miss[0])}" width="30" height="30"><div class="c5fb">
        <div class="c5ft"><b>${r.miss.map(dn).join(' + ')} ✨</b>${chip(r.kind === 'breed' ? 'Breed' : 'Just Evolve · No Egg', r.kind === 'breed' ? 'acc' : 'ok')}${r.second ? chip('Second Shiny', 'mute') : ''}${r.inCare ? chip('In Day Care', 'live') : ''}${r.eggs ? chip(`${r.eggs} Shiny Egg${r.eggs > 1 ? 's' : ''}`, 'ok') : ''}</div>
        <div class="c5pa"><span class="c5st">${own(r.m)}</span><i class="c5ar">→</i>${p}</div>
        <div class="c5chips">${uses(r, 3)}${r.inPrep ? chip(`Your ${dn(r.m.id)} Is in Elite Prep`, 'warn') : ''}</div></div></div>`; };
    const fam = {};""")
m = rep(m, "${rest ? chip(`+${rest} Normal`, 'mute') : ''}</div>\n        <div class=\"c5chips\">", "${rest ? chip(`+${rest} Normal`, 'mute') : ''}</div>\n        <div class=\"c5chips\">${onNeed.has(+r.base) ? uses(onNeed.get(+r.base), 2) : ''}")
m = rep(m, "    let b = '';\n    if (need.length) b += `<div class=\"n5l\">Board These", """    let b = '';
    if (sheet.length) { const o = SheetBreed.odds(), N = 5;
      b += `<div class="n5l">Breed for Elite Sheets</div><div class="c5chips">${chip(`1 in ${o[0]} an Egg · 1 in ${o[1]} With Belue · Game Code`, 'mute')}</div><div class="c5fams">${sheet.slice(0, N).map(sline).join('')}</div>`;
      if (sheet.length > N) b += `<details class="c5fold" data-k="c5sheet"><summary class="n5l">More for Elite Sheets · ${sheet.length - N}</summary><div class="c5fams">${sheet.slice(N).map((r, i) => sline(r, i + N)).join('')}</div></details>`; }
    if (need.length) b += `<div class="n5l">Board These""")
m = rep(m, "right: `<span class=\"c5chips\">${chip(`Board ${need.length}`, 'gold')}", "right: `<span class=\"c5chips\">${sheet.length ? chip(`Elite Sheets ${sheet.length}`, 'acc') : ''}${chip(`Board ${need.length}`, 'gold')}")
m = rep(m, "SheetMaker, CandyUp,", "SheetMaker, SheetBreed, CandyUp,")
# --- Elite Prep: Set Taste and Rank Up open under their own card (Helper Reviewer: on the phone the box opened under all six)
m = rep(m, "after.push(`<div class=\"r5box e5open\">", "h += (`<div class=\"r5box e5open\">", 2)
m = rep(m, "      h += `</div>` + after.join('');\n", "      h += `</div>`;\n"); m = rep(m, "      const after = [];\n      for (let i = 0; i < r.length; i++) {\n        const y = r[i], rk", "      for (let i = 0; i < r.length; i++) {\n        const y = r[i], rk")
OPEN = ".e5open{margin:0 0 8px}"; m = rep(m, OPEN, OPEN + " .e5grid{grid-auto-flow:row dense} .e5grid > .e5open{grid-column:1/-1;margin:0}")
CSS = ".c5fold{margin-top:8px}"
NEW = ".c5pri > .n5l{margin-top:10px} .c5pa{display:flex;flex-wrap:wrap;align-items:center;gap:3px 6px;font-size:12.5px;color:#c3cad6;margin:4px 0} .c5st{white-space:normal} .c5ar{font-style:normal;color:#58c4f0} "
m = rep(m, CSS, NEW + CSS); h = open(hel).read()
if h.count(OPEN): h = rep(h, OPEN, OPEN + " .e5grid{grid-auto-flow:row dense} .e5grid > .e5open{grid-column:1/-1;margin:0}"); open(hel, 'w').write(h)
if h.count(CSS): h = rep(h, CSS, NEW + CSS); open(hel, 'w').write(h)
print('p510 breed ok', 'helper css' if NEW in h else 'helper css comes from Mega')
open(mega, 'w').write(m)
