// One-time per-user installation. Never replace an existing login item.
import {execFileSync} from 'node:child_process';
import {copyFileSync,mkdirSync,existsSync,writeFileSync,unlinkSync} from 'node:fs';
import {homedir} from 'node:os';
import {join,dirname} from 'node:path';
import {paths} from './package.mjs';
import {updater} from './updates.mjs';
import {pathToFileURL} from 'node:url';
const label='io.github.murillo0211.mega-remote';
const home=homedir(),root=join(home,'Library','Application Support','Mega Remote');
const plist=join(home,'Library','LaunchAgents',label+'.plist');
const xml=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
export function agent(node,script){
  return `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
<key>Label</key><string>${label}</string>
<key>ProgramArguments</key><array><string>${xml(node)}</string><string>${xml(script)}</string></array>
<key>RunAtLoad</key><true/>
<key>KeepAlive</key><true/>
<key>ThrottleInterval</key><integer>30</integer>
</dict></plist>\n`;
}
export const files=[...paths,...['install.mjs','start.mjs','updates.mjs','managed.mjs','package.mjs','updates.html','updates.js'].map(f=>'remote/'+f)];
async function install(){
  if(process.platform!=='darwin'||!process.getuid()||parseInt(process.versions.node)<24)throw Error('Use Node 24 or later as your normal Mac user.');
  const domain='gui/'+process.getuid();
  const launch=(...args)=>execFileSync('/bin/launchctl',args,{stdio:'ignore'});
  if(process.argv[2]==='--stop'){
    if(!existsSync(plist))throw Error('No login item found.');
    try{launch('bootout',domain,plist)}catch{
      let loaded=false;
      try{launch('print',domain+'/'+label);loaded=true}catch{}
      if(loaded)throw Error('Could not stop login item.');
    }
    unlinkSync(plist);console.log('Stopped auto-start. Installed versions were kept.');return;
  }
  if(existsSync(plist))throw Error('Already installed. Open Updates on your iPhone.');
  await updater({dir:join(root,'releases'),host:'check',login:'check'});
  const base=join(root,'host');
  for(const f of files){
    const dest=join(base,f);mkdirSync(dirname(dest),{recursive:true,mode:0o700});
    copyFileSync(new URL('../'+f,import.meta.url),dest);
  }
  mkdirSync(dirname(plist),{recursive:true});
  writeFileSync(plist,agent(process.execPath,join(base,'remote','start.mjs')),{mode:0o600,flag:'wx'});
  try{launch('bootstrap',domain,plist)}catch{unlinkSync(plist);throw Error('macOS did not load the login item. Check Login Items in System Settings.')}
  console.log('Login item registered. Check your existing phone bookmark in 30 seconds. Keep Tailscale and Chrome running.');
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url)
  install().catch(e=>{console.error(e.message);process.exitCode=1});
