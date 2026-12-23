# Mega 5.0.8: Axsiom's v1.0.2 guides for Primal Groudon and Groudon (posted Dec 22 2026, 4:05 PM PT; src/guides-1222.json).
#  1. The two sheets show his new teams. The teams they showed before become "Old Draft" teams with their own keys (old-main,
#     old-A, old-B): a team already in Elite Prep keeps exactly its Pokemon, and nothing in Elite Prep, the Queue or Trainee
#     Override changes by itself. Primal Groudon's three dropped "Optimized" teams stay on the sheet, marked Old Draft.
#  2. Build This Team on a new team takes the place of one Old Draft team of the same boss in Elite Prep (one tap; Jimmy goes
#     with the new Team A), so Candy Up All covers the new team only.
#  3. Taste steps follow the sheet: before, every member was asked for its attack stat, also where the sheet says Neutral.
#  4. "Only Your Mega" on the raid card (was "Not Owned"); "Regular Copy Needed" (was "Its Mega Stone Is On").
#  5. Helper: after another copy is picked, its buttons are off until Mega's answer shows that copy.
#  6. Now: during a Shiny Raid the Team tile shows the raid's own team (his 2 and the game's helpers, with their trainer).
#   python3 p508.py <mega.user.js> <helper index.html>
import sys, json, os
mega, hel = sys.argv[1:3]
def rep(s, a, b, n=1):
    c = s.count(a)
    if c != n: raise SystemExit(f'p508: expected {n} of {a[:80]!r}, found {c}')
    return s.replace(a, b)
m = open(mega).read()

# --- the guides
new = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'guides-1222.json')))
head = 'var AX_GUIDES = '; i = m.index(head) + len(head); G, end = json.JSONDecoder().raw_decode(m[i:])
old = {}
for leg, g in new.items():
    was = G[leg]; last = lambda t: (t.get('rates') or [0])[-1]
    # what the sheet showed: his best team per kind
    old[leg] = {**was, 'teams': [max((t for t in was['teams'] if t['k'] == k), key=last) for k in ('main', 'A', 'B')], 'keep': any(t['name'].startswith('Optimized') for t in was['teams'])}
    G[leg] = {k: v for k, v in g.items() if k not in ('conditions', 'alternatives')}
dump = lambda o: json.dumps(o, ensure_ascii=False, separators=(',', ':'))
m = m[:i] + dump(G) + m[i + end:]
m = rep(m, head, '// 5.0.8: the teams of Axsiom\'s drafts that his v1.0.2 guides replaced (Dec 22)\nvar AX_OLD = ' + dump(old) + ';\n' + head)

# --- team keys: old-main, old-A, old-B
m = rep(m, """  const m = /^(main|A|B)(?:\\+r(\\d+))?$/.exec(String(key || '')); if (!m || !S?.teams?.[m[1]]?.team?.length) return null;
  const T = S.teams[m[1]]; if (m[2] == null) return T;
  const r = S.repl?.[m[1]]?.[+m[2]]; if (!r) return null;
  return { ...T, team: T.team.map((x) => (+x.id === +r.from ? (r.m || { ...x, id: +r.to }) : x)), st: r.st || {}, swap: r };""",
"""  if (/^old-/.test(String(key || ''))) return S?.old ? sheetTeam(S.old, String(key).slice(4)) : null; // 5.0.8: a team of a replaced draft
  const m = /^(main|A|B)(?:\\+r(\\d+))?$/.exec(String(key || '')); if (!m || !S?.teams?.[m[1]]?.team?.length) return null;
  const T = S.teams[m[1]]; if (m[2] == null) return T;
  const r = S.repl?.[m[1]]?.[+m[2]]; if (!r) return null;
  return { ...T, team: T.team.map((x) => (+x.id === +r.from ? (r.m || { ...x, id: +r.to, taste: null }) : x)), st: r.st || {}, swap: r };""")
m = rep(m, "function sheetTeamName(S, key) {\n", "function sheetTeamName(S, key) {\n  if (/^old-/.test(String(key || ''))) return `Old Draft ${sheetTeamName(S?.old, String(key).slice(4))}`;\n")

# --- the sheets: his teams from a guide (shared by the new guides and the replaced drafts)
m = rep(m, """    const id = axIds(), v = {};
    for (const [legend, g] of Object.entries(AX_GUIDES)) {
      const foe = zoneFor(legend); if (!foe) continue;
""", """    const id = axIds(), v = {}, build = (legend, g) => {
      const foe = zoneFor(legend); if (!foe) return null;
""")
m = rep(m, """      if (out.teams.main.team.length || out.teams.A.team.length || out.teams.B.team.length) v[foe] = out;
    }
    preC = { n: Object.keys(D).length, v }; return v;
  }
""", """      return out.teams.main.team.length || out.teams.A.team.length || out.teams.B.team.length ? out : null;
    };
    for (const [legend, g] of Object.entries(AX_GUIDES)) { const o = build(legend, g); if (o) v[o.id] = o; }
    // 5.0.8: what these sheets showed until his new guides came, kept once as it was on this Mac (played numbers included)
    const st0 = rd(OLD, {}), raw = rd(MADE, {}); let ch = false;
    for (const [legend, g] of Object.entries(AX_OLD)) { const foe = zoneFor(legend); if (!foe || !v[foe]) continue;
      if (!st0[foe]) { const was = raw[foe], from = was ? (was.guide && was.guide.posted === g.posted ? was : null) : build(legend, g);
        const ks = ['main', 'A', 'B'].filter((k) => from?.teams?.[k]?.team?.length && from.teams[k].src === 'axsiom');
        st0[foe] = { at: Date.now(), posted: g.posted, keep: !!g.keep, ks, teams: Object.fromEntries(ks.map((k) => [k, from.teams[k]])), repl: Object.fromEntries(ks.map((k) => [k, (from.repl?.[k] || []).map(({ j, ...r }) => r)])) }; ch = true; }
      if (st0[foe].ks.length) v[foe].old = st0[foe]; }
    if (ch) wr(OLD, st0);
    preC = { n: Object.keys(D).length, v }; return v;
  }
  // 5.0.8: a sheet Mega played with a guide he has replaced shows his new teams (not played yet); Mega's own teams on it stay
  function fresh(v) {
    if (!Object.keys(AX_OLD).some((l) => v[zoneFor(l)])) return v;
    const P = pre();
    for (const [legend, g] of Object.entries(AX_OLD)) { const foe = zoneFor(legend), S = v[foe], N = P[foe]; if (!S || !N) continue;
      if (N.old) S.old = N.old;
      if (S.guide && S.guide.posted === g.posted) { for (const k of ['main', 'A', 'B']) if (S.teams[k]?.src === 'axsiom' || !S.teams[k]?.team?.length) { S.teams[k] = structuredClone(N.teams[k]); (S.repl ||= {})[k] = structuredClone(N.repl[k] || []); if (S.megas?.[k]) S.megas[k] = []; } S.guide = null; } }
    return v;
  }
""")
m = rep(m, "const RUN = 'mega-es-run', MADE = 'mega-es-made', SKIP = 'mega-es-skip';", "const RUN = 'mega-es-run', MADE = 'mega-es-made', SKIP = 'mega-es-skip', OLD = 'mega-es-old1222';")
m = rep(m, "const made = () => rd(MADE, {}), skipped", "const made = () => { const v = rd(MADE, {}); try { return fresh(v); } catch (__e) { __h('sheetmaker:fresh', __e); return v; } }, skipped")

# --- the sheet card: the Old Draft teams, at the end
m = rep(m, "    ${S.megas.main.length ? sec('Mega Options · Main Team')", """    ${S.old ? S.old.ks.filter((k) => S.old.keep || (() => { try { return ElitePrep.list.some((b) => String(b.boss) === String(S.id) && b.team.split('+')[0] === 'old-' + k); } catch { return false; } })()).map((k) => sec(`Old Draft · ${{ main: 'Main Team', A: 'Team A', B: 'Team B' }[k]}`, 'old-' + k, `<div class="n5chips"><span class="n5c warn">Replaced Dec 22</span><span class="n5c mute">His Sim ${Math.round(S.old.teams[k].ax ?? 0)}%</span></div>`) + team({ ...S.old.teams[k], key: 'old-' + k })).join('') : ''}
    ${S.megas.main.length ? sec('Mega Options · Main Team')""")

# --- Elite Prep: teams added before the new guides keep their Pokemon
m = rep(m, "  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(list)); } catch (__e) { __h('eprep:save', __e); } };\n  const sheets = () => Object.assign({},", """  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(list)); } catch (__e) { __h('eprep:save', __e); } };
  function lockOld(P) { let ch = false; for (const b of list) { const o = P[b.boss]?.old; if (o && !/^old-/.test(b.team) && (+b.at || 0) < o.at && o.ks.includes(b.team.split('+')[0])) { b.team = 'old-' + b.team; ch = true; } } if (ch) save(); return P; }
  const sheets = () => Object.assign({},""")
i = m.index("  function lockOld(P)"); j = m.index("safe(() => SheetMaker.pre(), {})", i)
m = m[:j] + "safe(() => lockOld(SheetMaker.pre()), {})" + m[j + len("safe(() => SheetMaker.pre(), {})"):]
m = rep(m, """    list.push({ boss: String(boss), team, at: Date.now() }); save(); ver++;
    Log.add(`Elite Prep: added Shiny ${sheets()[boss].boss} · ${sheetTeamName(sheets()[boss], team)} (your tap)`); return true;""",
"""    // 5.0.8: a team of the new guide takes the place of the replaced draft's team
    const S = sheets()[boss], e = { boss: String(boss), team, at: Date.now() }, isOld = (b) => String(b.boss) === String(boss) && /^old-/.test(b.team), olds = /^old-/.test(team) ? [] : list.filter(isOld);
    // only one goes: the draft's team of the same kind, else its first (UI Reviewer: a tap must not clear several teams at once)
    const was = olds.find((b) => b.team.split('+')[0] === 'old-' + team.split('+')[0]) || olds[0], gone = was ? [was] : [];
    if (!was) list.push(e); else { list[list.indexOf(was)] = e; delete res[kOf(was)]; }
    save(); ver++;
    Log.add(`Elite Prep: added Shiny ${S.boss} · ${sheetTeamName(S, team)}${gone.length ? ` · replaces ${gone.map((b) => sheetTeamName(S, b.team)).join(', ')}` : ''} (your tap)`); return true;""")

# --- tastes: what the sheet says
m = rep(m, "function esTaste(m, esc) {\n", """// 5.0.8: a sheet's taste text ("+11% Defense / −20% Speed", "neutral") -> { like, up, hate }, { neutral: true }, or null (none given)
function sheetTaste(txt) {
  const s = String(txt || '').split(' · ')[0].trim(); if (!s) return null; if (/^neutral$/i.test(s)) return { neutral: true };
  const K = { attack: 'atk', atk: 'atk', defense: 'def', def: 'def', 'sp. atk': 'spa', spa: 'spa', 'sp. def': 'spd', spd: 'spd', speed: 'spe', spe: 'spe' };
  const x = /^\\+(\\d+(?:\\.\\d+)?)% ([^/+]+?) \\/ [−-]20% (.+)$/.exec(s); if (!x) return null;
  const like = K[x[2].trim().toLowerCase()], hate = K[x[3].trim().toLowerCase()]; return like && hate ? { like, up: +x[1], hate } : null;
}
// the fewest blocks that give a sheet's percent (the game's curve: 25 blocks = +20%)
function sheetBlocks(up) { const E = Engine, TT = E.get('TASTES'), full = +(E.get('CONFIG')?.TASTES?.MAX ?? 25); if (!(up < 20)) return full; for (let k = 1; k <= full; k++) { try { if (TT.eff(k) * 100 >= up - 0.5) return k; } catch { return full; } } return full; }
function esTaste(m, esc, txt) {
""")
m = rep(m, "  const like = tr.a.like, hate = tr.a.hate, t = m.taste || {};\n", """  const W = sheetTaste(txt), like = W?.like || tr.a.like, hate = W?.hate || tr.a.hate, t = m.taste || {};
  if (W?.neutral) return { ok: true, like: null, stat: '', html: `<div style="margin-top:6px">Taste: likes ${esc(tr.likeNow)} · hates ${esc(tr.hateNow)} <span class="dim">(sheet: Neutral)</span></div><div class="ok">✓ no taste needed</div>` };
  // steps still to feed: the fewest that give the sheet's percent (25 steps = +20%)
  const up0 = +(t.up?.[like] || 0), full = +(E.get('CONFIG')?.TASTES?.MAX ?? 25), want = W ? sheetBlocks(W.up) : full, needN = Math.max(0, Math.ceil(want - up0 - 1e-9));
""")
# Rank Up > Tastes: a copy in an Elite Prep team follows that team's sheet (UI Reviewer, 5.0.8 rev 1: it still asked for the attack stat)
m = rep(m, "  function rainbow(uid, want, n) {\n", """  // { from, W } per Elite Prep team this copy is in; the same taste is listed once
  function prepWants(m) {
    const out = []; for (const b of safe(() => ElitePrep.list, []) || []) { const y = (safe(() => ElitePrep.rows(b), []) || []).find((r) => r.m?.uid === m.uid), W = y && sheetTaste(y.tasteTxt); if (!W) continue;
      const from = `${E.get('Game.DEX')?.[b.boss]?.name || ''} ${safe(() => sheetTeamName(eliteSheetAll()[b.boss], b.team), b.team)}`, key = W.neutral ? 'n' : `${W.like}|${W.hate}|${W.up}`, o = out.find((x) => x.key === key); if (o) o.from.push(from); else out.push({ key, W, from: [from] }); }
    return out;
  }
  function rowFor(r) {
    const x = rowOf(r), L = prepWants(r.m); if (!L.length) return x; x.prep = L;
    if (L.length > 1) return { ...x, clash: true, hateOk: true, need: 0 };
    const W = L[0].W; if (W.neutral) return { ...x, neutral: true, hateOk: true, need: 0 };
    x.a = { like: W.like, hate: W.hate, why: x.a.why, up: W.up }; x.at = +(r.m.taste?.up?.[W.like] || 0); x.need = Math.max(0, Math.ceil(sheetBlocks(W.up) - x.at - 1e-9)); x.hateOk = r.m.taste?.h === W.hate; return x;
  }
  const wantTxt = (W) => W.neutral ? 'Neutral' : `+${W.up}% ${STAT[W.like]} · Hates ${STAT[W.hate]}`;
  function rainbow(uid, want, n) {
""")
m = rep(m, "(safe(() => GemFocus.watchRows(), []) || []).map(rowOf);", "(safe(() => GemFocus.watchRows(), []) || []).map(rowFor);")
m = rep(m, "          const verdict = step1 ? `<b>1. Rainbows", "          const verdict = x.clash ? x.prep.map((p) => `<b>${esc(p.from.join(', '))}</b>: ${wantTxt(p.W)}`).join(' · ') : x.neutral ? '<span class=\"ok\">No Taste Needed</span>' : step1 ? `<b>1. Rainbows")
m = rep(m, "→ ${STAT[x.a.like]} +20%`\n", "→ ${STAT[x.a.like]} +${x.a.up ?? 20}%`\n")
m = rep(m, "· ${esc(x.r.list || '')} · ${x.a.why}</span>`", "· ${esc(x.r.list || '')} · ${x.clash ? '<b class=\"warn\">Two Tastes Asked</b>' : x.prep ? `Elite Prep: ${esc(x.prep[0].from.join(', '))}` : x.a.why}</span>`")
m = rep(m, "var Tastes = { feed, rainbow, rowOf };", "var Tastes = { feed, rainbow, rowOf, rowFor };")
i = m.index("function esTaste(m, esc, txt) {"); j = m.index("\n}\n", i); f = m[i:j]
f = rep(f, "(sheet: +${STAT[like]} / -${STAT[hate]})", "(sheet: +${W ? W.up + '% ' : ''}${STAT[like]} / -${STAT[hate]})")
f = rep(f, "const ok = t.h === hate && !(tr.need > 0);", "const ok = t.h === hate && !(needN > 0);")
f = rep(f, "else if (tr.need > 0) {", "else if (needN > 0) {")
f = rep(f, "Math.min(tr.need, have)", "Math.min(needN, have)"); f = rep(f, "n < tr.need", "n < needN"); f = rep(f, "${tr.need - n} short", "${needN - n} short"); f = rep(f, "Step 2 needs ${tr.need} ", "Step 2 needs ${needN} ")
if 'tr.need' in f: raise SystemExit('p508: tr.need left in esTaste')
m = m[:i] + f + m[j:]
m = rep(m, "    h += esTaste(m, esc).html;\n    return h + `</div>`;", "    h += esTaste(m, esc, taste).html;\n    return h + `</div>`;")
m = rep(m, "  const panel = (id, shinyNeeded) => {\n    const m = mine(id, shinyNeeded);", "  const panel = (id, shinyNeeded, taste) => {\n    const m = mine(id, shinyNeeded);")
m = rep(m, "const row = (key, id, shinyNeeded, inner) =>", "const row = (key, id, shinyNeeded, inner, taste) =>")
m = rep(m, "${openKey === key ? panel(id, shinyNeeded) : ''}`;", "${openKey === key ? panel(id, shinyNeeded, taste) : ''}`;")
m = rep(m, """${openKey === k ? '▴' : '▾'}</span></span></div>`) + (openKey === k && x.off""", """${openKey === k ? '▴' : '▾'}</span></span></div>`, m.taste) + (openKey === k && x.off""")
m = rep(m, """.replace('margin:0;flex:none', 'margin:0;flex:none') : ''}</span></div>`)""", """.replace('margin:0;flex:none', 'margin:0;flex:none') : ''}</span></div>`, r.m?.taste)""")
m = rep(m, "ta = safe(() => esTaste(m, (s) => s), { ok: true, closed: true });", "ta = safe(() => esTaste(m, (s) => s, x.taste), { ok: true, closed: true });")
m = rep(m, "    const o = { id: +x.id, sp: k, shinyNeeded,", "    const o = { id: +x.id, tasteTxt: x.taste, sp: k, shinyNeeded,")
m = rep(m, "Taste</div>${esTaste(m, esc).html}</div>`);", "Taste</div>${esTaste(m, esc, y.tasteTxt).html}</div>`);")

# the same Pokemon on two of his teams, and the sheets want different tastes: say so on both cards
m = rep(m, "        // 5.0.7: Trainee Override from the card\n", """        { const w0 = sheetTaste(y.tasteTxt); if (m && w0?.like && (y.step === 'taste' || y.step === 'ready')) for (const z of where.get(y.id) || []) { if (z === x) continue; const o = (z.r || []).find((r) => +r.id === +y.id && r.m?.uid === m.uid), w1 = o && sheetTaste(o.tasteTxt); if (w1?.like && (w1.like !== w0.like || w1.hate !== w0.hate)) chips.push(C(`Other Taste on ${esc(z.S?.boss || '')} ${esc(sheetTeamName(z.S, z.b.team))}`, 'warn')); } }
        // 5.0.7: Trainee Override from the card
""")

# --- Feed: a button that is already used must not feed again, past the sheet (Helper Reviewer, 5.0.8 rev 2). It carries the taste it was drawn with
m = rep(m, 'data-stat="${like}" data-n="${n}"', 'data-stat="${like}" data-n="${n}" data-at="${up0}"')
m = rep(m, 'data-stat="${x.a.like}" data-n="${x.need}"', 'data-stat="${x.a.like}" data-n="${x.need}" data-at="${x.at}"')
m = rep(m, "Tastes.feed(t.dataset.uid, t.dataset.stat, +t.dataset.n || 0)", """{ const at = +(Engine.read('Game.getMon', null, t.dataset.uid)?.taste?.up?.[t.dataset.stat] || 0); if (t.dataset.at == null || Math.abs(at - +t.dataset.at) > 1e-6) { const why = 'That Feed button was old: its taste has changed since · Nothing Spent'; CopyId.fail(t.dataset.uid, why); Log.add('Stopped: ' + why); renderBody(true); return; } } Tastes.feed(t.dataset.uid, t.dataset.stat, +t.dataset.n || 0)""")

# --- three buttons on a card wrap to a second line (before, the third ran off the phone's edge)
WRAP = (".r5grid:not(.one) .r5a{flex-basis:100%;flex-direction:row;", ".r5grid:not(.one) .r5a{flex-basis:100%;min-width:0;max-width:100%;flex-wrap:wrap;flex-direction:row;")
m = rep(m, *WRAP)

# --- labels
m = rep(m, "'Needs Its Mega Stone' : 'Its Mega Stone Is On'}</div>", "'Needs Its Mega Stone' : 'Regular Copy Needed'}</div>")
m = rep(m, "chips.push(C('Its Mega Stone Is On', ", "chips.push(C('Regular Copy Needed', ")
m = rep(m, ": 'its Mega Stone is on'}`", ": 'needs a regular copy'}`")
only = "/^only your/.test(m.text) ? `Only Your ${(/^only your (Mega|Primal)/i.exec(m.text) || [])[1] || 'Regular'}` : /not shiny/.test(m.text) ? 'Not Shiny Yet' : 'Not Owned'"
m = rep(m, "/not shiny/.test(m.text) ? 'Not Shiny Yet' : 'Not Owned'", only, 2)
# --- Now: the raid's team
m = rep(m, "    if (!team) { const T = (S.team || []).map(", """    // 5.0.8 (Helper Reviewer): a Shiny Raid fights with its own team, whatever task is on or paused; before, the farm team showed here
    if (a.event?.raid) sf(() => {
      const R = E.get('Raids'), hpOf = (m) => { const mx = +E.read('Game.maxHp', 0, m) || 0, c = +E.read('Game.curHp', 0, m) || 0; return mx ? Math.max(0, Math.min(1, c / mx)) : null; }, fight = foes.length > 0;
      const L = R.team().map((u) => ({ m: R.allyMon(u) || E.read('Game.getMon', null, u), by: R.owner(u)?.name || '' })).filter((x) => x.m); if (!L.length) return;
      const r5 = (m, by) => { const f = fight ? hpOf(m) : null; return `<div class="n5r n5tr"><span class="k">${mon(m)}${by ? ` ${chip(esc(String(by).split('#')[0]), 'mute')}` : ''}</span>${f == null ? '' : bar(f, f > 0.5 ? 'ok' : f > 0.2 ? 'warn' : 'bad') + `<span class="v mute">${Math.round(f * 100)}%</span>`}</div>`; };
      team = (fight ? `<div class="n5l">Boss</div>${foes.map((e) => r5(e, '')).join('')}<div class="n5l">Team</div>` : '') + L.map((x) => r5(x.m, x.by)).join(''); teamTitle = `Raid Team · ${L.length}`; teamRight = '';
    });
    if (!team) { const T = (S.team || []).map(""")
open(mega, 'w').write(m)

# --- Helper: a picked copy
h = open(hel).read()
h = rep(h, WRAP[0], '.e5pin{flex:1 1 100%;margin-top:4px;padding-top:4px;border-top:1px solid #262c3a} .e5pin .btn{width:auto!important;margin:0!important}\n' + WRAP[1])
h = rep(h, "(el.dataset.id || el.dataset.k || el.dataset.name || '');", "(el.dataset.id || el.dataset.k || el.dataset.name || el.dataset.fam || '');\n// 5.0.8: another copy picked (Tier Lists, Pokedex): the pick stays, and that row's spend buttons are off, until Mega's page shows that copy (30 s at most)\nconst PICK_AT = new Map(), copyPick = (el) => /^(tl-copy|dex-copy)$/.test(el.dataset.act || '');\nfunction pickLock(el, on) { const c = el.dataset.act === 'dex-copy' ? [el.closest('.card')] : [el.parentElement?.parentElement, el.parentElement?.parentElement?.nextElementSibling?.querySelector?.('[data-act=\"tl-open\"]') ? null : el.parentElement?.parentElement?.nextElementSibling]; for (const x of c) for (const b of x?.querySelectorAll?.('button') || []) { b.disabled = on; b.style.opacity = on ? '.45' : ''; } }")
h = rep(h, "if (MV_PICK.has(k)) el.value = MV_PICK.get(k); }", "if (!MV_PICK.has(k)) continue; const own = [...el.options || []].find((o) => o.defaultSelected)?.value ?? el.value, v = MV_PICK.get(k); if (copyPick(el)) { if (own === v || ![...el.options].some((o) => o.value === v) || Date.now() - (PICK_AT.get(k) || 0) > 30000) { MV_PICK.delete(k); continue; } el.value = v; pickLock(el, true); continue; } el.value = v; }")
h = rep(h, "if (el.tagName === 'SELECT') MV_PICK.set(pickKey(tab, el), el.value);", "if (el.tagName === 'SELECT') { MV_PICK.set(pickKey(tab, el), el.value); PICK_AT.set(pickKey(tab, el), Date.now()); if (copyPick(el)) pickLock(el, true); }")
h = rep(h, "if (el.tagName === 'SELECT') MV_PICK.delete(pickKey(tab, el));", "if (el.tagName === 'SELECT' && (!copyPick(el) || /^error/.test(r))) { MV_PICK.delete(pickKey(tab, el)); if (copyPick(el)) pickLock(el, false); }")
open(hel, 'w').write(h); print('p508 guides ok')
