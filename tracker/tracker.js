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
const SCRIPT_NEEDED = '1.1.2'; // the version that Userscripts can update by itself
const asNumber = (v) => v.split('.').reduce((n, x) => n * 1000 + Number(x), 0);
// Says so when the script on this phone is older than this page needs. From 1.1.2 on, Userscripts finds the update.
const outdated = () => {
  const on = document.documentElement.dataset.trackerScript;
  if (!on || asNumber(on) >= asNumber(SCRIPT_NEEDED)) return '';
  const how = asNumber(on) < asNumber('1.1.2') ? `Add the <a href="${SCRIPT_URL}">Mega Tracker script</a> again, then reload the game` : 'Open Userscripts from Safari, tap Updates, then reload the game';
  return `<div class="card need"><div class="hd"><h2>New Version</h2><span class="c w">${SCRIPT_NEEDED}</span></div><div class="row first"><span class="k">${how}</span></div></div>`;
};
const APP_URL = 'https://apps.apple.com/us/app/userscripts/id1463298887';
const TABS = [
  ['alerts', 'Alerts', '<path d="M6 16V11a6 6 0 0112 0v5l2 2H4z"/><path d="M10 21h4"/>'],
  ['mons', 'Pokémon', '<rect x="4" y="4" width="7" height="7" rx="1.5"/><rect x="13" y="4" width="7" height="7" rx="1.5"/><rect x="4" y="13" width="7" height="7" rx="1.5"/><rect x="13" y="13" width="7" height="7" rx="1.5"/>'],
  ['guides', 'Guides', '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4"/>'],
  ['game', 'Game', '<rect x="7" y="3" width="10" height="18" rx="2"/><path d="M11 18h2"/>'],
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
let bag = null; // { rare, big }, or null until the script has read the counts
let problem = null; // the newest read failed (the last good list stays on screen)
let tab = 'alerts';
let filter = 'tracked';
let query = '';
let shownRows = 60;
let picked = null;
let allGuides = false;

// Yours: tracked names (1 = tracked, 0 = you stopped it), ticked bans, the open guide and team,
// the plan shown in the game (leveling until you pick another; null = stopped), your farming carriers, and Underground borders on or off.
// marks is that plan worked out per Pokemon; the script in the game tab draws it.
const mine = { track: {}, bans: {}, guide: null, team: {}, show: { guide: 'farm-chasm' }, carrier: {}, ugOff: false, ready: {}, marks: null };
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
    for (const u of GUIDES.filter((x) => x.ug)) out.ug[u.chip] = ugTeam(u).mons.map((p) => slotOf(u, p)).filter(Boolean).map((m) => as(m, 'prep'));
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
    const head = `<div class="top"><h1>Alerts</h1>${fresh()}</div>${outdated()}`;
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
    const plan = on ? `<div class="card sel"><div class="hd"><h2>Showing in Game</h2><button class="btn sm" data-hide>Stop</button></div><div class="row first"><span class="k big">${esc(on.farm ? on.title : `${on.chip} · ${on.teams[mine.show.team].name}`)}</span><button class="btn sm" data-guide="${on.id}">View</button></div>${on.auto ? autoRow(on) : ''}</div>` : '';
    const raids = GUIDES.filter((g) => g.id in mine.ready).map((g) => {
      const t = g.teams[mine.ready[g.id]];
      const n = t.mons.filter((p) => built(slotOf(g, p))).length;
      const bans = bansLeft(g, mine.ready[g.id]);
      return `<div class="card sel"><div class="hd"><h2>Ready for Raid</h2>${opens(g)}</div><div class="row first"><span class="k big">${esc(`${g.chip} · ${t.name}`)}</span><button class="btn sm" data-guide="${g.id}">View</button></div>
        <div class="row"><span class="k">Team</span><span class="c ${n === t.mons.length ? 'o' : 'w'}">${n} of ${t.mons.length} Built</span></div>
        <div class="row"><span class="k">Moves to Ban</span><span class="c ${bans ? 'w' : 'o'}">${bans ? `${bans} Left` : 'Done'}</span></div></div>`;
    }).join('');
    return head + plan + raids
      + need('Rank Up Now', up, (m) => `To Rank ${RANKS[m.r + 1]}`)
      + need('Candy Now', candy, (m) => `Give ${rareFor(m)} Rare`, short,
        (bag ? `<div class="row"><span class="k">In Your Bag</span><span class="m">${bag.rare} Rare, ${bag.big} Big</span></div>` : '')
        + (candy.length > 1 ? `<div class="note">Feed From the Top: ${prep.size ? 'Prep Team First, Then ' : ''}Fewest Candies to Lv 100</div>` : ''))
      + `<div class="card"><div class="hd"><h2>Still Leveling</h2><span class="c">${level.length}</span></div>${
        level.map((m) => `<div class="lvl"><div class="l"><span>${who(m, m)}</span><span>${place(m)}<span class="c a">Candy at Lv ${CANDY_AT[m.r]}</span></span></div><div class="bar"><i style="width:${m.l / CANDY_AT[m.r] * 100}%"></i></div><div class="m">Keep Training, or ${bigFor(m)} Big, Then ${rareFor(m)} Rare</div></div>`).join('') || '<div class="row m">None</div>'
      }<div class="note">Big = Exp. Candy Big, at Most · Rare = Rare Candy<br>Candy Levels · destryyy's Guide, Dec 18<br>Candy Counts · Game v0.6.331</div></div>`
      + `<div class="card"><div class="hd"><h2>Daily Fights</h2></div>${DAILY.map((d) => (d.auto ? `<div class="row"><span class="k">${d.name}<div class="m">${d.autoSrc}</div></span><span class="c a">Auto Switch ${d.auto} First</span></div>`
        : `<div class="row"><span class="k">${d.name}<div class="m">${d.bring}</div></span><span class="c a">Tap Optimize in Game</span></div>`)).join('')}</div>`;
  },

  mons() {
    if (!mons.length) return `<div class="top"><h1>My Pokémon</h1></div>${noList()}`;
    const m = picked;
    const card = m ? `<div class="card sel"><div class="hd"><span class="big">${esc(m.n)}${m.s ? STAR : ''}</span>${tracked(m) ? '<span class="c a">Tracked</span>' : ''}</div>
      <div class="row"><span class="k">Level</span><b>${m.l}</b></div>
      <div class="row"><span class="k">Rank</span>${rank(m.r) || '<span class="m">None</span>'}</div>
      <div class="row"><span class="k">Where</span>${place(m)}</div>
      <div class="row"><span class="k">Next Alert</span>${tracked(m) ? nextAlert(m) : '<span class="m">Not Tracked</span>'}</div>
      <div class="row"><span>Used In</span><span class="k" style="text-align:right">${esc(usedIn(m).join(', ')) || '<span class="m">No Guide</span>'}</span></div>
      <div class="chips" style="margin-top:12px"><button class="btn" data-track="${esc(keyOf(m))}">${tracked(m) ? 'Stop Tracking' : 'Track'}</button><button class="btn" data-close>Close</button></div></div>` : '';
    return `<div class="top"><h1>My Pokémon</h1><span class="chips"><span class="c">${num(mons.length)} Total</span><span class="c">${num(mons.filter((x) => x.s).length)} Shiny</span></span></div>
      <input class="find" type="search" placeholder="Search Pokémon" aria-label="Search Pokémon" autocomplete="off" autocorrect="off" spellcheck="false" value="${esc(query)}">
      <div class="chips" style="margin-bottom:14px">${[['tracked', 'Tracked'], ['shiny', 'Shiny'], ['ranked', 'Ranked'], ['all', 'All']].map(([k, t]) => chip(t, filter === k && !query, `data-filter="${k}"`)).join('')}</div>
      ${card}<div id="rows">${rows()}</div>`;
  },

  guides() {
    const g = guideNow();
    if (allGuides) {
      const groups = [...new Set(GUIDES.map((x) => x.group))];
      return `<div class="top"><h1>All Guides</h1><button class="btn sm" data-all>Close</button></div><div class="card"><div class="hd"><h2>Farming</h2></div>${
        FARMS.map((f) => `<div class="row"><span class="k nm">${esc(f.chip)}</span><button class="btn sm" data-guide="${f.id}">View</button></div>`).join('')}</div>${groups.map((name) => `<div class="card"><div class="hd"><h2>${esc(name)}</h2></div>${
        GUIDES.filter((x) => x.group === name).map((x) => {
          const n = Math.max(...x.teams.map((t) => t.mons.filter((p) => built(forSlot(p))).length));
          const size = x.teams[0].mons.length;
          const have = x.mon && copies(x.mon, 1).length;
          return `<div class="row"><span class="k nm">${esc(x.chip)}</span><span class="v">${have ? '<span class="c o">Caught</span>' : ''}<span class="c ${n === size ? 'o' : ''}">${n} of ${size} Built</span><button class="btn sm" data-guide="${x.id}">View</button></span></div>`;
        }).join('')}</div>`).join('')}`;
    }
    const first = [...FARMS, ...GUIDES.slice(0, 6)];
    const quick = first.includes(g) ? first : [g, ...first];
    const strip = `<div class="top"><h1>Team Guides</h1></div>
      <div class="chips scroll">${quick.map((x) => chip(x.chip, x === g, `data-guide="${x.id}"`)).join('')}${chip(`All ${GUIDES.length + FARMS.length}`, false, 'data-all')}</div>`;
    if (g.farm) return strip + farmScreen(g);
    const best = g.ug ? g.teams.indexOf(ugTeam(g)) : 0;
    const at = Math.min(mine.team[g.id] ?? best, g.teams.length - 1);
    const t = g.teams[at];
    const slots = t.mons.map((p) => ({ p, m: slotOf(g, p) }));
    const done = slots.filter((s) => built(s.m)).length;
    const banned = t.mons.filter((p) => p.ban || p.only);
    const banKey = (p, move) => [g.id, at, p.n, move].join('|');
    const left = t.mons.flatMap((p) => (p.ban || []).map((b) => banKey(p, b))).filter((k) => !mine.bans[k]).length;
    const ax = g.id.startsWith('ax-');
    const rules = ax
      ? ['Taste lowers Sp. Atk: ban the special attacks.', 'Attack and Sp. Atk about even: ban nothing.', 'Only there to poison or burn: keep the status move and one damaging move.', 'Always leave one damaging move on.']
      : g.ug ? ['Don\'t ban moves in the Underground (early results, Dec 4).'] : null;
    const on = showing(g, at);
    return `${strip}
      <div class="top"><span class="big">${esc(g.title)}</span>${opens(g)}${g.sub ? `<span class="c">${esc(g.sub)}</span>` : ''}</div>
      <div class="card"><div class="hd"><h2>Use This Team</h2><span class="c ${done === slots.length ? 'o' : 'a'}">${done} of ${slots.length} Built</span></div>${
        slots.map(({ p, m }) => {
          const alt = !m && otherPlate(p);
          return `<div class="row"><span class="k">${who(m || p, m)}${p.up ? `<div class="m">Taste +${STATS[p.up]}</div>` : ''}${alt ? `<div class="m">You Have ${esc(alt.n)}</div>` : ''}</span><span class="v">${m ? `${p.s && !m.s ? '<span class="c">Not Shiny</span>' : ''}${on ? step(m) : ''}${place(m)}` : `<span class="c w">${alt ? 'Other Plate' : 'Not Owned'}</span>`}</span></div>`;
        }).join('')}
        ${g.teams.length > 1 ? `<div class="chips" style="margin-top:10px">${g.teams.map((x, i) => chip(x.name, i === at, `data-team="${i}"`)).join('')}</div>` : ''}
        ${!mons.length ? '' : g.ug
    ? `<div class="row" style="margin-top:8px"><span class="k">Borders in the Underground<div class="m">Uses the Team You Own Most Of</div></span><button class="btn sm" data-ug>${mine.ugOff ? 'Turn On' : 'Turn Off'}</button></div>`
    : on ? `<div class="row" style="margin-top:8px">${frame('prep', 'Blue Border')}<span class="k m">On This Team in Game</span><button class="btn sm" data-hide>Stop</button></div>
      ${g.mon ? `<div class="row"><span class="k">Ready for Raid<div class="m">Borders When You Pick the Team</div></span><button class="btn sm ${mine.ready[g.id] === at ? 'go' : ''}" data-ready>${mine.ready[g.id] === at ? 'Ready' : 'Mark Ready'}</button></div>` : ''}`
      : '<button class="btn wide go" data-show>Prep This Team</button>'}</div>
      <div class="card"><div class="hd ${banned.length || rules ? '' : 'only'}"><h2>Moves to Ban</h2>${banned.length ? (left ? `<span class="c w">${left} Left</span>` : '<span class="c o">Done</span>') : `<span class="c">${ax ? 'None in Guide' : 'Not in Guide'}</span>`}</div>${
        banned.map((p) => `<div class="bans"><div>${who(p)}</div>${p.only ? `<div class="m" style="padding-top:6px">Ban All Except ${esc(p.only.join(', '))}</div>` : ''}${(p.ban || []).map((b) => `<label class="ban"><input type="checkbox" data-ban="${esc(banKey(p, b))}" ${mine.bans[banKey(p, b)] ? 'checked' : ''}><span>${esc(b)}</span></label>`).join('')}</div>`).join('')}
        ${rules ? `<details><summary>General Rules · Axsiom</summary><ul>${rules.map((r) => `<li>${esc(r)}</li>`).join('')}</ul></details>` : ''}</div>
      <div class="card"><div class="hd only"><h2>Auto Switch</h2><span class="c">Not in Guide</span></div></div>
      ${t.floor ? `<div class="card"><div class="hd"><h2>Average Floor</h2><span class="c">${esc(g.by)}</span></div><div class="big">${t.floor}</div></div>`
        : `<div class="card"><div class="hd"><h2>Win Rate</h2><span class="c">${esc(g.by)}</span></div><div><span class="big">${t.win}%</span> <span class="m">${ax ? 'Wins the Shiny Fight' : `One Win Every ${t.secs} Sec`}</span></div><div class="row" style="margin-top:8px"><span class="k">Catch Chance</span><b>1% per Win</b></div></div>`}
      <div class="card"><div class="hd only"><h2>Source</h2>${g.link ? `<a href="${esc(g.link)}">${esc(g.src)}</a>` : `<span>${esc(g.src)}</span>`}</div></div>`;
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
    return `<div class="top"><h1>Game Link</h1></div>
      ${old}
      <div class="card"><div class="hd"><h2>Your List</h2><span class="c ${state[0]}">${state[1]}</span></div><div class="big">${ago()}</div>
      ${problem ? `<div class="row" style="margin-top:8px"><span class="k">Last Try</span><span class="c w">${ERRORS[problem] || 'Something Went Wrong'}</span></div>` : ''}
      <div class="row" ${problem ? '' : 'style="margin-top:8px"'}><span class="k">Updates While You Play</span><span class="c a">In Safari</span></div>
      <div class="row"><span class="k">Your List Stays</span><span class="m">On This Phone</span></div></div>
      <div class="card"><div class="hd"><h2>What It Reads</h2><span class="c">Read Only</span></div><div class="chips">${['Name', 'Shiny', 'Level', 'Rank', 'Where It Is', 'Auto Switch', 'Rare Candy Count', 'Exp. Candy Big Count'].map((x) => `<span class="c o">${x}</span>`).join('')}</div></div>
      <div class="card"><div class="hd"><h2>What It Draws</h2><span class="c">Display Only</span></div><div class="chips"><span class="c o">Borders</span><span class="c o">Arrows</span></div></div>
      <div class="card"><div class="hd"><h2>Set Up Once</h2></div>${steps.map((s, i) => `<div class="row"><span class="c a">${i + 1}</span><span class="k">${s}</span></div>`).join('')}</div>`;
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
  return `<div class="card">${list.slice(0, shownRows).map((m, i) => `<div class="row ${i ? '' : 'first'}"><span class="k">${who(m, m)}</span>${place(m)}<button class="btn sm" data-view="${mons.indexOf(m)}">View</button></div>`).join('')}${
    list.length > shownRows ? `<button class="btn wide" data-more>Show More (${num(list.length - shownRows)})</button>` : ''}</div>`;
}

// ---------- Drawing and taps ----------

function draw(toTop) {
  const y = main.scrollTop;
  const strip = main.querySelector('.scroll')?.scrollLeft || 0;
  const open = !!main.querySelector('details')?.open;
  main.innerHTML = screens[tab]();
  nav.innerHTML = TABS.map(([k, t, icon]) => `<button class="${k === tab ? 'on' : ''}" data-tab="${k}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${icon}</svg>${t}</button>`).join('');
  main.scrollTop = toTop ? 0 : y;
  if (toTop) return;
  const s = main.querySelector('.scroll');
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
    tab = d.tab;
    allGuides = false;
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
    allGuides = false;
    toTop = true;
    saveMine();
  } else if ('all' in d) {
    allGuides = !allGuides;
    toTop = true;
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
  } else if ('ug' in d) {
    mine.ugOff = !mine.ugOff;
    saveMine();
  }
  draw(toTop);
});
document.addEventListener('input', (e) => {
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
