/* ---------------------------------------------------------------------------------------------
 * Live Screen (Jimmy, Dec 21 2026: "A"; Dec 22: "You can also now do the live view"): the game's real picture on the
 * phone, sent by a small Chrome add-on. The add-on never touches the game: every tap and every typed letter comes to
 * Mega over a private port, goes through the same checks as Game Mode (guard: passwords, "Two saves found", release),
 * and is pressed here. Anything that spends waits for a yes that comes over the paired phone link (ls.ok), never over
 * the port. Taps count only while the phone holds control (ls.hold, 45 s).
 * ------------------------------------------------------------------------------------------- */
const LiveScreen = (() => {
  let port = null, ready = false, until = 0, waitId = null, state = '', timer = null;
  const asks = new Map(), pings = new Map(), offers = new Map(), seen = new Set();
  const on = () => Date.now() < until && GameMode.on();
  const say = (m) => { try { port?.postMessage(m); return !!port; } catch (__e) { __h('83-live:say', __e); return false; } };
  const rid = () => crypto.randomUUID();
  const flat = (s) => String(s || '').replace(/\s+/g, ' ').trim();
  /* what a thing is called: its text, else its aria-label, else its title */
  const names = (el) => [el.textContent, el.getAttribute?.('aria-label'), el.getAttribute?.('title')].map((x) => flat(x));
  const label = (el) => (names(el).find(Boolean) || '').slice(0, 80);
  const PRESS = 'button,a,[role=button],[role=tab],label,input,select,textarea,summary';
  const box = (el) => el.closest(PRESS) || el;
  const soft = (s) => s.replace(/\d+/g, '#'); /* timers and counters move between the look and the tap */
  /* the add-on names what it saw; the same thing must still be there. A price has to match to the digit. */
  function same(el, want, exact) {
    const w = flat(want).slice(0, 80), opts = new Set();
    for (const x of new Set([el, box(el)])) { const n = names(x); for (const v of n) opts.add(v.slice(0, 80)); opts.add(n.filter(Boolean).join(' · ').slice(0, 80)); opts.add(flat(n.join(' ')).slice(0, 80)); }
    if (!w) return ![...names(el), ...names(box(el))].some(Boolean);
    return [...opts].some((o) => o && (exact ? o === w : soft(o) === soft(w)));
  }
  /* game v0.6.311: every button that spends (money, coins, Tower points, Shards, gems, candies, Pokéblocks, stones, plates) */
  const SPEND_AT = '.buy,.mk-go,[data-buy],[data-tw-buy],[data-ug-buyslot],[data-ug-reroll],[data-raid-reroll],[data-noel],.cs-start,.cs-lever,.cs-auto,.cs-reels,.cs-mult-buy,.dc-candy,.evo-btn,.mega-btn,.rk-btn,.gt-give,.pen-res';
  const SPEND_SAY = /₽|\b(buy|purchase|fuse|reroll|unlock|spin|feed|spend|exchange|evolve|rank up|rank [ivx\d]+|give|offer|trade|put (up|on) (for )?sale)\b|^(×|x)?\s*\d+\s*(gems?|coins?|shards?|points?)$|acheter|fusionner|relancer|débloquer|lancer|donner|échanger|évoluer|vendre/i;
  const COSTS = /₽|\b(gems?|cand(y|ies)|coins?|shards?|points?|stones?|plates?|pokéblocks?|tickets?|cost|spend)\b|gemmes?|bonbons?|jetons?|éclats?|plaques?|pierres?|pokéblocs?/i;
  function spends(el) {
    const b = box(el); if (b.closest('.bag-cell[data-k]')) return false; /* using a berry is free (Jimmy, Dec 19) */
    if (b.matches('input,select,textarea') && !/^(button|submit)$/i.test(b.type || '')) return false;
    if (b.closest(SPEND_AT)) return true;
    if (!b.matches('button,a,[role=button]')) return false;
    if (b.closest('nav,.nav-grp,#nav')) return false;
    if (SPEND_SAY.test(label(b))) return true;
    const m = b.closest('.modal,[role=dialog]');
    if (m && b.closest('.modal-actions') && !b.classList.contains('ghost')) return COSTS.test(flat(m.textContent));
    return !!(b.closest('.dc-mine,.dexcard-modal') && b.classList.contains('btn') && b.querySelector('img')); /* a stone or another item used from a Pokémon's card */
  }
  /* "Buy ×10 · Great Ball · 6,000 ₽": the button, what it is for, the price next to it */
  function what(el) {
    const b = box(el), it = b.closest('.sh-item,.ug-shop-item,.mk-row,[data-id]'), m = b.closest('.modal,[role=dialog]');
    const name = flat(it?.querySelector('h4,h3,b')?.textContent) || flat(m?.querySelector('h2,h3,h4,.dc-name')?.textContent);
    const qty = flat(it?.querySelector('.seg .on')?.textContent), cost = flat(it?.querySelector('.sh-price .total,.total')?.textContent);
    const gems = m ? [...m.querySelectorAll('.rk-g')].map((g) => ({ n: +flat(g.querySelector('.rk-cnt')?.textContent) || 0, k: g.dataset.k || '' })).filter((g) => g.n > 0).map((g) => `${g.n} × ${g.k}`).join(', ') : '';
    const L = [label(b) || flat(b.closest('[aria-label]')?.getAttribute('aria-label')) || 'This button', name, qty, cost, gems].filter(Boolean);
    return [...new Set(L)].filter((x, i, a) => !a.some((y, j) => j < i && y.includes(x))).join(' · ').slice(0, 160);
  }
  const at = (x, y) => (Number.isFinite(+x) && Number.isFinite(+y) ? document.elementFromPoint(+x, +y) : null);
  /* null = fine to press; else why not */
  function stop(el) {
    if (!el || el === document.body || el === document.documentElement) return { no: 'nothing to press there' };
    if (el.closest('#mega-alakazam,#mega-topline,[id^="mega-"]')) return { blocked: "Mega's own buttons: use Helper" };
    if (el.closest('iframe')) return { blocked: 'that part stays on the Mac' };
    const b = box(el);
    try { for (const e of new Set([el, b])) GameMode.guard(e); } catch (e) { return { blocked: e.message }; }
    if (b.matches('input,textarea') && (/password/i.test(b.type || '') || /pin|password|mot de passe/i.test(`${b.name || ''} ${b.placeholder || ''} ${b.getAttribute('aria-label') || ''} ${b.autocomplete || ''}`))) return { blocked: 'passwords and PINs stay on the Mac' };
    if (/^file$/i.test(b.type || '')) return { blocked: 'files stay on the Mac' };
    if (b.disabled || b.getAttribute('aria-disabled') === 'true') return { no: 'the game has that switched off right now' };
    return null;
  }
  const NEW = 'the screen changed, tap again';
  function fresh(m) { /* one id counts once; late or repeated ones never press */
    if (typeof m.id !== 'string' || !m.id || m.id.length > 80) return 'bad tap';
    if (seen.has(m.id)) return 'already done';
    seen.add(m.id); if (seen.size > 2000) seen.delete(seen.values().next().value);
    if (!(+m.until >= Date.now()) || +m.until > Date.now() + 30_000) return 'too late, tap again';
    if (!on()) return 'Take Control first';
    return null;
  }
  function tap(m) {
    const late = fresh(m); if (late) return { no: late };
    const el = at(m.x, m.y), bad = stop(el); if (bad) return bad;
    const cost = spends(el);
    if (!same(el, m.label, cost)) return { no: NEW };
    if (cost || m.ask) {
      const text = cost ? what(el) : flat(m.ask).slice(0, 160) || what(el);
      asks.set(m.id, { el, b: box(el), sees: what(el), label: label(box(el)), x: +m.x, y: +m.y, at: Date.now(), text }); if (asks.size > 20) asks.delete(asks.keys().next().value);
      return { confirm: text };
    }
    GameMode.press(el, +m.x, +m.y); return { ok: 1 };
  }
  /* the yes to a spend, over the paired link only: same button, same words, same price, within 15 s */
  function ok(id) {
    const a = asks.get(String(id)); asks.delete(String(id));
    if (!a) return 'that was already answered, tap again';
    if (Date.now() - a.at > 15_000) return 'too late, tap again';
    if (!on()) return 'Take Control first';
    const el = at(a.x, a.y), bad = stop(el); if (bad) return bad.blocked || bad.no;
    if (label(box(el)) !== a.label || what(el) !== a.sees || (box(el) !== a.b && a.b.isConnected)) return NEW;
    Log.add(`Live Screen: ${a.text}`); GameMode.press(el, a.x, a.y); return 'ok';
  }
  function type(m) {
    const late = fresh(m); if (late) return { no: late };
    const el = at(m.x, m.y), bad = stop(el); if (bad) return bad;
    const b = box(el), t = b.matches('label') ? b.control : b;
    if (!t || !/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)) return { no: 'that is not a box you can type in' };
    const bad2 = stop(t); if (bad2) return bad2;
    GameMode.put(t, String(m.text ?? '').slice(0, 500), !!m.done); return { ok: 1 };
  }
  const info = () => { const a = E.get('Game.S')?.adv || {};
    return { control: on() ? 1 : 0, league: a.league ? 1 : 0, trade: window.__mega5TradeBusy || document.querySelector('#screen-trade.active') ? 1 : 0, modal: document.querySelector('#modal-root .modal, [role=dialog]') ? 1 : 0 }; };
  function tick(force) { if (!port) return; let s; try { s = JSON.stringify(info()); } catch { return; } if (force || s !== state) { state = s; say({ t: 'ls.state', ...JSON.parse(s) }); } }
  function onPort(p, ev) {
    if (p !== port) return; const m = ev.data; if (!m || typeof m !== 'object') return;
    if (m.t === 'ls.pong') { pings.get(m.id)?.(true); pings.delete(m.id); return; }
    if (m.t === 'ls.answer') { const f = offers.get(m.id); offers.delete(m.id); f?.(m); return; }
    if (m.t !== 'ls.tap' && m.t !== 'ls.type') return;
    let r; try { r = m.t === 'ls.tap' ? tap(m) : type(m); } catch (e) { r = { no: String(e?.message || e) }; }
    say({ id: m.id, ...r }); setTimeout(() => tick(), 150);
  }
  const ping = () => new Promise((res) => { const id = rid(); pings.set(id, res); if (!say({ t: 'ls.ping', id })) { pings.delete(id); res(false); return; } setTimeout(() => { if (pings.delete(id)) res(false); }, 2000); });
  let shaking = false;
  /* the first add-on port wins; another one is taken only when the old one no longer answers */
  async function hello(ev) {
    const m = ev.data; if (!m || m.t !== 'ls.hello' || m.v !== 1 || ev.source !== window || ev.origin !== location.origin || !ev.ports?.[0] || typeof m.nonce !== 'string') return;
    if (shaking) return; shaking = true;
    try {
      if (port && await ping()) return;
      const p = ev.ports[0], again = !!port; try { port?.close(); } catch (__e) { __h('83-live:close', __e); }
      for (const f of offers.values()) f({ no: 'the add-on restarted, try again' }); offers.clear(); asks.clear();
      port = p; state = ''; p.onmessage = (e) => onPort(p, e); p.start?.();
      say({ t: 'ls.ready', nonce: m.nonce, ask: 1, again: again ? 1 : 0 }); tick(true);
      if (!timer) timer = setInterval(() => tick(), 1000);
    } finally { shaking = false; }
  }
  window.addEventListener('message', hello);
  /* the phone asks for the picture: passed to the add-on, its answer goes back (10 s) */
  function offer(sdp) {
    if (typeof sdp !== 'string' || !/^v=0/.test(sdp) || sdp.length > 60_000) return Promise.resolve({ no: 'the phone sent no picture request' });
    if (!port) return Promise.resolve({ no: "the Live Screen add-on isn't in Chrome on the Mac" });
    return new Promise((res) => { const id = rid(); offers.set(id, (m) => res(m.sdp ? { sdp: String(m.sdp) } : { no: flat(m.no) || 'the add-on gave no picture' }));
      say({ t: 'ls.offer', id, sdp }); setTimeout(() => { if (offers.delete(id)) res({ no: "the Live Screen add-on didn't answer" }); }, 10_000); });
  }
  const hold = () => { GameMode.hold(); until = Date.now() + 45_000; tick(); return 'ok'; };
  const off = (end) => { until = 0; asks.clear(); GameMode.off(); if (end) say({ t: 'ls.stop' }); tick(); return 'Mega is back in charge'; };
  return { offer, hold, off, ok, on, here: () => !!port, spends, what };
})();

