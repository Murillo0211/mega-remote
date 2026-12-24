# Mega 5.1.8 bundle (coordinator, Dec 24 3:10 PM PT; game v0.6.32):
#  1. Friend gifts stood still for a finished catch card ("AWESOME!") nobody had closed. Sending needs no game window: FriendGifts.send
#     is a server call, a toast and a save. Opening does: the game puts its windows in a queue ($s / Zs), so its gift window would only
#     come once the card is closed. So reading the list and sending go on behind a finished info card; opening still waits for no window.
#     Mega presses nothing in that card. What counts as an info card: one single gold button and nothing to fill in. One button alone is
#     not enough: "Two saves found" (Keep this save), "Open in another tab" (Play here), Reload and Black Market buys have one too, but blue.
#  2. Christmas gifts: the names of the kinds "poke" (Pikachu, Lv 30; was "90125"), "item" (was "20 item") and "bloc".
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
open(mega, 'w').write(m); print('p523 gift3 ok')
