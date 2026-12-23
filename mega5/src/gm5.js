  /* 5.1.2 (Jimmy, Dec 22 2026: "Let's just go back to game mode. Put all the enchantments you had for it"): faster copies.
     - every element keeps one number for good, so one new thing on the page no longer changes the rest of the copy
     - the page and the fight are copied again only when they changed (a MutationObserver); the page at least once a second,
       for what makes no mutation (hover styles, small canvases)
     - a tap brings the new picture back in its own answer */
  const idOf = new WeakMap(), BOOT = Math.random().toString(36).slice(2, 8); let nextId = 0;
  let page = null, fight = null, dirtyP = true, dirtyA = true, obs = null, askedAt = 0, wake = null;
  const gone = new Map(); // number -> element that left the page in the last 15 s: a tap may still name it
  const swap = (was, map) => { const t = Date.now(); for (const [i, e] of was || []) if (!map.has(i)) { gone.delete(i); gone.set(i, { e, t }); } for (const [i, x] of gone) { if (t - x.t < 15_000) break; gone.delete(i); } };
  const outer = (n) => (n.nodeType === 1 ? n : n.parentElement);
  function note(list) {
    for (const r of list) {
      const t = outer(r.target); if (!t || t.closest('#mega-alakazam,#mega-topline')) continue;
      if (page?.arenaEl?.contains(t)) dirtyA = true; else dirtyP = true;
    }
    if ((dirtyP || dirtyA) && wake) { wake(); wake = null; }
  }
  const touch = () => { dirtyP = true; };
  function look() { // on while the phone asks for copies, off a minute after
    askedAt = Date.now(); if (obs) { note(obs.takeRecords()); return; }
    obs = new MutationObserver(note); obs.observe(document.documentElement, { subtree: true, childList: true, attributes: true, characterData: true });
    for (const e of ['input', 'change']) document.addEventListener(e, touch, true); window.addEventListener('resize', touch); dirtyP = dirtyA = true;
    const t = setInterval(() => { if (Date.now() - askedAt < 60_000) return; clearInterval(t); obs.disconnect(); obs = null; page = fight = null; gone.clear(); for (const e of ['input', 'change']) document.removeEventListener(e, touch, true); window.removeEventListener('resize', touch); }, 10_000);
  }
  // pieces are cut where the element numbers say so: a change moves the cuts near it, not every cut after it
  const pieces = (html) => { const out = []; let cur = ''; for (const t of html.split(/(?=<div )/)) { const n = +(/^<div data-gm="(\d+)"/.exec(t)?.[1] || 1); if (cur && ((n % 5 === 0 && cur.length >= 300) || cur.length >= 3000)) { out.push(cur); cur = ''; } cur += t; } if (cur) out.push(cur); return out; };
  function fresh() {
    look(); const now = Date.now();
    if (!page || dirtyP || page.cv || now - page.at > 1000) {
      dirtyP = false; const s = serPage(), same = page && page.html === s.html; swap(page?.map, s.map);
      page = { ...s, at: now, h: same ? page.h : hash(s.html), cs: same ? page.cs : pieces(s.html), n: same ? page.n : ++frame };
      if (!same) dirtyA = true;
    }
    if (dirtyA) { dirtyA = false; const f = page.arenaEl?.isConnected ? serArena(page.arenaEl) : null, j = f ? JSON.stringify(f.a) : ''; if (!fight || fight.j !== j) fight = { map: fight?.map, j, h: j ? hash(j) : '0', a: f?.a || null, n: ++frame }; swap(fight.map, f?.map || new Map()); fight.map = f?.map || null; }
    return Math.max(page.n, fight?.n || 0);
  }
  const sent = new Map(); // the last copies the phone may still hold: hash -> pieces
  function get(h, ah = '', watch = false, diff = 0, keep = false) {
    let gone = 0; if (!watch) { if (keep && !on()) gone = 1; else { if (!on() || !keep) tapAt = Date.now(); hold(); try { UI.fold(true); } catch (__e) { __h('82-gamemode:fold', __e); } } }
    const f = fresh(), out = { f, s: BOOT, bt: fight?.a ? 1 : 0, ctl: on() ? 1 : 0 }; if (gone) out.gone = 1;
    if ((fight?.h || '0') !== ah) { out.a = fight?.a || null; out.ah = fight?.h || '0'; }
    if (page.h === h) { out.same = 1; return out; }
    out.h = page.h; const cs = page.cs, base = h && sent.get(h);
    sent.delete(page.h); sent.set(page.h, cs); if (sent.size > 6) sent.delete(sent.keys().next().value);
    if (!diff) { out.html = page.html; return out; }
    if (!base) { out.cs = cs; return out; }
    if (+diff < 2) { const ch = {}; for (let i = 0; i < cs.length; i += 1) if (cs[i] !== base[i]) ch[i] = cs[i]; out.n = cs.length; out.ch = ch; return out; } // a Helper from before 5.1.2
    const at = new Map(); base.forEach((c, i) => { if (!at.has(c)) at.set(c, i); });
    const r = []; let run = null; for (const c of cs) { if (run && base[run[0] + run[1]] === c) { run[1] += 1; continue; } const i = at.get(c); if (i == null) { run = null; r.push(c); } else r.push(run = [i, 1]); }
    out.b = h; out.r = r; return out;
  }
  // the thing itself; if the game drew that spot again meanwhile, its one exact double
  const looks = (e) => `${e.tagName}|${e.className?.baseVal ?? e.className}|${e.id}|${(e.textContent || '').trim()}|${[...e.attributes].filter((a) => a.name.startsWith('data-') || a.name === 'aria-label').map((a) => a.name + '=' + a.value).join()}`;
  function twin(el) { const w = looks(el), c = [...document.getElementsByTagName(el.tagName)].filter((x) => x.getClientRects().length && !x.closest('#mega-alakazam,#mega-topline') && looks(x) === w); return c.length === 1 && ((el.textContent || '').trim() || el.id || el.getAttribute('aria-label') || Object.keys(el.dataset).length) ? c[0] : null; }
  function find(f, i) {
    const k = +String(i).replace(/^a/, ''); let el = page?.map.get(k) || fight?.map?.get(k) || gone.get(k)?.e || null;
    if (el && !el.isConnected) el = twin(el);
    if (!el) throw new Error('the screen changed - tap again'); return el;
  }
  const quiet = (ms) => new Promise((r) => setTimeout(r, ms));
  // after a press: wait for the game to draw (0.12 s at most), then copy
  async function after(a) { if (obs) note(obs.takeRecords()); if (!dirtyP && !dirtyA) await Promise.race([new Promise((r) => { wake = r; }), quiet(120)]); wake = null; await quiet(15); return get(String(a.h || ''), String(a.ah || ''), !!a.w, 2, !!a.k); }
  const asks = new Map(); let tapAt = 0;
  const why = (el) => { const b = LiveScreen.stop(el); if (b) throw new Error(b.blocked || b.no); };
  // one tap from the phone: checked, pressed once, answered with the new picture. Whatever spends is only named, and waits for the yes (ok)
  async function act(a, go) {
    if (a.k && !on()) return { r: 'gone' };
    if (a.t && Date.now() - a.t > 20_000) throw new Error('that tap came too late, tap again');
    hold(); tapAt = Date.now(); const r = go(); if (r?.ask) return { r: 'ok', d: r }; return { r: 'ok', d: await after(a) };
  }
  const tapNew = (a) => act(a, () => {
    const el = find(a.f, a.i); why(el);
    if (!LiveScreen.spends(el)) { const r = el.getBoundingClientRect(); press(el, r.left + r.width / 2, r.top + r.height / 2); return null; }
    const id = crypto.randomUUID(), text = LiveScreen.what(el); asks.set(id, { el, text, at: Date.now() }); if (asks.size > 10) asks.delete(asks.keys().next().value); return { ask: text, id };
  });
  // the yes: same button, same words, same price, within 30 s, once
  const ok = (a) => act(a, () => {
    const q = asks.get(String(a.id)); asks.delete(String(a.id)); if (!q) throw new Error('that was already answered, tap again');
    if (Date.now() - q.at > 30_000) throw new Error('too late, tap again');
    const el = q.el.isConnected ? q.el : twin(q.el); if (!el || !LiveScreen.spends(el) || LiveScreen.what(el) !== q.text) throw new Error('the screen changed, tap again'); why(el);
    Log.add(`Game Mode: ${q.text}`); const r = el.getBoundingClientRect(); press(el, r.left + r.width / 2, r.top + r.height / 2); return null;
  });
