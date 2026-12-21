/* ---------------------------------------------------------------------------------------------
 * 5.0 Rank Up + Pokéblocks (Command Center): every card keeps its title, rows and buttons (same data-act names, same
 * confirms), and is laid out again:
 *  - a Pokémon row becomes a cell: picture, name + rank + level, then chips (one per "·" part), buttons on the right;
 *    cells sit two to a row on the Mac (one on the phone)
 *  - a "You have: …" line becomes a label + chips
 *  - row lists without a picture (gem lists, the shop) stay one per line
 * The card's own h3 stays first, so the sub-tab split (Sub.apply) still finds each card.
 * --------------------------------------------------------------------------------------------- */
{
  const esc5 = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const chip = (h, k = '') => `<span class="n5c${k ? ' ' + k : ''}">${h}</span>`;
  const INLINE = '.rkn, i.ic, img, span[style*="inline-block"]';
  // a line of mixed text and inline elements, cut into parts at each "·"
  function segs(nodes) {
    const out = []; let cur = { h: '', k: '' };
    const push = () => { const h = cur.h.replace(/^(\s|&nbsp;)+|(\s|&nbsp;)+$/g, ''); if (h.replace(/<[^>]+>/g, '').trim() || /<(img|i )|rkn/.test(h)) out.push({ h, k: cur.k }); cur = { h: '', k: '' }; };
    const walk = (n, k) => {
      if (n.nodeType === 3) { n.textContent.replace(/Shiny Mega Raids \((Megas|Pokémon)\)/g, 'Mega Raids').replace(/ · tier (\S+) · score (\d+)/g, ' $1 $2').replace(/ tier list\b/g, ' List').split('·').forEach((p, i) => { if (i) push(); if (p.trim() && k && !cur.k) cur.k = k; cur.h += esc5(p); }); return; }
      if (n.nodeType !== 1) return;
      const el = n;
      if (el.matches('button, select, input, label, details, br')) return;
      if (el.matches(INLINE)) { cur.h += el.outerHTML; return; }
      const kk = el.matches('.ok') ? 'ok' : el.matches('.warn, .bad') ? 'warn' : el.matches('.pill.gms') ? 'gold' : el.matches('.dim, .faint, .pill') ? (k || 'mute') : k;
      if (!el.textContent.includes('·') && el.matches('.ok, .warn, .bad, .pill')) { push(); cur.h = el.innerHTML; cur.k = kk; push(); return; }
      if (!el.textContent.includes('·') && el.matches('b, strong')) { if (kk && !cur.k) cur.k = kk; cur.h += `<b>${el.innerHTML}</b>`; return; }
      for (const c of el.childNodes) walk(c, kk);
    };
    for (const n of nodes) walk(n, '');
    push(); return out;
  }
  const chips = (list) => list.map((s) => chip(s.h, s.k)).join('');
  // one Pokémon / item row -> a cell
  function cell(row) {
    const kids = [...row.children], acts = [], extra = [];
    let num = null, img = null, box = null;
    for (const k of kids) {
      if (!img && !box && k.matches('img')) img = k;
      else if (!img && !box && k.matches('b.dim')) num = k.textContent.trim();
      else if (!box && k.matches('div:not(.rr5b)')) box = k;
      else if (k.matches('.rr5b')) acts.push(...k.children);
      else acts.push(k);
    }
    if (!box) return null;
    const main = [], subs = [];
    for (const n of [...box.childNodes]) {
      if (n.nodeType === 1 && n.matches('select, .tlpanel, .gmpanel')) extra.push(n);
      else if (n.nodeType === 1 && n.matches('button')) acts.push(n);
      else if (n.nodeType === 1 && n.matches('div')) subs.push(n);
      else main.push(n);
    }
    const m = segs(main), first = m.shift();
    const act = acts.map((a) => (a.matches('button, select, a, label, input') ? a.outerHTML : a.textContent.trim() ? chip(a.innerHTML, a.matches('.ok') ? 'ok' : a.matches('.warn') ? 'warn' : 'mute') : '')).join('');
    return { pic: !!img, html: `<div class="r5m${img ? '' : ' np'}">${num ? `<span class="c5n">${esc5(num)}</span>` : ''}${img ? `<img src="${img.getAttribute('src')}" width="32" height="32">` : ''}<div class="r5b"><div class="r5t">${first ? `<span class="r5n">${first.h}</span>` : ''}${chips(m)}</div>${subs.map((s) => { const c = segs([s]); return c.length ? `<div class="r5s">${chips(c)}</div>` : ''; }).join('')}${extra.map((x) => x.outerHTML).join('')}</div>${act ? `<div class="r5a">${act}</div>` : ''}</div>` };
  }
  // "You have: 15 Big · 178 XL" -> label + chips
  function lead(el) {
    if (el.children.length && [...el.children].every((c) => c.matches('span')) && !el.textContent.includes('·')) return `<div class="r5lead">${[...el.children].map((c) => chip(c.innerHTML, 'berry')).join('')}</div>`;
    const ns = [...el.childNodes]; let label = '';
    if (ns[0]?.nodeType === 1 && ns[0].matches('b') && /:\s*$/.test(ns[0].textContent)) { label = ns[0].textContent.replace(/:\s*$/, ''); ns.shift(); }
    const c = segs(ns); if (!c.length) return '';
    return `<div class="r5lead">${label ? `<span class="r5ll">${esc5(label)}</span>` : ''}${chips(c)}</div>`;
  }
  const isRow = (el) => el.matches('.rr5, .ms5') || (/display:\s*(flex|grid)/.test(el.getAttribute('style') || '') && [...el.children].some((c) => c.matches('div')) && !el.matches('.row'));
  function card(cd) {
    const out = []; let grid = [], gridPic = false;
    const flush = () => { if (grid.length) out.push(`<div class="r5grid${gridPic ? '' : ' one'}">${grid.join('')}</div>`); grid = []; gridPic = false; };
    for (const el of [...cd.childNodes]) {
      if (el.nodeType === 3) { if (el.textContent.trim()) { flush(); out.push(esc5(el.textContent)); } continue; }
      if (el.nodeType !== 1) continue;
      if (el.matches('h3')) { out.push(el.outerHTML); continue; }
      // the same rule as How5: a long explainer line (no buttons, not a warning) goes
      if (el.matches('.dim, .note, p') && !el.matches('.warn, .bad, .ok') && !el.querySelector('button, input, select, a, [data-act], .warn, .bad, img') && el.textContent.replace(/\s+/g, ' ').trim().length >= (el.matches('.dim') ? 110 : 90)) continue;
      if (el.matches('div') && isRow(el)) { const c = cell(el); if (c) { if (grid.length && c.pic !== gridPic) flush(); gridPic = c.pic; grid.push(c.html); continue; } }
      flush();
      if (el.matches('div') && !el.matches('.lbl, .bslot') && el.querySelector('button, select, input')) { out.push(`<div class="r5keep">${el.outerHTML}</div>`); continue; }
      if (el.matches('.lbl, .bslot')) out.push(`<div class="n5l">${el.innerHTML}</div>`);
      else if (el.matches('.row, details, button, select, label, input, .note, .chips, .btns')) out.push(el.outerHTML);
      else if (el.matches('div') && [...el.children].some((c) => c.matches('div')) && !/display:\s*flex/.test(el.getAttribute('style') || '')) out.push(`<div class="r5box">${[...el.children].map((c) => (c.matches('div') && !isRow(c) ? lead(c) : c.outerHTML)).join('')}</div>`);
      else if (el.matches('div') && el.textContent.trim()) out.push(lead(el) || el.outerHTML);
      else out.push(el.outerHTML);
    }
    flush();
    cd.classList.add('r5card'); cd.removeAttribute('style'); cd.innerHTML = out.join('');
  }
  function lay(h) {
    const t = document.createElement('template'); t.innerHTML = h;
    for (const cd of [...t.content.querySelectorAll('.card')].filter((c) => !c.parentElement?.closest?.('.card'))) { try { card(cd); } catch (e) { __h('rank5:card', e); } }
    return t.innerHTML;
  }
  Views.__lay5 = lay;
  const gems4 = Views.gems, blocs4 = Views.blocs;
  Views.gems = (esc) => { const h = gems4(esc); try { return lay(h); } catch (e) { __h('rank5', e); return h; } };
  Views.blocs = (esc) => { const h = blocs4(esc); try { return lay(h); } catch (e) { __h('blocs5', e); return h; } };
}
