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
    querySelector: () => ({prepend: el => warnings.push(el.textContent)}),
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
  assert.match(page.warnings[0], /Storage Unavailable/);
  assert.equal(page.data.size,0);
  assert.equal((await tab(true, {})).warnings.length,0);
});
