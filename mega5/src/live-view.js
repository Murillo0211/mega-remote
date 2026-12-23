// Live Screen - phone view for Helper. One plain script: window.LiveView = { mount(box, api), unmount() }.
// Shows the Mac's game tab live, zoomed to the part you want, and sends your taps back.
(() => {
  const CSS = `
.lsv{container-type:inline-size;position:relative;display:flex;flex-direction:column;width:100%;height:100%;min-height:0;overflow:hidden;background:var(--bg,#0f1218);color:var(--ink,#eef1f6);font:13px/1.4 var(--font,Inter,system-ui,sans-serif);-webkit-user-select:none;user-select:none;-webkit-touch-callout:none}
.lsv *{box-sizing:border-box}.lsv button{font:600 14px/1.2 var(--font,Inter,system-ui,sans-serif);color:inherit;cursor:pointer;touch-action:manipulation;margin:0}
.lsv-bar{flex:none;display:flex;align-items:center;gap:7px;padding:6px 58px 6px 12px;min-height:52px;border-bottom:1px solid var(--line,#262c3a)}
.lsv-z{border:1px solid var(--line-2,#364055);background:var(--well,#1d2230);border-radius:9px;padding:0 11px;min-height:38px;white-space:nowrap}
.lsv-z.gold{background:var(--gold,#f6c744);border-color:var(--gold,#f6c744);color:var(--on-gold,#16131f)}
.lsv button:disabled{opacity:.4}
.lsv-st{color:var(--mute,#98a2b3);min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.lsv-st.c{color:var(--acc,#58c4f0)}
.lsv-stage{position:relative;flex:1;min-height:0;overflow:hidden;background:#0c0e13;touch-action:none}
.lsv-stage canvas{position:absolute;inset:0;width:100%;height:100%;touch-action:none}
.lsv-stage video{position:absolute;left:0;top:0;width:2px;height:2px;opacity:.01;pointer-events:none}
.lsv-wait{position:absolute;inset:0;display:grid;place-items:center;color:var(--mute,#98a2b3);font-size:15px;pointer-events:none}
.lsv-ring{position:absolute;width:54px;height:54px;margin:-27px 0 0 -27px;border-radius:50%;border:3px solid var(--acc,#58c4f0);background:#58c4f033;pointer-events:none;animation:lsv-ring .45s ease-out forwards}
.lsv-ring.no{border-color:var(--bad,#ff7b7b);background:#ff7b7b33}
@keyframes lsv-ring{to{opacity:0;transform:scale(1.35)}}
.lsv-bot{flex:none;display:flex;align-items:center;gap:6px;padding:6px 12px;min-height:52px;border-top:1px solid var(--line,#262c3a)}
.lsv-chip{border:1px solid var(--line,#262c3a);background:none;border-radius:999px;padding:0 12px;min-height:36px;color:var(--mute,#98a2b3)!important;font-size:13px!important}
.lsv-chip.on{background:var(--acc-bg,#16384a);border-color:var(--acc-bd,#1f5470);color:var(--acc-2,#8fdcff)!important}
.lsv-gm{margin-left:auto;border-radius:9px;color:var(--ink,#eef1f6)!important;white-space:nowrap}
.lsv-type{flex:none;display:flex;gap:8px;padding:8px 12px;border-top:1px solid var(--line,#262c3a);background:var(--card,#181c26)}.lsv-type[hidden]{display:none}
.lsv-type input{flex:1;min-width:0;font:16px var(--font,Inter,system-ui,sans-serif);color:inherit;background:var(--well,#1d2230);border:1px solid var(--line-2,#364055);border-radius:9px;padding:0 11px;min-height:40px;-webkit-user-select:text;user-select:text}
@container (max-width:450px){.lsv-bar{padding:6px 10px;gap:5px}.lsv button.lsv-z{padding:0 8px;font-size:13px}.lsv-st{font-size:12px}.lsv-bot{padding:6px 8px;gap:4px}.lsv button.lsv-chip{padding:0 8px;font-size:12px!important}}
@container (max-width:365px){.lsv-bar{gap:4px}.lsv button.lsv-z{padding:0 6px;font-size:12px}.lsv-st{font-size:11px}.lsv-bot{padding:6px 5px;gap:3px}.lsv button.lsv-chip{padding:0 6px;font-size:11px!important}}`;
  const VIEWS = ['All', 'Battle', 'Menu', 'Items', 'Page'];
  const LATE = 1200, GAP = 6; // a tap older than 1.2 s is never pressed
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), rnd = () => Math.random().toString(36).slice(2, 10);
  let V = null;

  function mount(box, api) {
    unmount();
    const root = document.createElement('div'); root.className = 'lsv';
    root.innerHTML = `<style>${CSS}</style><div class="lsv-bar"><button class="lsv-z" data-a="exit">Exit</button><button class="lsv-z gold" data-a="ctl" disabled>Take Control</button>${api.now ? '<button class="lsv-z" data-a="now">Now</button>' : ''}<span class="lsv-st" role="status">Connecting</span></div>
<div class="lsv-stage"><video muted playsinline autoplay></video><canvas></canvas><div class="lsv-wait">Connecting To The Mac</div></div>
<form class="lsv-type" hidden><input autocomplete="off" autocapitalize="off" spellcheck="false" aria-label="Text"><button class="lsv-z gold">Done</button></form>
<div class="lsv-bot">${VIEWS.map((n) => `<button class="lsv-chip" data-v="${n}">${n}</button>`).join('')}<button class="lsv-chip lsv-gm" data-a="gm">Game Mode</button></div>`;
    box.appendChild(root);
    const $ = (s) => root.querySelector(s), stage = $('.lsv-stage'), video = $('video'), cv = $('canvas'), g = cv.getContext('2d', { alpha: false });
    const S = V = { root, dead: false, view: 'All', zoom: {}, page: null, control: false, taps: true, off: null, rtt: 1e9, wait: new Map(), slow: [], pc: null, dc: null, live: false, timers: [], tries: 0, sid: rnd(), n: 0, parts: [] };
    const say = (t) => { if (!S.dead && t) api.toast(t); };

    // ---- link ----
    async function connect() {
      const old = S.pc; S.pc = S.dc = null; try { old?.close(); } catch (e) {}
      S.live = false; S.off = null; S.rtt = 1e9;
      const pc = S.pc = new RTCPeerConnection({ iceServers: [{ urls: 'stun:stun.l.google.com:19302' }] });
      const tr = pc.addTransceiver('video', { direction: 'recvonly' });
      try { tr.receiver.jitterBufferTarget = 0; } catch (e) {} try { tr.receiver.playoutDelayHint = 0; } catch (e) {}
      const dc = S.dc = pc.createDataChannel('ls', { ordered: false, maxRetransmits: 0 });
      dc.onopen = () => { if (S.dc !== dc) return; for (let i = 0; i < 4; i++) setTimeout(ping, i * 80); if (S.control) ask({ t: 'control', on: true }); };
      dc.onclose = () => { if (S.dc === dc) lost(); };
      dc.onmessage = (e) => { if (S.dc === dc) heard(e.data); };
      pc.ontrack = (e) => { video.srcObject = new MediaStream([e.track]); video.play().catch(() => {}); };
      pc.onconnectionstatechange = () => { if (S.pc === pc && pc.connectionState === 'failed') lost(); };
      await pc.setLocalDescription(await pc.createOffer());
      if (pc.iceGatheringState !== 'complete') await new Promise((ok) => { let t = setTimeout(ok, 1200); pc.addEventListener('icecandidate', (e) => { if (!e.candidate) return ok(); clearTimeout(t); t = setTimeout(ok, e.candidate.type === 'srflx' ? 60 : 500); }); });
      const a = await api.offer(pc.localDescription.sdp);
      if (S.dead || S.pc !== pc) return;
      await pc.setRemoteDescription({ type: 'answer', sdp: typeof a === 'string' ? a : a.sdp });
    }
    function begin() { connect().catch((e) => { if (S.dead) return; status(); $('.lsv-wait').textContent = 'Not Connected'; say(String(e?.message || e)); api.gameMode(); }); }
    // the picture stopped for good (phone slept, network changed): try again by itself, twice, then Game Mode
    let losing = 0;
    function lost() {
      if (S.dead || losing) return; S.live = false; status();
      if (++S.tries > 2) { say('Live Screen lost the Mac'); api.gameMode(); return; }
      losing = S.losing = setTimeout(() => { losing = 0; if (!S.dead) begin(); }, 300);
    }
    const send = (m) => { try { if (S.dc?.readyState === 'open') { S.dc.send(JSON.stringify(m)); return true; } } catch (e) {} return false; };
    const ping = () => { const id = rnd(); S.wait.set(id, { at: Date.now() }); setTimeout(() => S.wait.delete(id), 5000); send({ t: 'ping', id }); };
    // a request goes out three times; the Mac acts on the first copy only, and never after `by`
    function ask(m) {
      return new Promise((done) => {
        const n = `${S.sid}-${++S.n}`, at = Date.now(), msg = { ...m, n, ...(S.off == null ? {} : { by: at + S.off + LATE }) };
        const timer = setTimeout(() => { S.wait.delete(n); done({ no: 'No answer from the Mac. Tap again', late: 1 }); }, LATE + 500);
        S.wait.set(n, { done: (r) => { clearTimeout(timer); S.wait.delete(n); const ms = Date.now() - at; if (ms > 700) { S.slow.push({ ms, hop: r.hop, did: r.did, at }); if (S.slow.length > 20) S.slow.shift(); } done(r); } });
        if (!send(msg)) { clearTimeout(timer); S.wait.delete(n); return done({ no: 'Live Screen is reconnecting' }); }
        setTimeout(() => S.wait.has(n) && send(msg), 50); setTimeout(() => S.wait.has(n) && send(msg), 140);
      });
    }
    function heard(raw) {
      let m; try { m = JSON.parse(raw); } catch (e) { return; }
      S.heard = Date.now();
      if (m.t === 'pong') { const w = S.wait.get(m.id); if (!w) return; S.wait.delete(m.id); const rtt = Date.now() - w.at; if (rtt <= S.rtt + 5) { S.rtt = rtt; S.off = m.now + rtt / 2 - Date.now(); } }
      else if (m.t === 'did') S.wait.get(m.n)?.done?.(m);
      else if (m.t === 'page') { const was = S.page; S.page = m; if (was && was.mega === false && m.mega) say('Add-on Reconnected'); status(); draw(); }
      else if (m.t === 'taps') { S.taps = m.on; status(); }
      else if (m.t === 'gone') { S.field = null; $('.lsv-type').hidden = true; }
    }
    S.timers.push(setInterval(() => { if (document.hidden) return; ping(); if (S.live && Date.now() - S.heard > 7000) lost(); }, 2000));
    const onVis = () => { if (document.hidden) return; video.play().catch(() => {}); if (S.live && (S.pc?.connectionState !== 'connected' || Date.now() - (S.heard || 0) > 14000)) { S.tries = 0; lost(); } };
    document.addEventListener('visibilitychange', onVis); S.onVis = onVis;

    // ---- picture ----
    // one canvas; each part is a piece of the Mac's page (in page pixels) and where it goes on the phone
    const boxes = () => { const p = S.page || { w: video.videoWidth || 1600, h: video.videoHeight || 900 }; const page = { x: 0, y: 0, w: p.w, h: p.h }; return { page, Page: page, Battle: p.battle, Menu: p.menu, Items: p.items, main: p.main || page, modal: p.modal }; };
    function lay() {
      const W = stage.clientWidth, H = stage.clientHeight, b = boxes(); let v = S.view;
      if (v !== 'All' && !b[v]) v = 'All';
      S.shown = v;
      if (v === 'All' && b.modal) return [fit('modal', b.modal, 0, 0, W, H, 'in')]; // a game window is open: that is what matters
      if (v !== 'All') return [fit(v, b[v], 0, 0, W, H, v === 'Battle' ? 'tall' : v === 'Page' ? 'in' : 'wide')];
      const top = b.Battle || b.main, low = [b.Menu, b.Items].filter(Boolean), th = Math.min(Math.round(W * top.h / top.w), low.length ? Math.round(H * .6) : H);
      const parts = [fit('top', top, 0, 0, W, th, 'in')], y = th + 4, w = (W - GAP * (low.length - 1)) / (low.length || 1);
      low.forEach((q, i) => parts.push(fit(i ? 'r' : 'l', q, i * (w + GAP), y, w, H - y, 'wide')));
      return parts;
    }
    function fit(id, src, x, y, w, h, how) {
      const small = Math.min(w / src.w, h / src.h), base = how === 'in' ? small : how === 'wide' ? w / src.w : Math.max(small, h / src.h);
      const z = S.zoom[id] ||= { k: 1, px: null, py: 0 }, k = clamp(base * z.k, small, Math.max(base, small) * 5); z.k = k / base;
      const iw = src.w * k, ih = src.h * k;
      if (z.px == null) z.px = how === 'tall' ? (w - iw) : 0; // the fight opens on your side of the field, as in the approved look
      const px = iw <= w ? (w - iw) / 2 : clamp(z.px, w - iw, 0), py = ih <= h ? (how === 'wide' ? 0 : (h - ih) / 2) : clamp(z.py, h - ih, 0);
      if (iw > w) z.px = px; if (ih > h) z.py = py;
      return { id, src, x, y, w, h, k, px, py, iw, ih, base };
    }
    function draw() {
      if (S.dead) return;
      const W = stage.clientWidth, H = stage.clientHeight; if (!W || !H) return;
      const d = Math.min(devicePixelRatio || 1, 3), cw = Math.round(W * d), ch = Math.round(H * d);
      if (cv.width !== cw || cv.height !== ch) { cv.width = cw; cv.height = ch; }
      g.setTransform(d, 0, 0, d, 0, 0); g.fillStyle = '#0c0e13'; g.fillRect(0, 0, W, H);
      S.parts = lay(); chips();
      const vw = video.videoWidth, vh = video.videoHeight; if (!vw || video.readyState < 2) return;
      // the stream can carry black edges for a moment after the Mac window changes size
      const p = boxes().page, f = Math.min(vw / p.w, vh / p.h), ox = (vw - p.w * f) / 2, oy = (vh - p.h * f) / 2;
      for (const t of S.parts) {
        const x0 = Math.max(0, -t.px) / t.k, y0 = Math.max(0, -t.py) / t.k, sw = Math.min(t.w, t.iw) / t.k, sh = Math.min(t.h, t.ih) / t.k;
        g.drawImage(video, ox + (t.src.x + x0) * f, oy + (t.src.y + y0) * f, sw * f, sh * f, t.x + Math.max(0, t.px), t.y + Math.max(0, t.py), sw * t.k, sh * t.k);
      }
    }
    function frame() {
      if (S.dead) return;
      if (video.videoWidth && !S.live && S.pc?.connectionState === 'connected') { S.live = true; $('.lsv-wait').hidden = true; $('.lsv-wait').style.display = 'none'; status(); if (!S.told) { S.told = true; api.ready?.(); } setTimeout(() => { if (S.live) S.tries = 0; }, 20000); }
      draw(); next();
    }
    const next = () => (video.requestVideoFrameCallback ? video.requestVideoFrameCallback(frame) : requestAnimationFrame(frame));
    const chips = () => { const b = boxes(); for (const c of root.querySelectorAll('[data-v]')) { const v = c.dataset.v; c.classList.toggle('on', v === (S.shown || S.view)); c.disabled = v !== 'All' && !b[v]; } };
    function status() {
      const e = $('.lsv-st'), c = $('[data-a=ctl]'), st = S.page?.state || {};
      c.disabled = !S.live || S.turning; c.textContent = S.control ? 'Give Back to Mega' : 'Take Control'; c.classList.toggle('gold', !S.control);
      e.textContent = !S.live ? 'Connecting' : !S.taps ? 'Phone Taps Off' : st.league ? 'Elite League' : st.trade ? 'Trade Open' : S.control ? 'You Control' : 'Watching'; e.classList.toggle('c', S.control && S.live);
    }

    // ---- fingers ----
    const at = (e) => { const r = stage.getBoundingClientRect(); return { x: (e.clientX - r.left) * stage.clientWidth / r.width, y: (e.clientY - r.top) * stage.clientHeight / r.height }; };
    const partAt = (q) => S.parts.find((t) => q.x >= t.x && q.x < t.x + t.w && q.y >= t.y && q.y < t.y + t.h);
    const toPage = (t, q) => { const x = (q.x - t.x - t.px) / t.k, y = (q.y - t.y - t.py) / t.k; return x < 0 || y < 0 || x >= t.src.w || y >= t.src.h ? null : { x: Math.round((t.src.x + x) * 10) / 10, y: Math.round((t.src.y + y) * 10) / 10 }; };
    const ring = (q, no) => { const r = document.createElement('i'); r.className = 'lsv-ring' + (no ? ' no' : ''); r.style.left = q.x + 'px'; r.style.top = q.y + 'px'; stage.appendChild(r); setTimeout(() => r.remove(), 460); };
    const fingers = new Map(); let one = null, two = null;
    cv.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'mouse' && e.button) return;
      e.preventDefault(); try { cv.setPointerCapture(e.pointerId); } catch (x) {}
      const q = at(e); fingers.set(e.pointerId, q);
      if (fingers.size === 1) { const t = partAt(q); one = t && { id: e.pointerId, part: t.id, from: q, last: q, at: Date.now(), moved: false, start: toPage(t, q) }; }
      else if (fingers.size === 2) { one = null; const [a, b] = [...fingers.values()], mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; pinchFrom(mid, Math.hypot(a.x - b.x, a.y - b.y)); }
      else two = null;
    });
    function pinchFrom(mid, dist) {
      let t = partAt(mid); if (!t) return;
      const spot = toPage(t, mid) || { x: t.src.x + t.src.w / 2, y: t.src.y + t.src.h / 2 };
      // pinching one part of All opens that part on its own
      if (S.shown === 'All' && t.id !== 'modal') { const b = boxes(); setView(t.src === b.Battle ? 'Battle' : t.src === b.Menu ? 'Menu' : t.src === b.Items ? 'Items' : 'Page'); t = S.parts[0]; }
      two = { part: t.id, dist: Math.max(20, dist), k: S.zoom[t.id].k, spot };
    }
    cv.addEventListener('pointermove', (e) => {
      if (!fingers.has(e.pointerId)) return; const q = at(e); fingers.set(e.pointerId, q);
      if (two && fingers.size === 2) {
        const [a, b] = [...fingers.values()], z = S.zoom[two.part]; z.k = two.k * Math.hypot(a.x - b.x, a.y - b.y) / two.dist;
        const t = lay()[0]; z.px = (a.x + b.x) / 2 - t.x - (two.spot.x - t.src.x) * t.k; z.py = (a.y + b.y) / 2 - t.y - (two.spot.y - t.src.y) * t.k; draw(); return;
      }
      if (!one || one.id !== e.pointerId) return;
      if (!one.moved && Math.hypot(q.x - one.from.x, q.y - one.from.y) < 10) return;
      one.moved = true; const t = S.parts.find((p) => p.id === one.part); if (!t) return;
      const z = S.zoom[t.id]; let dx = q.x - one.last.x, dy = q.y - one.last.y; one.last = q;
      // first slide the zoomed picture; once it is at its edge, scroll the game itself
      if (t.iw > t.w + 1) { const p = clamp(t.px + dx, t.w - t.iw, 0); dx -= p - t.px; z.px = p; }
      if (t.ih > t.h + 1) { const p = clamp(t.py + dy, t.h - t.ih, 0); dy -= p - t.py; z.py = p; }
      if (S.control && one.start) scroll(one.start, -dx / t.k, -dy / t.k);
      draw();
    });
    let sc = null, scBusy = false;
    async function scroll(p, dx, dy) {
      if (Math.abs(dx) + Math.abs(dy) < .5) return; if (sc) { sc.dx += dx; sc.dy += dy; } else sc = { ...p, dx, dy };
      if (scBusy) return; scBusy = true;
      while (sc && !S.dead) { const m = sc; sc = null; await ask({ t: 'scroll', ...m }); }
      scBusy = false;
    }
    const up = (e) => {
      if (!fingers.delete(e.pointerId)) return; two = null;
      const o = one; if (!o || o.id !== e.pointerId) return; one = null;
      if (e.type === 'pointercancel' || o.moved || Date.now() - o.at > 700) return;
      if (o.start) tap(o.from, o.start);
    };
    cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
    root.addEventListener('contextmenu', (e) => e.preventDefault());

    let tapping = false;
    async function tap(q, p) {
      if (!S.live) return;
      if (!S.control) { ring(q, true); return say('Tap Take Control First'); }
      if (tapping) return; tapping = true; ring(q);
      try {
        const r = await ask({ t: 'tap', ...p });
        if (r.confirm) { tapping = false; if (await api.confirm(r.confirm)) { const a = await api.ok(r.id); if (a !== 'ok') say(String(a || 'Mega said no')); } return; }
        if (r.no) { ring(q, true); return say(r.no); }
        typing(r.field);
      } finally { tapping = false; }
    }
    function typing(f) { const w = $('.lsv-type'), i = w.querySelector('input'); w.hidden = !f; S.field = !!f; if (f) { i.value = f.value || ''; i.inputMode = /^(numeric|decimal|number|tel)$/.test(f.kind) ? 'decimal' : 'text'; i.focus(); } else i.blur(); }
    let words = null, wBusy = false;
    async function write(text, done) {
      words = { text, done: !!(done || words?.done) }; if (wBusy) return; wBusy = true;
      while (words && !S.dead) { const m = words; words = null; const r = await ask({ t: 'type', ...m }); if (r.no) say(r.no); else if (m.done) typing(null); }
      wBusy = false;
    }
    $('.lsv-type input').addEventListener('input', (e) => write(e.target.value));
    $('.lsv-type').addEventListener('submit', (e) => { e.preventDefault(); write($('.lsv-type input').value, true); });

    // ---- buttons ----
    function setView(v) { S.view = v; for (const k of Object.keys(S.zoom)) delete S.zoom[k]; draw(); }
    async function control(on) {
      if (S.turning) return; S.turning = true; status();
      try {
        if (on) { await api.control(true); const r = await ask({ t: 'control', on: true }); if (r.no) { say(r.no); await api.control(false); } else S.control = true; }
        else { S.control = false; typing(null); await ask({ t: 'control', on: false }); await api.control(false); }
      } catch (e) { say(String(e?.message || e)); }
      S.turning = false; if (!S.dead) status();
    }
    root.addEventListener('click', (e) => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.v) return setView(b.dataset.v);
      const a = b.dataset.a; if (a === 'exit') api.exit(); else if (a === 'gm') api.gameMode(); else if (a === 'now') api.now(); else if (a === 'ctl') control(!S.control);
    });
    S.ro = new ResizeObserver(draw); S.ro.observe(stage);
    S.bye = () => { send({ t: 'control', on: false, n: `${S.sid}-${++S.n}` }); send({ t: 'bye' }); };
    addEventListener('pagehide', S.bye);
    chips(); next(); begin();
    return { slow: () => S.slow.slice(), stats: () => S.pc?.getStats() };
  }
  function unmount() {
    const S = V; if (!S) return; V = null; S.dead = true; clearTimeout(S.losing);
    S.timers.forEach(clearInterval); S.ro?.disconnect(); document.removeEventListener('visibilitychange', S.onVis); removeEventListener('pagehide', S.bye);
    S.bye?.(); const pc = S.pc; setTimeout(() => { try { pc?.close(); } catch (e) {} }, 250); S.root.remove();
  }
  window.LiveView = { mount, unmount };
})();
