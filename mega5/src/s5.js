// Mega 5.0 piece "squeeze": the same program in fewer bytes (comments and spaces out; names, strings and logic unchanged).
// esbuild --minify-whitespace re-prints the parsed program; the userscript header is kept as is (Tampermonkey and Updater read it).
//   node s5.js <user.js>   (in place)
const fs = require('fs'), path = require('path');
const f = process.argv[2], s = fs.readFileSync(f, 'utf8');
const cut = s.indexOf('// ==/UserScript==\n') + '// ==/UserScript==\n'.length;
let esb; try { esb = require('esbuild'); } catch { esb = require(path.join(__dirname, '../tools/node_modules/esbuild')); }
const r = esb.transformSync(s.slice(cut), { minifyWhitespace: true, legalComments: 'none', target: 'esnext', charset: 'utf8' });
const out = s.slice(0, cut) + r.code;
for (const must of ['window.__MEGA_HOT_OK', "const VERSION=", 'mega-next-code']) if (!out.includes(must)) throw new Error('squeeze lost ' + must);
fs.writeFileSync(f, out);
console.log(`squeeze ok ${s.length} -> ${out.length} (${Math.round((1 - out.length / s.length) * 100)}% smaller)`);
