/* 5.0 Pokédex page for one Pokémon: the header across the top, then its cards in two columns (Yours, Shiny, Ways,
 * Tier Lists first). Same cards and buttons as 4.0.19; only the order and the layout change. */
{
  const base = Views.dexDetail;
  const order = [/^yours/, /shiny/, /way|best way/, /tier list/];
  function lay(h) {
    const t = document.createElement('template'); t.innerHTML = h;
    const kids = [...t.content.children];
    const top = kids.filter((k) => k.matches('.d5back, .d5hero')), rest = kids.filter((k) => !top.includes(k));
    const rank = (c) => { const s = (c.querySelector('h3')?.textContent || '').toLowerCase(); const i = order.findIndex((r) => r.test(s)); return i < 0 ? 9 : i; };
    rest.sort((a, b) => rank(a) - rank(b));
    return top.map((x) => x.outerHTML).join('') + `<div class="d5cols">${rest.map((x) => x.outerHTML).join('')}</div>`;
  }
  Views.dexDetail = (id, esc) => { const h = base(id, esc); try { return lay(h); } catch (e) { __h('dex5', e); return h; } };
}
