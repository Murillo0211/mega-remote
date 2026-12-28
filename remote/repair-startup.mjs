// Standalone repair for the original 0.3.0 per-user LaunchAgent.
import {execFileSync} from 'node:child_process';
import {existsSync,readFileSync,writeFileSync,renameSync,copyFileSync,constants} from 'node:fs';
import {homedir} from 'node:os';
import {dirname,join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {setTimeout as delay} from 'node:timers/promises';
export const label='io.github.murillo0211.mega-remote';
const home=homedir(),root=join(home,'Library','Application Support','Mega Remote');
const plist=join(home,'Library','LaunchAgents',label+'.plist');
const log=join(root,'startup.log');
const xml=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
export function agent(node,script){
  const path=[dirname(node),'/opt/homebrew/bin','/usr/local/bin','/usr/bin','/bin','/usr/sbin','/sbin'].join(':');
  return `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
<key>Label</key><string>${label}</string>
<key>ProgramArguments</key><array><string>${xml(node)}</string><string>${xml(script)}</string></array>
<key>WorkingDirectory</key><string>${xml(dirname(script))}</string>
<key>EnvironmentVariables</key><dict>
<key>TAILSCALE_BE_CLI</key><string>1</string>
<key>PATH</key><string>${xml(path)}</string>
<key>HOME</key><string>${xml(home)}</string>
</dict>
<key>StandardErrorPath</key><string>${xml(log)}</string>
<key>RunAtLoad</key><true/>
<key>KeepAlive</key><true/>
<key>ThrottleInterval</key><integer>30</integer>
</dict></plist>\n`;
}
const run=(file,args)=>execFileSync(file,args,{encoding:'utf8',timeout:10000,stdio:['ignore','pipe','pipe']});
const launch=(...args)=>run('/bin/launchctl',args);
const domain='gui/'+process.getuid();
function status(){
  try{return launch('print',domain+'/'+label)}catch{return ''}
}
async function check(url,expected,marker){
  try{
    const r=await fetch('http://127.0.0.1:'+url,{redirect:'error',signal:AbortSignal.timeout(1500)});
    return r.status===expected&&(await r.text()).includes(marker);
  }catch{return false}
}
export async function ready(read=status,probe=check,wait=delay){
  let last,success=0;
  for(let i=0;i<45;i++){
    await wait(1000);
    const info=read(),pid=info.match(/\bpid = (\d+)/)?.[1];
    if(!pid&&info.includes('state = spawn scheduled')&&info.includes('last exit code ='))break;
    const ok=pid&&await probe('47321/mega-bridge.user.js',200,'Murillo0211.mega-remote')
      &&await probe('47322/state',403,'Private');
    success=ok?(pid===last?success+1:1):0;last=pid;
    if(success>=5)return true;
  }
  return false;
}
export async function register(){
  if(!existsSync(log))writeFileSync(log,'',{flag:'wx',mode:0o600});
  writeFileSync(log,'\n--- Mega Remote login attempt ---\n',{flag:'a'});
  try{launch('bootstrap',domain,plist)}catch{throw Error('macOS could not register Mega Remote. Check System Settings > General > Login Items & Extensions.')}
  console.log('Checking the background service for up to 45 seconds…');
  if(!await ready()){
    const info=status();
    const reason=readFileSync(log,'utf8').split('--- Mega Remote login attempt ---').at(-1).trim().split('\n').at(-1);
    const exit=info.match(/last exit code = (\d+)/)?.[1];
    throw Error('Startup not verified. '+(exit?'Exit '+exit+'. ':'')+(reason||'Check the login item and Tailscale connection.'));
  }
  console.log('READY — Both local services responded for 5 seconds. Refresh the iPhone dashboard to check Tailscale. You can close Terminal.');
}
async function repair(){
  if(process.platform!=='darwin'||!process.getuid()||parseInt(process.versions.node)<24)throw Error('Run on your Mac as your normal user with Node 24 or later.');
  const script=join(root,'host','remote','start.mjs');
  if(!existsSync(script)||!existsSync(plist))throw Error('Existing Mega Remote login item or server missing. No changes made.');
  const old=JSON.parse(run('/usr/bin/plutil',['-convert','json','-o','-',plist]));
  const loginScript=join(dirname(script),'start-login.mjs');
  if(old.Label!==label||![script,loginScript].includes(old.ProgramArguments?.[1]))throw Error('Unexpected login item. No changes made.');
  if(status())throw Error('Login item already loaded. No changes made.');
  if(await check('47321/mega-bridge.user.js',200,'Murillo0211.mega-remote'))throw Error('Stop the manual server with Control-C first.');
  const backup=join(root,'original-login.plist');
  if(!existsSync(backup))copyFileSync(plist,backup,constants.COPYFILE_EXCL);
  const temp=join(root,'login-'+process.pid+'.plist');
  // Preserve the original manual launcher for recovery.
  const source=readFileSync(new URL('./start.mjs',import.meta.url),'utf8');
  const trial=loginScript+'.'+process.pid;
  writeFileSync(trial,source,{mode:0o600,flag:'wx'});
  renameSync(trial,loginScript);
  writeFileSync(temp,agent(process.execPath,loginScript),{mode:0o600,flag:'wx'});
  run('/usr/bin/plutil',['-lint',temp]);
  renameSync(temp,plist);
  try{await register()}catch(e){
    if(status()){
      try{launch('bootout',domain+'/'+label)}catch{throw Error(e.message+' Could not unload the login item.')}
    }
    copyFileSync(backup,plist);
    console.error('Original login file restored. To run manually use: node "$HOME/Library/Application Support/Mega Remote/host/remote/start.mjs"');
    throw e;
  }
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url)
  repair().catch(e=>{console.error(e.message);process.exitCode=1});
