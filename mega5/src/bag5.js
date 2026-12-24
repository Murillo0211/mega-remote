/* ---------------------------------------------------------------------------------------------
 * 5.1.7 Bag (Jimmy, Dec 24 2026: "a very quick area where I can check my currency and bag. All in one quick spot"): one
 * read-only screen, one tap from any tab. Money, the three currencies of the game's own top bar, candy, berries, then the
 * rest folded. Every name, picture and count comes from the game (UI.itemName, UI.itemSrc, Game.itemsHeld).
 * --------------------------------------------------------------------------------------------- */
const Bag5 = (() => {
  const E = Engine, sf = (f, d) => { try { const v = f(); return v ?? d; } catch { return d; } };
  const n = (x) => (+x || 0).toLocaleString();
  const short = (x) => { x = +x || 0; const c = (v, u) => `${(Math.floor(v * 10) / 10).toLocaleString()}${u}`; return x >= 1e9 ? c(x / 1e9, 'B') : x >= 1e6 ? c(x / 1e6, 'M') : x >= 1e5 ? c(x / 1e3, 'K') : n(x); };
  // the game's own pictures, by full address so the phone shows them too
  const src = (k) => { const s = sf(() => E.get('UI').itemSrc(k), `assets/items/${k}.png`); return /^(https?:|data:)/.test(s) ? s : (window.CDN || 'https://pokecatch-online.pages.dev/') + s; };
  const pic = (k) => (k === 'money' ? '<i class="bg5y">₽</i>' : `<img src="${src(k)}" alt="" loading="lazy" onerror="this.style.visibility='hidden'">`);
  const GEODES = ['Common', 'Uncommon', 'Rare', 'Legendary', 'Supreme'];
  // both sides' bags together, as the game adds them up (Game.itemsHeld)
  const held = () => sf(() => E.get('Game').itemsHeld(), sf(() => ({ ...E.get('Game.S').items }), {}));
  function info() {
    const S = E.get('Game.S') || {}, C = E.get('CONFIG') || {}, B = held(), side = sf(() => History.sideMoney(), null), used = new Set(['coin', 'event-shard']);
    const take = (k) => { used.add(k); return +B[k] || 0; };
    // a currency is there once the game has opened its place (the same test as the game's top bar)
    const open = (s) => { const X = sf(() => E.get('Screens')[s], null); return !X?.lockWhy || !sf(() => X.lockWhy(), ''); };
    const cur = [['money', 'Money', +sf(() => History.homeMoney(), S.money) || 0, side ? `${String(side.name).replace(/^\w/, (c) => c.toUpperCase())} ₽${n(side.money)}` : '']];
    const add = (ok, k, l, v, at) => { if (ok || v) cur.push([k, l, v, at]); };
    add(open('underground'), 'event-shard', 'Shards', +sf(() => E.get('Underground').shards(), B['event-shard']) || 0, 'Underground');
    add(!!sf(() => E.get('Tower').unlocked(), false), 'point-card', 'Battle Points', +S.tower?.bp || 0, 'Battle Tower');
    add(open('casino'), 'coin', 'Coins', +sf(() => E.get('Game').coinsHeld(), S.items?.coin) || 0, 'Game Corner');
    const cand = ['rare-candy', ...Object.entries(C.EXP_CANDIES || {}).sort((a, b) => b[1].xp - a[1].xp).map(([k]) => k)].map((k) => [k, take(k)]);
    const BB = C.BUFF_BERRIES || {}, dc = [...Object.keys(C.PENSION?.BERRIES || {}), 'belue-berry'].filter((k, i, a) => a.indexOf(k) === i);
    const boost = Object.keys(BB).filter((k) => !dc.includes(k)).map((k) => [k, take(k)]), care = dc.map((k) => [k, take(k)]);
    const T = E.get('TASTES'), blocks = ['mystery-candy', ...(T?.ORDER || []).map((k) => T.ITEM[k])].map((k) => [k, take(k)]);
    const evo = new Set(Object.values(E.get('EVOLUTIONS') || {}).flat().map((e) => e?.item).filter(Boolean));
    const rest = Object.keys(B).filter((k) => !used.has(k) && !/^(gem-|egg:)/.test(k) && +B[k] > 0).map((k) => [k, +B[k]]);
    // rank gems (type:rarity), the rarest first
    const gems = Object.entries(S.under?.gems || {}).filter(([, v]) => +v > 0).map(([k, v]) => { const [t, r] = k.split(':'); return [`${GEODES[+r] || ''} ${t[0].toUpperCase()}${t.slice(1)}`.trim(), +v, +r]; }).sort((a, b) => b[2] - a[2] || a[0].localeCompare(b[0]));
    return { cur, cand, boost, care, blocks, evo: rest.filter(([k]) => evo.has(k)), other: rest.filter(([k]) => !evo.has(k)), geodes: GEODES.map((g, i) => [g, +S.under?.geodes?.[i] || 0]), gems };
  }
  const name = (k) => String(sf(() => DexInfo.itemName(k), k));
  function view(esc) {
    if (!E.get('Game.S')) return '<div class="note">Waiting for the game engine.</div>';
    const I = info(), by = (L) => L.slice().sort((a, b) => name(a[0]).localeCompare(name(b[0])));
    const cell = ([k, v], l = name(k)) => `<div class="bg5c${v ? '' : ' no'}">${pic(k)}<span>${esc(l)}</span><b>${n(v)}</b></div>`;
    const tile = (t, body, r = '') => `<section class="n5t bg5t"><div class="n5h"><h3>${t}</h3>${r ? `<span class="n5c mute">${r}</span>` : ''}</div>${body}</section>`;
    const grid = (h) => `<div class="bg5g">${h}</div>`, bn = (k) => name(k).replace(/ Berry$/, '');
    let h = `<div class="bg5w"><div class="bg5m">${I.cur.map(([k, l, v, at]) => `<div class="n5t">${pic(k)}<div><b>${k === 'money' ? '₽' : ''}${n(v)}</b><span>${l}</span>${at ? `<i>${esc(at)}</i>` : ''}</div></div>`).join('')}</div>`;
    h += tile('Candy', grid(I.cand.map((x) => cell(x)).join('')));
    h += tile('Berries', grid(I.boost.map((x) => cell(x, bn(x[0]))).join('')) + (I.care.length ? `<div class="n5l">Day Care Berries</div>${grid(I.care.map((x) => cell(x, bn(x[0]))).join(''))}` : ''));
    const more = (t, L, f = (x) => cell(x)) => { const c = L.reduce((a, x) => a + x[1], 0); return L.length && c ? `<details class="n5t bg5d"><summary data-k="bag-${t}"><b>${t}</b><span>${n(c)}</span></summary>${grid(L.map(f).join(''))}</details>` : ''; };
    h += more('Pokéblocks', I.blocks, (x) => cell(x, name(x[0]).replace(/ Pokéblock$/, '')));
    h += more('Evolution Items', by(I.evo));
    h += more('Geodes', I.geodes, ([k, v]) => `<div class="bg5c${v ? '' : ' no'}"><span>${k}</span><b>${n(v)}</b></div>`);
    h += more('Gems', I.gems, ([k, v]) => `<div class="bg5c"><span>${esc(k)}</span><b>${n(v)}</b></div>`);
    h += more('Other Items', by(I.other));
    return h + '</div>';
  }
  /*STRIP*/
  return { info, view, short, pic };
})();

