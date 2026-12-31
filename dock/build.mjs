// Reuse Tracker's checked-in names, tier metadata and candy math without executing its app.
import {readFileSync,writeFileSync} from 'node:fs';
const read=p=>readFileSync(new URL(p,import.meta.url),'utf8');
const take=(path,re)=>{const m=read(path).match(re);if(!m)throw Error('Tracker format changed in '+path);return m[0]};
const catalog=read('../tracker/tiers.js')+'\n'+
  take('../tracker/mega-tracker.user.js',/const NAMES = new Map[\s\S]*?\n  \}\)\);/)+'\n'+
  take('../tracker/tracker.js',/const CANDY_AT = [\s\S]*?const bigFor = [^\n]+/)+'\n';
export const source=catalog+read('planner.js');
if(process.argv[1]===new URL(import.meta.url).pathname){
  // Bundle Tracker's step calculation and pixel art only in the Dock userscript.
  // Mega Remote imports source and keeps its existing fixed package file list.
  const arrows=take('../tracker/tracker.js',/const stepOf = [^\n]+/)+'\n'+
    take('../tracker/mega-tracker.user.js',/const NS = 'http:\/\/www.w3.org\/2000\/svg';[\s\S]*?const ARROWS = \{[\s\S]*?\n    \};/)+'\n'+
    take('../tracker/mega-tracker.user.js',/const draw = \(kind, place, size = 14\) => \{[\s\S]*?\n    \};/)+'\n';
  const script=read('dock.js').replace('  // INSERT PLANNER',()=>source+read('view.js')+arrows+read('arrows.js'));
  if(process.argv.includes('--check')){
    if(read('sea-dock.user.js')!==script)throw Error('Rebuild the userscript');
  }else writeFileSync(new URL('sea-dock.user.js',import.meta.url),script);
}
