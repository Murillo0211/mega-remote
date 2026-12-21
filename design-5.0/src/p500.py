# Mega 5.0 look (Designer, look cards): applies look B to the built Mega file and to Helper's index.html.
import sys, re
D = '/home/claude/d5/src/'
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
    try { const n = GemFocus.readyCount(); if (n) out.push(['Rank Up', n, 'rank']); } catch (__e) { __h('60-ui:n5a', __e); }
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
# 9. labels only (Jimmy, Dec 20): explainer paragraphs go into a closed How It Works fold, on the Mac and the phone alike
m = open(mega_out).read()
how = r'''  // 5.0 (Jimmy, Dec 20: "labels only, no explainer paragraphs"): a long plain paragraph (no buttons, not an alert) goes into a
  // closed How It Works fold. Runs on the Mac panel and on the copy sent to Helper, so both read the same.
  const How5 = (el) => { try { for (const n of [...el.querySelectorAll('.note, .card > div.dim, .card > p, .qnote')]) { if (n.closest('details') || n.matches('.warn,.bad,.ok') || n.querySelector('button,input,select,a,[data-act],.warn,.bad,img')) continue; const t = (n.textContent || '').replace(/\s+/g, ' ').trim(); if (t.length < (n.classList.contains('dim') ? 150 : 90)) continue; const d = document.createElement('details'); d.className = 'how5'; d.innerHTML = '<summary>How It Works</summary>'; n.replaceWith(d); d.appendChild(n); } } catch (__e) { __h('60-ui:how5', __e); } };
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
