# Mega 5.0 look (Designer, look cards): applies look B to the built Mega file and to Helper's index.html.
import sys, re
import os
D = os.path.dirname(os.path.abspath(__file__)) + '/'
mega_in, mega_out, hel_in, hel_out = sys.argv[1:5]
css = open(D + 'b5.css').read(); mac = open(D + 'b5mac.css').read()
sg = open(D + 'sg.b64').read().strip(); it = open(D + 'inter.b64').read().strip()
def rep(s, a, b, n=1):
    c = s.count(a)
    if c != n: raise SystemExit(f'expected {n} of {a[:70]!r}, found {c}')
    return s.replace(a, b)
m = open(mega_in).read()
# 1. CSS: the shared look + the Mac frame, at the end of Mega's panel CSS
m = rep(m, "    .pillq{display:inline-block;min-width:18px;padding:0 6px;margin-left:4px;border-radius:999px;background:var(--line-2);color:var(--ink);font-size:var(--t-s)}\n  `;",
        "    .pillq{display:inline-block;min-width:18px;padding:0 6px;margin-left:4px;border-radius:999px;background:var(--line-2);color:var(--ink);font-size:var(--t-s)}\n"
        + css.replace('`', '\\`').replace('R.th-b', '.wrap.th-b') + mac + "  `;")
# 2. fonts: shadow roots can't declare fonts, so the page gets them once (embedded, no network)
m = rep(m, "  let host, root, timer;\n  const W_MIN = 340, W_MAX = 900, RAIL = 64;",
        "  let host, root, timer;\n  const FONTS5 = () => { if (document.getElementById('mega-fonts5')) return; const st = document.createElement('style'); st.id = 'mega-fonts5';\n"
        f"    st.textContent = \"@font-face{{font-family:'Space Grotesk';font-weight:300 700;font-display:swap;src:url(data:font/woff2;base64,{sg}) format('woff2')}}@font-face{{font-family:'Inter';font-weight:100 900;font-display:swap;src:url(data:font/woff2;base64,{it}) format('woff2')}}\";\n"
        "    (document.head || document.documentElement).appendChild(st); };\n"
        "  const W_MIN = 340, W_MAX = 1100, RAIL = 64;")
m = rep(m, "const width = () => Math.max(W_MIN, Math.min(W_MAX, +prefs.width || 460));", "const width = () => Math.max(W_MIN, Math.min(W_MAX, +prefs.w5 || 760)); // 5.0: docked on the right, 760 px")
# 3. the game moves LEFT of the panel now
m = rep(m, "st.textContent = `html body{padding-left:${w}px !important;box-sizing:border-box !important}\n      #team-mini{left:${w}px !important}`;",
        "st.textContent = `html body{padding-right:${w}px !important;box-sizing:border-box !important}`;")
# 4. the tab is called Now (Jimmy, Dec 20 10:39 PM); its sub-tabs are Tasks, Fights, Log
m = rep(m, "const TABS = [['home', 'Tasks'],", "const TABS = [['home', 'Now'],")
m = rep(m, "const themeCls = () => 'th-night th-zg'; // one theme (navy and mint)", "const themeCls = () => 'th-night th-zg th-b'; // 5.0: look B, Command Center")
# 5. the frame: side menu (Play / Collect / Pokémon / Setup) + header with the tab name and its sub-tabs
old_start = "    wrap.innerHTML = `<div class=\"panel\" style=\"width:${Math.round(width() / z)}px;zoom:${z}\"><div class=\"grip\" title=\"Drag to resize\"></div>\n      <div class=\"hd\">"
i = m.index(old_start); j = m.index('<div class="body"></div><div class="foot"></div></div>`;', i) + len('<div class="body"></div><div class="foot"></div></div>`;')
new_frame = r'''    FONTS5();
    const SIDE5 = [['Play', ['home', 'plan', 'legends']], ['Collect', ['care', 'berries', 'tplan']], ['Pokémon', ['dexg', 'rank']], ['Setup', ['engine']]], TN = Object.fromEntries(TABS);
    const subs5 = GROUPS[prefs.tab] ? GROUPS[prefs.tab].filter(([k]) => !(prefs.tab === 'home' && k === 'now')) : [];
    wrap.innerHTML = `<div class="panel" style="width:${Math.round(width() / z)}px;zoom:${z}"><div class="grip" title="Drag to resize"></div>
      <nav class="side"><div class="brand"><svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><rect width="24" height="24" rx="5" fill="#0f1218"/><rect x="3" y="3" width="8" height="8" rx="2" fill="#58c4f0"/><rect x="13" y="3" width="8" height="8" rx="2" fill="#2a3142"/><rect x="3" y="13" width="8" height="8" rx="2" fill="#2a3142"/><rect x="13" y="13" width="8" height="8" rx="2" fill="#f6c744"/></svg>Mega<span class="dot ${cls}" title="${esc(tip)}"></span></div>
        ${SIDE5.map(([g, ks]) => `<div class="grp">${g}</div>${ks.map((k) => `<button data-act="tab" data-tab="${k === 'home' ? 'now' : k}" class="${prefs.tab === k ? 'on' : ''}">${TN[k]}${k === 'rank' ? (() => { const n = GemFocus.readyCount(); return n ? `<span class="tcount" title="${n} ready to rank up">${n}</span>` : ''; })() : ''}</button>`).join('')}`).join('')}
        <button class="ep" data-act="ep-show" title="The Elite teams you're building">Elite Prep</button>
        ${Updater.available ? `<button class="upd" data-act="update">Update ${esc(Updater.available)}</button>` : ''}
        <div class="sfoot">${esc(VERSION)}<br><button data-act="toggle" title="Fold to a thin rail">Fold</button></div></nav>
      <div class="main"><div class="mhd"><h1>${esc(TN[prefs.tab] || '')}</h1><div class="subs">${subs5.map(([k, l]) => `<button class="${view() === k ? 'on' : ''}" data-act="grp" data-k="${k}">${l}</button>`).join('')}</div></div>
      <div class="body"></div><div class="foot"></div></div></div>`;'''
m = m[:i] + new_frame + m[j:]
# the old Casing pass on .tabs is harmless (no .tabs now); grip: width from the right edge
m = rep(m, "const move = (ev) => { prefs.width = Math.max(W_MIN, Math.min(W_MAX, ev.clientX)); panel.style.width = Math.round(prefs.width / scale()) + 'px'; layout(); };",
        "const move = (ev) => { prefs.w5 = Math.max(W_MIN, Math.min(W_MAX, innerWidth - ev.clientX)); panel.style.width = Math.round(prefs.w5 / scale()) + 'px'; layout(); };")
# 6. sub-tab click redraws the header too (the sub chips live there now)
m = rep(m, "if (act === 'grp' && GROUPS[prefs.tab]) { prefs.grp = { ...(prefs.grp || {}), [prefs.tab]: t.dataset.k }; savePrefs(); renderBody(true);",
        "if (act === 'grp' && GROUPS[prefs.tab]) { prefs.grp = { ...(prefs.grp || {}), [prefs.tab]: t.dataset.k }; savePrefs(); render();")
# 7. body knows its view (tiles only on the Now overview)
m = rep(m, "    const vt = view();\n    const html = vt === 'care' ?", "    const vt = view(); body.classList.toggle('v-now', vt === 'now');\n    const html = vt === 'care' ?")
open(mega_out, 'w').write(m)
print('mega ok', len(m))
# 8. the status card becomes 4 tiles (Right Now, Next, the raid countdown, Needs You) + a Needs You strip on other screens
m = open(mega_out).read()
k = "    return `<div class=\"stat\"><div class=\"live\">"
i = m.index(k)
tiles = r'''    let t5 = ''; try { t5 = tiles5(w, { cur, L, ng, dex, net, tm }); } catch (__e) { __h('60-ui:t5', __e); }
'''
m = m[:i] + tiles + m[i:].replace("    return `<div class=\"stat\">", "    return t5 + `<div class=\"stat\">", 1)
fn = r'''  // 5.0 (look B): the Now tiles. Words only, no sentences; numbers from Mega's own state, the game's save and RaidGoal.
  const dur5 = (ms) => { const m0 = Math.max(0, Math.round(ms / 60000)); return m0 >= 2880 ? `${Math.floor(m0 / 1440)} days ${Math.floor((m0 % 1440) / 60)} h` : m0 >= 60 ? `${Math.floor(m0 / 60)} h${m0 % 60 ? ` ${m0 % 60} min` : ''}` : `${m0} min`; };
  function needs5(w) {
    const out = [];
    // Rank Up ready is not a Needs You item (it keeps its green count on the Rank Up tab; recommended on the batch 1 card)
    try { const n = (DayCare.info().eggs || []).filter((e) => e.ready).length; if (n) out.push(['Eggs', n, 'care']); } catch (__e) { __h('60-ui:n5b', __e); }
    try { const n = w.dailies?.underground?.finished || 0; if (n) out.push(['Underground', n, 'now']); } catch (__e) { __h('60-ui:n5c', __e); }
    try { const n = (Engine.get('LegendZones')?.leaguePending?.() || []).length; if (n) out.push(['League Gem', n, 'now']); } catch (__e) { __h('60-ui:n5d', __e); }
    try { const n = Problems.all().filter((p) => p.you).length; if (n) out.push(['Problems', n, 'now']); } catch (__e) { __h('60-ui:n5e', __e); }
    return out;
  }
  function tiles5(w, s) {
    const nx = Plan.goals.filter((g) => !g.done && !g.paused && g !== s.cur)[0] || null, NL = nx ? Plan.live(nx.id) : null;
    const st5 = { running: 'Running', ready: 'Ready', wait: 'Waiting', paused: 'Paused', done: 'Done' };
    const cut = (x, n = 34) => { x = String(x || ''); return x.length > n ? x.slice(0, n - 1) + '…' : x; };
    let rd = null; try { const I = RaidGoal.info(); if (I?.x) rd = { name: Casing.names((Engine.get('Game.DEX') || {})[+I.x.boss]?.name || 'Mega'), live: I.x.live, left: I.left, at: I.x.at }; } catch (__e) { __h('60-ui:t5r', __e); }
    const ny = needs5(w), nn = ny.reduce((a, x) => a + 1, 0), nyTxt = ny.map(([l, n]) => `${l} ${n}`).join(' · ');
    const tile = (cls, act, lbl, big, sm) => `<button class="b5t ${cls}" ${act}><span class="lbl">${lbl}</span><b>${esc(big)}</b><span class="s">${esc(sm || '')}</span></button>`;
    const live = !w.ok ? 'Waiting for the Game' : s.ng ? 'No Game Yet' : Plan.running ? 'Right Now' : 'Paused';
    return `<div class="b5tiles">${tile(Plan.running && w.ok ? 'live' : 'live off', 'data-act="grp" data-k="fights"', live, s.ng ? 'No Game Yet' : s.cur ? Plan.label(s.cur) : Plan.running ? 'Leveling' : 'Stopped', s.cur ? cut(brief(s.L?.line || s.L?.why || ''), 40) : '')}
      ${tile('', 'data-act="tab" data-tab="plan"', 'Next', nx ? Plan.label(nx) : 'Nothing Queued', nx ? st5[NL?.state] || '' : '')}
      ${rd ? tile(rd.live ? 'live' : '', 'data-act="tab" data-tab="legends"', `${esc(rd.name)} Raid`, rd.live ? `Open · ${dur5(rd.left)}` : dur5(rd.left), rd.live ? 'left' : new Date(rd.at).toLocaleString([], { weekday: 'short', hour: 'numeric' })) : tile('', 'data-act="tab" data-tab="legends"', 'Mega Raid', '—', '')}
      ${tile(nn ? 'need' : 'need zero', `data-act="tab" data-tab="${ny[0]?.[2] || 'now'}"`, 'Needs You', String(nn), nyTxt || 'Nothing')}</div>
      <div class="b5mets"><span><b>${s.dex}</b>Pokédex</span><span><b>${s.net == null ? '—' : (s.net > 0 ? '+' : s.net < 0 ? '−' : '') + '₽' + Math.abs(Math.round(s.net)).toLocaleString()}</b>Earned on Task</span><span><b>${s.tm}</b>On Task</span></div>
      ${nn ? `<button class="b5need" data-act="tab" data-tab="${ny[0][2]}"><span class="lbl">Needs You</span><span class="s">${esc(nyTxt)}</span></button>` : ''}`;
  }
'''
m = m.replace("  function statusHtml(w) {", fn + "  function statusHtml(w) {", 1)
open(mega_out, 'w').write(m)
print('tiles ok')
# ---------------- Helper ----------------
h = open(hel_in).read()
fonts = f"@font-face{{font-family:'Space Grotesk';font-weight:300 700;font-display:swap;src:url(data:font/woff2;base64,{sg}) format('woff2')}}\n@font-face{{font-family:'Inter';font-weight:100 900;font-display:swap;src:url(data:font/woff2;base64,{it}) format('woff2')}}\n"
h = rep(h, "</style>\n</head>", css.replace('R.th-b', 'html.th-b') + open(D + 'b5helper.css').read() + "</style>\n<style>" + fonts + "</style>\n</head>")
h = rep(h, "const TABS = [['home', 'Tasks'],", "const TABS = [['home', 'Now'],")
h = rep(h, "if (!el.classList.contains('th-zg')) el.classList.add('th-night', 'th-zg');", "if (!el.classList.contains('th-b')) el.classList.add('th-night', 'th-zg', 'th-b'); // 5.0: look B")
h = rep(h, '<main id="main"></main>', '<main id="main"></main>\n<nav class="bnav" id="bnav"></nav>')
old = "  $('#tabs').innerHTML = pair ? tabList().map(([k, l]) => `<button data-tab=\"${k}\" class=\"${tab === k ? 'on' : ''}\">${l}${k === 'rank' && +snap?.gemReady ? `<span class=\"tcount\">${+snap.gemReady}</span>` : ''}</button>`).join('') : '';"
new = r'''  // 5.0 (look B): the bottom bar picks the group (Play, Collect, Pokémon, Setup); the chips under the name pick the tab
  { const G5 = [['Play', ['home', 'plan', 'sim']], ['Collect', ['care', 'berries', 'tplan']], ['Pokémon', ['dexg', 'rank']], ['Setup', ['set']]], TN = Object.fromEntries(TABS), cur = G5.find(([, ks]) => ks.includes(tab)) || G5[0];
    const ic = { Play: '<polygon points="7 4 20 12 7 20 7 4"/>', Collect: '<ellipse cx="12" cy="13" rx="7" ry="8"/>', 'Pokémon': '<circle cx="12" cy="12" r="8"/><line x1="4" y1="12" x2="20" y2="12"/><circle cx="12" cy="12" r="2.5"/>', Setup: '<circle cx="12" cy="12" r="3"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3"/>' };
    const hb = document.querySelector('header .t b'); if (hb) hb.textContent = tab === 'eprep' ? 'Elite Prep' : tab === 'team' ? 'Team' : pair ? cur[0] : 'Helper';
    $('#tabs').innerHTML = pair && cur[1].length > 1 && tab !== 'eprep' && tab !== 'team' ? cur[1].map((k) => `<button data-tab="${k === 'home' ? 'now' : k}" class="${tab === k ? 'on' : ''}">${TN[k]}${k === 'rank' && +snap?.gemReady ? `<span class="tcount">${+snap.gemReady}</span>` : ''}</button>`).join('') : '';
    $('#bnav').innerHTML = pair ? G5.map(([g, ks]) => `<button data-tab="${ks[0] === 'home' ? 'now' : ks[0]}" class="${ks.includes(tab) ? 'on' : ''}"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">${ic[g]}</svg>${g}${g === 'Pokémon' && +snap?.gemReady ? `<span class="tcount">${+snap.gemReady}</span>` : ''}</button>`).join('') : ''; }'''
h = rep(h, old, new)
h = rep(h, "(GROUPS[tab] ? `<div class=\"snav\">${GROUPS[tab].map(", "(GROUPS[tab] ? `<div class=\"snav\">${GROUPS[tab].filter(([k]) => !(tab === 'home' && k === 'now')).map(")
h = rep(h, "  $('#main').className = ['set', 'gems', 'blocs'].includes(vt) ? 'cols' : '';", "  $('#main').className = (['set', 'gems', 'blocs'].includes(vt) ? 'cols' : '') + (vt === 'now' ? ' v-now' : '');")
open(hel_out, 'w').write(h)
print('helper ok', len(h))
m = open(mega_out).read()
m = rep(m, "    if (f.dataset.html !== html) { f.innerHTML = html; f.dataset.html = html; }", "    f.classList.toggle('on-tasks', onTasks); // 5.0: Start Now and Add to Queue show on Tasks only\n    if (f.dataset.html !== html) { f.innerHTML = html; f.dataset.html = html; }")
open(mega_out, 'w').write(m)
# 9. labels only (Jimmy, Dec 20 11:23 PM: "I thought explainer paragraphs were gone completely"): explainer paragraphs and How It Works folds are removed, on the Mac and the phone alike
m = open(mega_out).read()
how = r'''  // 5.0 (Jimmy, Dec 20: "labels only, no explainer paragraphs"): a long plain paragraph (no buttons, not an alert) goes into a
  // closed How It Works fold. Runs on the Mac panel and on the copy sent to Helper, so both read the same.
  const How5 = (el) => { try { for (const n of [...el.querySelectorAll('.note, .card > div.dim, .card > p, .qnote, .dcbox div.dim, .dcauto > div.dim')]) { if (n.closest('details') || n.matches('.warn,.bad,.ok') || n.querySelector('button,input,select,a,[data-act],.warn,.bad,img')) continue; const t = (n.textContent || '').replace(/\s+/g, ' ').trim(); if (t.length < (n.classList.contains('dim') ? 110 : 90)) continue; n.remove(); } for (const d of [...el.querySelectorAll('details')]) { const sm = d.querySelector(':scope > summary'); if (sm && /^\s*How It Works\s*$/i.test(sm.textContent || '')) d.remove(); } } catch (__e) { __h('60-ui:how5', __e); } };
'''
m = m.replace("  function statusHtml(w) {", how + "  function statusHtml(w) {", 1)
m = rep(m, "Sub.apply(vt, html, prefs, esc)); } finally { swapping = false; } body.dataset.html = key;", "Sub.apply(vt, html, prefs, esc)); How5(body); } finally { swapping = false; } body.dataset.html = key;")
m = rep(m, "try { const t = document.createElement('template'); t.innerHTML = raw; Casing.apply(t.content);", "try { const t = document.createElement('template'); t.innerHTML = raw; Casing.apply(t.content); How5(t.content);")
open(mega_out, 'w').write(m)
print('how5 ok')
m = open(mega_out).read()
m = rep(m, "    f.classList.toggle('on-tasks', onTasks);", "    f.classList.toggle('on-tasks', onTasks); f.classList.toggle('on-plan', view() === 'plan');")
open(mega_out, 'w').write(m)
h = open(hel_out).read()
h = rep(h, '<header><img class="logo" src="icon-192.png" alt="" style="padding:0;object-fit:cover">', '<header><img class="logo" src="icon-192.png?v=5" alt="" style="padding:0;object-fit:cover">')
open(hel_out, 'w').write(h)
# 10. Day Care > Shiny Breeding Priorities: each family on 2 lines, each Pokémon once (Jimmy's 5.0 rule)
m = open(mega_out).read()
a = m.index("  const line = (r, i) => `<div style=\"display:flex;gap:8px;align-items:flex-start;margin-top:8px\">${sp(r.base)}")
b = m.index("  let h = `<div class=\"card\"><h3>Shiny Breeding Priorities</h3>", a)
newline = r'''  const line = (r, i) => { const shy = r.sh.map((m) => `${esc(D[m.id]?.name || '')} ✨ ${rk(m)}`), rest = (r.own || []).filter((m) => !m.shiny).length;
    return `<div class="dcr5">${sp(r.base)}<div style="flex:1;min-width:0"><div><b>${i != null ? (i + 1) + '. ' : ''}${esc(D[r.base].name)}</b>${r.inCare ? ' <span class="ok">· In Day Care</span>' : ''}${r.eggs ? ` <span class="ok">· ${r.eggs} Shiny Egg${r.eggs > 1 ? 's' : ''}</span>` : ''}<span class="dim"> · ${shy.length ? 'You: ' + shy.join(', ') : 'No Shiny'}${rest ? ` · +${rest} Normal` : ''}</span></div>
    <div class="dim" style="font-size:var(--t-xs)">${esc(r.megasOn[0].name)}: ${esc(r.megasOn[0].labels[0] || '')} · ${esc(D[r.base].name)}: ${esc(r.self.labels[0] || '')} · Eggs: ${esc(D[r.egg]?.name || '')}${fam[r.egg].length > 1 ? ` (shared with ${esc(fam[r.egg].filter((n) => n !== D[r.base].name).join(', '))})` : ''}</div></div></div>`; };
'''
m = m[:a] + newline + m[b:]
m = rep(m, "  let h = `<div class=\"card\"><h3>Shiny Breeding Priorities</h3>\n    <div class=\"dim\" style=\"font-size:var(--t-s)\">Families whose Mega and regular form are both on a Discord tier list: a second shiny lets you Mega one and keep one normal.</div>`;",
        "  let h = `<div class=\"card\"><h3>Shiny Breeding Priorities</h3>`;")
open(mega_out, 'w').write(m)
# 11. Queue rows (Jimmy, Dec 20 11:02 PM: "all this verbiage" + "if there is no prediction, get rid of it"):
# one short status line (the place or the reason it waits); berries, trainee lists and carrier notes stay on Now.
# The Prediction line shows only when there is a real prediction.
m = open(mega_out).read()
m = rep(m, "      ${detail ? `<p class=\"qd\">${esc(detail)}</p>` : ''}\n      <p class=\"qd\"><b>Prediction:</b> ${esc((() => { try { return Predict.line(g); } catch { return 'No prediction'; } })())}</p>",
        "      ${(() => { const s5 = detail.split(' · ').filter((x) => x && !/\\bBerry\\b|\\bLv \\d+ of 100\\b|\\bcarrier\\b|^\\+\\d+ more|runs alongside/i.test(x)).slice(0, 2).join(' · '); return s5 ? `<p class=\"qd\">${esc(s5.length > 90 ? s5.slice(0, 89) + '…' : s5)}</p>` : ''; })()}\n"
        "      ${(() => { let p5 = ''; try { p5 = Predict.line(g) || ''; } catch { p5 = ''; } return p5 && !/^No prediction/i.test(p5) ? `<p class=\"qd\"><b>Prediction</b> ${esc(p5)}</p>` : ''; })()}")
open(mega_out, 'w').write(m)
# 12. Now: raid plan rows = one line per Pokémon (name ✨ rank level, then what's left), Priorities fold their detail,
# Best Next Rewards list one row per Pokémon / gem
m = open(mega_out).read()
m = rep(m, "      return { name, kind: 'level', xp, hrs, fits, text: `Lv ${r.lv}",
        "      return { name, kind: 'level', xp, hrs, fits, lv: r.lv, rank: r.rank, canRank, ups, away: r.away, text: `Lv ${r.lv}")
old = m[m.index("    for (const m of I.mem) {\n      let eta = '';"):m.index("      h += `<div style=\"font-size:var(--t-s);margin-top:4px\"><b>${esc(m.name)}</b> · ${RKT(esc(m.text))}${eta}</div>`;\n    }") + len("      h += `<div style=\"font-size:var(--t-s);margin-top:4px\"><b>${esc(m.name)}</b> · ${RKT(esc(m.text))}${eta}</div>`;\n    }")]
new = r'''    for (const m of I.mem) {
      // 5.0: one line per Pokémon - name ✨ rank level, then what is left (Jimmy: labels only, each Pokémon once)
      let who = `<b>${esc(m.name)}</b>`, what = '';
      if (m.kind === 'level') { who += ` ${RK1(m.rank)} Lv ${m.lv}`; what = [m.canRank ? '<span class="ok">Rank Up Ready</span>' : '', m.xp != null ? `${xpTxt(m.xp)} XP` : '', m.ups > 0 ? `${m.ups} Rank Up${m.ups === 1 ? '' : 's'}` : '', m.hrs != null ? `~${hrsTxt(m.hrs)}` : 'Not Measured', m.away ? 'Away' : '', x.live || m.fits == null ? '' : m.fits ? '<span class="ok">Fits</span>' : '<span class="warn">Too Slow</span>'].filter(Boolean).join(' · '); }
      else if (m.kind === 'taste') { who += ` ${RK1(5)} Lv 100`; what = '<span class="warn">Taste Not Set</span>'; }
      else what = `<span class="warn">${/not shiny/.test(m.text) ? 'Not Shiny Yet' : 'Not Owned'}</span>`;
      h += `<div class="row"><span class="k">${who}</span><span class="v">${what}</span></div>`;
    }'''
m = m.replace(old, new, 1)
# the Ready-by line: labels only
m = rep(m, ": miss.length ? `<span class=\"warn\">Not yet</span> · missing: ${miss.map((m) => esc(m.name)).join(', ')}${late.length ? ` · too slow by training alone: ${late.map((m) => esc(m.name)).join(', ')} (Exp. Candies: Elite Prep › Candy Up)` : ''}`",
        ": miss.length ? `<span class=\"warn\">Not Yet</span> · Missing: ${miss.map((m) => esc(m.name)).join(', ')}${late.length ? ` · Too Slow: ${late.map((m) => esc(m.name)).join(', ')}` : ''}`")
# Priorities: the first words show, the detail folds
m = rep(m, "<h3>Priorities</h3>${r.map((x, i) => `<div style=\"margin:3px 0\"><b>${i + 1}.</b> ${RKT(esc(x.t))}</div>`).join('')}</div>",
        "<h3>Priorities</h3>${r.map((x, i) => { const t = String(x.t || ''), cut = t.search(/: | - | \\(/), head = cut > 0 && t.length > 70 ? t.slice(0, cut) : t, rest = head === t ? '' : t.slice(cut).replace(/^(: | - )/, ''); return rest ? `<details class=\"pri5\"><summary><b>${i + 1}.</b> ${RKT(esc(head))}</summary><div class=\"dim\">${RKT(esc(rest))}</div></details>` : `<div class=\"pri5\"><b>${i + 1}.</b> ${RKT(esc(t))}</div>`; }).join('')}</div>")
m = rep(m, "    if (R.ready.length) r += `<div class=\"lbl\" style=\"margin-top:8px\">Ready to rank up</div><div>${R.ready.slice(0, 4).map((c) => `<b>${esc(c.name)}</b>${MT(c.m)} <span class=\"dim\">→ ${RK(c.next)} (${esc(c.label)})</span>`).join(' · ')}${R.ready.length > 4 ? ` <span class=\"dim\">+ ${R.ready.length - 4} more in Rank Up</span>` : ''}</div>`;",
        "    if (R.ready.length) r += `<div class=\"lbl\" style=\"margin-top:8px\">Ready to Rank Up · ${R.ready.length}</div>${R.ready.slice(0, 4).map((c) => `<div class=\"row\"><span class=\"k\"><b>${esc(c.name)}</b>${MT(c.m)}</span><span class=\"v\">→ ${RK(c.next)} <span class=\"dim\">${esc(c.label)}</span></span></div>`).join('')}${R.ready.length > 4 ? `<div class=\"dim\" data-act=\"tab\" data-tab=\"rank\" style=\"cursor:pointer;font-size:var(--t-s)\">+ ${R.ready.length - 4} More in Rank Up</div>` : ''}`;")
m = rep(m, "    if (R.shop.length) r += `<div class=\"lbl\" style=\"margin-top:8px\">Gem shop today</div><div>${R.shop.map((x) => `${esc(x.label)} <span class=\"${x.ok ? 'ok' : 'dim'}\">${x.price ? x.price.toLocaleString() + ' shards' : ''}</span> <span class=\"dim\">for ${esc(x.mons.slice(0, 2).join(', '))}</span>`).join(' · ')}</div>`;",
        "    if (R.shop.length) r += `<div class=\"lbl\" style=\"margin-top:8px\">Gem Shop Today</div>${R.shop.map((x) => `<div class=\"row\"><span class=\"k\">${esc(x.label)} <span class=\"dim\">${esc(x.mons.slice(0, 2).join(', '))}</span></span><span class=\"v ${x.ok ? 'ok' : 'dim'}\">${x.price ? x.price.toLocaleString() + ' Shards' : ''}</span></div>`).join('')}`;")
open(mega_out, 'w').write(m)
print('now ok')
# 13. Rank Up > Mega Stones: one row per stone - stone ✨ · verdict · tiers (sheet · tier · score), plain buttons
m = open(mega_out).read()
a = m.index("    let cls, txt;\n    if (!x.c.length && (megaL.length || baseL.length)) {")
b = m.index("    return { html: `<div class=\"${cls}\" style=\"font-size:var(--t-s);margin:2px 0 3px\">${esc(txt)}</div>`, keep: baseL.length && spare ? best : null, baseLabel: short(baseL) };", a)
new = r'''    let cls, txt; // 5.0: a verdict word + the tier info, no sentences (Jimmy, Dec 20)
    const tiers = [mg && megaL[0] ? `${mg.name}: ${megaL[0]}` : '', baseL[0] ? `${nm(sp)}: ${baseL[0]}` : ''].filter(Boolean).join(' · ');
    const say = (c, v) => { cls = c; txt = v; };
    if (!x.c.length && (megaL.length || baseL.length)) return { html: `<span class="dim"> · ${x.sh ? 'No Shiny Yet' : 'No Copy Yet'} · ${esc(tiers)}</span>` };
    if (megaL.length && !baseL.length) say('ok', 'Mega Evolve');
    else if (!megaL.length && baseL.length) say('warn', spare ? `Use a Spare (${copies.length} Copies)` : 'Wait for a Spare');
    else if (megaL.length && baseL.length) say('ok', spare ? 'Mega Evolve a Spare' : 'Your Call');
    else say('dim', 'Not on a Tier List');
    txt = `<span class="${cls}">${esc(txt)}</span>${tiers ? `<span class="dim"> · ${esc(tiers)}</span>` : ''}`;
'''
m = m[:a] + new + m[b:]
m = rep(m, "    return { html: `<div class=\"${cls}\" style=\"font-size:var(--t-s);margin:2px 0 3px\">${esc(txt)}</div>`, keep: baseL.length && spare ? best : null, baseLabel: short(baseL) };",
        "    return { html: ` · ${txt}`, keep: baseL.length && spare ? best : null, baseLabel: short(baseL) };")
m = rep(m, "h += `<div style=\"font-size:var(--t-s);margin-top:6px\">${esc(title(x.k))}${x.sh ? ' ✨' : ''}: ${x.c.length ? '' : `<span class=\"dim\">${esc(x.blocked)}</span>`}${adv.html}`;",
        "h += `<div class=\"ms5\"><div><b>${esc(title(x.k))}${x.sh ? ' ✨' : ''}</b>${adv.html || (x.c.length ? '' : `<span class=\"dim\"> · ${esc(x.blocked)}</span>`)}</div>`;")
m = rep(m, "h += `<button class=\"btn sm${keep ? '' : ' gold'}\" data-act=\"mstone-evolve\"", "h += `<button class=\"btn sm\" data-act=\"mstone-evolve\"")
m = rep(m, "<button class=\"btn sm${shinyAll() ? ' gold' : ''}\" data-act=\"mstone-shinyall\" style=\"width:auto;margin:0\">Hunt every shiny stone: ${shinyAll() ? 'on' : 'off'}</button> <span class=\"dim\" style=\"font-size:var(--t-s)\">${shinyAll() ? 'Raids and wild drops keep going for the shiny stone of each one you picked, even without a shiny of that Pokémon yet.' : 'The shiny stone is hunted only when you own a shiny of that family.'}</span>",
        "<label class=\"chk\" style=\"margin:0\"><input type=\"checkbox\" data-act=\"mstone-shinyall\" ${shinyAll() ? 'checked' : ''}> Hunt Every Shiny Stone</label>")
m = rep(m, "h += `<div style=\"margin-top:6px;font-weight:700\">Stones ready to use</div>`;", "h += `<div class=\"lbl\" style=\"margin-top:10px\">Stones Ready to Use · ${ev.length}</div>`;")
open(mega_out, 'w').write(m)
print('stones ok')
# 14. Rank Up list + Tastes: short tags, one line per Pokémon where it fits; row buttons are not gold (one gold per card)
m = open(mega_out).read()
m = rep(m, "<span class=\"pill dim\" style=\"background:var(--well)\">may still go today (${UGt.left} send${UGt.left === 1 ? '' : 's'} left)</span>`; };",
        "<span class=\"pill dim\" style=\"background:var(--well)\">Underground: May Go</span>`; };")
m = rep(m, "<span class=\"pill ok\" style=\"background:var(--well)\">Underground done today</span>", "<span class=\"pill ok\" style=\"background:var(--well)\">Underground: Done</span>")
m = rep(m, "why: `${phys ? 'physical' : 'special'} attacker (base Attack ${st.atk} vs Sp. Atk ${st.spa})` };", "why: phys ? 'Physical' : 'Special' };")
m = rep(m, "`<b>step 1: Rainbows until it hates ${STAT[x.a.hate]}</b> <span class=\"dim\">(about 4 on average, random)</span>${x.need ? ` · then ${x.need} ${COLOR[x.a.like]}` : ''}`",
        "`<b>1. Rainbows → Hates ${STAT[x.a.hate]}</b>${x.need ? ` · 2. ${x.need} ${COLOR[x.a.like]}` : ''}`")
m = rep(m, ": x.need ? `<b>step 2: feed ${x.need} ${COLOR[x.a.like]}</b> to max ${STAT[x.a.like]} (+20%)`\n            : `<span class=\"ok\">done: hates ${STAT[x.a.hate]}, ${STAT[x.a.like]} maxed</span>`;",
        ": x.need ? `<b>2. Feed ${x.need} ${COLOR[x.a.like]}</b> → ${STAT[x.a.like]} +20%`\n            : `<span class=\"ok\">Done</span>`;")
m = rep(m, "+ `<div style=\"font-size:var(--t-s)\">Likes: ${x.likeNow} · Hates: ${x.hateNow}</div><div style=\"font-size:var(--t-s)\">${verdict}</div></div>`",
        "+ `<div style=\"font-size:var(--t-s)\"><span class=\"dim\">Likes ${x.likeNow} · Hates ${x.hateNow} ·</span> ${verdict}</div></div>`")
open(mega_out, 'w').write(m)
print('rank ok')
# 15. Rank Up ready rows: one block per Pokémon, buttons together on the right (below the name on a phone)
m = open(mega_out).read()
m = rep(m, "return `<div style=\"display:flex;gap:8px;align-items:center;margin-top:8px\">${sp(r.m.id, 40)}<div style=\"flex:1;min-width:0\"><b>${esc(r.name)}</b>${MT(r.m)} <span class=\"dim\">· Lv ${r.m.level}</span>${ugTag(r.m)}",
        "return `<div class=\"rr5\">${sp(r.m.id, 40)}<div class=\"rr5t\"><b>${esc(r.name)}</b>${MT(r.m)} <span class=\"dim\">Lv ${r.m.level}</span>${ugTag(r.m)}")
m = rep(m, "</div></div><button class=\"btn gold\" style=\"width:auto;margin:0;flex:none\" data-act=\"gem-rank\" data-name=\"${esc(r.name)}\"",
        "</div></div><div class=\"rr5b\"><button class=\"btn sm gold\" data-act=\"gem-rank\" data-name=\"${esc(r.name)}\"")
m = rep(m, "${TL_OPEN === 'ready|' + r.m.uid ? 'Close' : 'Choose Gems'}</button>` : ''}</div>${TL_OPEN === 'ready|' + r.m.uid ?",
        "${TL_OPEN === 'ready|' + r.m.uid ? 'Close' : 'Choose Gems'}</button>` : ''}</div></div>${TL_OPEN === 'ready|' + r.m.uid ?")
open(mega_out, 'w').write(m)
# 16. Candy Up: labels only
m = open(mega_out).read()
m = rep(m, "        h += `<div class=\"dim\" style=\"font-size:var(--t-s);line-height:1.5;margin-bottom:4px\">What to feed each Pokémon from your bag: Exp. Candies up to the switch level, then Rare Candies.</div>`;\n", "")
m = rep(m, " <span class=\"dim\">(game's XP per level)</span></div>`;", "</div>`;")
m = rep(m, "(done ? ' · exact, nothing lost' : '');", "(done ? ' · Exact' : '');")
m = rep(m, "const rareAt = r.rare ? ` <span class=\"dim\">(Exp. Candies to Lv ${r.to - r.rare}, then Rare to Lv ${r.to})</span>` : '';", "const rareAt = r.rare ? ` <span class=\"dim\">· Rare from Lv ${r.to - r.rare}</span>` : '';")
m = rep(m, "h += `<div style=\"margin-top:8px;font-weight:700\">In the training party</div>`;", "h += `<div class=\"lbl\" style=\"margin-top:8px\">Training Party</div>`;")
m = rep(m, "h += `<div style=\"margin-top:10px;font-weight:700\">Other ranked Pokémon</div>`;", "h += `<div class=\"lbl\" style=\"margin-top:10px\">Other Ranked Pokémon</div>`;")
open(mega_out, 'w').write(m)
# 17. Settings cards start folded (5.0 decision, Dec 20): seeded once per device into the remembered folds, so a card
# you open stays open afterwards
m = open(mega_out).read()
m = rep(m, "  function foldCards(body, vt) {\n    const shut = new Set(prefs.foldSet || []);",
        "  function foldCards(body, vt) {\n    if (vt === 'engine') { const seen = new Set(prefs.set5k || []), s0 = new Set(prefs.foldSet || []); let ch = 0; body.querySelectorAll('.card > h3').forEach((h) => { if (noFold(h)) return; const k = foldKey(vt, h); if (!seen.has(k)) { seen.add(k); s0.add(k); ch = 1; } }); if (ch) { prefs.set5k = [...seen]; prefs.foldSet = [...s0]; savePrefs(); } }\n    const shut = new Set(prefs.foldSet || []);")
open(mega_out, 'w').write(m)
h = open(hel_out).read()
h = rep(h, "function mvFolds() { for (const h of document.querySelectorAll('.mv .card > h3')) {",
        "function mvFolds() { { const seen = new Set(JSON.parse(localStorage.getItem('mr-set5k') || '[]')); let ch = 0; for (const h of document.querySelectorAll('.mv[data-mvtab=\"engine\"] .card > h3')) { if (noFold(h)) continue; const k = foldKey('engine', h); if (!seen.has(k)) { seen.add(k); MV_FOLD.add(k); ch = 1; } } if (ch) { localStorage.setItem('mr-mvfold', JSON.stringify([...MV_FOLD])); localStorage.setItem('mr-set5k', JSON.stringify([...seen])); } }\n  for (const h of document.querySelectorAll('.mv .card > h3')) {")
open(hel_out, 'w').write(h)
print('fold ok')

# 20. Now, redrawn from the Command Center concept (Jimmy, Dec 20 11:24 PM: "It looks the same but with new tab names"):
# tiles and one-line rows, Working On + Team and Queue + Raid side by side, no explainer text (src/now5.js)
m = open(mega_out).read()
anchor = "  Views.now = (w, esc, fmtIn) => nowView(w, esc, fmtIn) + (NoGame.on() ? '' : safe(() => card(esc), ''));\n}\n"
assert m.count(anchor) == 1
m = m.replace(anchor, anchor + open(D + 'now5.js').read(), 1)
open(mega_out, 'w').write(m)
# the new Now is one screen (no Overview / Day Care / Pokédex & Team split)
m = open(mega_out).read()
m = rep(m, "    now: [['main', 'Overview', null], ['care', 'Day Care', /day care/], ['more', 'Pokédex & Team', /^(pokédex|team|trades)$/]],\n", "")
open(mega_out, 'w').write(m)
# 21. Queue, redrawn from the concept (src/queue5.js)
m = open(mega_out).read()
anchor = "/* ---------------------------------------------------------------------------------------------\n * TierList (4.0.0-beta.58"
assert m.count(anchor) == 1
m = m.replace(anchor, open(D + 'queue5.js').read() + "\n" + anchor, 1)
open(mega_out, 'w').write(m)
# 22. Sim (Jimmy approved Queue, Dec 21 12:00 AM PT; Sim next): the 4 sections become header chips on the Mac, and each
# section gets the Command Center layout (src/sim5.js, src/elite5.js, src/sheets5.py, src/lmr5.py)
sys.path.insert(0, D)
from sheets5 import sheets5
from lmr5 import lmr5
m = open(mega_out).read()
m = rep(m, "<div class=\"subs\">${subs5.map(([k, l]) => `<button class=\"${view() === k ? 'on' : ''}\" data-act=\"grp\" data-k=\"${k}\">${l}</button>`).join('')}</div>",
        "<div class=\"subs\">${subs5.map(([k, l]) => `<button class=\"${view() === k ? 'on' : ''}\" data-act=\"grp\" data-k=\"${k}\">${l}</button>`).join('')}${prefs.tab === 'legends' ? [['legendary', 'Legendary'], ['elite', 'Elite'], ['lmraid', 'Legendary Mega Raid'], ['league', 'Story Gyms & League']].map(([k, l]) => `<button class=\"${(legUi.mode || 'legendary') === k ? 'on' : ''}\" data-act=\"sim-mode\" data-mode=\"${k}\">${l}</button>`).join('') : ''}</div>")
m = rep(m, "if (act === 'sim-mode') { legUi.mode = t.dataset.mode || 'legendary'; prefs.simMode = legUi.mode; savePrefs(); renderBody(true);",
        "if (act === 'sim-mode') { legUi.mode = t.dataset.mode || 'legendary'; prefs.simMode = legUi.mode; savePrefs(); render();")
anchor = "/* ---------------------------------------------------------------------------------------------\n * Need card (3.0 alpha"
m = rep(m, anchor, open(D + 'sim5.js').read() + "\n" + anchor)
m = rep(m, "\nViews.gems = (esc) => {", "\n" + open(D + 'elite5.js').read() + "\nViews.gems = (esc) => {")
m = sheets5(m, rep)
m = lmr5(m)
open(mega_out, 'w').write(m)
# a tab's own lead (the Sim section bar) above its sub-tab chips, on the Mac and the phone
m = open(mega_out).read()
m = rep(m, "    return (opt.pick ? '' : bar) + box.innerHTML + sec.innerHTML;", "    return box.innerHTML + (opt.pick ? '' : bar) + sec.innerHTML;")
open(mega_out, 'w').write(m)
m = open(mega_out).read()
m = rep(m, "/* ---------------------------------------------------------------------------------------------\n * EliteSim: teams for the elite fights.", open(D + 'league5.js').read() + "\n/* ---------------------------------------------------------------------------------------------\n * EliteSim: teams for the elite fights.")
open(mega_out, 'w').write(m)
# 23. Day Care (Jimmy approved Sim, Dec 21 12:25 AM PT; Day Care next): src/care5.js draws the tab, src/cycle5.py the Auto-Cycle tile
from cycle5 import cycle5
m = open(mega_out).read()
m = cycle5(m)
anchor = "{ const base = Views.daycare; Views.daycare = (w, esc) => { const h = base(w, esc); if (!w.ok) return h; let c = ''; try { c = DcCycle.card(esc); } catch (__e) { __h('dc:cycle', __e); } return h + c; }; }\n"
m = rep(m, anchor, anchor + open(D + 'care5.js').read() + "\n")
open(mega_out, 'w').write(m)
# 24. Berries (Jimmy approved Day Care, Dec 21 12:39 AM PT; Berries next): src/berries5.js
m = open(mega_out).read()
anchor = "\nViews.daycare = (w, esc) => {\n  if (!w.ok) return `<div class=\"note\">Waiting for the game engine.</div>`;"
m = rep(m, anchor, "\n" + open(D + 'berries5.js').read() + anchor)
open(mega_out, 'w').write(m)
# 25. Trades (Jimmy approved Berries, Dec 21 1:04 AM PT; Trades next): src/trades5.js
m = open(mega_out).read()
anchor = "\nViews.berries = (w, esc, prefs) => {\n"
m = rep(m, anchor, "\n" + open(D + 'trades5.js').read() + anchor)
open(mega_out, 'w').write(m)
# 26. Pokédex + PC (Jimmy approved Trades, Dec 21 1:09 AM PT; Pokédex next): src/mirror5.py, src/dex5.js
from mirror5 import mirror5, mirror5b
m = open(mega_out).read()
m = mirror5(m, rep)
m = mirror5b(m, rep)
from mirror5 import mirror5c
m = mirror5c(m, rep)
anchor = "{ const base = Views.dexDetail; Views.dexDetail = (id, esc) => { const h = base(id, esc), card = Mirror.shinyCard(id, esc), i = h.indexOf('<div class=\"card\"', h.indexOf('<div class=\"card\"') + 1); return i > 0 ? h.slice(0, i) + card + h.slice(i) : h + card; }; }\n"
m = rep(m, anchor, anchor + open(D + 'dex5.js').read() + "\n")
open(mega_out, 'w').write(m)
# 27. Rank Up + Pokéblocks (Jimmy approved Pokédex/PC, Dec 21 1:31 AM PT; Rank Up next): src/rank5.js lays every card out again
m = open(mega_out).read()
anchor = "{ const gv = Views.gems; Views.gems = (esc) => { let g = ''; try { g = Geodes.card(esc); }"
i = m.index(anchor); assert m.count(anchor) == 1
j = m.index("\n", i) + 1
m = m[:j] + open(D + 'rank5.js').read() + "\n" + open(D + 'settings5.js').read() + "\n" + m[j:]
open(mega_out, 'w').write(m)

# 28. Settings > This Phone (Helper only): rows + chips, explainers gone (src/phone5.py)
from phone5 import phone5
h = open(hel_out).read()
h = phone5(h, rep)
open(hel_out, 'w').write(h)

# 29. Elite Prep (src/ep5.py, src/ep5view.js)
from ep5 import ep5
m = open(mega_out).read()
m = ep5(m, rep, D)
open(mega_out, 'w').write(m)
