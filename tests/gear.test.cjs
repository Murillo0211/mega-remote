const { test } = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const script = require('node:fs').readFileSync(require.resolve('../tracker/mega-tracker.user.js'), 'utf8');
const flush = () => new Promise(resolve => setImmediate(resolve));

async function tab(game, api, data = new Map()) {
  const events = new EventTarget();
  const warnings = [];
  const document = Object.assign(new EventTarget(), {
    documentElement: {dataset: {}}, createElement: () => ({}),
    querySelector: () => ({prepend: el => warnings.push(el)}),
  });
  const context = {
    ...api, document, Event, window: events,
    location: game ? new URL('https://pokecatch-online.app/') : new URL('https://murillo0211.github.io/mega-remote/tracker/'),
    setInterval() {}, dispatchEvent: events.dispatchEvent.bind(events),
    addEventListener: events.addEventListener.bind(events),
    localStorage: {
      getItem: key => data.get(key) ?? null,
      setItem: (key, value) => { if (game) throw Error('game write'); data.set(key, value); },
    },
  };
  events.top = events.self = events;
  await vm.runInNewContext(script, context);
  await flush();
  return {events, document, data, warnings};
}

for (const mode of ['modern', 'legacy', 'promise legacy', 'mixed']) {
  test(mode + ' shares the list, restores picks and resumes both tabs', async () => {
    const store = new Map([['mega-tracker-mine', '{"track":{}}']]);
    const get = (k, fallback) => store.get(k) ?? fallback;
    const set = (k, v) => { store.set(k, v); };
    const GM = {getValue: async (...a) => get(...a), setValue: async (...a) => set(...a)};
    const api = mode === 'modern' ? {GM} : mode === 'mixed' ? {GM: {getValue: () => null}, GM_getValue: get, GM_setValue: set}
      : mode === 'legacy' ? {GM_getValue: get, GM_setValue: set} : {GM_getValue: GM.getValue, GM_setValue: GM.setValue};
    const save = lv => JSON.stringify({mons:[{id:25,uid:'a',shiny:true,rank:2,level:lv}],team:['a'],unrelated:'private'});
    const data = new Map([['gachamon-save-v1', save(84)]]);
    const game = await tab(true, api, data);
    const page = await tab(false, api);
    const list = () => JSON.parse(page.data.get('mega-tracker-list')).list;
    assert.deepEqual(list(), [['Pikachu',true,84,2,'Team']]);
    assert.equal(page.data.get('mega-tracker-mine'), '{"track":{}}');
    assert.equal(page.document.documentElement.dataset.trackerScript, script.match(/@version\s+(\S+)/)[1]);
    assert.ok(!JSON.stringify([...store]).includes('private'));
    page.data.set('mega-tracker-mine', '{"ugOff":true}');
    page.events.dispatchEvent(new Event('mega-tracker-save'));
    await flush();
    assert.equal(store.get('mega-tracker-mine'), '{"ugOff":true}');
    data.set('gachamon-save-v1', save(85));
    game.document.dispatchEvent(new Event('visibilitychange'));
    await flush();
    page.events.dispatchEvent(Object.assign(new Event('pageshow'), {persisted:true}));
    await flush();
    assert.equal(list()[0][2],85);
  });
}
test('no API leaves stored data alone and alerts on Tracker only', async () => {
  const page = await tab(false, {});
  assert.match(page.warnings[0].textContent, /Storage Unavailable/);
  assert.equal(page.data.size,0);
  assert.equal((await tab(true, {})).warnings.length,0);
});

const sample = JSON.stringify({mons:[{uid:'p',id:25,level:60}],team:['p']});
function fixture(missing) {
  const store = new Map();
  const api = {
    GM_getValue: k => store.has(k) ? store.get(k) : missing,
    GM_setValue: (k,v) => store.set(k,v),
  };
  return {store, api, data:new Map([['gachamon-save-v1',sample]])};
}
for (const missing of [undefined, '', 'undefined']) {
  test('first use with missing manager values (' + JSON.stringify(missing) + ')', async () => {
    const {api,data,store} = fixture(missing);
    await tab(true,api,data);
    const snapshot = JSON.parse(store.get('pokemon-list'));
    assert.deepEqual(snapshot.list,[['Pikachu',false,60,0,'Team']]);
    assert.deepEqual(snapshot.runs,[]);
    assert.deepEqual(snapshot.used.n,{});
  });
}

for (const [key,issue] of [['underground-today','daily'], ['underground-runs','history']]) {
  test('preserve invalid '+key+' and retry without a game save change', async () => {
    const {store,data,api} = fixture(null);
    store.set(key,'broken');
    const game = await tab(true,api,data);
    const snapshot = () => JSON.parse(store.get('pokemon-list'));
    assert.equal(snapshot().issue,issue);
    assert.equal(snapshot().list[0][0],'Pikachu');
    assert.equal(store.get(key),'broken');
    const page = await tab(false,api);
    assert.match(page.warnings[0].textContent,/Underground/);
    store.delete(key);
    game.document.dispatchEvent(new Event('visibilitychange'));
    await flush();
    assert.equal(snapshot().issue,undefined);
    assert.equal(snapshot().list[0][0],'Pikachu');
  });
}
test('diagnostics do not expose save content',async () => {
  for (const [value,issue] of [['private','parse'],['{}','format'],['{"mons":[],"team":{}}','fields'],[null,'empty']]) {
    const {store,data,api} = fixture(null);
    data.set('gachamon-save-v1',value);
    await tab(true,api,data);
    assert.equal(JSON.parse(store.get('pokemon-list')).issue,issue);
    assert.ok(!store.get('pokemon-list').includes('private'));
  }
});
test('compact save and decoded manager history', async () => {
  const {store,data,api} = fixture(null);
  data.set('gachamon-save-v1',JSON.stringify({fmt:2,mz:{m:[['p',25,80,0,0,0,0,{rank:3,shiny:true}]]}}));
  store.set('underground-runs',[]);
  await tab(true,api,data);
  const s = JSON.parse(store.get('pokemon-list'));
  assert.deepEqual(s.list,[['Pikachu',true,80,3,'PC']]);
  assert.equal(s.issue,undefined);
});
