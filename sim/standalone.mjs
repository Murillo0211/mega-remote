// Build a standalone offline HTML copy on stdout with the MIT notice intact.
import {readFileSync} from 'node:fs';
const read=path=>readFileSync(new URL(path,import.meta.url),'utf8');
const inline=source=>source.replace(/^import .*;$/gm,'').replace(/\bexport function /g,'function ');
const code=['vendor/battle.mjs','offline.mjs','legacy.mjs','fixtures.mjs','benchmark.mjs','vendor/route.mjs','routes.mjs'].map(path=>inline(read(path))).join('\n');
const [before,after]=read('index.html').split('<script type="module">');
process.stdout.write(before+'<script type="module">\n'+code+'\n'+inline(after));
