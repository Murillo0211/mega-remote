# 29. Elite Prep (Jimmy approved Settings, Dec 21 2:13 AM PT; Elite Prep next): new view (src/ep5view.js) and the Mac
# window docks over the right-hand panel in the 5.0 look, with a header like every other screen
def ep5(m, rep, D):
    a = "  // ---- the screen ----\n  function view(esc) {\n    if (!safe(() => E.ready(), false)) return '<div class=\"note\">Waiting for the game engine.</div>';\n    const all = mons(), aw = away(), line"
    i = m.index(a); assert m.count(a) == 1
    j = m.index("  // a tap, from the window, the main panel or Kinesis", i)
    m = m[:i] + open(D + 'ep5view.js').read() + m[j:]
    m = rep(m, "      .ep-win{position:fixed;right:12px;bottom:12px;z-index:2147483000;width:min(560px,calc(100vw - 24px));max-height:calc(100vh - 80px);overflow:auto;background:var(--bg);color:var(--ink);border:1px solid var(--line-2);border-radius:12px;padding:10px;box-shadow:0 6px 24px #000a;font:400 var(--t-m)/1.35 system-ui,sans-serif}\n      .ep-win[hidden]{display:none}.ep-top{display:flex;justify-content:flex-end;margin:0 0 6px}.ep-win .btn.sm.ep-in{width:auto;flex:none;margin:0}</style>\n      <div class=\"wrap th-night th-zg\"><div class=\"ep-win\" hidden><div class=\"ep-top\"><button class=\"btn sm ep-in\" data-act=\"ep-close\">Close</button></div><div class=\"ep-body\"></div></div></div>`;",
        "      .ep-win{position:fixed;right:0;top:0;bottom:0;z-index:2147483000;width:min(var(--ep-w,760px),100vw);overflow:auto;background:#0f1218;color:#eef1f6;border-left:1px solid #262c3a;padding:0 20px 20px;box-shadow:-8px 0 30px #0008;font:400 13px/1.4 Inter,system-ui,sans-serif;box-sizing:border-box}\n"
        "      .ep-win[hidden]{display:none}.ep-top{position:sticky;top:0;z-index:2;display:flex;align-items:center;gap:10px;padding:18px 0 12px;margin:0 0 4px;background:#0f1218;border-bottom:1px solid #1d2230}\n"
        "      .ep-top h1{margin:0;font:600 22px/1.1 'Space Grotesk',Inter,sans-serif;color:#eef1f6}.ep-top .e5sub{display:flex;gap:6px;flex-wrap:wrap;flex:1}.ep-win .btn.sm.ep-in{width:auto;flex:none;margin:0}</style>\n"
        "      <div class=\"wrap th-b\"><div class=\"ep-win\" hidden><div class=\"ep-top\"><h1>Elite Prep</h1><div class=\"e5sub\"></div><button class=\"btn sm ep-in\" data-act=\"ep-close\">Close</button></div><div class=\"ep-body\"></div></div></div>`;")
    m = rep(m, "      const body = rootEl.querySelector('.ep-body'), y = win.scrollTop;\n",
        "      const body = rootEl.querySelector('.ep-body'), y = win.scrollTop;\n"
        "      try { const pw = parseFloat(getComputedStyle(document.body).paddingRight) || 0; if (pw > 300) win.style.setProperty('--ep-w', pw + 'px'); const n = list.length, rd = list.reduce((s, b) => { const r = safe(() => rows(b), null) || []; return s + (r.length && r.every((y) => y.step === 'ready') ? 1 : 0); }, 0); rootEl.querySelector('.e5sub').innerHTML = `<span class=\"n5c acc\">${n} Team${n === 1 ? '' : 's'}</span>${rd ? `<span class=\"n5c ok\">${rd} Ready</span>` : ''}`; } catch (__e) { __h('eprep:head', __e); }\n")
    return m
