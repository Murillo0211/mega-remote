# Mega 5.0.6 (Jimmy, Dec 22 3:29 PM PT: "on this screen [Elite Prep team cards], i want the ability to add them to the trainee
# override list. also, on the Now screen, when it announced the new legendary mega raid, when i click Pick Team, I want it to
# already open up with the announced pokemon's sheet"):
#  1. Elite Prep: "Add to Trainee Override" on every owned member that still levels or waits for a Rank Up. A free slot is used
#     right away (locked, like a typed pick); with all 5 taken, or another copy of its species in the list, the card opens
#     "Which One to Replace?". A member in the list shows its slot and a Remove button (tpin-clear: a locked one asks first).
#  2. Pick Team (Now) and Open Elite Team Sheets (raid card without a plan) = act rg-sheet: sets the sheet picker to the raid's
#     boss, Sim > Elite > Elite Legendaries. Cause: they only opened the Sim tab, so the last sheet (mega-es-pick) showed.
#     Helper follows to its own Sim tab (Mega and phone keep their own Sim section; the sheet picked is shared, as before).
#   python3 p506.py <mega.user.js> <helper index.html>
import sys
mega, hel = sys.argv[1:3]
def rep(s, a, b, n=1):
    c = s.count(a)
    if c != n: raise SystemExit(f'p506: expected {n} of {a[:80]!r}, found {c}')
    return s.replace(a, b)
m = open(mega).read()
# --- 1. Trainee Override from Elite Prep
m = rep(m, "  return { slots, locks, lock, active, set, front, choices, find, card, miss, typed, N };\n", """  // 5.0.6: put one Pokemon in the list. at = the slot to replace; without it the first free slot. 'pick' = say which one goes first
  const spc = (u) => { const m = u != null && mon(u); if (!m) return null; try { return Sim.species(m); } catch { return m.id; } };
  const twin = (u) => { const s = spc(u); return s == null ? -1 : slots().findIndex((x) => x != null && x !== u && spc(x) === s); };
  function put(u, at) {
    const sl = slots(), m = mon(u); if (!m) return 'That Pokémon is gone'; if (sl.includes(u)) return 'ok';
    if (m.level >= cap(m) && (m.rank || 0) >= TOP_RANK) return 'Already Rank V Lv 100';
    const tw = twin(u); if (at == null && (tw >= 0 || !sl.includes(null))) return 'pick';
    const i = at == null ? sl.indexOf(null) : +at; if (!(i >= 0 && i < N)) return 'pick';
    if (at != null && tw >= 0 && tw !== i) return 'pick'; // only one copy of a species trains at a time
    const o = sl[i] != null ? mon(sl[i]) : null; delete miss[i]; delete typed[i]; set(i, u);
    Log.add(`Trainee Override: ${nm(m)} added in slot ${i + 1}${o ? ` (replaces ${nm(o)})` : ''} · locked until Rank V Lv 100`); try { Plan.poke?.(); } catch (__e) { __h('pins:put', __e); }
    return 'ok';
  }
  return { slots, locks, lock, active, set, front, choices, find, card, miss, typed, N, put, twin, mon };
""")
m = rep(m, "if (ovr.includes(m.uid)) chips.push(C('Your Pick', 'acc')); ", "")
m = rep(m, "        if (sat.has(y)) chips.push(C('Mega Stone · Sits Out (One Mega a Team)', 'warn'));\n", """        // 5.0.6: Trainee Override from the card
        let pinBtn = '', pinBox = '';
        if (m && (y.step === 'level' || y.step === 'rank')) {
          const sl = safe(() => TraineePins.slots(), []) || [], at = sl.indexOf(m.uid), pk = `pin|${rk}`;
          if (at >= 0) {
            const lk = !!(safe(() => TraineePins.locks(), []) || [])[at];
            chips.push(C(`Trainee Override · Slot ${at + 1}`, 'acc'));
            pinBtn = `${sm(` data-act="tpin-clear" data-i="${at}"${lk ? ` data-locked="1" data-ask="${esc(`Remove ${nm(m.id)} from Trainee Override? It is locked.`)}" data-yes="${esc(`Remove ${nm(m.id)}`)}"` : ''} data-say="Remove ${esc(nm(m.id))}" data-done="${esc(nm(m.id))} removed"`)}Remove From Override</button>`;
          } else {
            const tw = safe(() => TraineePins.twin(m.uid), -1), ask = tw >= 0 || !sl.includes(null);
            pinBtn = ask ? `${sm(` data-act="ep-open" data-k="${esc(pk)}"`)}${open[pk] ? 'Close' : 'Add to Trainee Override'}</button>`
              : `${sm(` data-act="ep-pin" data-uid="${esc(m.uid)}" data-say="Add ${esc(nm(m.id))}" data-done="${esc(nm(m.id))} is in Trainee Override"`)}Add to Trainee Override</button>`;
            if (ask && open[pk]) pinBox = `<div class="e5pin"><div class="n5l">${tw >= 0 ? 'Same Species Already in the List' : 'All 5 Slots Taken · Which One to Replace?'}</div>${sl.map((u, i) => { if (u == null || (tw >= 0 && i !== tw)) return ''; const o = safe(() => TraineePins.mon(u), null); return `<div class="n5r"><span class="c5n">${i + 1}</span><span class="k"><b>${esc(o ? nm(o.id) : '?')}</b>${o?.shiny ? ' ✨' : ''}${o ? `${RK(+o.rank || 0)} Lv ${o.level}` : ''}</span><span class="v">${sm(` data-act="ep-pin" data-uid="${esc(m.uid)}" data-i="${i}" data-k="${esc(pk)}" data-old="${esc(u)}" data-say="Replace ${esc(o ? nm(o.id) : 'slot ' + (i + 1))}" data-done="${esc(nm(m.id))} is in Trainee Override"`)}Replace</button></span></div>`; }).join('')}</div>`;
          }
        }
        if (sat.has(y)) chips.push(C('Mega Stone · Sits Out (One Mega a Team)', 'warn'));
""")
m = rep(m, """</div></div>${btn ? `<div class="r5a">${btn}</div>` : ''}</div>`;
        if (isOpen && m && y.step === 'rank')""", """</div></div>${btn || pinBtn ? `<div class="r5a">${btn}${pinBtn}</div>` : ''}${pinBox}</div>`;
        if (isOpen && m && y.step === 'rank')""")
m = rep(m, "    if (a === 'ep-open') { open[d.k]", """    if (a === 'ep-pin') { // 5.0.6: add to Trainee Override; a slot only if it still holds the Pokemon shown on the button
      const i = d.i == null || d.i === '' ? null : +d.i; if (i != null && String(TraineePins.slots()[i] ?? '') !== String(d.old ?? '')) { redraw(); return 'ok'; }
      const r = TraineePins.put(d.uid, i); if (r === 'ok' && d.k) delete open[d.k]; if (r !== 'ok' && r !== 'pick') Log.add('Trainee Override: not added · ' + r); redraw(); return 'ok'; }
    if (a === 'ep-open') { open[d.k]""")
m = rep(m, ".e5grid .r5n .rkn{margin-left:2px}", ".e5pin{flex:1 1 100%;margin-top:4px;padding-top:4px;border-top:1px solid #262c3a} .e5pin .btn{width:auto!important;margin:0!important}\n.e5grid .r5n .rkn{margin-left:2px}")
# --- 2. Pick Team opens the announced boss's sheet
m = rep(m, """'<button class="btn sm" data-act="tab" data-tab="legends">Pick Team</button>'""", """`<button class="btn sm" data-act="rg-sheet" data-boss="${+x.boss}" data-say="${boss} sheet">Pick Team</button>`""")
m = rep(m, """that team becomes your plan here, in Elite Prep and in Sim › Legendary Mega Raid.</div><button class="btn" data-act="tab" data-tab="legends\"""", """that team becomes your plan here, in Elite Prep and in Sim › Legendary Mega Raid.</div><button class="btn" data-act="rg-sheet" data-boss="${+x.boss}\"""")
m = rep(m, "    if (act === 'tab') { goTab(t.dataset.tab); savePrefs(); render(); }\n", """    if (act === 'rg-sheet') { // 5.0.6: this raid boss's Elite Team Sheet (without a sheet: Sim > Legendary Mega Raid, never another Pokemon's sheet)
      const k = String(+t.dataset.boss), has = eliteSheetKeys().includes(k);
      if (has) { ES_OPEN = ''; try { localStorage.setItem('mega-es-pick', k); } catch (__e) { __h('60-ui:rgs', __e); } prefs.sub = { ...(prefs.sub || {}), legends: 'el' }; }
      legUi.mode = prefs.simMode = has ? 'elite' : 'lmraid'; goTab('legends'); savePrefs(); render(); if (!phoneSwap) root?.querySelector('.body')?.scrollTo?.(0, 0); return; }
    if (act === 'tab') { goTab(t.dataset.tab); savePrefs(); render(); }
""")
m = rep(m, "function eliteSheetsCard(esc) {\n  const E = Engine, ALL = Object.assign(", "const eliteSheetAll = () => Object.assign({}, (() => { try { return SheetMaker.pre(); } catch { return {}; } })(), ELITE_SHEETS, (() => { try { return SheetMaker.made(); } catch { return {}; } })()), eliteSheetKeys = () => Object.keys(eliteSheetAll());\nfunction eliteSheetsCard(esc) {\n  const E = Engine, ALL = Object.assign(")
open(mega, 'w').write(m)
h = open(hel).read()
h = rep(h, "  if (data.act === 'task-open') setTimeout(", "  if (data.act === 'rg-sheet') setTimeout(() => { delete MV.html.legends; MV.at.legends = 0; goTab('legends'); window.scrollTo(0, 0); render(); }, 0); // Mega 5.0.6: Pick Team - Mega picks the boss's sheet, the phone goes to Sim\n  if (data.act === 'task-open') setTimeout(")
open(hel, 'w').write(h)
