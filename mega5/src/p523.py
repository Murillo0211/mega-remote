# Mega 5.1.8 bundle (coordinator, Dec 24 3:10 PM PT; game v0.6.32):
#  1. Friend gifts stood still for a finished catch card ("AWESOME!") nobody had closed. Sending needs no game window: FriendGifts.send
#     is a server call, a toast and a save. Opening does: the game puts its windows in a queue ($s / Zs), so its gift window would only
#     come once the card is closed. So reading the list and sending go on behind a finished info card; opening still waits for no window.
#     Mega presses nothing in that card. What counts as an info card: one single gold button and nothing to fill in. One button alone is
#     not enough: "Two saves found" (Keep this save), "Open in another tab" (Play here), Reload and Black Market buys have one too, but blue.
#  2. Christmas gifts: the names of the kinds "poke" (Pikachu, Lv 30; was "90125"), "item" (was "20 item") and "bloc".
#  3. Rev 2 (coordinator, Dec 24 4:22 PM PT): the first real automatic send failed at 4:16:43 PM ("could not reach the game server").
#     Mega calls the same FriendGifts.send() as the game's own button. It fails on no answer, on a server error, or when the server says
#     no ({ok: false, error}); the game shows one message for all three. Now the Log and the Problem line say which one it was (only
#     from a list of known reasons, else "other error": the server's own words could hold a name, a mail or a key).
#     Next try after 1, 2, 5, then 10 min. Exception: "busy" is the game's own brake (it refuses reads of friends_list for 2 to 20 min
#     when its server is slow), so that waits 10 min. A send whose answer got lost comes back as "0 sent": said as already sent today.
#     A saved Problem goes away once it is solved by any way: list read or sent today, nothing left to open.
#  4. Game Mode ends 45 s after the phone stops asking (locked, other app). That was never written; now the Log says it.
#  5. Rev 4 (Helper Reviewer): a task that was still simulating when he took control in Game Mode started its fight anyway (Shiny Raid,
#     260 s after Take Control), because the queue looked at Game Mode only before a task's step. Now every step that waits for
#     something looks again before it sets a team, starts, sends, attacks or opens. What it worked out is kept for afterwards.
#     It also stops when he took control and gave it back meanwhile: he may have begun a fight of his own. Long Problem texts wrap.
import sys
mega = sys.argv[1]
def rep(s, a, b, n=1):
    c = s.count(a)
    if c != n: raise SystemExit(f'p523: expected {n} of {a[:80]!r}, found {c}')
    return s.replace(a, b)
m = open(mega).read()
m = rep(m, "  const IN_FIGHT = 'an Elite fight is on';\n  function busy(tap) {", """  const IN_FIGHT = 'an Elite fight is on';
  // a finished info card of the game (a catch, a Pokédex card): one gold button, nothing to choose or fill in
  function infoCard() {
    const r = document.querySelector('#modal-root'), w = r?.querySelector('.modal'), b = w ? [...w.querySelectorAll('.modal-actions button')] : [];
    return b.length === 1 && b[0].classList.contains('gold') && !b[0].disabled && !w.matches('.cl-modal, .up-modal') && !w.querySelector('input, select, textarea, .cl-saves');
  }
  // send: only the list and the sending, which go on behind an info card (opening needs the game's own window)
  function busy(tap, send) {""")
m = rep(m, "    if (document.querySelector('#modal-root.open, #modal-root .modal')) return 'a game window is open';\n    if (sf(() => GameMode.on()", "    if (document.querySelector('#modal-root.open, #modal-root .modal') && !(send && infoCard())) return 'a game window is open';\n    if (sf(() => GameMode.on()")
m = rep(m, "busy: busy(!auto()), running,", "busy: busy(!auto(), !sf(() => G.sentToday(), false) && sf(() => G.sendable().length, 0) > 0), running,")
m = rep(m, "if (running) return 'busy'; const w = busy(why === 'your tap'); if (w) return w; if (G.sentToday()", "if (running) return 'busy'; const w = busy(why === 'your tap', true); if (w) return w; if (G.sentToday()")
m = rep(m, "{ const w1 = busy(why === 'your tap'); if (w1) return w1; }", "{ const w1 = busy(why === 'your tap', true); if (w1) return w1; }")
m = rep(m, "if (due()) { const w0 = busy();", "if (due()) { const w0 = busy(false, true);")
m = rep(m, "    const w = busy(); soon = w === IN_FIGHT; if (w) return;\n    if (!G.sentToday() && sf(() => G.sendable().length, 0)) {", "    const toSend = !G.sentToday() && sf(() => G.sendable().length, 0) > 0, w = busy(false, toSend); soon = w === IN_FIGHT; if (w) return;\n    if (toSend) {")
m = rep(m, "// Never while an Elite or League fight is on, a trade window or a game window is open, or Game Mode is on.", "// Never while an Elite or League fight is on, a trade window or a game window is open, or Game Mode is on (sending goes on behind a finished info card).")
m = rep(m, "(winter shiny egg)`; const n = b.n ?? b.qty ?? b.amount; const id = String(b.id || b.k || 'gift');", "(winter shiny egg)`; if (b.k === 'poke') return `${name(b.id)}${b.level ? ` Lv ${b.level}` : ''}`; const n = b.n ?? b.qty ?? b.amount; const id = b.k === 'bloc' ? 'Pokéblocks' : String(b.item || b.id || b.k || 'gift');")
m = rep(m, "  const fail = (what) => { backoff = Date.now() + 10 * 60_000; put({ err: { at: Date.now(), what } }); Log.add(`Friend Gifts: ${what} - tries again in 10 min`); return what; };", """  // why it failed: only from this list, never the server's own words (they could hold a name, a mail or a key)
  const KNOWN = [[/failed to fetch/i, 'Failed to fetch'], [/load failed/i, 'Load failed'], [/networkerror|network request failed/i, 'network error'], [/statement timeout|timed? ?out/i, 'timeout'], [/jwt|token (?:is )?expired/i, 'sign-in expired'],
    [/permission denied/i, 'permission denied'], [/row-level security/i, 'refused by the database'], [/could not find the function/i, 'the server does not know this call'], [/too many requests|rate limit/i, 'too many requests'], [/abort/i, 'stopped']];
  const HTTP = { 400: 'Bad Request', 401: 'Unauthorized', 403: 'Forbidden', 404: 'Not Found', 408: 'Request Timeout', 409: 'Conflict', 429: 'Too Many Requests', 500: 'Internal Server Error', 502: 'Bad Gateway', 503: 'Service Unavailable', 504: 'Gateway Timeout', 520: 'Unknown Error', 521: 'Web Server Is Down', 522: 'Connection Timed Out', 524: 'A Timeout Occurred' };
  const CODES = new Set(['not_signed_in', 'network', 'server', 'closed', 'not_found', 'too_fast', 'too_soon', 'too_many', 'already_sent', 'already', 'banned', 'held', 'region', 'no_friends', 'rate_limited', 'forbidden', 'offline']);
  const why1 = (r) => {
    let x = r == null ? 'no answer' : r.error ?? (r.data == null ? 'empty answer' : r.data.error ?? r.data.reason ?? 'refused, no reason given');
    if (x === 'no answer' || x === 'empty answer' || x === 'refused, no reason given') return x;
    if (typeof x === 'object') x = [x.code, x.message].filter((v) => typeof v === 'string').join(' ');
    x = String(x).slice(0, 20_000).trim(); if (x === 'busy') return 'the game says its server is busy'; if (CODES.has(x)) return x;
    for (const [n, w] of Object.entries(HTTP)) if (new RegExp(`\\\\b${n}\\\\b[^a-z0-9]{0,12}${w}`, 'i').test(x)) return `${n} ${w}`;
    return KNOWN.find(([re]) => re.test(x))?.[1] || 'other error';
  };
  let fails = 0; // in a row
  const fail = (what, r, kind) => {
    const w = r === undefined ? '' : why1(r), min = /server is busy/.test(w) ? 10 : [1, 2, 5, 10][Math.min(fails++, 3)];
    if (w) what += ` (${w})`; backoff = Date.now() + min * 60_000; put({ err: { at: Date.now(), what, kind } }); Log.add(`Friend Gifts: ${what} - tries again in ${min} min`); return what;
  };
  // a Problem that is solved by now, also when he did it himself in the game
  const errNow = () => { const e = st().err, G = FG(); if (!e || !G) return e || null; const k = e.kind || (/\\bopen/.test(e.what) ? 'open' : 'send'); return (k === 'open' ? !sf(() => G.waiting().length, 1) : sf(() => G.sentToday(), false) || (k === 'read' && fresh() && readAt > e.at)) ? null : e; };""")
m = rep(m, "err: st().err || null, loaded:", "err: errNow(), loaded:")
m = rep(m, "if (r?.error || !r?.data?.ok) return fail('could not reach the game server to send');\n      const n = r.data.sent | 0; put({", "if (r?.error || !r?.data?.ok) return fail('sending failed', r ?? null, 'send');\n      const n = r.data.sent | 0; fails = 0; if (!n) { put({ err: null }); Log.add(`Friend Gifts: the game says today's gifts were already sent (${why})`); return 'already sent today'; }\n      put({")
m = rep(m, "return fail('send failed: ' + String(e?.message || e).slice(0, 60)); }", "return fail('sending failed', { error: e }, 'send'); }")
m = rep(m, "return fail('the game server did not answer'); }", "return fail('opening failed', null, 'open'); }")
m = rep(m, "if (bad) return fail('open failed: ' + String(bad?.message || bad).slice(0, 60)); if (res && (res.error || !res.data?.ok)) return fail('could not reach the game server to open');", "if (bad) return fail('opening failed', { error: bad }, 'open'); if (res && (res.error || !res.data?.ok)) return fail('opening failed', res, 'open');")
m = rep(m, "return fail('open failed: ' + String(e?.message || e).slice(0, 60)); }", "return fail('opening failed', { error: e }, 'open'); }")
m = rep(m, "      put({ last: { ...(st().last || {}), openAt:", "      fails = 0; put({ last: { ...(st().last || {}), openAt:")
m = rep(m, "if (!r || r.error) { fail('could not read the friend list'); return false; }", "if (!r || r.error) { fail('could not read the friend list', r ?? null, 'read'); return false; }")
m = rep(m, "fail('could not read the friend list: ' + String(e?.message || e).slice(0, 60)); return false;", "fail('could not read the friend list', { error: e }, 'read'); return false;")
m = rep(m, "readN = fresh() ? readN + 1 : 1; readAt = Date.now(); return true;", "readN = fresh() ? readN + 1 : 1; readAt = Date.now(); if (st().err?.kind === 'read') fails = 0; return true;")
m = rep(m, "    soon = false;\n    if (!auto()", "    soon = false; if (st().err && sf(() => E.ready(), false) && !errNow()) { put({ err: null }); backoff = 0; fails = 0; }\n    if (!auto()")
# Game Mode that ends because the phone went quiet; its on / off lines are never skipped as repeats (on Dec 24 a second "steps aside"
# within 10 min was left out of the Log, so nobody could tell whether he had come back)
m = rep(m, "if (!/^plan (started|paused)/.test(text)) for", "if (!/^plan (started|paused)|^Game Mode (on the phone|closed)|^Game Mode: the phone went quiet/.test(text)) for")
m = rep(m, "if (!was) Log.add('Game Mode on the phone - Mega steps aside'); };", "if (!was) Log.add('Game Mode on the phone - Mega steps aside'); if (!idleT) idleT = setInterval(() => { if (on()) return; clearInterval(idleT); idleT = 0; if (until) { until = 0; Log.add('Game Mode: the phone went quiet for 45 s - Mega picks up again'); } }, 1000); };")
m = rep(m, "  let until = 0, frame = 0;\n  const on = () => Date.now() < until;\n  const hold", "  let until = 0, frame = 0, idleT = 0;\n  const on = () => Date.now() < until;\n  const hold")
m = rep(m, "  const hold = () => { const was = on(); until = Date.now() + 45_000; if (!was) Log.add('Game Mode on", "  let times = 0; const hold = () => { const was = on(); if (!was) times++; until = Date.now() + 45_000; if (!was) Log.add('Game Mode on")
m = rep(m, "  return { on, hold, off,", "  return { on, times: () => times, hold, off,")
m = rep(m, "      if (GameMode.on()) { top = 'Game Mode is open on your phone - Mega is stepping aside'; return; }\n      const h = ", "      if (GameMode.on()) { top = 'Game Mode is open on your phone - Mega is stepping aside'; return; }\n      gmStep = GameMode.times();\n      const h = ")
m = rep(m, "      top = `running: ${runs.map(name).join(', ')}`;\n    } finally { busy = false; }", "      top = `running: ${runs.map(name).join(', ')}`;\n    } finally { busy = false; gmStep = null; }")
m = rep(m, "b += row('Problem', `<span class=\"warn\">${esc(words(g.err.what))}</span>`);", "b += `<div class=\"n5r\"><span class=\"k\" style=\"flex:none\">Problem</span><span class=\"v\" style=\"flex:1;min-width:0;white-space:normal;text-align:right;justify-content:flex-end\"><span class=\"warn\">${esc(words(g.err.what))}</span></span></div>`;")
# ---- Game Mode came on while a task was still preparing: nothing is started under his thumb ----
G = "if (gmHeld()) return GM_SAY;"
m = rep(m, "function gmCalm() { try", "const GM_SAY = 'waiting: Game Mode is open on your phone';\nlet gmStep = null; // how often he had taken control when the queue began this round\nfunction gmHeld() { try { return GameMode.on() || (gmStep !== null && gmStep !== GameMode.times()); } catch { return false; } } // he is in control, or was since then (he may have begun a fight himself): asked again after every wait inside a task's step\nfunction gmCalm() { try")
m = rep(m, "undefined, name(id)); if (mt) return mt; } // which", "undefined, name(id)); if (mt) return mt; } " + G + " // which")
m = rep(m, "${whatOf(next).replace(/^its /, '')}`); if (mt) return mt; } // which", "${whatOf(next).replace(/^its /, '')}`); if (mt) return mt; } " + G + " // which")
m = rep(m, "`Elite League ${regName(g.reg)} tier ${next}`); if (mt) return mt; }", "`Elite League ${regName(g.reg)} tier ${next}`); if (mt) return mt; } " + G)
m = rep(m, "if (!Plan.running || Plan.oldOn() || !Plan.hasType('under')) return; // paused or removed while picking", "if (!Plan.running || Plan.oldOn() || !Plan.hasType('under') || gmHeld()) return; // paused, removed or Game Mode while picking")
m = rep(m, "        candyWant = uids; candyNeed", "        " + G + "\n        candyWant = uids; candyNeed")
m = rep(m, "      let ok = false; try { ok = E.call('Adventure.startTower', false, 'tower'); }", "      " + G + "\n      let ok = false; try { ok = E.call('Adventure.startTower', false, 'tower'); }")
m = rep(m, "      const mine = g.pick.mine.map((u) => E.read('Game.getMon', null, u)).filter(Boolean);\n      const s0 = S();", "      " + G + "\n      const mine = g.pick.mine.map((u) => E.read('Game.getMon', null, u)).filter(Boolean);\n      const s0 = S();")
m = rep(m, "    if (a.event?.raid) { // running now: swap the team for the next fight\n", "    if (a.event?.raid) { // running now: swap the team for the next fight\n      if (by === 'automatically' && gmHeld()) return GM_SAY;\n")
m = rep(m, "        const r = await W.attack(team);", "        " + G + "\n        const r = await W.attack(team);")
m = rep(m, "      const r = search(day);\n      if (!r || !r.team.length) return 'no Pokémon free to send';", "      " + G + "\n      const r = search(day);\n      if (!r || !r.team.length) return 'no Pokémon free to send';")
m = rep(m, "      const pk = g.pick[reg];\n      { const why = Guard.team(pk.mine", "      const pk = g.pick[reg]; " + G + "\n      { const why = Guard.team(pk.mine")
m = rep(m, "(t(() => n.pending(), []) || []).length; i++) {\n        let r = null;", "(t(() => n.pending(), []) || []).length; i++) {\n        if (gmHeld()) break;\n        let r = null;")
m = rep(m, "return got.length ? 'opened' : 'nothing to open';", "return got.length ? 'opened' : gmHeld() ? GM_SAY : 'nothing to open';")
m = rep(m, "      for (const g of runs) {\n        // a goal that waited", "      for (const g of runs) {\n        if (gmHeld()) { top = 'Game Mode is open on your phone - Mega is stepping aside'; return; } // the task before this one can take minutes\n        // a goal that waited")
m = rep(m, "      // idle only after 2 min with no screen goal", "      if (gmHeld()) { top = 'Game Mode is open on your phone - Mega is stepping aside'; return; }\n      // idle only after 2 min with no screen goal")
open(mega, 'w').write(m); print('p523 gift3 ok')
