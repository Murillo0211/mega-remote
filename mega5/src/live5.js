/* ---------------------------------------------------------------------------------------------
 * Live Screen (Jimmy, Dec 21 2026: "A"; Dec 22: "You can also now do the live view"): the game's real picture on the
 * phone, sent by a small Chrome add-on. The add-on never touches the game: every tap and every typed letter comes to
 * Mega over a private port, goes through the same checks as Game Mode (guard: passwords, "Two saves found", release),
 * and is pressed here. Anything that spends waits for a yes that comes over the paired phone link (ls.ok), never over
 * the port. Taps count only while the phone holds control (ls.hold, 45 s).
 * ------------------------------------------------------------------------------------------- */
const LiveScreen = (() => {
  const E = Engine; let port = null, until = 0, state = '', timer = null;
  const asks = new Map(), pings = new Map(), offers = new Map(), seen = new Set();
  const on = () => Date.now() < until && GameMode.on();
  const say = (m) => { try { port?.postMessage(m); return !!port; } catch (__e) { __h('83-live:say', __e); return false; } };
  const rid = () => crypto.randomUUID();
  const flat = (s) => String(s || '').replace(/\s+/g, ' ').trim();
  /* what a thing is called: its text, else its aria-label, else its title */
  const names = (el) => [el.textContent, el.getAttribute?.('aria-label'), el.getAttribute?.('title')].map((x) => flat(x));
  const label = (el) => (names(el).find(Boolean) || '').slice(0, 80);
  const PRESS = 'button,a[href],[role=button],[role=tab],[role=menuitem],[role=checkbox],[role=switch],input,select,textarea,label,summary,[onclick]';
  /* the button under a point: a real one, else the outermost thing with a hand cursor (the add-on uses the same rule) */
  function box(el) { const c = el.closest(PRESS); if (c) return c; let hit = null; for (let n = el; n && n !== document.body; n = n.parentElement) { if (getComputedStyle(n).cursor === 'pointer') hit = n; else if (hit) break; } return hit || el; }
  /* the add-on names what it saw (text · aria-label · title, first 80 letters); the same thing must still be there. Spaces and capitals don't
     count (the game's styles change both); timers may have moved on, but on a button that spends every digit has to match. */
  function same(el, want, exact) {
    const f = (s) => { const x = s.replace(/\s+/g, '').toLowerCase(); return exact ? x : x.replace(/\d+/g, '#'); }, w = f(flat(want).slice(0, 80)), opts = [];
    for (const x of new Set([el, box(el)])) for (const t of [x.innerText, x.textContent]) { const n = [t, x.getAttribute('aria-label'), x.getAttribute('title'), /^(button|submit)$/i.test(x.type || '') ? x.value : ''].map(flat).filter(Boolean); opts.push(flat(n.join(' · ')).slice(0, 80), (n[0] || '').slice(0, 80)); }
    return w ? opts.some((o) => o && f(o) === w) : !opts.some(Boolean);
  }
  /* game v0.6.311: every button that spends (money, coins, Tower points, Shards, gems, candies, Pokéblocks, stones, plates) */
  const SPEND_AT = '.buy,.mk-go,[data-buy],[data-tw-buy],[data-ug-buyslot],[data-ug-reroll],[data-raid-reroll],.sell,.cs-start,.cs-lever,.cs-auto,.cs-reels,.dc-candy,.evo-btn,.mega-btn,.rk-btn,.gt-give,[data-price],.cs-shop button,[data-ug-geode],[data-ug-all],.gm-base:not(.off),.gift-go';
  const SPEND_SAY = /₽|^(buy|sell|purchase|fuse|re-?roll|unlock|spin|feed|spend|exchange|evolve|mega evolve|rank up|rank [ivx\d]+|give|offer|trade|post|confirm|put (up|on))\b|^(×|x)?\s*[\d,. ]+\s*(gems?|coins?|shards?|points?)$|^(acheter|vendre|fusionner|relancer|débloquer|lancer|donner|échanger|proposer|évoluer|confirmer)/i;
  const TABS = '#tabs,#side,[class*=tabs],[role=tab],[role=tablist]'; /* pages and tabs only open something, whatever they are called (Gems, Trades, Buy) */
  const COSTS = /₽|\b(gems?|cand(y|ies)|coins?|shards?|points?|stones?|plates?|pokéblocks?|tickets?|cost|spend)\b|gemmes?|bonbons?|jetons?|éclats?|plaques?|pierres?|pokéblocs?/i;
  function spends(el) {
    const b = box(el); if (b.closest('.bag-cell[data-k]')) return false; /* using a berry is free (Jimmy, Dec 19) */
    if (b.matches('input,select,textarea') && !/^(button|submit)$/i.test(b.type || '')) return false;
    if (b.closest('.cs-auto[aria-pressed=true]')) return false; /* stopping Auto Spin costs nothing */
    if (b.closest(SPEND_AT)) return true;
    if (!b.matches('button,a,[role=button]')) return false;
    if (b.closest(TABS) && !/₽/.test(label(b))) return false;
    if (SPEND_SAY.test(label(b))) return true;
    const m = b.closest('.modal,[role=dialog]');
    if (m && b.closest('.modal-actions') && !b.classList.contains('ghost')) return COSTS.test(flat(m.textContent));
    return !!(b.closest('.dc-mine,.dexcard-modal') && b.classList.contains('btn') && b.querySelector('img')); /* a stone or another item used from a Pokémon's card */
  }
  /* "Buy ×10 · Great Ball · 6,000 ₽": the button, what it is for, the price next to it */
  /* Game Corner price: slots show "250 ₽"; the other two show only a number, which is Coins */
  const betOf = (st) => { const t = flat(st?.querySelector('.cs-betv')?.textContent); return t && !/₽/.test(t) ? t + ' Coins' : t; };
  function what(el) {
    const gm = box(el).closest('.gm-base'); /* the Pokémon under a ready Mega Stone: one tap Mega Evolves it (UI Reviewer, 5.1.0 rev 1) */
    if (gm) { const m = everyMon().find((x) => String(x.uid) === gm.dataset.base), st = flat(gm.closest('.gm-hero')?.querySelector('.gm-facts .dc-fact span')?.textContent); return `Mega Evolve ${m ? CopyId.full(m) : 'this Pokémon'} · uses ${st || 'its Mega Stone'}`.slice(0, 160); }
    const au = box(el).closest('.cs-auto'); /* Game Corner: Auto Spin keeps paying; the price is on the spin button beside it (UI Reviewer, rev 3) */
    if (au && au.getAttribute('aria-pressed') !== 'true') { const st = au.closest('.cs-controls'), bv = betOf(st), ql = flat(st?.querySelector('.cs-mult')?.textContent); return `Auto Spin · ${bv || 'the price shown'} each spin${ql ? ` (${ql})` : ''} · keeps paying until you stop it`; }
    const ge = box(el).closest('[data-ug-geode]'); if (ge) return `Break 1 ${flat(ge.querySelector('small')?.textContent) || 'Geode'} · you have ${flat(ge.querySelector('.ug-vgeo-q')?.textContent).replace(/^×/, '') || '?'}`;
    const sp = box(el).closest('.cs-controls .cs-start'); if (sp) return `Spin once · ${betOf(sp.closest('.cs-controls')) || 'the price shown'}`;
    const b = box(el), it = b.closest('.sh-item,.ug-shop-item,.mk-row,[data-id]'), m = b.closest('.modal,[role=dialog]');
    const name = flat(it?.querySelector('h4,h3,b')?.textContent) || flat(m?.querySelector('h2,h3,h4,.dc-name,.rk-name,b')?.textContent);
    const qty = flat(it?.querySelector('.seg .on')?.textContent), cost = flat(it?.querySelector('.sh-price .total,.total')?.textContent);
    const gems = m ? [...m.querySelectorAll('.rk-g')].map((g) => ({ n: +flat(g.querySelector('.rk-cnt')?.textContent) || 0, k: g.dataset.k || '' })).filter((g) => g.n > 0).map((g) => `${g.n} ${sfGem(g.k)}`).join(', ') : '';
    let gem = ''; try { gem = b.matches('.dc-candy') || /^\d/.test(label(b)) ? flat(b.title || b.getAttribute('aria-label')) : ''; } catch { gem = ''; }
    const unit = b.matches('[data-buy],[data-ug-buyslot]') && /^[\d,. ]+$/.test(label(b)) ? ' Shards' : b.matches('[data-price]') ? ' Coins' : '', L = [(b.matches('.dc-candy-max') ? 'Max Candies' : gem || label(b)) + unit || flat(b.closest('[aria-label]')?.getAttribute('aria-label')) || 'This button', name, qty, cost, gems].filter(Boolean);
    return [...new Set(L)].filter((x, i, a) => !a.some((y, j) => j < i && y.includes(x))).join(' · ').slice(0, 160);
  }
  const sfGem = (k) => { try { return GemFocus.label(k) || k; } catch { return k; } };
  const at = (x, y) => (Number.isFinite(+x) && Number.isFinite(+y) ? document.elementFromPoint(+x, +y) : null);
  /* null = fine to press; else why not */
  function stop(el) {
    if (!el || el === document.body || el === document.documentElement) return { no: 'nothing to press there' };
    if (el.closest('#mega-alakazam,#mega-topline,[id^="mega-"]')) return { blocked: "Mega's own buttons: use Helper" };
    if (el.closest('iframe')) return { blocked: 'that part stays on the Mac' };
    if ([...document.querySelectorAll('.modal,[role=dialog]')].some((d) => d.getClientRects().length && (d.matches('.cl-modal') || d.querySelector('.cl-modal') || /two (?:saves|games) found|deux (?:sauvegardes|parties) trouv/i.test(d.textContent || '')))) return { blocked: '"Two games found" stays on the Mac' };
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
    const menu = !!el.closest(TABS) && !cost;
    if (cost || (m.ask && !menu)) {
      const text = cost ? what(el) : flat(m.ask).slice(0, 160) || what(el);
      asks.set(m.id, { el, b: box(el), sees: what(el), label: label(box(el)), x: +m.x, y: +m.y, at: Date.now(), text }); if (asks.size > 20) asks.delete(asks.keys().next().value);
      return { confirm: text };
    }
    return { ok: 1, go: () => { if (el.isConnected) GameMode.press(el, +m.x, +m.y); } };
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
    const { go, ...a } = r; say({ id: m.id, ...a }); /* the answer first: a press can keep the page busy longer than the add-on waits */
    setTimeout(() => { try { go?.(); } catch (e) { __h('83-live:press', e); } }, 0); setTimeout(() => tick(), 200);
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
    look = Date.now() + 45_000; fold(true);
    return new Promise((res) => { const id = rid(); offers.set(id, (m) => res(m.sdp ? { sdp: String(m.sdp) } : { no: flat(m.no) || 'the add-on gave no picture' }));
      say({ t: 'ls.offer', id, sdp }); setTimeout(() => { if (offers.delete(id)) res({ no: "the Live Screen add-on didn't answer" }); }, 10_000); });
  }
  /* while the phone looks, Mega's panel folds so the game has the Mac's whole width; it opens again once the phone is gone (45 s) */
  let look = 0; const fold = (v) => { try { UI.fold(v); } catch (__e) { __h('83-live:fold', __e); } };
  setInterval(() => { if (Date.now() > look) fold(false); }, 5000);
  /* keep = the phone still holds control: it renews, but never takes control back once Mega has it (a phone that slept; Helper Reviewer, 5.1.0) */
  const hold = (watch, keep) => { look = Date.now() + 45_000; fold(true); if (keep && !on()) { tick(); return 'gone'; } if (!watch) { GameMode.hold(); until = Date.now() + 45_000; } tick(); return 'ok'; };
  const off = (end) => { until = 0; asks.clear(); GameMode.off(); if (end) { look = 0; fold(false); say({ t: 'ls.stop' }); } tick(); return 'Mega is back in charge'; };
  return { offer, hold, off, ok, on, here: () => !!port, spends, what };
})();

