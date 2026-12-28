// Optional release step. Never publish the unassembled bridge.js template.
import {writeFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {bridge,version} from './server.mjs';

const base='https://raw.githubusercontent.com/Murillo0211/mega-remote/dev/mega-remote/remote/';
export const script=bridge.replaceAll('http://127.0.0.1:47321/mega-bridge.',base+'mega-bridge.');
export const meta=script.slice(0,script.indexOf('// ==/UserScript==')+'// ==/UserScript=='.length)+'\n';
if(!meta.includes('@version      '+version+'\n')||!meta.includes(base+'mega-bridge.meta.js')||
   !meta.includes(base+'mega-bridge.user.js')||script.includes('// INSERT '))throw Error('Incomplete GitHub bridge');

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  for(const [suffix,body] of [['user',script],['meta',meta]])
    writeFileSync(new URL('mega-bridge.'+suffix+'.js',import.meta.url),body);
}
