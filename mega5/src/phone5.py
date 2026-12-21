# 28. Settings > This Phone (Helper only), in the 5.0 look: rows + chips, no explainer text (Jimmy's labels-only rule)
R5 = lambda k, v: '<div class="n5r"><span class="k">' + k + '</span><span class="v">' + v + '</span></div>'
C5 = lambda t, c: '<span class="n5c ' + c + '">' + t + '</span>'

def phone5(h, rep):
    old_alert_open = "  return `<div class=\"card\"><h3>🔔 Alerts on This Phone</h3>\n    ${!P.can ? `<div>${esc(P.why)}</div>`"
    h = rep(h, old_alert_open,
        "  return `<div class=\"card\"><h3>Alerts on This Phone <span class=\"n5c s5sum ${P.on ? 'acc' : P.perm === 'denied' ? 'warn' : 'mute'}\">${!P.can ? 'Not Here' : P.on ? 'On' : P.perm === 'denied' ? 'Blocked' : 'Off'}</span></h3>\n"
        "    ${!P.can ? `<div class=\"n5need\"><span class=\"lbl\">Needs</span><span class=\"s\">${esc(P.why)}</span></div>`")
    h = rep(h, "`<div class=\"ok\">● On - Mega's alerts come straight from your Mac (no ntfy, no daily limit).</div><div class=\"dim\" style=\"margin-top:4px\">${P.subs ?? '?'} phone${P.subs === 1 ? '' : 's'} getting alerts.</div><button class=\"btn\" data-x=\"pushTest\">Send a Test Alert</button><button class=\"btn\" data-x=\"pushOff\">Turn Off on This Phone</button>`",
        "`" + R5('Sent From', C5('Your Mac', 'live')) + R5('Phones Getting Alerts', C5('${P.subs ?? \'?\'}', 'acc')) + "<div class=\"c5btns\"><button class=\"btn\" data-x=\"pushTest\">Send a Test Alert</button><button class=\"btn\" data-x=\"pushOff\">Turn Off on This Phone</button></div>`")
    h = rep(h, "`<div class=\"warn\">Alerts are blocked for this app. iPhone: Settings → Notifications → Mega → Allow Notifications, then come back here.</div>`",
        "`<div class=\"n5need\"><span class=\"lbl\">Fix</span><span class=\"s\">iPhone Settings → Notifications → Mega → Allow</span></div>`")
    h = rep(h, "`<div>Get Mega's alerts (eggs ready, raids, problems, catches…) straight from your Mac - no ntfy and no daily limit. Which alerts you get is still set in Mega's Settings on the Mac.</div><button class=\"btn gold\"",
        "`" + R5('Sent From', C5('Your Mac', 'live')) + R5('Which Alerts', C5('Phone Alerts card above', 'mute')) + "<button class=\"btn gold\" style=\"margin-top:8px\"")
    h = rep(h, "<div class=\"card\"><h3>Screen Corner</h3><div>Keep the top-right corner clear (the iPhone's floating status pill covers it): the header, the tabs and the Game Mode bar leave room there.</div>\n    <div class=\"btns\"><button class=\"btn ${cornerOn() ? 'gold' : ''}\" data-x=\"corner\">${cornerOn() ? 'On - tap to turn off' : 'Off - tap to turn on'}</button></div></div>",
        "<div class=\"card\"><h3>Screen Corner <span class=\"n5c s5sum ${cornerOn() ? 'acc' : 'mute'}\">${cornerOn() ? 'On' : 'Off'}</span></h3>\n    <button class=\"p5sw${cornerOn() ? ' on' : ''}\" data-x=\"corner\"><i></i><span>Keep the Top-Right Corner Clear</span></button></div>")
    h = rep(h, "<div class=\"card\"><h3>This Phone</h3><div>Paired with your Mac.${snap ? ` Mega ${esc(snap.ver)}.` : ''}</div>",
        "<div class=\"card\"><h3>This Phone <span class=\"n5c s5sum ok\">Paired</span></h3>" + R5('Paired With', C5('Your Mac', 'live')) + "${snap ? `" + R5('Mega', C5('${esc(snap.ver)}', 'acc')) + "` : ''}" + R5('Pairing Saved In', C5('This Link · Keep Private', 'warn')))
    h = rep(h, "\n    <div class=\"dim\" style=\"margin-top:8px\">The pairing is saved in this page's link, so a bookmark or Share → Add to Home Screen made from here keeps working (make it from this page, not from an old link). Keep the link to yourself: it's the key to your Mega.</div></div>`;", "</div>`;")
    h = rep(h, "<div class=\"lbl\" style=\"margin:16px 2px 6px\">This phone</div>", "<div class=\"lbl\" style=\"margin:16px 2px 6px\">This Phone</div>")
    return h
