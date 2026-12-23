/* ---------------------------------------------------------------------------------------------
 * 5.1.3 Spiky-eared Pichu (Jimmy, Dec 22 2026: "how long will it take to get spiky ear pichu").
 * The game's own rule (v0.6.311, CONFIG.PENSION.SPIKY_PICHU): an egg is one when its parent is a Pikachu or Raichu and the egg's
 * own number passes a 1 in 100 roll. Both are fixed when the egg is LAID and come from the egg's number (Game.fixedRoll('egg', k, 1)
 * = which layer is the parent, k, 2 = the 1 in 100), so the winning numbers are known ahead. Only the shiny roll is the server's.
 * From SAFE eggs before the winning number Auto-Cycle keeps a Pikachu or Raichu as the only layer it has in there; if a layer of
 * Jimmy's stays in, ours takes the place the game picks for that egg (Game.reorderPension, order only). One per save, so it stops
 * once the egg or the Pokemon is his. Everything is read again before every egg: a story egg also takes a number.
 * SAFE = 3: with the game closed it lays for 8 hours at most (2 eggs), plus the one saved up behind a full incubator.
 * --------------------------------------------------------------------------------------------- */
const SpikyPlan = (() => {
  const E = Engine, SAFE = 3, KEY = 'mega-spiky', sf = (f, d = null) => { try { const v = f(); return v === undefined ? d : v; } catch (e) { __h('spiky5', e); return d; } };
  let st = sf(() => JSON.parse(localStorage.getItem(KEY) || '{}'), {}) || {}; const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) { __h('spiky5:save', e); } };
  const G = () => E.get('Game'), S = () => E.get('Game.S') || {}, P = () => S().pension || {}, rule = () => E.get('CONFIG')?.PENSION?.SPIKY_PICHU || null;
  const nm = (m) => Casing.names(E.get('Game.DEX')?.[m?.id]?.name || '#' + m?.id) + (m?.shiny ? ' ✨' : '');
  const laid = () => (Number.isFinite(P().laid) ? P().laid : (+S().stats?.hatched || 0) + (P().eggs || []).length); // the next egg's number
  const roll = (k, q) => { const f = G()?.fixedRoll; return typeof f === 'function' ? f('egg', k, q) : EggPredict.roll(k, q); };
  const egg = () => (P().eggs || []).find((e) => +e.id === +rule()?.form) || null;
  const owned = () => { const f = +rule()?.form; return everyMon().some((m) => +m.id === f) || !!sf(() => E.read('Game.owns', false, f), false); };
  const open = () => !!rule() && !!P().open && !!E.get('Game.DEX')?.[rule().form] && !egg() && !owned();
  let memo = null;
  function next() { // the next winning number, from the next egg on
    const from = laid(), id = `${S().trainer?.id}|${S().trainer?.since}|${rule()?.rate}`; if (memo && memo.id === id && memo.from <= from && memo.k >= from) return memo.k;
    let k = from; while (k < from + 5000 && !(roll(k, 2) < rule().rate)) k++; if (k >= from + 5000) return null; memo = { id, from, k }; return k;
  }
  const active = () => sf(() => { if (!open()) return false; const k = next(); return k != null && k - laid() <= SAFE; }, false);
  const layers = () => (sf(() => E.read('Game.pensionLayers', []), []) || []).map((x) => x?.mon || x);
  const isPar = (m) => !!m && rule().parents.map(Number).includes(+m.id);
  const parentOf = (k, L = layers()) => (L.length ? L[Math.floor(roll(k, 1) * L.length)] : null);
  const ready = () => sf(() => isPar(parentOf(next())), false); // the winning egg would come from a Pikachu or Raichu as things stand
  function parents() { // his Pikachu and Raichu that can go in: shiny first (its eggs keep 1/16), then the lowest rank and level
    const kept = sf(() => keptMons(), null) || new Map(), team = new Set(S().team || []), under = new Set((E.read('Game.underMons', []) || []).map((m) => m.uid));
    return (S().mons || []).filter((m) => isPar(m) && sf(() => G().canLay(m), false) && !kept.has(m.uid) && !team.has(m.uid) && !under.has(m.uid)).sort((a, b) => !!b.shiny - !!a.shiny || (+a.rank || 0) - (+b.rank || 0) || a.level - b.level);
  }
  const inCare = () => (P().mons || []).map((x) => x?.mon || x).filter(Boolean);
  // a Pikachu or Raichu that is in: put in the place the game picks for the winning egg (only the order changes; shiny first)
  function seat() {
    if (ready()) return true; const L = layers(), p = L.filter(isPar).sort((a, b) => !!b.shiny - !!a.shiny)[0]; if (!p) return false;
    for (let i = 0; i <= inCare().length; i++) { sf(() => G().reorderPension(p.uid, i)); if (ready()) return true; }
    return false;
  }
  function tellOnce(id, title, text) { if (st.told === id) return; st.told = id; save(); Log.add(`Spiky-eared Pichu: ${title} - ${text}`); try { Notify.send('egg', title, text); } catch (e) { __h('spiky5:tell', e); } }
  // before every step of Auto-Cycle: notes the pace, and says so when the egg is laid or a number went by
  function watch() {
    if (!rule()) return; const n = laid(), now = Date.now(), e = egg();
    if (!st.pace?.length || now - st.pace.at(-1)[0] > 3 * 3_600_000) { st.pace = [...(st.pace || []), [now, n]].filter((x) => now - x[0] < 4 * 86_400_000).slice(-40); save(); }
    if (e && st.egg !== e.uid) { st.egg = e.uid; st.k = null; save(); tellOnce('laid' + e.uid, 'Spiky-eared Pichu egg laid', `Egg #${e.k} hatches ${new Date(+e.hatchAt).toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}.`); }
    if (!open()) return; const k = next(); if (k == null) return;
    if (st.k != null && st.k < n && st.k !== k) tellOnce('miss' + st.k, 'Spiky-eared Pichu egg missed', `Egg #${st.k} came from another Pokémon. The next one is #${k}.`);
    if (st.k !== k) { st.k = k; save(); }
    if (k - n > 15) return;
    if (!DcCycle.on()) tellOnce('off' + k, 'Turn on Day Care Auto-Cycle', `The Spiky-eared Pichu egg is #${k}, ${k - n} eggs from now. Auto-Cycle puts a Pikachu or Raichu in for it.`);
    else if (!parents().length && !inCare().some((m) => isPar(m))) tellOnce('par' + k, 'Spiky-eared Pichu needs a Pikachu or Raichu', `Egg #${k} is ${k - n} eggs from now, and no Pikachu or Raichu of yours is free for the Day Care.`);
  }
  // about when: from how many eggs were laid over the last days (at least 12 hours of it)
  function when(k) { const a = st.pace?.[0], n = laid(), now = Date.now(); if (!a || now - a[0] < 12 * 3_600_000 || n <= a[1]) return ''; return new Date(now + (k - n) * ((now - a[0]) / (n - a[1]))).toLocaleDateString([], { month: 'short', day: 'numeric' }); }
  function row(chip, esc) { // the line on the Auto-Cycle tile
    if (!rule() || !P().open) return ''; const e = egg(); if (e) return chip(`Egg #${e.k} Laid · Hatches ${new Date(+e.hatchAt).toLocaleString([], { weekday: 'short', hour: 'numeric', minute: '2-digit' })}`, 'live');
    if (!open()) return ''; const k = next(); if (k == null) return ''; const n = k - laid(), w = when(k), par = inCare().filter((m) => isPar(m)).sort((a, b) => !!b.shiny - !!a.shiny)[0], p = par || parents()[0];
    return [chip(`Egg #${k} · ${n ? `${n} to Go` : 'Next Egg'}${w ? ` · About ${w}` : ''}`, active() ? 'live' : 'acc'), p ? chip(`From Your ${esc(nm(p))}${par ? ' · In Day Care' : ''}`, 'mute') : chip('No Pikachu or Raichu Free', 'warn')].join(' ');
  }
  return { SAFE, next, laid, active, ready, parents, seat, isPar, parentOf, layers, watch, row, egg, owned, open, nm, tellOnce, get state() { return { ...st }; } };
})();
