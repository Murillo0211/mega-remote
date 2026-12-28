import {createServer} from 'node:http';
import {readFileSync} from 'node:fs';
import {updater} from './updates.mjs';
const assets=new Map([['/updates','updates.html'],['/updates.js','updates.js'],['/updates.css','style.css']]
  .map(([path,file])=>[path,readFileSync(new URL(file,import.meta.url))]));
export async function managed(options){
  const {host,login}=options;
  const manager=await updater(options);
  const collector=createServer((req,res)=>manager.current.collector.emit('request',req,res));
  const dashboard=createServer(async(req,res)=>{
    function reply(code,data,type='application/json'){
      res.writeHead(code,{'Content-Type':type+'; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff',
        'Referrer-Policy':'no-referrer','Content-Security-Policy':"default-src 'none'; connect-src 'self'; script-src 'self'; style-src 'self'; frame-ancestors 'none'; base-uri 'none'"});
      res.end(Buffer.isBuffer(data)?data:JSON.stringify(data));
    }
    if(req.headers.host!==host||req.headers['tailscale-user-login']!==login)return reply(403,'Private');
    if(!req.url.startsWith('/updates')){
      if(req.url==='/view'&&manager.status().busy)return reply(409,'Updating');
      return manager.current.dashboard.emit('request',req,res);
    }
    if(req.method==='GET'){
      if(req.url==='/updates/status')return reply(200,manager.status());
      if(assets.has(req.url))return reply(200,assets.get(req.url),req.url.endsWith('.js')?'text/javascript':req.url.endsWith('.css')?'text/css':'text/html');
    }
    if(req.method!=='POST'||req.headers.origin!=='https://'+host||req.headers['x-mega-update']!=='1')return reply(403,'Denied');
    const match=/^\/updates\/(check|install|rollback)(?:\/(\d+\.\d+\.\d+))?$/.exec(req.url);
    if(!match||req.headers['transfer-encoding']||Number(req.headers['content-length']||0)!==0)return reply(400,'Invalid action');
    try{await manager.run(match[1],match[2]);reply(200,manager.status())}
    catch{reply(409,manager.status())}
  });
  const check=()=>manager.run('check').catch(()=>{});
  if(options.auto!==false){
    check();
    const timer=setInterval(check,6*3600000);timer.unref();
    dashboard.once('close',()=>clearInterval(timer));
  }
  return {collector,dashboard};
}
