// Fixed release format. No archive extraction, dependency installation or install hooks.
import {readFileSync,writeFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
export const paths=[
  ...['server.mjs','permissions.mjs','bridge.js','panel-reader.js','index.html','phone.js','style.css','ui.js'].map(x=>'remote/'+x),
  ...['build.mjs','planner.js','view.js','dock.js'].map(x=>'dock/'+x),
  'tracker/tiers.js','tracker/tracker.js','tracker/mega-tracker.user.js'
];
export const valid=v=>typeof v==='string'&&/^(0|[1-9]\d{0,5})(\.(0|[1-9]\d{0,5})){2}$/.test(v);
export const newer=(a,b)=>a.localeCompare(b,'en',{numeric:true})>0;
export function pack(){
  const files=Object.fromEntries(paths.map(p=>[p,readFileSync(new URL('../'+p,import.meta.url),'utf8')]));
  const version=files['remote/server.mjs'].match(/export const version='([^']+)'/)[1];
  return validate({format:1,version,files},version);
}
export function validate(pkg,v){
  if(!valid(v)||pkg.version!==v||pkg.format!==1||Object.keys(pkg.files).length!==paths.length||
    paths.some(p=>typeof pkg.files[p]!=='string'||!pkg.files[p].trim())||
    !pkg.files['remote/bridge.js'].includes('build:"'+v+'"')||
    !pkg.files['remote/bridge.js'].includes('@version      '+v+'\n'))throw Error('Invalid release');
  return pkg;
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
  const pkg=pack();
  writeFileSync('mega-remote.json',JSON.stringify(pkg));
  console.log('Attach mega-remote.json to GitHub release mega-remote-v'+pkg.version);
}
