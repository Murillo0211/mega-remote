# Mega 5.0.6 (Jimmy, Dec 22 3:33 PM PT: "for gyrados, it says mine is ranked but that is the mega version. I need the sheets to
# show the accurate pokemon, and make sure when its mega, it's actually my mega, and when its not, it's my non mega" and "it
# showed regular shiny altaria rank 4, and when i clicked ranked up, it actually ranked my mega shiny altaria"):
#  1. Elite Team Sheets, Elite Prep (cards, odds, Rank-Up Round, trainees, moves, Queue team), Tier Lists, Check His Teams and the
#     raid tips match by the exact form. Before, a Mega was folded into the Pokemon it comes from, so the best of both was used.
#     A slot you only have in the other form says so, and is not counted, played, trained or spent on.
#  2. Every button that spends on one copy (Rank Up, Candy Up, Pokeblocks, Rainbows, on Mac and phone) carries the copy it was
#     drawn for (species id, shiny, rank, level). If that copy changed, it stops with nothing spent. A Mega keeps its uid when
#     the stone goes on or off, so the uid alone does not prove which form it is.
#  3. Every confirm names that copy: "Regular Altaria (shiny) (Rank IV, Lv 75)" / "Mega Altaria (shiny) (Rank IV, Lv 100)".
#  The Helper file does not change: gem.rank's unused "key" field carries the copy (with a split, key was never read).
#   python3 p506c.py <mega.user.js>
import sys
mega = sys.argv[1]
def rep(s, a, b, n=1):
    c = s.count(a)
    if c != n: raise SystemExit(f'p506c: expected {n} of {a[:90]!r}, found {c}')
    return s.replace(a, b)
m = open(mega).read()

# --- the shared helper
m = rep(m, "function awayTxt(uid) {\n", """// 5.0.6: which copy a card means. uid + form + shiny + rank (+ level for a Rank Up); a Mega Stone changes the form, never the uid
const CopyId = (() => {
  const E = Engine, D = () => E.get('Game.DEX') || {}, ROMN = ['0', 'I', 'II', 'III', 'IV', 'V'];
  let megas = null, bases = null, stop = null;
  const baseOf = (id) => { try { return +E.get('FORMS').baseOf(+id) || +id; } catch { return +id; } };
  const load = () => { if (megas) return; const L = E.get('FORMS')?.LIST; if (!L) return; megas = new Set(L.filter((f) => f.mega || /primal/.test(f.slug || '')).map((f) => +f.id)); bases = new Set([...megas].map(baseOf)); };
  const isMega = (id) => { load(); return !!megas?.has(+id); };
  const hasMega = (id) => { load(); return !!bases?.has(+id); };
  const fam = (id) => (isMega(id) ? baseOf(id) : +id); // only Megas and Primals share a family; other forms are their own Pokémon
  const exact = (id, L) => L.filter((m) => +m.id === +id);
  const twins = (id, L) => L.filter((m) => +m.id !== +id && fam(m.id) === fam(id)); // the same Pokémon with its Mega Stone on, or off
  const plain = (id) => { const n = D()[+id]?.name || D()[baseOf(id)]?.name || '#' + id; try { return Casing.names(n) || n; } catch { return n; } };
  const kind = (id) => (isMega(id) ? (/^primal/i.test(plain(id)) ? 'Primal' : 'Mega') : 'Regular');
  const who = (id) => `${!isMega(id) && hasMega(id) ? 'Regular ' : ''}${plain(id)}`;
  const name = (m) => `${who(m.id)}${m.shiny ? ' ✨' : ''}`;
  const full = (m) => `${name(m)} (${+m.rank ? 'Rank ' + (ROMN[+m.rank] || m.rank) : 'unranked'}, Lv ${+m.level || 0})`;
  const sig = (m) => `cp:${+m.id}.${m.shiny ? 1 : 0}.${+m.rank || 0}.${+m.level || 0}`;
  // '' = still the copy the card showed; else why it stops. lv: the level must match too (a Rank Up; for food it only climbs)
  const changed = (uid, s, lv) => {
    const p = /^cp:(\\d+)\\.([01])\\.(\\d+)\\.(\\d+)$/.exec(String(s || '')), m = everyMon().find((x) => x.uid === uid); let why = '';
    if (!m) why = 'That Pokémon is gone';
    else if (!p) why = 'That card was old';
    else { const was = { id: +p[1], shiny: p[2] === '1', rank: +p[3], level: +p[4] }; if (+m.id !== was.id || !!m.shiny !== was.shiny || (+m.rank || 0) !== was.rank || (lv ? (+m.level || 0) !== was.level : (+m.level || 0) < was.level)) why = `The card showed ${full(was)}, now it is ${full(m)}`; }
    if (!why) { if (stop && stop.uid === uid) stop = null; return ''; }
    why += ' · Nothing Spent'; stop = { uid, why, at: Date.now() }; Log.add('Stopped: ' + why); return why;
  };
  const stopped = (uid) => (stop && stop.uid === uid && Date.now() - stop.at < 120_000 ? stop.why : '');
  const last = (ms) => (stop && Date.now() - stop.at < ms ? stop.why : '');
  return { isMega, hasMega, exact, twins, kind, who, name, full, sig, changed, stopped, last };
})();
function awayTxt(uid) {
""")

# --- 1. Elite Team Sheets
m = rep(m, """  // beta.79: only Megas fold into their species - other forms are their own Pokémon (a Darmanitan is not a Zen Mode one)
  const megaIds = new Set(((F && F.LIST) || []).filter((f) => f.mega || /primal/.test(f.slug || '')).map((f) => +f.id));
  const sp0 = (x) => megaIds.has(+x) ? baseOf(x) : +x;
""", "")
m = rep(m, "Care, Underground, trades). A Mega counts the Pokémon it comes from (your Gyarados, Mega or not). Done = Rank V, and\n", "Care, Underground, trades). 5.0.6: the exact form only (Gyarados is never your Mega Gyarados, and the other way round). Done = Rank V, and\n")
m = rep(m, "  const copies = (id) => { const k = sp0(id); return mons.filter((m) => sp0(m.id) === k); };\n", """  const copies = (id) => CopyId.exact(id, mons);
  const twin = (id, shinyNeeded) => { const L = CopyId.twins(id, mons); return (shinyNeeded ? best(L.filter((m) => m.shiny)) : null) || best(L); };
""")
m = rep(m, """    const L = copies(id); if (!L.length) return '<span class="n5c mute">Not Owned</span>';
""", """    const L = copies(id);
    if (!L.length) { const t = twin(id, shinyNeeded); return t ? `<span class="n5c warn">Only Your ${CopyId.kind(t.id)} · ${t.shiny ? '✨ ' : ''}${rk(t)}</span>` : '<span class="n5c mute">Not Owned</span>'; }
""")
m = rep(m, "    if (!m) return `<div class=\"es5panel mute\">Not Owned${D[id]?.legendary || D[id]?.mythical ? '' : ' · Trades Tab'}</div>`;\n", """    if (!m) { const t = twin(id, shinyNeeded); if (t) return `<div class="es5panel"><div>Yours: <b>${esc(CopyId.name(t))}</b> ${rk(t)} <span class="lv">Lv ${t.level}</span></div><div class="mute">${CopyId.isMega(id) ? 'Needs Its Mega Stone' : 'Its Mega Stone Is On'}</div></div>`; return `<div class="es5panel mute">Not Owned${D[id]?.legendary || D[id]?.mythical ? '' : ' · Trades Tab'}</div>`; }
""")
m = rep(m, "    const r = +m.rank || 0, nmm = `${nm(m.id)}${m.shiny ? ' ✨' : ''}`;\n    const others = copies(id).filter((x) => x !== m)", "    const r = +m.rank || 0, nmm = CopyId.name(m);\n    const others = [...copies(id), ...CopyId.twins(id, mons)].filter((x) => x !== m)")
m = rep(m, "others.map((x) => `${esc(nm(x.id))}${x.shiny ? ' ✨' : ''} ${rk(x)}`).join(', ')", "others.map((x) => `${esc(CopyId.name(x))} ${rk(x)}`).join(', ')")

# --- Elite Prep
m = rep(m, "  // your copies, the same way the sheet counts them: a Mega counts the Pokémon it comes from; other forms are their own\n", "  // your copies, the same way the sheet counts them: the exact form (5.0.6). sp0 = the Pokémon a trade can give for a Mega slot\n")
m = rep(m, "k = sp0(x.id), L = all.filter((m) => sp0(m.id) === k), shinyNeeded = !x.normalLegend;", "k = sp0(x.id), L = CopyId.exact(x.id, all), shinyNeeded = !x.normalLegend;")
m = rep(m, "plain = shinyNeeded && !m ? best(L) : null;\n", "plain = shinyNeeded && !m ? best(L) : null;\n    const TW = m ? [] : CopyId.twins(x.id, all), twin = (shinyNeeded ? best(TW.filter((y) => y.shiny)) : null) || best(TW); // the other form of it: shown, never used\n")
m = rep(m, "const o = { id: +x.id, sp: k, shinyNeeded, legend, m, plain, step: 'get' };", "const o = { id: +x.id, sp: k, shinyNeeded, legend, m, plain, twin, stone: !!twin && CopyId.isMega(x.id) && (twin.shiny || !shinyNeeded), step: 'get' };")
m = rep(m, "if (r.step === 'get' && r.shinyNeeded && !r.legend && !seen.has(r.sp))", "if (r.step === 'get' && r.shinyNeeded && !r.legend && !(r.twin && r.twin.shiny) && !seen.has(r.sp))")
m = rep(m, "for (const x of R) for (const r of x.r || []) { const k = r.sp; if", "for (const x of R) for (const r of x.r || []) { const k = r.id; if")
m = rep(m, "const also = (where.get(y.sp) || [])", "const also = (where.get(y.id) || [])")
m = rep(m, "if (!m) chips.push(y.plain ? C(`Not Shiny Yet · Yours ${RK1(+y.plain.rank || 0)} Lv ${y.plain.level}`, 'mute') : C('Not Yours Yet', 'mute'));", "if (!m) { if (y.plain) chips.push(C(`Not Shiny Yet · Yours ${RK1(+y.plain.rank || 0)} Lv ${y.plain.level}`, 'mute')); if (y.twin) chips.push(C(`Only Your ${CopyId.kind(y.twin.id)} · ${y.twin.shiny ? '✨ ' : ''}${RK1(+y.twin.rank || 0)} Lv ${y.twin.level}`, 'warn')); if (!y.plain && !y.twin) chips.push(C('Not Yours Yet', 'mute')); }")
m = rep(m, "          if (y.legend) chips.push(C(`Not From Trades", "          if (y.stone) chips.push(C('Needs Its Mega Stone', 'mute'));\n          else if (y.legend && y.twin && (y.twin.shiny || !y.shinyNeeded)) chips.push(C('Its Mega Stone Is On', 'mute'));\n          else if (y.legend) chips.push(C(`Not From Trades")
m = rep(m, "        if (sat.has(y)) chips.push(C('Mega Stone · Sits Out", "        if (m && CopyId.stopped(m.uid)) chips.push(C(esc(CopyId.stopped(m.uid)), 'warn'));\n        if (sat.has(y)) chips.push(C('Mega Stone · Sits Out")
# the Queue task that was added before 5.0.6 with another form of a member
m = rep(m, "      let addShown = false;\n", """      let addShown = false;
      { const q = taskFor(b); if (q && q.fixed && q.fixedName === sheetTeamName(S, b.team)) { const want = new Set(r.map((y) => y.id)), odd = q.fixed.map((u) => all.find((z) => z.uid === u)).filter((z) => z && !want.has(+z.id)); if (odd.length) h += row('Queue Team Has', C(odd.map((z) => esc(CopyId.name(z))).join(', '), 'warn') + C('Not on This Sheet', 'mute')); } }
""")
m = rep(m, "if (gone.length) return { state: 'wait', why: `Elite Prep team not all home: ${gone.map((u) => fixedAway(g, u)).join(', ')}` }; }", "if (gone.length) return { state: 'wait', why: `Elite Prep team not all home: ${gone.map((u) => fixedAway(g, u)).join(', ')}` };\n        const odd = fx.map((u, i) => [E.read('Game.getMon', null, u), g.fixedIds?.[i]]).filter(([x, id]) => x && id != null && +x.id !== +id); if (odd.length) return { state: 'wait', why: `Elite Prep team changed: ${odd.map(([x, id]) => `${name(id)} is ${CopyId.name(x)} now`).join(', ')} - open Elite Prep and add it again` }; }")
m = rep(m, "text: r.plain ? `yours is not shiny yet", "text: r.twin && (r.twin.shiny || !r.shinyNeeded) ? `only your ${CopyId.name(r.twin)} · Rank ${ROM[+r.twin.rank || 0]} · Lv ${r.twin.level} · ${r.stone ? 'needs its Mega Stone' : 'its Mega Stone is on'}` : r.plain ? `yours is not shiny yet")

# --- Tier Lists, Check His Teams, raid tips
m = rep(m, "    const mine = mons.filter((m) => want.has(+m.id) || want.has(baseOf(m.id)));\n", "    // 5.0.6: the exact form only; the other form of it is shown, never ranked up from here\n    const hasId = byName.has(nn(r.name)), mine = id == null || (base != null && !hasId) ? [] : CopyId.exact(id, mons), tw = mine.length || id == null ? null : (hasId ? CopyId.twins(id, mons) : CopyId.exact(id, mons)).sort((a, b) => (b.shiny - a.shiny) || ((+b.rank || 0) - (+a.rank || 0)) || ((+b.level || 0) - (+a.level || 0)))[0] || null;\n")
m = rep(m, "    const want = new Set([id, base].filter((x) => x != null).map(Number));\n    // a Mega: any copy of the species it comes from; otherwise that exact species (a form by its own id)\n    // beta.66: a Pokémon Mega Evolved right now has its Mega's id - it still counts for its own species (your Mega Venusaur ✨ is a shiny Venusaur)\n", "")
m = rep(m, "  const baseOf = (id) => { try { return +E.get('FORMS').baseOf(+id) || +id; } catch { return +id; } };\n  const idOf = (name)", "  const idOf = (name)")
m = rep(m, ": '<span class=\"dim\">Not owned</span>'} · ${shinyTxt}</div>", ": tw ? `<span class=\"warn\">Only Your ${CopyId.kind(tw.id)}: ${RKT(esc(cp(tw)))}${tw.shiny ? ' ✨' : ''}</span>` : '<span class=\"dim\">Not owned</span>'}${tw ? '' : ` · ${shinyTxt}`}</div>")
m = rep(m, "// own a shiny one. A Mega counts the Pokémon it Mega Evolves from (Mega Sableye -> your Sableye); forms by their own name.\n", "// own a shiny one. Every form by its own name (5.0.6: Mega Sableye is only your Mega Sableye).\n")
m = rep(m, "const have = (x) => box.some((m) => (+m.id === +x.id || bOf(m.id) === bOf(x.id)) && (x.normalLegend", "const have = (x) => box.some((m) => +m.id === +x.id && (x.normalLegend")
m = rep(m, "ownsSp = (id) => mine.some((m) => baseOf(m.id) === baseOf(id));", "ownsSp = (id) => mine.some((m) => +m.id === +id);")

# Jimmy, Dec 22 3:51 PM PT (Mega Blastoise): "almost displaying the stats of the highest rank, even if that particular choice isn't
# actually that rank". True in Tier Lists: "Yours" was the best copy of all, Rank Up used the best shiny one (or the menu's pick).
m = rep(m, "${best ? `<span class=\"dim\">Yours: ${RKT(esc(cp(best)))}${best.shiny ? ' ✨' : ''}</span>`", "${copyOf ? `<span class=\"dim\">Yours: ${RKT(esc(cp(copyOf)))}${copyOf.shiny ? ' ✨' : ''}</span>`")
m = rep(m, "✨ Shiny: yes${sh.length > 1 ? ` (${sh.length})` : ''} · ${RKT(esc(cp(shBest)))}</span>`", "✨ Shiny: yes${sh.length > 1 ? ` (${sh.length})` : ''}</span>`")
# and in the Pokedex: the copy picked under Blastoise stayed picked on the Mega Blastoise page. Now each page keeps its own pick
m = rep(m, "DEX_PICK = new Map(); // family root ->", "DEX_PICK = new Map(); // the page's Pokémon ->")
m = rep(m, "m.uid === DEX_PICK.get(R0)", "m.uid === DEX_PICK.get(+id)")
m = rep(m, 'data-act="dex-copy" data-fam="${R0}"', 'data-act="dex-copy" data-fam="${+id}"')
m = rep(m, '"><b>${esc(nm0)}</b>${m.shiny ? \' ✨\' : \'\'}${rk > 0', '"><b>${esc(CopyId.name(m))}</b>${rk > 0')
# Elite Prep: the star is the copy's own once there is one
m = rep(m, "<b>${esc(nm(y.id))}</b>${y.shinyNeeded ? ' ✨' : ''}${m ?", "<b>${esc(nm(y.id))}</b>${(m ? m.shiny : y.shinyNeeded) ? ' ✨' : ''}${m ?")

# --- 2 + 3. the buttons: the copy they were drawn for, and its full name in the confirm
CP = 'data-cp="${esc(CopyId.sig(m))}"'; KEY = 'data-key="${esc(CopyId.sig(%s))}" '
def rank_btn(s, var, name_old, ask_old, ask_new, n=1):
    a = 'data-act="gem-rank" data-name="${esc(%s)}"' % name_old
    s = rep(s, a, 'data-act="gem-rank" ' + (KEY % var) + 'data-name="${esc(CopyId.name(%s))}"' % var, n)
    return rep(s, ask_old, ask_new, n) if ask_old else s
m = rank_btn(m, 'm', 'nm0', "`Rank up ${nm0} (Lv ${lv}) to Rank", "`Rank up ${CopyId.full(m)} to Rank")
m = rank_btn(m, 'r.m', 'r.name', "`Rank up ${r.name} (Lv ${r.m.level}) to Rank", "`Rank up ${CopyId.full(r.m)} to Rank", 2)
m = rank_btn(m, 'm', "D[m.id]?.name || ''", None, None, 2)
m = rep(m, "  const nm = `${D[m.id]?.name || ''}${m.shiny ? ' ✨' : ''}`;\n  let h = `<div>${esc(nm)} ${RK1", "  const nm = CopyId.name(m), st = CopyId.stopped(m.uid);\n  let h = `${st ? `<div class=\"warn\">${esc(st)}</div>` : ''}<div>${esc(nm)} ${RK1")
# taste
m = rep(m, "  const nmm = `${D[m.id]?.name || '#' + m.id}${m.shiny ? ' ✨' : ''}`;\n  const tr =", "  const nmm = CopyId.full(m), st5 = (+m.rank || 0) < 5 ? '' : CopyId.stopped(m.uid);\n  const tr =")
m = rep(m, "  let h = `<div style=\"margin-top:6px\">Taste: likes", "  let h = `${st5 ? `<div class=\"warn\" style=\"margin-top:6px\">${esc(st5)}</div>` : ''}<div style=\"margin-top:6px\">Taste: likes")
m = rep(m, 'data-act="taste-rainbow" data-uid="${esc(m.uid)}"', 'data-act="taste-rainbow" ' + CP + ' data-uid="${esc(m.uid)}"')
m = rep(m, 'data-act="taste-feed" data-uid="${esc(m.uid)}"', 'data-act="taste-feed" ' + CP + ' data-uid="${esc(m.uid)}"')
XCP = CP.replace('(m)', '(x.m)')
m = rep(m, 'data-act="taste-feed" data-uid="${esc(x.m.uid)}"', 'data-act="taste-feed" ' + XCP + ' data-uid="${esc(x.m.uid)}"')
m = rep(m, 'data-act="taste-rainbow" data-uid="${esc(x.m.uid)}"', 'data-act="taste-rainbow" ' + XCP + ' data-uid="${esc(x.m.uid)}"')
m = rep(m, "`Feed ${D[x.m.id]?.name || 'it'} ${x.need}", "`Feed ${CopyId.full(x.m)} ${x.need}")
m = rep(m, "`Feed ${D[x.m.id]?.name || 'it'} Rainbow", "`Feed ${CopyId.full(x.m)} Rainbow")
# candies
m = rep(m, 'data-act="candy-feed" data-uid="${esc(m.uid)}"', 'data-act="candy-feed" ' + CP + ' data-uid="${esc(m.uid)}"')
m = rep(m, 'data-act="candy-feed" data-uid="${esc(r.m.uid)}"', 'data-act="candy-feed" ' + CP.replace('(m)', '(r.m)') + ' data-uid="${esc(r.m.uid)}"')
m = rep(m, 'data-act="candy-feed" data-uid="${esc(x.m.uid)}"', 'data-act="candy-feed" ' + XCP + ' data-uid="${esc(x.m.uid)}"')
m = rep(m, "`Feed ${nm0} ${cu.give}? Lv", "`Feed ${CopyId.full(m)} ${cu.give}? Lv")
m = rep(m, "`Feed ${D[r.m.id]?.name || 'it'} ${give}? Lv", "`Feed ${CopyId.full(r.m)} ${give}? Lv")
m = rep(m, "`Feed ${nm} ${x.cu.give}? Lv", "`Feed ${CopyId.full(x.m)} ${x.cu.give}? Lv")
# Elite Prep
m = rep(m, 'data-act="ep-candy" data-uid="${esc(m.uid)}"', 'data-act="ep-candy" ' + CP + ' data-uid="${esc(m.uid)}"')
m = rep(m, 'data-act="ep-rank" data-uid="${esc(m.uid)}"', 'data-act="ep-rank" ' + CP + ' data-uid="${esc(m.uid)}"')
m = rep(m, "`Feed ${nm(m.id)} ${cu.give}? Lv", "`Feed ${CopyId.full(m)} ${cu.give}? Lv")
m = rep(m, "`Rank up ${nm(m.id)} (Lv 100) to Rank", "`Rank up ${CopyId.full(m)} to Rank")
m = rep(m, "Q.cs.map((x) => `${nm(x.m.id)}: ${x.cu.give}`).join('; ')", "Q.cs.map((x) => `${CopyId.full(x.m)}: ${x.cu.give}`).join('; ')")
m = rep(m, "Q.rs.map((x) => `${nm(x.m.id)} to Rank", "Q.rs.map((x) => `${CopyId.full(x.m)} to Rank")
m = rep(m, "<b>${esc(nm(x.m.id))}</b>${x.m.shiny ? ' ✨' : ''}${RK(+x.m.rank || 0)}", "<b>${esc(CopyId.name(x.m))}</b>${RK(+x.m.rank || 0)}", 2)
m = rep(m, "sigC: cs.map((x) => x.m.uid + ':' + x.cu.to).join(','), sigR: rs.map((x) => `${x.m.uid}:${+x.m.rank || 0}|${x.pk.split}`).join(',')", "sigC: cs.map((x) => `${x.m.uid}:${x.m.id}:${x.m.shiny ? 1 : 0}:${+x.m.rank || 0}:${x.cu.to}`).join(','), sigR: rs.map((x) => `${x.m.uid}:${x.m.id}:${x.m.shiny ? 1 : 0}:${+x.m.rank || 0}|${x.pk.split}`).join(',')")
m = rep(m, "candyOk(d.uid, d.sig, !!phone); redraw(); return 'ok'; }", "{ const c = CopyId.changed(d.uid, d.cp); if (c) { redraw(); return 'error: ' + c; } } candyOk(d.uid, d.sig, !!phone); redraw(); return 'ok'; }")
m = rep(m, "'Rank it up?')) return 'ok'; twoOk(", "'Rank it up?')) return 'ok'; { const c = CopyId.changed(d.uid, d.cp, true); if (c) { redraw(); return 'error: ' + c; } } twoOk(")
# the shared handlers (Mac clicks, and phone taps through mvAct)
m = rep(m, "Tastes.rainbow(t.dataset.uid, t.dataset.want", "if (CopyId.changed(t.dataset.uid, t.dataset.cp)) { renderBody(true); return; } Tastes.rainbow(t.dataset.uid, t.dataset.want")
m = rep(m, "Tastes.feed(t.dataset.uid, t.dataset.stat", "if (CopyId.changed(t.dataset.uid, t.dataset.cp)) { renderBody(true); return; } Tastes.feed(t.dataset.uid, t.dataset.stat")
m = rep(m, "      const r = CandyUp.feed(t.dataset.uid, t.dataset.sig);", "      if (CopyId.changed(t.dataset.uid, t.dataset.cp)) { renderBody(true); return; }\n      const r = CandyUp.feed(t.dataset.uid, t.dataset.sig);")
m = rep(m, "      const nm = Engine.get('Game.DEX')?.[m.id]?.name || 'it', txt = Object.entries(split)", "      if (CopyId.changed(m.uid, t.dataset.key, true)) { renderBody(true); return; }\n      const nm = CopyId.name(m), txt = Object.entries(split)")
m = rep(m, "window.confirm(`Rank up ${nm} (Lv ${m.level}) to Rank ${ROMAN[ro.next] || ro.next} with ${txt}?\\n\\nIt goes back to Lv 5 and has to level up again. This can't be undone.`)) return;\n", "window.confirm(`Rank up ${CopyId.full(m)} to Rank ${ROMAN[ro.next] || ro.next} with ${txt}?\\n\\nIt goes back to Lv 5 and has to level up again. This can't be undone.`)) return;\n      if (CopyId.changed(m.uid, t.dataset.key, true)) { renderBody(true); return; }\n")
m = rep(m, "    await new Promise((r) => setTimeout(r, 400));\n    return 'ok';\n  }\n  const dexUi", "    await new Promise((r) => setTimeout(r, 400));\n    if (/^(taste-|candy-feed)/.test(act || '') && CopyId.last(1500)) return 'error: ' + CopyId.last(1500);\n    return 'ok';\n  }\n  const dexUi")
m = rep(m, "return a?.data?.act === 'ep-moves' && typeof r0 === 'string' && r0 ? r0 : 'ok'; },", "return typeof r0 === 'string' && r0 && (a?.data?.act === 'ep-moves' || /^error: /.test(r0)) ? r0 : 'ok'; },")
m = rep(m, "      const r = U.rankUp(m.uid, pay); if (!r) throw new Error('the game said no');\n", "      { const c = CopyId.changed(m.uid, a.key, true); if (c) { try { push(true); } catch (__e) { __h('80-remote:copy', __e); } throw new Error(c); } }\n      const was = CopyId.name(m), r = U.rankUp(m.uid, pay); if (!r) throw new Error('the game said no');\n")
m = rep(m, "Log.add(`phone: ranked up ${D()[m.id]?.name} to rank", "Log.add(`phone: ranked up ${was} to rank")
m = rep(m, "return `${D()[m.id]?.name} is rank ${r.rank} now (back to Lv 5)`;", "return `${was} is rank ${r.rank} now (back to Lv 5)`;")
m = rep(m, "Elite Prep (your tap): ranked up ${nm(m.id)} to", "Elite Prep (your tap): ranked up ${CopyId.name(m)} to")
# the Log names the copy that was used: form, shiny and uid (Game Reader's ask: "ranked up Altaria" did not say which)
m = rep(m, "Log.add(`ranked up ${nm} to rank ${r.rank} with ${txt} (back to Lv 5)`)", "Log.add(`ranked up ${nm} to rank ${r.rank} with ${txt} (back to Lv 5) · copy ${m.uid}`)")
m = rep(m, "Log.add(`phone: ranked up ${was} to rank ${r.rank} with ${txt} (back to Lv 5)`)", "Log.add(`phone: ranked up ${was} to rank ${r.rank} with ${txt} (back to Lv 5) · copy ${m.uid}`)")
m = rep(m, ".join(' + ')} (back to Lv 5)`);\n    safe(() => freshRanked(m.uid)); return '';", ".join(' + ')} (back to Lv 5) · copy ${m.uid}`);\n    safe(() => freshRanked(m.uid)); return '';")
m = rep(m, "const G = E.get('Game'), name = Casing.names(E.get('Game.DEX')?.[r.m.id]?.name || '#' + r.m.id), from", "const G = E.get('Game'), name = CopyId.name(r.m), from")
m = rep(m, "that's your call in the game` : ''}`);", "that's your call in the game` : ''} · copy ${uid}`);")
m = rep(m, "const line = `fed ${D[m.id]?.name || 'it'} ${used} Rainbow", "const line = `fed ${CopyId.name(m)} ${used} Rainbow")
m = rep(m, "    const nm = E.get('Game.DEX')?.[m.id]?.name || 'it';\n    const line = `fed ${nm} ${done}", "    const nm = CopyId.name(m);\n    const line = `fed ${nm} ${done}")
m = rep(m, "Log.add(`Tastes (your tap): ${line}`)", "Log.add(`Tastes (your tap): ${line} · copy ${uid}`)", 2)
# rev 3 (Helper Reviewer): a spend that stops because candies, gems, levels or copies changed says so on the phone, not "ok"
m = rep(m, "function twoOk(key, sig, phone, label, run) { cand = null; run(); }", "function twoOk(key, sig, phone, label, run) { cand = null; return run(); }\n  const stopLog = (t) => { Log.add(t); return 'error: ' + t; };")
m = rep(m, "    twoOk(uid, sig, phone, 'Candy Up', () =>", "    return twoOk(uid, sig, phone, 'Candy Up', () =>")
m = rep(m, "why: 'Candy Up is not ready' }); if (!r.ok) Log.add('Candy Up: ' + r.why); });", "why: 'Candy Up is not ready' }); if (!r.ok) return stopLog('Candy Up: ' + r.why); });")
m = rep(m, "return Log.add('Candy Up All: who can", "return stopLog('Candy Up All: who can")
m = rep(m, "{ Log.add(`Candy Up All: stopped at ${nm(x.m.id)} - ${r.why}`); return; }", "return stopLog(`Candy Up All: stopped at ${CopyId.name(x.m)} - ${r.why}`);")
m = rep(m, "return Log.add('Rank Up All: levels", "return stopLog('Rank Up All: levels")
m = rep(m, "{ Log.add('Rank Up All: stopped - ' + e); return; }", "return stopLog('Rank Up All: stopped - ' + e);")
m = rep(m, "candyOk(d.uid, d.sig, !!phone); redraw(); return 'ok'; }", "{ const r = candyOk(d.uid, d.sig, !!phone); redraw(); return r || 'ok'; } }")
m = rep(m, "twoOk('rank:' + d.uid, d.sig, !!phone, 'Rank Up', () => { const e = rankNow(d.uid, d.sig); if (e) Log.add('Rank Up: ' + e); }); redraw(); return 'ok'; }", "{ const r = twoOk('rank:' + d.uid, d.sig, !!phone, 'Rank Up', () => { const e = rankNow(d.uid, d.sig); if (e) return stopLog('Rank Up: ' + e); }); redraw(); return r || 'ok'; } }")
m = rep(m, "twoOk('candy-all', d.sig, !!phone, 'Candy Up All', () => candyAll(d.sig)); redraw(); return 'ok'; }", "{ const r = twoOk('candy-all', d.sig, !!phone, 'Candy Up All', () => candyAll(d.sig)); redraw(); return r || 'ok'; } }")
m = rep(m, "twoOk('rank-all', d.sig, !!phone, 'Rank Up All', () => rankAll(d.sig)); redraw(); return 'ok'; }", "{ const r = twoOk('rank-all', d.sig, !!phone, 'Rank Up All', () => rankAll(d.sig)); redraw(); return r || 'ok'; } }")
m = rep(m, "  const last = (ms) => (stop && ", "  const fail = (uid, why) => { stop = { uid, why, at: Date.now() }; }; // a stop from the spend itself\n  const last = (ms) => (stop && ")
m = rep(m, "sig, changed, stopped, last };", "sig, changed, stopped, fail, last };")
m = rep(m, "if (!r.ok) Log.add('Candy Up: ' + r.why);\n      renderBody(true)", "if (!r.ok) { Log.add('Candy Up: ' + r.why); CopyId.fail(t.dataset.uid, r.why); }\n      renderBody(true)")
open(mega, 'w').write(m); print('copies ok')
