/* ---------------------------------------------------------------------------------------------
 * 5.0 Settings: every card folded by default (as before), and its folded header now says where it stands
 * (On / Off, "3 of 5 On", or its first value). Inside, the same 5.0 layout as Rank Up: rows, chips, switches.
 * Same switches and buttons (data-act, data-ask) as 4.0.19.
 * --------------------------------------------------------------------------------------------- */
{
  const engine4 = Views.engine;
  function sum(cd) {
    const boxes = [...cd.querySelectorAll('input[type="checkbox"]')];
    if (boxes.length === 1) return boxes[0].checked ? ['On', 'live'] : ['Off', 'mute'];
    if (boxes.length > 1) { const n = boxes.filter((b) => b.checked).length; return [`On · ${n} of ${boxes.length}`, n ? 'acc' : 'mute']; }
    const v = cd.querySelector('.row .v'); const t = v ? v.textContent.replace(/\s+/g, ' ').trim() : '';
    return t && t.length <= 30 ? [t, /fail|not |could not|off/i.test(t) ? 'warn' : 'mute'] : null;
  }
  function lay(h) {
    const t = document.createElement('template'); t.innerHTML = h;
    for (const cd of [...t.content.querySelectorAll('.card')].filter((c) => !c.parentElement?.closest?.('.card'))) {
      const h3 = cd.querySelector(':scope > h3'); const s = h3 && sum(cd);
      if (s) h3.insertAdjacentHTML('beforeend', ` <span class="n5c ${s[1]} s5sum">${s[0].replace(/&/g, '&amp;').replace(/</g, '&lt;')}</span>`);
    }
    const html = t.innerHTML;
    return Views.__lay5 ? Views.__lay5(html) : html;
  }
  Views.engine = (w, esc) => { const h = engine4(w, esc); try { return lay(h); } catch (e) { __h('settings5', e); return h; } };
}
