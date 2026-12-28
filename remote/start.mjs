import {execFileSync,spawn} from 'node:child_process';
import {existsSync} from 'node:fs';
import {once} from 'node:events';
import {managed} from './managed.mjs';
import {homedir} from 'node:os';
import {join} from 'node:path';

async function start(){
  if(process.platform!=='darwin')throw Error('Run this launcher on the Mac.');
  const ts=['/opt/homebrew/bin/tailscale','/usr/local/bin/tailscale','/Applications/Tailscale.app/Contents/MacOS/Tailscale'].find(existsSync)||'tailscale';
  // Tailscale's macOS app also serves as its CLI when run without a terminal.
  const env={...process.env,TAILSCALE_BE_CLI:'1'};
  const json=(...args)=>{
    const step='Tailscale '+args.slice(0,-1).join(' ');
    let data;
    try{
      data=execFileSync(ts,args,{env,encoding:'utf8',timeout:12000,maxBuffer:8*1024*1024,stdio:['ignore','pipe','pipe']});
    }catch(e){
      // Never log status JSON, private device names or raw CLI output.
      const why=e.code==='ENOENT'?'CLI missing':e.code==='ETIMEDOUT'?'timed out':
        /permission denied|not permitted/i.test(e.stderr||'')?'permission denied':
        /failed to connect|not running/i.test(e.stderr||'')?'app unavailable':'exit '+(e.status??e.code??'unknown');
      throw Error(step+' failed ('+why+').');
    }
    try{return JSON.parse(data)}catch{throw Error(step+(data.trim()?' returned invalid JSON.':' returned no output.'))}
  };
  const status=json('status','--json');
  const config=json('serve','status','--json');
  const dns=status.Self?.DNSName?.replace(/\.$/,'');
  const login=status.User?.[status.Self?.UserID]?.LoginName;
  if(status.BackendState!=='Running'||!login||status.Self?.Tags?.length||!dns||!/^[a-z0-9.-]+\.ts\.net$/i.test(dns))
    throw Error('Use a connected, user-owned Mac with MagicDNS and an identifiable Tailscale owner.');
  if(JSON.stringify(config).includes('8443'))throw Error('Tailscale already uses port 8443. Existing configuration left alone.');
  const host=dns+':8443';
  const {collector,dashboard}=await managed({host,login,dir:join(homedir(),'Library','Application Support','Mega Remote','releases')});
  for(const [app,port] of [[collector,47321],[dashboard,47322]]){
    app.listen(port,'127.0.0.1');await once(app,'listening');
  }
  console.log('Mac bridge installer in Chrome: http://127.0.0.1:47321/mega-bridge.user.js');
  console.log('Once Serve is ready, open in iPhone Safari: https://'+host+'/');
  console.log('Leave this window open. Control-C stops this session.');
  const wake=spawn('/usr/bin/caffeinate',['-i','-w',String(process.pid)]);
  const serve=spawn(ts,['serve','--https=8443','http://127.0.0.1:47322'],{stdio:'inherit',env});
  const stop=()=>serve.kill('SIGINT');
  process.once('SIGINT',stop);
  process.once('SIGTERM',stop);
  try{
    const [code]=await once(serve,'exit');
    if(code)throw Error('Tailscale Serve stopped. Check HTTPS and Serve permissions.');
  }finally{
    collector.close();dashboard.close();wake.kill();
  }
}
start().catch(e=>{console.error(e.code==='EADDRINUSE'?'Port in use. Check for an existing session.':e.message);process.exit(1)});
