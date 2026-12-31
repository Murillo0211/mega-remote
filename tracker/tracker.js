'use strict';
// Mega Tracker page. It holds no Pokemon data itself: the Mega Tracker script on the phone hands over
// the list, and everything stays in this browser. The page never contacts the game.

const RANKS = ['', 'I', 'II', 'III', 'IV', 'V'];
const STATS = { atk: 'Attack', def: 'Defense', spa: 'Sp. Atk', spd: 'Sp. Def', spe: 'Speed' };
// destryyy's candy guide, Dec 18: from this level, use Rare Candies up to Lv 100. Index = rank.
const CANDY_AT = [97, 90, 84, 78, 72, 66];
// XP to finish each level at rank 0, from Lv 1 (game v0.6.331). Each rank costs 1.5 times the one before.
const LEVEL_XP = [40, 56, 85, 129, 194, 275, 384, 514, 672, 850, 1099, 1395, 1743, 2146, 2616, 3156, 3779, 4480, 5277, 6178, 7191, 8324, 9588, 10993, 12555, 14287, 16202, 18313, 20635, 23183, 25982, 29041, 32388, 36053, 40038, 44376, 49092, 54221, 59781, 65825, 72349, 79422, 87068, 95312, 104219, 113834, 124173, 135314, 147306, 160206, 174071, 188943, 204905, 222043, 240411, 260086, 281168, 303722, 327861, 353681, 381260, 410753, 442224, 475844, 511687, 549940, 590716, 634196, 680538, 729841, 782382, 838277, 897793, 961063, 1028342, 1099899, 1175893, 1256664, 1342437, 1433541, 1530228, 1632862, 1741721, 1857207, 1979688, 2109553, 2247210, 2393088, 2547639, 2711337, 2884752, 3068270, 3262663, 3468290, 3685916, 3916189, 4159794];
const BIG_XP = 810000; // one Exp. Candy Big, same version
// Rare Candy: one level each. Big: the most it can take, since the XP already earned in this level isn't read.
const rareFor = (m) => 100 - Math.max(m.l, CANDY_AT[m.r]);
const bigFor = (m) => Math.ceil(LEVEL_XP.slice(m.l - 1, CANDY_AT[m.r] - 1).reduce((a, b) => a + b, 0) * 1.5 ** m.r / BIG_XP);
const SCRIPT_URL = 'mega-tracker.user.js';
const SCRIPT_NEEDED = '1.3.0';
const asNumber = (v) => v.split('.').reduce((n, x) => n * 1000 + Number(x), 0);
// Opened from a Home Screen icon as its own app, where Safari's add-ons don't run. iOS does this by default.
const asApp = () => navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
const appNote = () => (asApp() ? '<div class="card need"><div class="hd"><h2>Not Linked to the Game</h2></div><div class="row first"><span class="k">Delete this icon. Add it again from Safari with "Open as Web App" off.</span></div></div>' : '');
// Says so when the script on this phone is older than this page needs. From 1.1.2 on, Userscripts finds the update.
const outdated = () => {
  const on = document.documentElement.dataset.trackerScript;
  if (!on || asNumber(on) >= asNumber(SCRIPT_NEEDED)) return '';
  const how = asNumber(on) < asNumber('1.1.2') ? `Add the <a href="${SCRIPT_URL}">Mega Tracker script</a> again, then reload the game` : 'Open Userscripts from Safari, tap Updates, then reload the game';
  return `<div class="card need"><div class="hd"><h2>New Version</h2><span class="c w">${SCRIPT_NEEDED}</span></div><div class="row first"><span class="k">${how}</span></div></div>`;
};
const APP_URL = 'https://apps.apple.com/us/app/userscripts/id1463298887';
const TABS = [
  ['alerts', 'Today', '<path d="M6 16V11a6 6 0 0112 0v5l2 2H4z"/><path d="M10 21h4"/>'],
  ['mons', 'Pokémon', '<rect x="4" y="4" width="7" height="7" rx="1.5"/><rect x="13" y="4" width="7" height="7" rx="1.5"/><rect x="4" y="13" width="7" height="7" rx="1.5"/><rect x="13" y="13" width="7" height="7" rx="1.5"/>'],
  ['guides', 'Guides', '<path d="M5 4h10a4 4 0 014 4v12H9a4 4 0 01-4-4z"/><path d="M9 9h6M9 13h6"/>'],
  ['tiers', 'Tiers', '<path d="M4 6h4M4 12h4M4 18h4"/><path d="M11 6h9M11 12h6M11 18h3"/>'],
  ['game', 'Setup', '<rect x="7" y="3" width="10" height="18" rx="2"/><path d="M11 18h2"/>'],
];
// Farming plans: one strong carrier, everyone else on the team levels up.
const FARMS = [{ id: 'farm-chasm', farm: 1, chip: 'Leveling', title: 'Leveling Plan', sub: 'Giant Chasm, Unova Chapter 18', carriers: ['Dialga', 'White Kyurem', 'Slaking'], src: 'destryyy\'s Guide, Dec 9', link: 'https://discord.com/channels/1558172928649207899/1572678629161443501/1580297900561535218', auto: 'Off', autoSrc: 'Your Choice, So Only the Carrier Fights' }];
// Daily fights where the game picks the team for you.
const DAILY = [
  { name: 'Shiny Raid', bring: '2 of Yours, Up to 4 From Friends' },
  { name: 'Pokéblock Boss', bring: '10 of Yours' },
  { name: 'Battle Tower', auto: 'On', autoSrc: 'Engine Test, Dec 25: Floor 186 On, 162 Off' },
];
const ERRORS = {
  empty: 'No Saved Game Found in Safari',
  format: 'The Save Has a New Format',
  unreadable: 'The Save Could Not Be Read',
};

const main = document.getElementById('main');
const nav = document.getElementById('nav');
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const load = (key) => { try { return JSON.parse(localStorage.getItem(key)); } catch { return null; } };

// ---------- State ----------

let mons = [];      // { n: name, s: shiny, l: level, r: rank, at: place }
let readAt = 0;     // when the shown list was read in the game tab
let autoSwitch;     // the game's Auto Switch setting: true, false, or unknown
let went = {};      // sent to the Underground today, as the script saw it: "name|shiny" -> how many
let runs = [];      // finished Underground runs the script saw: { at, area, floor, from, mons: [[name, shiny, rank]] }
let bag = null; // { rare, big }, or null until the script has read the counts
let problem = null; // the newest read failed (the last good list stays on screen)
let tab = 'alerts';
let filter = 'tracked';
let query = '';
let shownRows = 60;
let picked = null;
let gSection = 'fights'; // the Guides strip
let gQuery = '';
let tierTab = 'legend';
let tierMine = false;
let guideOpen = false; // a guide's own page (else the index)

// Yours: tracked names (1 = tracked, 0 = you stopped it), ticked bans, the open guide and team,
// the plan shown in the game (leveling until you pick another; null = stopped), your farming carriers, and Underground borders on or off.
// marks is that plan worked out per Pokemon; the script in the game tab draws it.
const mine = { track: {}, bans: {}, guide: null, team: {}, show: { guide: 'farm-chasm' }, carrier: {}, ugOff: false, ready: {}, ug: {}, marks: null };
const readMine = () => {
  const kept = load('mega-tracker-mine');
  if (kept) Object.assign(mine, kept);
};
const saveMine = () => {
  mine.marks = marksNow();
  localStorage.setItem('mega-tracker-mine', JSON.stringify(mine));
  dispatchEvent(new Event('mega-tracker-save'));
};

const keyOf = (m) => m.n + (m.s ? '|shiny' : '');
const tracked = (m) => mine.track[keyOf(m)] === 1;
const better = (a, b) => b.r - a.r || b.l - a.l;

function readList() {
  const raw = load('mega-tracker-list');
  if (raw?.list) {
    localStorage.setItem('mega-tracker-good', JSON.stringify(raw));
    problem = null;
  } else if (raw?.error) problem = raw.error;
  const good = raw?.list ? raw : load('mega-tracker-good');
  if (!good) return;
  readAt = good.at;
  autoSwitch = good.auto;
  bag = good.candy || null;
  runs = (good.runs || []).filter((x) => !mine.runsOff?.[x.at]);
  went = good.used?.day === ugDay() ? good.used.n : {};
  mons = good.list.map(([n, s, l, r, at]) => ({ n, s: !!s, l, r, at }));
  picked = picked && mons.find((m) => keyOf(m) === keyOf(picked) && m.at === picked.at);
  // Everything on your team in the game is tracked by itself, and stays tracked after it leaves.
  let added = false;
  for (const m of mons) {
    if (m.at === 'Team' && mine.track[keyOf(m)] === undefined) {
      mine.track[keyOf(m)] = 1;
      added = true;
    }
  }
  if (closeSent()) added = true;
  if (added || JSON.stringify(marksNow()) !== JSON.stringify(mine.marks)) saveMine();
}

const copies = (n, s) => mons.filter((m) => m.n === n && m.s === !!s).sort(better);
// With several copies of the same Pokemon, follow the one on your team, or else the strongest.
const trackedMons = () => Object.keys(mine.track).filter((k) => mine.track[k] === 1).map((k) => {
  const [n, s] = k.split('|');
  const all = copies(n, s);
  return all.find((m) => m.at === 'Team') || all[0];
}).filter(Boolean);
// The copy for a guide's slot. A shiny also fits where the guide only needs a normal one.
const forSlot = (p) => copies(p.n, p.s)[0] || (p.s ? undefined : copies(p.n, 1)[0]);
// Another Arceus you own, when a guide wants one with a certain plate.
const otherPlate = (p) => (p.n.startsWith('Arceus (') ? mons.filter((m) => /^Arceus\b/.test(m.n) && m.s === !!p.s).sort(better)[0] : undefined);
// The Underground takes any copy, so a normal one stands in for a shiny you don't own.
const slotOf = (g, p) => forSlot(p) || (g.ug ? copies(p.n, 0)[0] : undefined);
const guideNow = () => [...FARMS, ...GUIDES].find((x) => x.id === mine.guide) || GUIDES[0];
const teamNow = () => mons.filter((m) => m.at === 'Team').sort(better);
// Your pick, or else the plan's first carrier you have at Lv 100 Rank V, even when it's still in the PC.
const carrierOf = (f) => {
  const best = (n) => [...copies(n, 1), ...copies(n, 0)].sort(better)[0];
  const [n, s] = (mine.carrier[f.id] || '').split('|');
  return copies(n, s)[0] || f.carriers.map(best).find(built) || teamNow()[0];
};
const ugTeam = (g) => {
  const owned = (t) => t.mons.filter((p) => slotOf(g, p)).length;
  return [...g.teams].sort((a, b) => owned(b) - owned(a) || b.floor - a.floor)[0];
};

// What the game tab should draw: a border per Pokemon, by name and shiny.
function marksNow() {
  if (!mons.length) return mine.marks;
  const out = { mons: [], rest: '', ug: {}, raid: {} };
  const as = (m, role) => ({ n: m.n, s: m.s ? 1 : 0, as: role });
  const farm = FARMS.find((f) => f.id === mine.show?.guide);
  const g = GUIDES.find((x) => x.id === mine.show?.guide);
  if (farm && carrierOf(farm)) {
    out.mons = [as(carrierOf(farm), 'carrier')];
    out.rest = 'trainee';
  } else if (g) out.mons = (g.teams[mine.show.team] || g.teams[0]).mons.map((p) => slotOf(g, p)).filter(Boolean).map((m) => as(m, 'prep'));
  for (const [id, at] of Object.entries(mine.ready)) {
    const u = GUIDES.find((x) => x.id === id);
    if (u?.teams[at]) out.raid[u.mon] = u.teams[at].mons.map((p) => slotOf(u, p)).filter(Boolean).map((m) => as(m, 'prep'));
  }
  if (!mine.ugOff) {
    const plan = ugPlan();
    const taken = new Set(Object.values(plan).flat());
    // An area you didn't tap still gets borders: the best team from who is left.
    for (const { chip } of UG_GUIDES) out.ug[chip] = (plan[chip] || ugPlan([chip], taken)[chip] || []).map((m) => as(m, 'prep'));
  }
  return out;
}

const built = (m) => !!m && m.r >= 5 && m.l >= 100;
const usedIn = (m) => GUIDES.filter((g) => g.teams.some((t) => t.mons.some((p) => p.n === m.n && !!p.s === m.s))).map((g) => g.chip);

// ---------- Pieces ----------

const STAR = '<svg class="st" viewBox="0 0 24 24" role="img" aria-label="Shiny"><path d="M12 0l3 9 9 3-9 3-3 9-3-9-9-3 9-3z"/></svg>';
const rank = (r) => (r ? `<span class="rk">${RANKS[r] || r}</span>` : '');
const who = (p, m) => `<span class="nm">${esc(p.n)}</span>${p.s ? STAR : ''}${m ? `${rank(m.r)}<span class="lv">Lv ${m.l}</span>` : ''}`;
const place = (m) => `<span class="c">${esc(m.at)}</span>`;
const chip = (text, on, attrs) => `<button class="chip ${on ? 'on' : ''}" ${attrs}>${esc(text)}</button>`;
const num = (n) => n.toLocaleString('en-US');

function ago() {
  if (!readAt) return 'Not Read Yet';
  const min = Math.floor((Date.now() - readAt) / 60000);
  if (min < 1) return 'Updated Just Now';
  if (min < 60) return `Updated ${min} Min Ago`;
  const h = Math.floor(min / 60);
  if (h < 48) return `Updated ${h} H Ago`;
  return `Updated ${Math.floor(h / 24)} Days Ago`;
}
const fresh = () => {
  const old = !readAt || problem || Date.now() - readAt > 864e5;
  return `<span class="c ${old ? 'w' : 'o'}">${ago()}</span>`;
};
const opens = (g) => {
  if (!g.opens) return '';
  const t = Date.parse(g.opens);
  const now = Date.now();
  if (now >= t + 864e5) return '';
  if (now >= t) return '<span class="c o">Open Now</span>';
  const d = new Date(t);
  return `<span class="c w">Opens ${d.toLocaleString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })}, ${d.toLocaleString('en-US', { hour: 'numeric' })}</span>`;
};
const nextAlert = (m) => {
  if (m.l >= 100) return m.r < 5 ? `<span class="c w">Rank Up to ${RANKS[m.r + 1]}</span>` : '<span class="c o">Maxed</span>';
  return m.l >= CANDY_AT[m.r] ? '<span class="c w">Candy Now</span>' : `<span class="c a">Candy at Lv ${CANDY_AT[m.r]}</span>`;
};
const noList = () => `<div class="card"><div class="big">No Pokémon Yet</div><div class="row first"><span class="k m">Finish the setup, then play in Safari for a minute.</span></div><button class="btn" data-tab="game">Open Game Link</button></div>`;

const ARROW = {
  level: ['#fff', 'Keep Leveling', '<path d="M12 4l7 8h-4v8H9v-8H5z" fill="none" stroke="currentColor" stroke-width="2.5"/>'],
  candy: ['#5df08f', 'Candy Now', '<path d="M12 3l8 9h-5v9H9v-9H4z" fill="currentColor"/>'],
  rank: ['#ffd23e', 'Rank Up', '<path d="M5 12l7-7 7 7M5 20l7-7 7 7" fill="none" stroke="currentColor" stroke-width="4"/>'],
};
const arrow = (k) => `<svg class="ar" viewBox="0 0 24 24" style="color:${ARROW[k][0]}" aria-hidden="true">${ARROW[k][2]}</svg>`;
const stepOf = (m) => (m.l >= 100 ? (m.r < 5 ? 'rank' : '') : m.l >= CANDY_AT[m.r] ? 'candy' : 'level');
const step = (m) => {
  const k = stepOf(m);
  return k ? `<span class="c">${arrow(k)}${k === 'level' ? `Level to ${CANDY_AT[m.r]}` : ARROW[k][1]}</span>` : '<span class="c o">Built</span>';
};
// The same shapes and colors the script draws in the game
const MARK = {
  level: [['M4 0h3v1h1v1h1v1h1v1h1v3H8v4H3V7H0V4h1V3h1V2h1V1h1z', '#0b1a12'], ['M5 1h1v1h1v1h1v1h1v1h1v1H7v4H4V6H1V5h1V4h1V3h1V2h1z', '#fff'], ['M5 3h1v1h1v1H6v4H5V5H4V4h1z', '#0b1a12']],
  candy: [['M4 0h3v1h1v1h1v1h1v1h1v3H8v4H3V7H0V4h1V3h1V2h1V1h1z', '#0b1a12'], ['M5 1h1v1h1v1h1v1h1v1h1v1H7v4H4V6H1V5h1V4h1V3h1V2h1z', '#5df08f']],
  rank: [['M4 0h3v1h1v1h1v1h1v1h1v7H7v-1H4v1H0V4h1V3h1V2h1V1h1z', '#241a02'], ['M5 1h1v1h1v1h1v1h1v1h1v1H8V5H7V4H4v1H3v1H1V5h1V4h1V3h1V2h1zM5 5h1v1h1v1h1v1h1v1h1v1H8V9H7V8H4v1H3v1H1V9h1V8h1V7h1V6h1z', '#ffd23e']],
};
const mark = (k) => `<svg class="mk" viewBox="0 0 11 11" shape-rendering="crispEdges" aria-hidden="true">${MARK[k].map(([d, c]) => `<path d="${d}" fill="${c}"/>`).join('')}</svg>`;
const ring = (role) => `<span class="mk fr ${role}"></span>`;
const legend = () => `<div class="card"><div class="hd"><h2>What the Marks Mean</h2></div><div class="lg">${[
  [mark('rank'), 'Rank Up Now', 'Lv 100'], [ring('prep'), 'Prep Team', 'Blue Border'],
  [mark('candy'), 'Candy Now', 'Give Rare Candies'], [ring('carrier'), 'Carrier', 'Green Border'],
  [mark('level'), 'Keep Leveling', 'Prep Team Only'], [ring('trainee'), 'Trainee', 'Red Border'],
].map(([i, t, m]) => `<div>${i}<span><span class="nm">${t}</span><span class="m">${m}</span></span></div>`).join('')}</div></div>`;
const frame = (role, text) => `<span class="fr ${role}">${text}</span>`;
// Auto Switch is only ever a reminder. Once the game's setting matches, the reminder is done.
const autoRow = (x) => {
  const ok = autoSwitch === (x.auto === 'On');
  return `<div class="row"><span class="k">Auto Switch: ${x.auto}<div class="m">${esc(x.autoSrc)}</div></span><span class="c ${ok ? 'o' : 'w'}">${ok ? 'Done' : `Turn ${x.auto} in Options`}</span></div>`;
};
const bansLeft = (g, at) => g.teams[at].mons.flatMap((p) => (p.ban || []).map((b) => [g.id, at, p.n, b].join('|'))).filter((k) => !mine.bans[k]).length;
const showing = (g, at) => mine.show?.guide === g.id && (g.farm || mine.show.team === at);

// ---------- Screens ----------

const screens = {
  alerts() {
    const head = `<div class="top"><h1>Today</h1>${fresh()}</div>${appNote()}${outdated()}`;
    if (!mons.length) return head + noList();
    const all = trackedMons();
    const up = all.filter((m) => m.l >= 100 && m.r < 5).sort(better);
    const prep = new Set((mine.marks?.mons || []).filter((p) => p.as === 'prep').map((p) => `${p.n}|${!!p.s}`));
    const inPrep = (m) => prep.has(`${m.n}|${!!m.s}`);
    const candy = all.filter((m) => m.l < 100 && m.l >= CANDY_AT[m.r]).sort((a, b) => inPrep(b) - inPrep(a) || rareFor(a) - rareFor(b));
    // Down the list, each one gets what the ones above it left in the bag.
    const enough = new Map();
    candy.reduce((left, m) => {
      const n = Math.min(left, rareFor(m));
      enough.set(m, rareFor(m) - n);
      return left - n;
    }, bag?.rare || 0);
    const short = (m) => (!bag ? '' : `<div class="m">${enough.get(m) ? `${enough.get(m)} Rare Short` : 'You Have Enough'}</div>`);
    const level = all.filter((m) => m.l < CANDY_AT[m.r]).sort((a, b) => (CANDY_AT[a.r] - a.l) - (CANDY_AT[b.r] - b.l));
    const uses = (m) => {
      const u = usedIn(m);
      return u.length ? `<div class="m">${esc(u.slice(0, 2).join(', '))}${u.length > 2 ? ` +${u.length - 2}` : ''}</div>` : '';
    };
    const need = (title, list, right, sub = () => '', foot = '') => `<div class="card need"><div class="hd"><h2>${title}</h2><span class="c ${list.length ? 'w' : ''}">${list.length}</span></div>${
      list.map((m) => `<div class="row"><span class="k">${who(m, m)}${sub(m)}${uses(m)}</span><span class="v">${place(m)}<span class="c w">${right(m)}</span></span></div>`).join('') || '<div class="row m">None Ready</div>'}${foot}</div>`;
    const on = [...FARMS, ...GUIDES].find((x) => x.id === mine.show?.guide);
    const plan = on ? `<div class="card sel"><div class="hd"><h2>In Game Now</h2><button class="btn sm" data-hide>Stop</button></div><div class="row first"><span class="k big">${esc(on.farm ? on.title : `${on.chip} · ${on.teams[mine.show.team].name}`)}</span><button class="btn sm" data-guide="${on.id}">View</button></div>${on.auto ? autoRow(on) : ''}</div>` : '';
    const raids = GUIDES.filter((g) => g.id in mine.ready).map((g) => {
      const t = g.teams[mine.ready[g.id]];
      const n = t.mons.filter((p) => built(slotOf(g, p))).length;
      const bans = bansLeft(g, mine.ready[g.id]);
      return `<div class="card sel"><div class="hd"><h2>Ready for Raid</h2>${opens(g)}</div><div class="row first"><span class="k big">${esc(`${g.chip} · ${t.name}`)}</span><button class="btn sm" data-guide="${g.id}">View</button></div>
        <div class="row"><span class="k">Team</span><span class="c ${n === t.mons.length ? 'o' : 'w'}">${n} of ${t.mons.length} Built</span></div>
        <div class="row"><span class="k">Moves to Ban</span><span class="c ${bans ? 'w' : 'o'}">${bans ? `${bans} Left` : 'Done'}</span></div></div>`;
    }).join('');
    const tile = (n, label, cls, sub) => `<div class="mt ${n ? cls : ''}"><b>${n}</b><span>${label}</span>${sub ? `<i>${sub}</i>` : ''}</div>`;
    const needRows = (list, right, sub = () => '') => list.map((m) => `<div class="row"><span class="k">${who(m, m)}${sub(m)}${uses(m)}</span><span class="v">${place(m)}<span class="c w">${right(m)}</span></span></div>`).join('');
    const needs = up.length || candy.length ? `<div class="card need"><div class="hd"><h2>Needs You</h2><span class="c w">${up.length + candy.length}</span></div>${
      up.length ? `<div class="sub">Rank Up</div>${needRows(up, (m) => `To ${RANKS[m.r + 1]}`)}` : ''}${
      candy.length ? `<div class="sub">Candy · ${prep.size ? 'Prep Team First, Then ' : ''}Fewest First</div>${needRows(candy, (m) => `Give ${rareFor(m)} Rare`, short)}` : ''}${
      bag ? `<div class="row"><span class="k m">In Your Bag</span><span class="v"><span class="c">${bag.rare} Rare</span><span class="c">${bag.big} Big</span></span></div>` : ''}</div>`
      : `<div class="card ok1"><div class="hd only"><h2>Needs You</h2><span class="c o">All Caught Up</span></div></div>`;
    return head + `<div class="mts">${tile(up.length, 'Rank Up', 'gold')}${tile(candy.length, 'Candy Now', 'gold')}${tile(level.length, 'Leveling', 'blue', level[0] ? `Next: ${esc(level[0].n)}` : '')}</div>`
      + needs + ugCard() + plan + legend() + raids
      + `<div class="card"><div class="hd"><h2>Still Leveling</h2><span class="c">${level.length}</span></div>${
        level.map((m) => `<div class="lvl"><div class="l"><span>${who(m, m)}</span><span>${place(m)}<span class="c a">Candy at ${CANDY_AT[m.r]}</span></span></div><div class="b"><div class="bar"><i style="width:${m.l / CANDY_AT[m.r] * 100}%"></i></div><span class="m">Or ${bigFor(m)} Big, Then ${rareFor(m)} Rare</span></div></div>`).join('') || '<div class="row m">None</div>'
      }<div class="note">Candy Levels · destryyy, Dec 18 · Counts · Game v0.6.331</div></div>`
      + `<div class="card"><div class="hd"><h2>Daily Fights</h2></div>${DAILY.map((d) => (d.auto ? `<div class="row"><span class="k">${d.name}<div class="m">${d.autoSrc}</div></span><span class="c a">Auto Switch ${d.auto}</span></div>`
        : `<div class="row"><span class="k">${d.name}<div class="m">${d.bring}</div></span><span class="c a">Optimize in Game</span></div>`)).join('')}</div>`;
  },

  mons() {
    if (!mons.length) return `<div class="top"><h1>My Pokémon</h1></div>${noList()}`;
    const m = picked;
    const card = m ? (() => { const x = tierOf(m); return `<div class="card sel"><div class="hd"><span class="big">${esc(m.n)}${m.s ? STAR : ''}${rank(m.r)}<span class="lv">Lv ${m.l}</span></span><button class="btn sm" data-close>Close</button></div>
      <div class="chips" style="margin-bottom:6px">${place(m)}${tracked(m) ? '<span class="c a">Tracked</span>' : ''}${built(m) ? '<span class="c o">Built</span>' : ''}${x ? `<button class="c" style="border-color:${TIER_COLOR[x.k[0]] || '#2a3142'}" data-tierof="${x.t.id}">${esc(tierCaption(x))}</button>` : ''}</div>
      <div class="row"><span class="k">Next Alert</span>${tracked(m) ? nextAlert(m) : '<span class="m">Not Tracked</span>'}</div>
      <div class="row"><span class="k">Used In</span><span class="v">${usedIn(m).map((u) => `<span class="c">${esc(u)}</span>`).join('') || '<span class="m">No Guide</span>'}</span></div>
      <button class="btn wide ${tracked(m) ? '' : 'go'}" data-track="${esc(keyOf(m))}">${tracked(m) ? 'Stop Tracking' : 'Track'}</button></div>`; })() : '';
    return `<div class="top"><h1>My Pokémon</h1><span class="chips"><span class="c">${num(mons.length)} Total</span><span class="c">${num(mons.filter((x) => x.s).length)} Shiny</span></span></div>
      <input class="find" type="search" placeholder="Search Pokémon" aria-label="Search Pokémon" autocomplete="off" autocorrect="off" spellcheck="false" value="${esc(query)}">
      <div class="chips" style="margin-bottom:14px">${[['tracked', 'Tracked'], ['shiny', 'Shiny'], ['ranked', 'Ranked'], ['all', 'All']].map(([k, t]) => chip(t, filter === k && !query, `data-filter="${k}"`)).join('')}</div>
      ${card}<div id="rows">${rows()}</div>`;
  },

  guides() {
    return guideOpen ? guidePage(guideNow()) : guideList();
  },

  tiers() {
    return tierScreen();
  },

  game() {
    const on = document.documentElement.dataset.trackerScript;
    const old = outdated();
    const state = !on ? ['w', 'Script Not On'] : old ? ['w', 'Update the Script'] : problem ? ['w', 'Problem'] : mons.length ? ['o', 'Working'] : ['w', 'Waiting for the Game'];
    const steps = [
      `Get <a href="${APP_URL}">Userscripts</a> from the App Store`,
      'Turn it on in Safari, for the game and this page only',
      `Add the <a href="${SCRIPT_URL}">Mega Tracker script</a>`,
      'Open the game in Safari, then come back here',
    ];
    return `<div class="top"><h1>Setup</h1></div>${appNote()}
      ${old}
      <div class="card"><div class="hd"><h2>Your List</h2><span class="c ${state[0]}">${state[1]}</span></div><div class="big">${ago()}</div>
      ${problem ? `<div class="row" style="margin-top:8px"><span class="k">Last Try</span><span class="c w">${ERRORS[problem] || 'Something Went Wrong'}</span></div>` : ''}
      <div class="row" ${problem ? '' : 'style="margin-top:8px"'}><span class="k">Updates While You Play</span><span class="c a">In Safari</span></div>
      <div class="row"><span class="k">Your List Stays</span><span class="m">On This Phone</span></div></div>
      <div class="card"><div class="hd"><h2>What It Reads</h2><span class="c">Read Only</span></div><div class="chips">${['Name', 'Shiny', 'Level', 'Rank', 'Where It Is', 'Auto Switch', 'Rare Candy Count', 'Exp. Candy Big Count', 'Who Went Underground Today', 'Floor of Finished Runs'].map((x) => `<span class="c o">${x}</span>`).join('')}</div></div>
      <div class="card"><div class="hd"><h2>What It Draws</h2><span class="c">Display Only</span></div><div class="chips"><span class="c o">Borders</span><span class="c o">Arrows</span></div></div>
      <div class="card"><div class="hd"><h2>Set Up Once</h2></div>${steps.map((s, i) => `<div class="row"><span class="c a">${i + 1}</span><span class="k">${s}</span></div>`).join('')}</div>
      <div class="card"><div class="hd"><h2>Home Screen Icon</h2></div>${['In Safari, tap Share, then Add to Home Screen', 'Turn off "Open as Web App"', 'Tap Add'].map((t, i) => `<div class="row"><span class="c a">${i + 1}</span><span class="k">${t}</span></div>`).join('')}</div>`;
  },
};

function farmScreen(f) {
  const head = `<div class="top"><span class="big">${esc(f.title)}</span><span class="c">${esc(f.sub)}</span></div>`;
  if (!mons.length) return head + noList();
  const lead = carrierOf(f);
  const same = (m) => lead && keyOf(m) === keyOf(lead);
  const onTeam = teamNow().some(same);
  const team = teamNow().filter((m) => !same(m));
  const spare = f.carriers.map((n) => [...copies(n, 1), ...copies(n, 0)].sort(better)[0]).filter((m) => m && built(m) && !same(m) && m.at !== 'Team');
  const on = showing(f);
  const make = (m) => `<button class="btn sm" data-carrier="${esc(keyOf(m))}">Make Carrier</button>`;
  const role = (m) => (built(m) ? '<span class="c o">Built</span>' : `${stepOf(m) === 'level' ? '' : step(m)}${frame('trainee', 'Trainee')}`);
  return `${head}
    <div class="card"><div class="hd"><h2>Your Team Now</h2><span class="c">1 Carrier · ${team.filter((m) => !built(m)).length} Trainees</span></div>${
      lead ? `<div class="row"><span class="k">${who(lead, lead)}${onTeam ? '' : '<div class="m">Put It on Your Team</div>'}</span><span class="v">${place(lead)}${frame('carrier', 'Carrier')}</span></div>` : ''}${
      team.map((m) => `<div class="row"><span class="k">${who(m, m)}</span><span class="v">${role(m)}${make(m)}</span></div>`).join('') || '<div class="row m">No Team Yet</div>'}
      ${on ? '<div class="row" style="margin-top:8px"><span class="k">Borders in Game</span><button class="btn sm" data-hide>Stop</button></div>' : '<button class="btn wide go" data-show>Show in Game</button>'}</div>
    <div class="card"><div class="hd"><h2>The Plan</h2></div><div class="row"><span class="k">Carrier</span><b>Lv 100, Rank V, in Front</b></div><div class="row"><span class="k">Trainees</span><b>5 Behind It, Lv 40 to 70</b></div><div class="row"><span class="k">Default Carrier</span><b>${esc(f.carriers[0])}</b></div>${
      spare.map((m) => `<div class="row"><span class="k">${who(m, m)}</span><span class="v">${place(m)}${make(m)}</span></div>`).join('')}${autoRow(f)}</div>
    <div class="card"><div class="hd only"><h2>Source</h2><a href="${esc(f.link)}">${esc(f.src)}</a></div></div>`;
}

function rows() {
  const q = query.trim().toLowerCase();
  let list;
  if (q) list = mons.filter((m) => m.n.toLowerCase().includes(q)).sort(better);
  else if (filter === 'tracked') list = trackedMons().sort(better);
  else list = mons.filter((m) => filter === 'all' || (filter === 'shiny' ? m.s : m.r > 0)).sort(better);
  if (!list.length) return `<div class="card m">${q ? 'No Match' : 'Nothing Here Yet'}</div>`;
  return `<div class="card list">${list.slice(0, shownRows).map((m) => `<button class="lrow" data-view="${mons.indexOf(m)}"><span class="k"><span>${who(m, m)}</span></span>${(() => { const x = tierOf(m); return x && x.t.tiers && !x.label ? `<span class="tbd" style="background:${TIER_COLOR[x.k]}">${x.k}</span>` : ''; })()}${place(m)}<span class="chev">›</span></button>`).join('')}${
    list.length > shownRows ? `<button class="btn wide" data-more>Show More (${num(list.length - shownRows)})</button>` : ''}</div>`;
}

// ---------- Underground Today ----------

const UG_GUIDES = GUIDES.filter((g) => g.ug);
const UG_AREAS = Object.keys(UG_SOLO.areas); // the order of the numbers in UG_SOLO.floors
// Where to start, by the floor a team falls at (destryyy, Dec 16). Skipped floors give no loot. In the game's
// own engine, a team that falls near 300 gets about 15% less from 150 than from 100, in half the time.
const startFor = (fall) => (fall < 175 ? 1 : fall < 225 ? 50 : fall < 325 ? 100 : 150);
const AREA_FIT = [197, 900]; // from three solo floors to a team's floor: fits 132 engine teams and 68 real runs, off by about 25
const RUNS_TRUST = 4; // a Pokémon's own runs count half once there are this many
const UG_FIRST = ['Ho-Oh', 'White Kyurem', 'Primal Groudon', 'Mega Garchomp', 'Mega Mewtwo X', 'Black Kyurem']; // destryyy: max these first
// The game's own team rules (v0.6.331): one Mega per team, and these never go together.
const isMega = (m) => /^(Mega|Primal) /.test(m.n);
const APART = [['Reshiram', 'White Kyurem'], ['Zekrom', 'Black Kyurem']];
const canPair = (a, b) => !(isMega(a) && isMega(b)) && a.n !== b.n && !APART.some((p) => p.includes(a.n) && p.includes(b.n));
// The Underground's day starts at midnight in Paris (3 PM Pacific), like the game's.
const PARIS = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris' });
const ugDay = () => PARIS.format(new Date());
const ugReset = () => {
  const [h, m] = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Paris', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date()).split(':').map(Number);
  return new Date(Date.now() + (1440 - h * 60 - m) * 60000).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
};
// Today's taps: open areas and your own corrections. A new day starts empty.
const ugNow = () => {
  if (mine.ug?.day !== ugDay()) mine.ug = { day: ugDay(), open: [], fix: {} };
  return mine.ug;
};
// How many copies went today. Your correction holds until the script sees one more leave.
const wentCount = (key) => {
  const seen = went[key] || 0;
  const fix = ugNow().fix[key];
  return !fix ? seen : seen > fix.seen ? Math.max(seen, fix.n) : fix.n;
};
const setWent = (key, n) => { ugNow().fix[key] = { n: Math.max(0, n), seen: went[key] || 0 }; };
const wentKeys = () => [...new Set([...Object.keys(went), ...Object.keys(ugNow().fix)])].filter((k) => wentCount(k) > 0);

// Everyone who can still go today. The strongest copy counts as the one that went.
function ugReady() {
  const groups = new Map();
  for (const m of mons) if (!['Out on Trade', 'Day Care'].includes(m.at)) groups.set(keyOf(m), [...(groups.get(keyOf(m)) || []), m]);
  return [...groups].flatMap(([key, all]) => {
    const home = all.filter((m) => m.at !== 'Underground').sort(better);
    return home.slice(Math.max(0, wentCount(key) - (all.length - home.length)));
  });
}
// How well one Pokémon does in an area: its floor alone in the game's own engine, scaled for level and rank.
// In a team at floor 150 a low rank costs about twice what it costs alone (engine runs, 34 teams).
const soloFloor = (m, area) => (UG_SOLO.floors[m.n]?.[UG_AREAS.indexOf(area)] || 90) * (UG_SOLO.rank[m.r] * (m.l / 100)) ** 2;
// What your finished runs say: how far each Pokémon's teams in this area landed from the estimate.
const roughFloor = (solo) => AREA_FIT[0] * Math.log(solo) - AREA_FIT[1];
let learned = { runs: null, by: new Map() };
const fromRuns = (m, area) => {
  if (learned.runs !== runs) {
    const by = new Map();
    for (const x of runs) {
      const team = x.mons.map(([n, , rk]) => ({ n, r: rk, l: 100 }));
      const off = (x.floor - roughFloor(team.reduce((n, p) => n + soloFloor(p, x.area), 0))) / 3;
      for (const p of team) {
        const k = `${p.n}|${x.area}`;
        const [sum, n] = by.get(k) || [0, 0];
        by.set(k, [sum + off, n + 1]);
      }
    }
    learned = { runs, by };
  }
  const [sum, n] = learned.by.get(`${m.n}|${area}`) || [0, 0];
  return sum / (n + RUNS_TRUST);
};
// The floor a team likely falls at. Above 320 only your runs or destryyy's own team can say so.
const likelyFloor = (team, area) => Math.min(320, roughFloor(team.reduce((n, m) => n + soloFloor(m, area), 0))) + team.reduce((n, m) => n + fromRuns(m, area), 0);
const runsOf = (team, area) => runs.filter((x) => x.area === area && x.mons.every(([n]) => team.some((m) => m.n === n)));
const guideTeams = (area) => UG_GUIDES.find((g) => g.chip === area).teams;
const isGuideTeam = (team, area) => guideTeams(area).find((t) => t.mons.every((p) => team.some((m) => m.n === p.n && built(m))));

// Teams of three for the open areas, with nobody used twice, so the areas together get the most.
// The answer is kept until the list, the day's taps or what went changes, since many screens ask for it.
let plans = { mons: null, key: '', made: new Map() };
function ugPlan(open = ugNow().open, taken = new Set()) {
  const now = JSON.stringify([ugNow().day, ugNow().fix, went, runs.length]);
  if (plans.mons !== mons || plans.key !== now) plans = { mons, key: now, made: new Map(), ready: ugReady() };
  const ask = `${open}/${[...taken].map((m) => mons.indexOf(m))}`;
  if (!plans.made.has(ask)) plans.made.set(ask, makePlan(open, plans.ready.filter((m) => !taken.has(m))));
  return plans.made.get(ask);
}
function makePlan(open, pool) {
  const areas = open.map((area) => {
    const guide = new Set(guideTeams(area).flatMap((t) => t.mons.map((p) => p.n)));
    const worth = new Map(pool.map((m) => [m, soloFloor(m, area) + 2 * fromRuns(m, area) + (guide.has(m.n) && built(m) ? 8 : 0)]));
    const top = [...pool].sort((a, b) => worth.get(b) - worth.get(a)).slice(0, 3 * open.length + 4);
    const teams = [];
    top.forEach((a, i) => top.slice(i + 1).forEach((b, j) => {
      if (!canPair(a, b)) return;
      for (const c of top.slice(i + j + 2)) {
        if (!canPair(a, c) || !canPair(b, c)) continue;
        const team = [a, b, c];
        teams.push({ team, worth: team.reduce((n, m) => n + worth.get(m), 0) + (isGuideTeam(team, area) ? 60 : 0) });
      }
    }));
    return { area, teams: teams.sort((x, y) => y.worth - x.worth) };
  });
  // Try the best teams first, and drop a branch once it can't beat the best split found.
  const rest = areas.map((_, i) => areas.slice(i).reduce((n, a) => n + (a.teams[0]?.worth || 0), 0)).concat(0);
  let best = { worth: -1, picks: [] };
  let steps = 0;
  const walk = (i, used, worth, picks) => {
    if (i === areas.length) {
      if (worth > best.worth) best = { worth, picks };
      return;
    }
    for (const t of areas[i].teams) {
      if (worth + t.worth + rest[i + 1] <= best.worth || (steps += 1) > 60000) return;
      if (!t.team.some((m) => used.has(m))) walk(i + 1, new Set([...used, ...t.team]), worth + t.worth, [...picks, t.team]);
    }
  };
  walk(0, new Set(), 0, []);
  return Object.fromEntries(best.picks.map((team, i) => [areas[i].area, team]));
}
// An area closes by itself once the script has seen its whole planned team leave.
function closeSent() {
  const ug = ugNow();
  const gone = ug.open.filter((a) => ug.plan?.[a]?.length === 3 && ug.plan[a].every(([key, n]) => (went[key] || 0) > n));
  ug.open = ug.open.filter((a) => !gone.includes(a));
  ug.plan = Object.fromEntries(Object.entries(ugPlan()).map(([a, team]) => [a, team.map((m) => [keyOf(m), went[keyOf(m)] || 0])]));
  return gone.length > 0;
}
const ugSave = () => { closeSent(); saveMine(); };
// The guide team closest to a plan, with a reason for each of its Pokémon that isn't in it.
function ugSwaps(team, area, plan) {
  const left = (t) => t.mons.filter((p) => !team.some((m) => m.n === p.n));
  const t = [...guideTeams(area)].sort((a, b) => left(a).length - left(b).length || b.floor - a.floor)[0];
  const why = (p) => {
    const all = mons.filter((m) => m.n === p.n).sort(better);
    if (!all.length) return 'Not Owned';
    const other = Object.keys(plan).find((a) => a !== area && plan[a].some((m) => m.n === p.n));
    if (other) return `In ${other}`;
    if (!ugReady().some((m) => m.n === p.n)) return all.every((m) => ['Out on Trade', 'Day Care'].includes(m.at)) ? all[0].at : 'Went Today';
    if (!built(all[0])) return all[0].l < 100 ? `Lv ${all[0].l}` : `Rank ${RANKS[all[0].r] || 0}`;
    return team.some((m) => !canPair(m, all[0])) ? 'Can\'t Pair' : 'Weaker Today';
  };
  return { guide: t, out: left(t).map((p) => [p.n, why(p)]) };
}

// Finished runs, newest first, and where swaps and start floors come from.
let allRuns = false;
function runLog() {
  const list = [...runs].reverse();
  return `<div class="card"><div class="hd"><h2>Your Runs</h2><span class="c">${list.length}</span></div>${
    list.slice(0, allRuns ? 400 : 3).map((x) => `<div class="row"><span class="k"><span class="nm">${esc(x.area)}</span> <span class="m">From ${x.from}</span><div class="m">${x.mons.map(([n, s]) => esc(n) + (s ? STAR : '')).join(', ')}</div></span><span class="v"><b>Floor ${x.floor}</b><button class="c" data-ugrun="${x.at}" aria-label="Remove this run">✕</button></span></div>`).join('') || '<div class="row first m">Saved When a Finished Run Is on Screen</div>'}${
    list.length > 3 ? `<button class="btn wide" data-ugruns>${allRuns ? 'Show Less' : `Show All ${list.length}`}</button>` : ''}
    <details><summary>How Swaps Are Picked</summary><div class="m">Swaps are our own ranking, not destryyy's list: each Pokémon alone in the game's engine, for your level and rank. Your runs then move it up or down, more as they add up. Start floors follow destryyy's table: 100 for a team that falls at 225 to 324, 150 from 325.</div></details></div>`;
}

// On Today: what's left to send, and a way to the planner.
function ugCard() {
  const n = wentKeys().reduce((sum, k) => sum + wentCount(k), 0);
  const open = ugNow().open;
  return `<div class="card"><div class="hd"><h2>Underground Today</h2><span class="c">${n} Went</span></div><div class="row first"><span class="k">${open.length ? `<span class="nm">${open.join(', ')}</span><div class="m">Teams Ready to Send</div>` : '<span class="nm">Pick the Open Areas</span><div class="m">Get a Team for Each</div>'}</span><button class="btn sm" data-ugtoday>Open</button></div></div>`;
}

function ugToday() {
  if (!mons.length) return noList();
  const ug = ugNow();
  const plan = ugPlan();
  const gone = wentKeys();
  const areas = `<div class="card sel"><div class="hd"><h2>Tap the Areas Open Now</h2><span class="c">Resets ${ugReset()}</span></div><div class="ugpick">${UG_GUIDES.map((g) => `<button class="chip ${ug.open.includes(g.chip) ? 'on' : ''}" data-ugopen="${g.chip}">${g.chip}</button>`).join('')}</div></div>`;
  const teams = ug.open.map((area) => {
    const team = plan[area];
    if (!team) return `<div class="card"><div class="hd only"><h2>${area}</h2><span class="c w">Not Enough Pokémon Left</span></div></div>`;
    const exact = isGuideTeam(team, area);
    const { out } = ugSwaps(team, area, plan);
    const ran = runsOf(team, area);
    const fall = likelyFloor(team, area);
    const n = runs.filter((x) => x.area === area && x.mons.some(([k]) => team.some((m) => m.n === k))).length;
    const start = exact && !ran.length ? 150 : startFor(fall);
    const why = ran.length ? `You Ran It ${ran.length}×: Floor ${Math.round(ran.reduce((sum, x) => sum + x.floor, 0) / ran.length)} on Average`
      : exact ? 'destryyy\'s Start for This Team' : `Likely Falls Near ${Math.round(fall / 10) * 10} · Estimate${n ? `, With ${n} of Your Runs` : ''}`;
    const first = guideTeams(area).flatMap((t) => t.mons);
    const row = (m) => {
      const p = first.find((x) => x.n === m.n);
      return `<div class="row"><span class="k">${who(m, m)}${p?.up ? `<span class="taste">+${STATS[p.up]}</span>` : ''}</span><button class="btn sm" data-ugwent="${esc(keyOf(m))}" aria-label="${esc(m.n)} already went">Went</button></div>`;
    };
    return `<div class="card ugteam"><div class="hd"><span class="big">${area}</span>${exact ? `<span class="c o">destryyy's Team · Floor ${exact.floor}</span>` : '<span class="c w">With Our Swaps</span>'}</div>${team.map(row).join('')}
      ${exact ? '' : `<div class="note">${out.map(([n, y]) => `${esc(n)}: ${y}`).join(' · ')}</div>`}
      <div class="row ugsend"><span class="k">Start at Floor <b>${start}</b><div class="m">${why}</div></span><button class="btn go" data-ugsent="${area}">Sent</button></div></div>`;
  }).join('');
  // Guide Pokémon worth raising next: destryyy's Max Out First list, then whoever is on the most teams.
  const uses = new Map();
  for (const g of UG_GUIDES) for (const n of new Set(g.teams.flatMap((t) => t.mons.map((p) => p.n)))) uses.set(n, [...(uses.get(n) || []), g.chip]);
  for (const n of UG_FIRST) if (!uses.has(n)) uses.set(n, []);
  const order = (n) => (UG_FIRST.includes(n) ? UG_FIRST.indexOf(n) : 50 - uses.get(n).length);
  const best = (n) => mons.filter((m) => m.n === n).sort(better)[0];
  const raise = [...uses.keys()].filter((n) => !built(best(n))).sort((a, b) => !best(a) - !best(b) || order(a) - order(b)).slice(0, 4);
  return `${areas}${teams}
    <div class="card"><div class="hd"><h2>Already Went Today</h2><span class="c">${gone.reduce((n, k) => n + wentCount(k), 0)}</span></div>${
      gone.length ? `<div class="chips">${gone.map((k) => { const [n, s] = k.split('|'); return `<button class="pill own" data-ugback="${esc(k)}" aria-label="${esc(n)} did not go">${esc(n)}${s ? STAR : ''}${wentCount(k) > 1 ? ` ×${wentCount(k)}` : ''}<span class="kind">✕</span></button>`; }).join('')}</div><div class="note">Fills In by Itself · Tap ✕ if One Didn't Go</div>` : '<div class="row first m">Nobody Yet · Fills In by Itself</div>'}</div>
    ${runLog()}
    ${raise.length ? `<div class="card"><div class="hd"><h2>Raise Next</h2></div>${raise.map((n) => { const m = best(n); return `<div class="row"><span class="k">${m ? who(m, m) : who({ n })}<div class="m">${uses.get(n).length ? esc(uses.get(n).join(', ')) : 'Max Out First List'}</div></span>${m ? step(m) : '<span class="c w">Not Owned</span>'}</div>`; }).join('')}</div>` : ''}`;
}

// ---------- 2.0 look: guide index, tier lists, Pokémon with tiers ----------

// Guide sections, in the order the strip shows them
const SECTIONS = [
  ['fights', 'Fights', (g) => /Shiny Fights/.test(g.group)],
  ['ug', 'Underground', (g) => !!g.ug],
  ['level', 'Leveling', (g) => !!g.farm],
  ['boss', 'Boss', (g) => /World Boss/.test(g.group)],
];
const everyGuide = () => [...FARMS, ...GUIDES];
const sectionOf = (g) => (SECTIONS.find(([, , f]) => f(g)) || SECTIONS[0])[0];
const builtIn = (g) => Math.max(...(g.farm ? [0] : g.teams.map((t) => t.mons.filter((p) => built(slotOf(g, p))).length)));
const sizeOf = (g) => (g.farm ? 6 : g.teams[0].mons.length);
const soon = (g) => g.opens && Date.now() < Date.parse(g.opens) + 864e5;
const BACK = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg>';
const seg = (items, on, key) => `<div class="seg" role="tablist">${items.map(([k, t, n]) => `<button class="${k === on ? 'on' : ''}" data-${key}="${k}">${esc(t)}${n != null ? `<span class="n">${n}</span>` : ''}</button>`).join('')}</div>`;
const meter = (n, of) => `<span class="meter"><i style="width:${of ? (n / of) * 100 : 0}%" class="${n === of ? 'full' : ''}"></i></span>`;

// A tile per guide: name, built count, open / caught
function guideTile(g) {
  if (g.farm) {
    const lead = mons.length ? carrierOf(g) : null;
    return `<button class="tile" data-guide="${g.id}"><span class="tn">${esc(g.title)}</span><span class="ts">${esc(g.sub)}</span><span class="tc">${lead ? `<span class="c o">Carrier ${esc(lead.n)}</span>` : ''}${showing(g) ? '<span class="c a">In Game</span>' : ''}</span></button>`;
  }
  const n = builtIn(g), of = sizeOf(g), caught = g.mon && copies(g.mon, 1).length;
  const area = g.ug ? (TIERS.find((t) => t.id === 'ug').areas.find((a) => a.area === g.chip) || {}).foes : '';
  return `<button class="tile" data-guide="${g.id}"><span class="tn">${esc(g.chip)}</span>${area ? `<span class="ts">${esc(area)}</span>` : ''}<span class="tb">${meter(n, of)}<span class="tx">${n} of ${of} Built</span></span><span class="tc">${opens(g)}${g.draft ? '<span class="c">Draft</span>' : ''}${caught ? '<span class="c o">Caught</span>' : ''}${mine.show?.guide === g.id ? '<span class="c a">In Game</span>' : ''}</span></button>`;
}

function guideList() {
  const head = `<div class="top"><h1>Guides</h1><span class="c">${everyGuide().length}</span></div>
    <div class="findbar"><input class="find gfind" type="search" placeholder="Find a Fight or a Pokémon" aria-label="Find a guide" autocomplete="off" autocorrect="off" spellcheck="false" value="${esc(gQuery)}"></div>`;
  return `${head}<div id="found">${guidesFound()}</div>`;
}

// What the search box and the section strip show; typing redraws only this, so the keyboard stays up
function guidesFound() {
  const q = gQuery.trim().toLowerCase();
  if (q) {
    const hits = everyGuide().map((g) => {
      const name = (g.title + ' ' + g.chip).toLowerCase().includes(q);
      const has = g.farm ? g.carriers.find((n) => n.toLowerCase().includes(q)) : g.teams.flatMap((t) => t.mons).find((p) => p.n.toLowerCase().includes(q))?.n;
      return name || has ? { g, has: name ? '' : has } : null;
    }).filter(Boolean).sort((a, b) => !!a.has - !!b.has); // guides with that name first
    return `<div class="card list">${hits.map(({ g, has }) => `<button class="lrow" data-guide="${g.id}"><span class="k"><span class="nm">${esc(g.farm ? g.title : g.chip)}</span><span class="m">${esc(SECTIONS.find(([k]) => k === sectionOf(g))[1])}${has ? ` · Uses ${esc(has)}` : ''}</span></span>${g.farm ? '' : `<span class="c ${builtIn(g) === sizeOf(g) ? 'o' : ''}">${builtIn(g)} of ${sizeOf(g)}</span>`}<span class="chev">›</span></button>`).join('') || '<div class="row first m">No Guide Has That</div>'}</div>`;
  }
  const counts = Object.fromEntries(SECTIONS.map(([k]) => [k, everyGuide().filter((g) => sectionOf(g) === k).length]));
  const list = everyGuide().filter((g) => sectionOf(g) === gSection);
  const top = list.filter(soon).sort((a, b) => Date.parse(a.opens) - Date.parse(b.opens));
  const rest = list.filter((g) => !top.includes(g)).sort((a, b) => (builtIn(b) / sizeOf(b)) - (builtIn(a) / sizeOf(a)) || a.chip.localeCompare(b.chip));
  return seg(SECTIONS.map(([k, t]) => [k, t, counts[k]]), gSection, 'section')
    + (gSection === 'ug' ? `<h2 class="lbl">Underground Today</h2>${ugToday()}` : '')
    + (top.length ? `<h2 class="lbl">Opens Soon</h2><div class="tiles">${top.map(guideTile).join('')}</div>` : '')
    + `<h2 class="lbl">${gSection === 'fights' ? 'Most Built First' : gSection === 'ug' ? 'destryyy\'s Teams' : 'Plans'}</h2><div class="tiles">${rest.map(guideTile).join('')}</div>`;
}

// The guide itself: a back bar, then the team
function guidePage(g) {
  const bar = `<div class="back"><button class="bk" data-guides>${BACK}Guides</button><span class="c">${esc(SECTIONS.find(([k]) => k === sectionOf(g))[1])}</span></div>`;
  if (g.farm) return bar + farmScreen(g);
  const best = g.ug ? g.teams.indexOf(ugTeam(g)) : 0;
  const at = Math.min(mine.team[g.id] ?? best, g.teams.length - 1);
  const t = g.teams[at];
  // Some sheets also have an optimized version of a team, with better tastes: "of" is the team it belongs to
  const twin = (i) => { const k = g.teams.findIndex((x) => x.of === i); return k < 0 ? 0 : k; };
  const base = t.of ?? at;
  const tastes = twin(base) ? [[base, 'Reference'], [twin(base), 'Optimized']] : [];
  const slots = t.mons.map((p) => ({ p, m: slotOf(g, p) }));
  const done = slots.filter((s) => built(s.m)).length;
  const banned = t.mons.filter((p) => p.ban || p.only);
  const banKey = (p, move) => [g.id, at, p.n, move].join('|');
  const left = t.mons.flatMap((p) => (p.ban || []).map((b) => banKey(p, b))).filter((k) => !mine.bans[k]).length;
  const ax = g.id.startsWith('ax-');
  const rules = ax
    ? [['Taste Lowers Sp. Atk', 'Ban the Special Attacks'], ['Attack ≈ Sp. Atk', 'Ban Nothing'], ['Only Poisons or Burns', 'Keep That Move + One Attack'], ['Always', 'Leave One Damaging Move']]
    : g.ug ? [['Underground', 'Don\'t Ban Moves (Dec 4)']] : null;
  const on = showing(g, at);
  const area = g.ug && TIERS.find((x) => x.id === 'ug').areas.find((a) => a.area === g.chip);
  const stat = t.floor ? [`${t.floor}`, 'Floor'] : [`${t.win}%`, ax ? 'Wins the Shiny Fight' : `One Win Every ${t.secs} Sec`];
  return `${bar}
    <div class="hero"><div class="ht"><span class="title">${esc(g.title)}</span>${g.draft ? '<span class="c">Draft</span>' : ''}${opens(g)}</div>
      <div class="hs"><span class="stat">${stat[0]}</span><span class="m">${stat[1]}</span>${area ? `<span class="c">${esc(area.foes)}</span>` : ''}</div>
      <div class="src">${g.link ? `<a href="${esc(g.link)}">${esc(g.src)}</a>` : esc(g.src)} · ${esc(g.by)}</div></div>
    ${g.teams.length > 1 ? seg(g.teams.flatMap((x, i) => (x.of == null ? [[String((t.of != null && twin(i)) || i), x.name]] : [])), String(at), 'team') : ''}
    ${tastes.length > 1 ? seg(tastes.map(([i, k]) => [String(i), `${k} ${g.teams[i].win}%`]), String(at), 'team') : ''}
    ${t.facts ? `<div class="card">${t.facts.map(([k, v], i) => `<div class="row ${i ? '' : 'first'}"><span class="k m">${esc(k)}</span><span class="v">${esc(v)}</span></div>`).join('')}</div>` : ''}
    <div class="card"><div class="hd"><h2>Team</h2><span class="c ${done === slots.length ? 'o' : 'a'}">${done} of ${slots.length} Built</span></div>${
      slots.map(({ p, m }) => {
        const alt = !m && otherPlate(p);
        return `<div class="row"><span class="k">${who(m || p, m)}${p.up ? `<span class="taste">+${p.pc ? `${p.pc}% ` : ''}${STATS[p.up]}</span>` : ''}${alt ? `<div class="m">You Have ${esc(alt.n)}</div>` : ''}</span><span class="v">${m ? `${p.s && !m.s ? '<span class="c">Not Shiny</span>' : ''}${on ? step(m) : built(m) ? '<span class="c o">Built</span>' : ''}${place(m)}` : `<span class="c w">${alt ? 'Other Plate' : 'Not Owned'}</span>`}</span></div>`;
      }).join('')}
      ${!mons.length ? '' : g.ug
    ? `<div class="row"><span class="k">Borders in the Underground</span><button class="btn sm" data-ug>${mine.ugOff ? 'Turn On' : 'Turn Off'}</button></div>`
    : on ? `<div class="row">${frame('prep', 'Blue Border')}<span class="k m">On in Game</span><button class="btn sm" data-hide>Stop</button></div>
      ${g.mon ? `<div class="row"><span class="k">Ready for Raid</span><button class="btn sm ${mine.ready[g.id] === at ? 'go' : ''}" data-ready>${mine.ready[g.id] === at ? 'Ready' : 'Mark Ready'}</button></div>` : ''}`
      : '<button class="btn wide go" data-show>Prep This Team</button>'}</div>
    <div class="card"><div class="hd ${banned.length || rules ? '' : 'only'}"><h2>Moves to Ban</h2>${banned.length ? (left ? `<span class="c w">${left} Left</span>` : '<span class="c o">Done</span>') : `<span class="c">${ax ? 'None in Guide' : 'Not in Guide'}</span>`}</div>${
      banned.map((p) => `<div class="bans"><div>${who(p)}</div>${p.only ? `<div class="m">Ban All Except ${esc(p.only.join(', '))}</div>` : ''}${(p.ban || []).map((b) => `<label class="ban"><input type="checkbox" data-ban="${esc(banKey(p, b))}" ${mine.bans[banKey(p, b)] ? 'checked' : ''}><span>${esc(b)}</span></label>`).join('')}</div>`).join('')}
      ${rules ? `<details><summary>Axsiom's Rules</summary>${rules.map(([k, v]) => `<div class="row"><span class="k m">${esc(k)}</span><span class="v">${esc(v)}</span></div>`).join('')}</details>` : ''}</div>
    <div class="card"><div class="hd only"><h2>Auto Switch</h2><span class="c">Not in Guide</span></div></div>`;
}

// ---------- Tier lists ----------
const TIER_COLOR = { S: '#ff7f7f', A: '#ffb36b', B: '#ffdf6b', C: '#a6e37a', D: '#7fbfff', F: '#a9a9c8' };
// The game's names for a tier list name. More than one when any of them will do.
const tierNames = (n) => [TIER_ALIAS[n] || n].flat();
const bestOf = (pool) => [...pool].sort(tierCopyOrder)[0];
const bestFor = (n) => bestOf(mons.filter((m) => tierNames(n).includes(m.n)));
// A different form is useful context but does not qualify for ownership.
const otherKind = (n) => { const base = /^(Arceus|Genesect|Darmanitan) \(/.exec(tierNames(n)[0])?.[1]; return base && bestOf(mons.filter((m) => m.n === base || m.n.startsWith(`${base} (`))); };
const kindOf = (m) => /\((.+)\)/.exec(m.n)?.[1] || 'Plain One';
const tierOf = (m) => {
  for (const t of TIERS) for (const [k, , list] of t.tiers || []) if (list.some((n) => tierNames(n).includes(m.n))) return { t, k };
  for (const t of TIERS) for (const [label, list, gems] of t.tops || []) {
    const i = list.findIndex((n) => tierNames(n).includes(m.n));
    if (i >= 0) return { t, k: `#${i + 1}`, label, gem: gems?.details[i] };
  }
  return null;
};
function tierCaption({ t, k, label, gem }) {
  if (gem) return `${label} ${k} · ${gem.other} #${gem.rank}`;
  return t.chip + ' · ' + (label ? label + ' ' + k : 'Tier ' + k);
}
const pill = (n, extra = '', star = false) => {
  const m = bestFor(n);
  if (tierMine && !m) return '';
  const other = !m && otherKind(n);
  const displayName = m?.n || n;
  const [, name, kind] = /^(Arceus|Genesect|Darmanitan) \((.+)\)$/.exec(displayName) || [null, displayName, ''];
  const progress = m ? `<span class="lv">${esc(tierProgress(m, RANKS))}</span>${built(m) ? '<span class="ok">✓</span>' : ''}` : '';
  return `<span class="pill ${m ? (built(m) ? 'built' : 'own') : 'none'}"${displayName !== n ? ` title="${esc(n)}"` : ''}><span class="pn">${esc(name)}</span>${kind ? `<span class="kind">${esc(kind)}</span>` : ''}${m?.s ? STAR : ''}${star ? ' <span class="lgd">★</span>' : ''}${progress}${other ? `<span class="kind has">You Have ${esc(kindOf(other))}</span>` : ''}${extra}</span>`;
};
const ranked = (list, stars = [], gems) => `<div class="ranked">${list.map((n, i) => {
  const g = gems?.details[i];
  const p = pill(n, '', stars.includes(n));
  if (!p) return '';
  const detail = g ? `<div>${p}<div class="m sm">${esc(g.types)} · <span class="${g.both ? 'lgd' : ''}">${esc(g.other)} #${g.rank}</span></div></div>` : p;
  return `<div class="rr"><span class="rn">${i + 1}</span>${detail}</div>`;
}).join('')}</div>`;

function tierScreen() {
  const t = TIERS.find((x) => x.id === tierTab) || TIERS[0];
  const owned = (list) => list.filter((n) => bestFor(n)).length;
  const all = [...(t.tiers || []).flatMap((x) => x[2]), ...(t.tops || []).flatMap((x) => x[1])];
  const uniq = [...new Set(all)];
  const credit = [t.by, t.date?.split(',')[0] || t.game].join(' · ');
  const pools = [...new Set((t.tops || []).filter(x => x[2]).map(([, , g]) => g.pool + ' ' + g.rarity))];
  const head = `<div class="top"><h1>Tier Lists</h1><span class="c a">${esc(credit)}</span></div>`
    + seg(TIERS.map((x) => [x.id, x.seg || x.chip]), t.id, 'tier')
    + `<div class="srcbar"><div><span class="nm">${esc(t.title)}</span><div class="m">${esc(t.what)} · ${esc(t.setup)}</div></div>${t.link ? `<a class="btn sm" href="${esc(t.link)}">Post</a>` : ''}</div>
    <div class="srcline">${t.date ? `<span class="c">${esc(t.by)}</span><span class="c">${esc(t.date)}</span><span class="c">Game ${esc(t.game)}</span>` : `<span class="m sm">${esc(pools.join(' · '))}</span>`}<span class="sp"></span>${mons.length ? `<button class="chip sm ${tierMine ? 'on' : ''}" data-mine>${tierMine ? 'Mine Only' : 'All'} · ${owned(uniq)} of ${uniq.length} Owned</button>` : ''}</div>`;
  let body = '';
  if (t.tiers) body += `${t.both ? `<h2 class="lbl">${esc(t.both)}</h2>` : ''}<div class="tl">${t.tiers.map(([k, label, list]) => { const ps = list.map((n) => pill(n, '', t.legend?.includes(n))).join(''); return `<div class="tr"><div class="tk" style="background:${TIER_COLOR[k]}"><b>${k}</b><span>${esc(label)}</span></div><div class="tp">${ps || '<span class="m">None Owned</span>'}</div></div>`; }).join('')}</div>`;
  if (t.areas) body += t.areas.map((a) => {
    const g = GUIDES.find((x) => x.ug && x.chip === a.area);
    return `<div class="card"><div class="hd"><h2>${esc(a.area)}</h2><span class="m sm">${esc(a.foes)}</span></div>${a.teams.map((x) => `<div class="ugt"><div class="ugh"><span class="nm">${esc(x.label)}</span>${x.best ? '<span class="c o">Best</span>' : ''}<span class="sp"></span><span class="stat sm">${x.floor}</span><span class="m">Floor</span></div><div class="tp">${x.mons.map(([n, up]) => pill(n, up ? `<span class="taste">+${STATS[up]}</span>` : '')).join('')}</div></div>`).join('')}${g ? `<button class="btn wide" data-guide="${g.id}">Open ${esc(a.area)} Guide</button>` : ''}</div>`;
  }).join('');
  if (t.tops) body = t.tops.map(([label, list, gems]) => `<div class="card"><div class="hd"><h2>${esc(label)}</h2><span class="c">${owned(list)} of ${list.length} Owned</span></div>${ranked(list, t.legend, gems)}</div>`).join('') + body;
  if (t.notes) body += `<div class="card"><div class="hd"><h2>His Rules</h2></div>${t.notes.map(([k, v]) => `<div class="row"><span class="k m">${esc(k)}</span><span class="v">${esc(v)}</span></div>`).join('')}</div>`;
  return head + body;
}

// ---------- Drawing and taps ----------

function draw(toTop) {
  const y = main.scrollTop;
  const strip = main.querySelector('.scroll, .seg')?.scrollLeft || 0;
  const open = !!main.querySelector('details')?.open;
  main.innerHTML = screens[tab]();
  nav.innerHTML = TABS.map(([k, t, icon]) => `<button class="${k === tab ? 'on' : ''}" data-tab="${k}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${icon}</svg>${t}</button>`).join('');
  main.scrollTop = toTop ? 0 : y;
  if (toTop) return;
  const s = main.querySelector('.scroll, .seg');
  if (s) s.scrollLeft = strip;
  const d = main.querySelector('details');
  if (d) d.open = open;
}

document.addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  const d = b.dataset;
  let toTop = false;
  if (d.tab) {
    if (d.tab === 'guides' && tab === 'guides') guideOpen = false;
    tab = d.tab;
    toTop = true;
  } else if (d.filter) {
    filter = d.filter;
    query = '';
    shownRows = 60;
  } else if ('more' in d) shownRows += 120;
  else if (d.view) {
    picked = mons[+d.view];
    toTop = true;
  } else if ('close' in d) picked = null;
  else if (d.track) {
    mine.track[d.track] = mine.track[d.track] === 1 ? 0 : 1;
    saveMine();
  } else if (d.guide) {
    mine.guide = d.guide;
    guideOpen = true;
    tab = 'guides';
    toTop = true;
    saveMine();
  } else if ('guides' in d) {
    guideOpen = false;
    toTop = true;
  } else if (d.section) {
    gSection = d.section;
  } else if (d.tier) {
    tierTab = d.tier;
    toTop = true;
  } else if (d.tierof) {
    tierTab = d.tierof;
    tab = 'tiers';
    toTop = true;
  } else if ('mine' in d) {
    tierMine = !tierMine;
  } else if (d.team) {
    mine.team[guideNow().id] = +d.team;
    saveMine();
  } else if ('show' in d) {
    const g = guideNow();
    const at = mine.team[g.id] || 0;
    mine.show = { guide: g.id, team: at };
    // A prepped team is also tracked, so its alerts come up by themselves.
    for (const p of g.farm ? [] : g.teams[at].mons) {
      const m = forSlot(p);
      if (m && !built(m)) mine.track[keyOf(m)] = 1;
    }
    saveMine();
  } else if ('hide' in d) {
    mine.show = null;
    saveMine();
  } else if ('ready' in d) {
    const g = guideNow();
    const at = mine.team[g.id] || 0;
    if (mine.ready[g.id] === at) delete mine.ready[g.id];
    else mine.ready[g.id] = at;
    saveMine();
  } else if (d.carrier) {
    mine.carrier[guideNow().id] = d.carrier;
    saveMine();
  } else if (d.ugopen) {
    const ug = ugNow();
    ug.open = ug.open.includes(d.ugopen) ? ug.open.filter((a) => a !== d.ugopen) : [...ug.open, d.ugopen];
    ugSave();
  } else if (d.ugsent) {
    const ug = ugNow();
    for (const m of ugPlan()[d.ugsent] || []) setWent(keyOf(m), wentCount(keyOf(m)) + 1);
    ug.open = ug.open.filter((a) => a !== d.ugsent);
    ugSave();
  } else if (d.ugwent) {
    setWent(d.ugwent, wentCount(d.ugwent) + 1);
    ugSave();
  } else if (d.ugback) {
    setWent(d.ugback, wentCount(d.ugback) - 1);
    ugSave();
  } else if (d.ugrun) {
    (mine.runsOff ||= {})[d.ugrun] = 1;
    runs = runs.filter((x) => String(x.at) !== d.ugrun);
    ugSave();
  } else if ('ugruns' in d) {
    allRuns = !allRuns;
  } else if ('ugtoday' in d) {
    tab = 'guides';
    guideOpen = false;
    gSection = 'ug';
    gQuery = '';
    toTop = true;
  } else if ('ug' in d) {
    mine.ugOff = !mine.ugOff;
    saveMine();
  }
  draw(toTop);
});
document.addEventListener('input', (e) => {
  if (e.target.matches('.gfind')) {
    gQuery = e.target.value;
    document.getElementById('found').innerHTML = guidesFound();
    return;
  }
  if (!e.target.matches('.find')) return;
  query = e.target.value;
  shownRows = 60;
  document.getElementById('rows').innerHTML = rows();
});
document.addEventListener('change', (e) => {
  const k = e.target.dataset?.ban;
  if (!k) return;
  if (e.target.checked) mine.bans[k] = 1;
  else delete mine.bans[k];
  saveMine();
  draw();
});

const typing = () => document.activeElement?.matches('.find');
const refresh = () => { readList(); if (!typing()) draw(); };
addEventListener('mega-tracker-list', refresh);
addEventListener('mega-tracker-script', refresh);
addEventListener('mega-tracker-mine', () => { readMine(); refresh(); });
document.addEventListener('visibilitychange', () => { if (!document.hidden) refresh(); });
setInterval(() => { if (!document.hidden && !typing()) draw(); }, 30000);

readMine();
readList();
draw(true);

// Zoomed in, the page is larger than the screen and its tabs slide under Safari's address bar. So while
// it's zoomed, the page is laid out inside the part you can see. Not zoomed, the CSS height (dvh) already
// ends above that bar.
const seen = window.visualViewport;
const fit = () => {
  const zoomed = seen.scale > 1.01;
  const box = document.querySelector('.app').style;
  box.position = zoomed ? 'absolute' : '';
  box.top = zoomed ? `${seen.pageTop}px` : '';
  box.left = zoomed ? `${seen.pageLeft}px` : '';
  box.width = zoomed ? `${seen.width}px` : '';
  box.height = zoomed ? `${seen.height}px` : '';
};
if (seen) {
  seen.addEventListener('resize', fit);
  seen.addEventListener('scroll', fit);
  fit();
}
