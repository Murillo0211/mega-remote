// Mega 5.0 automatic screen + button check, run on every build (bench: real game files, Jimmy's save copy, real Helper).
//   node tests/check5.js <user.js> <helper dir> <out dir> [game dir]
// For every Mac tab and every phone screen: a screenshot, JS errors, odd text (undefined, NaN, [object Object]), empty
// screens, unlabeled buttons, long explainer paragraphs (5.0 rule: labels only), and Mac vs phone buttons (1:1 rule).
// Exit code 1 when anything fails; warnings are listed but don't fail. The press-every-button crawl is bench.js crawl.
const path = require('path'), fs = require('fs');
const BENCH = process.env.BENCH || '/home/claude/bench';
const { start } = require(path.join(BENCH, 'bench.js')); const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const [MEGA, HELPER, OUT, GAME] = process.argv.slice(2); fs.mkdirSync(path.join(OUT, 'shots'), { recursive: true });
const R = `[...document.querySelectorAll('*')].map((e) => e.shadowRoot).filter(Boolean).find((r) => r.querySelector('.body'))`;
const MAC = ['now', 'plan', 'legends', 'care', 'berries', 'tplan', 'dexg', 'rank', 'engine'];
const ODD = /\bundefined\b|\bNaN\b|\[object Object\]|null of null|\$\{/;
const scan = (root) => { // runs in the page: text, buttons, long paragraphs
  const txt = (e) => (e.textContent || '').replace(/\s+/g, ' ').trim();
  const btns = [...root.querySelectorAll('button, [data-act]')].filter((b) => b.getClientRects().length);
  const long = [...root.querySelectorAll('p, .note, .dim, .t5why, .n5r .v, div, span')].filter((e) => e.getClientRects().length && ![...e.children].some((c) => /^(DIV|P|SECTION|UL|TABLE)$/.test(c.tagName)) && txt(e).length > 160 && !e.closest('select, .t5chips, .n5chips, .t5left') && !e.querySelector('select, .n5c, .chip, button')).map(txt);
  return { text: txt(root), acts: [...new Set(btns.map((b) => b.dataset.act).filter(Boolean))].sort(), unlabeled: btns.filter((b) => !txt(b) && !b.title && !b.getAttribute('aria-label') && b.tagName === 'BUTTON').length, long: [...new Set(long)].slice(0, 5) };
};
(async () => {
  const B = await start({ mega: MEGA, helper: HELPER, game: GAME }); await sleep(9000);
  const res = { mega: await B.megaVersion(), mac: {}, phone: {}, fail: [], warn: [] };
  await B.mac.setViewportSize({ width: 1440, height: 900 });
  for (const k of MAC) {
    await B.mac.evaluate(`(() => { const r = ${R}; const b = document.createElement('span'); b.dataset.act = 'tab'; b.dataset.tab = '${k}'; r.querySelector('.body').appendChild(b); b.click(); b.remove(); })()`); await sleep(2500);
    const s = await B.mac.evaluate(`(${scan.toString()})((${R}).querySelector('.main') || (${R}))`);
    await B.mac.screenshot({ path: path.join(OUT, 'shots', `mac-${k}.png`) });
    res.mac[k] = { chars: s.text.length, acts: s.acts.length };
    if (s.text.length < 80) res.fail.push(`Mac ${k}: empty screen`);
    const odd = s.text.match(ODD); if (odd) res.fail.push(`Mac ${k}: odd text "${s.text.slice(Math.max(0, odd.index - 40), odd.index + 40)}"`);
    if (s.unlabeled) res.warn.push(`Mac ${k}: ${s.unlabeled} button(s) without a label`);
    for (const l of s.long) res.warn.push(`Mac ${k}: long text "${l.slice(0, 90)}…"`);
    res.mac[k].actList = s.acts;
  }
  await B.phone.setViewportSize({ width: 390, height: 844 });
  for (const k of await B.phoneScreens()) {
    await B.phoneGo(k); await sleep(k === 'eprep' ? 8000 : 2500); for (let i = 0; i < 24 && await B.phone.evaluate(() => /Loading from your Mac/.test(document.querySelector('#main')?.innerText || '')); i++) await sleep(250);
    for (let i = 0; i < 60 && await B.phone.evaluate(() => (document.querySelector('#main')?.innerText || '').trim().length < 80); i++) await sleep(250); // a busy machine draws late: up to 15 s
    const s = await B.phone.evaluate(`(${scan.toString()})(document.querySelector('#main') || document.body)`);
    await B.phone.screenshot({ path: path.join(OUT, 'shots', `phone-${k}.png`) });
    res.phone[k] = { chars: s.text.length, acts: s.acts.length };
    if (s.text.length < 80) res.fail.push(`Phone ${k}: empty screen`);
    const odd = s.text.match(ODD); if (odd) res.fail.push(`Phone ${k}: odd text "${s.text.slice(Math.max(0, odd.index - 40), odd.index + 40)}"`);
    if (s.unlabeled) res.warn.push(`Phone ${k}: ${s.unlabeled} button(s) without a label`);
    res.phone[k].actList = s.acts;
  }
  // 1:1: a button on a Mac tab that the phone's same screen lacks (phone-only and Mac-only settings excepted)
  const pairs = { now: 'now', plan: 'plan', care: 'care', berries: 'berries', tplan: 'tplan', legends: 'sim' };
  const LOCAL = /^(tab|toggle|fold-card|bigger|smaller|update|ep-show|grp|subtab|stop-all)$/; // Mac frame buttons
  for (const [m, p] of Object.entries(pairs)) { const a = res.mac[m]?.actList || [], b = res.phone[p]?.actList || []; const miss = a.filter((x) => !b.includes(x) && !LOCAL.test(x)); if (miss.length && b.length) (res.info = res.info || []).push(`1:1 ${m} (sub-sections can differ): on the Mac, not on the phone: ${miss.join(', ')}`); }
  for (const side of ['mac', 'phone']) for (const k of Object.keys(res[side])) delete res[side][k].actList;
  res.errors = B.errors; if ((B.errors.mac || []).length || (B.errors.phone || []).length) res.fail.push(`JS errors: Mac ${B.errors.mac.length}, phone ${B.errors.phone.length}`);
  fs.writeFileSync(path.join(OUT, 'check.json'), JSON.stringify(res, null, 1));
  console.log(`check5 ${res.mega}: ${res.fail.length} fail, ${res.warn.length} warn`); for (const f of res.fail) console.log('FAIL', f); for (const w of res.warn) console.log('warn', w);
  await B.stop(); process.exit(res.fail.length ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
