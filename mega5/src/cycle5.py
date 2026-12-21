# 5.0 Day Care Auto-Cycle tile: same state, rows and buttons as 4.0.19 (dc-cycle with its confirm, dc-out, dc-autocollect),
# no explainer lines and no How It Works fold.
def cycle5(m):
    a = "    let h = `<div class=\"card\"><h3>Day Care Auto-Cycle</h3>"
    i = m.index(a); assert m.count(a) == 1
    endk = "Turning it off takes its shinies back out.</div></details></div>`;\n"
    j = m.index(endk, i) + len(endk); assert m.count(endk) == 1
    new = r'''    const C5 = (t, k = '') => `<span class="n5c${k ? ' ' + k : ''}">${t}</span>`;
    const R5 = (k, v) => `<div class="n5r"><span class="k">${k}</span><span class="v">${v}</span></div>`;
    const stK = !st.on ? 'mute' : !ditto || b ? 'warn' : 'live';
    const stT = !st.on ? 'Off' : !ditto ? 'Waiting · Ditto' : b ? 'Paused' : eggs >= c ? 'Incubator Full' : 'Running';
    const sw = `<label class="s5tog"><input type="checkbox" data-act="dc-cycle" ${st.on || mine ? 'checked' : ''}${mine ? ' disabled' : ''} data-ask="${esc(ask)}"> ${st.on ? 'On' : 'Off'}</label>`;
    let h = `<section class="n5t c5cyc"><div class="n5h"><h3>Auto-Cycle</h3><span class="c5chips">${C5(stT, stK)}${sw}</span></div>`;
    if (halfBox) h += `<div class="n5need c5in"><span class="s">${esc(halfBox)}</span><button class="btn sm" data-act="dc-cycle-cancel">Cancel</button></div>`;
    const now5 = pend ? pend : !st.on ? 'Off' : !ditto ? 'Put Ditto in the Day Care' : b ? `Paused · ${b}` : eggs >= c ? 'Boards Again at the Next Ready Egg' : st.boarded.length ? `Boarded ${st.boarded.map((u) => nm(care.find((m) => m.uid === u))).join(', ')} · Filling to ${c}` : `${c - eggs} Free Slot${c - eggs === 1 ? '' : 's'} · Boards Within 30 s`;
    h += R5('Now', esc(now5));
    h += R5('Next to Board', nextL.length ? nextL.map((n) => C5(esc(n), 'acc')).join(' ') : C5(`None · ${esc(noneWhy)}`, 'mute'));
    const skp = pk.filter((p) => p.why && p.m).slice(0, 3);
    if (skp.length) h += R5('Skipped', skp.map((p) => C5(`${esc(nm(p.m))} · ${esc(p.why)}`, 'mute')).join(' '));
    h += R5('Room', `Day Care <b>${care.length} of ${sl}</b> · Incubator <b>${eggs} of ${c}</b>`);
    const quiet = others.filter((m) => !plain.some((x) => x.uid === m.uid));
    if (quiet.length) h += R5('Also In', quiet.map((m) => C5(esc(nm(m)))).join(' ') + ' ' + C5('Mega Leaves In', 'mute'));
    if (plain.length) h += `<div class="n5need c5in"><span class="lbl">Not Shiny, Laying</span><span class="s">${esc(plain.map(nm).join(', '))} · Eggs 1/512, Not 1/16</span>${plain.map((m) => `<button class="btn sm gold" data-act="dc-out" data-uid="${esc(m.uid)}" data-ask="${esc(`Take ${nm(m)} out of the Day Care?\n\nIt goes back to your PC. Eggs already laid keep their odds.`)}">Take ${esc(nm(m))} Out</button>`).join('')}</div>`;
    if (st.on && !autoC) h += `<div class="n5need c5in"><span class="lbl">Auto-Collect Off</span><span class="s">Incubator Empties Only When You Hatch</span><button class="btn sm${plain.length ? '' : ' gold'}" data-act="dc-autocollect">Turn On</button></div>`;
    if (st.last && st.last.toLowerCase() !== state.toLowerCase()) h += R5('Last', `${esc(st.last)} · ${new Date(st.at).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}`);
    return h + `</section>`;
'''
    return m[:i] + new + m[j:]
