// node t-gmorder.js <readable mega.user.js>: in every task step, between the last wait and the press that starts, sends, attacks
// or opens something, Game Mode is looked at again (5.1.8). Reads the code only.
const L = require('fs').readFileSync(process.argv[2], 'utf8').split('\n'); let bad = 0, n = 0;
const a = L.findIndex((x) => /^\/\/ goal module: legend|Object\.assign\(GoalTypes, \{ dexHold/.test(x)), z = L.findIndex((x) => x.startsWith('const Gifts = '));
const ACT = /E\.call\('Adventure\.start(Tower|Raid|League|Zone)'|\.startFete15'|await W\.attack\(|BB\.attack\(|await u\.send\(|await n\.claim\(|await ctx\.enter\(id\)/;
for (let i = a; i < z; i++) { if (!ACT.test(L[i]) || /async function enter/.test(L[i])) continue; let ok = null, why = '';
  if (/gmHeld\(\)/.test(L[i])) ok = 'same line'; for (let j = i - 1; ok === null && j > i - 160; j--) { if (/gmHeld\(\)/.test(L[j])) ok = `asked ${i - j} lines before`; else if (/^    async step\(|^  async function /.test(L[j])) ok = 'no wait before it in this step (the queue asked)'; else if (/\bawait /.test(L[j]) && !/^\s*\/\//.test(L[j])) { ok = false; why = L[j].trim().slice(0, 140); } }
  n++; if (!ok) bad++; console.log(ok ? 'PASS' : 'FAIL', i + 1, L[i].trim().slice(0, 90), '·', ok || 'waits after the last look: ' + why); }
console.log(n, 'places'); process.exit(bad || n < 10 ? 1 : 0);
