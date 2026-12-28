// Reuse Tracker's checked-in names, tier metadata and candy math without executing its app.
import {readFileSync,writeFileSync} from 'node:fs';
const read=p=>readFileSync(new URL(p,import.meta.url),'utf8');
const take=(path,re)=>{const m=read(path).match(re);if(!m)throw Error('Tracker format changed in '+path);return m[0]};
const catalog=read('../tracker/tiers.js')+'\n'+
  take('../tracker/mega-tracker.user.js',/const NAMES = new Map[\s\S]*?\n  \}\)\);/)+'\n'+
  take('../tracker/tracker.js',/const CANDY_AT = [\s\S]*?const bigFor = [^\n]+/)+'\n';
export const source=catalog+read('planner.js');
const script=read('dock.js').replace('  // INSERT PLANNER',()=>source+read('view.js'));
if(process.argv[1]===new URL(import.meta.url).pathname){
  if(process.argv.includes('--check')){
    if(read('sea-dock.user.js')!==script)throw Error('Rebuild the userscript');
  }else writeFileSync(new URL('sea-dock.user.js',import.meta.url),script);
}
