import {createServer} from 'node:http';
import {randomUUID} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {existsSync,writeFileSync,renameSync,readFileSync} from 'node:fs';
import {source} from '../dock/build.mjs';
export const version='0.6.2';
// Raise this only when a release actually needs a new browser capability.
const minimumBridge='0.3.2';
const compareBuild=(a,b)=>a.localeCompare(b,'en',{numeric:true});
const file=name=>readFileSync(new URL(name,import.meta.url),'utf8');
const panelSource=file('permissions.mjs').split('export {permitted}')[0];
export const bridge=file('bridge.js').replace('// INSERT PLANNER',()=>source).replace('// INSERT PANEL',()=>panelSource+file('panel-reader.js'));
const metadata=bridge.slice(0,bridge.indexOf('// ==/UserScript==')+'// ==/UserScript=='.length)+'\n';
if(!metadata.includes('@version      '+version+'\n'))throw Error('Bridge metadata mismatch');
import {permitted,queuePermitted,eventKind,currentEvent} from './permissions.mjs';
const files=new Map([['/',['text/html',file('index.html')]],['/ui.js',['text/javascript',file('ui.js')]],['/style.css',['text/css',file('style.css')]]]);
files.set('/planner.js',['text/javascript',source+'\n'+file('phone.js')]);
const controls=['refresh','candy','rank','shiny','tiers','dex'];
function labels(x,max=6){
  if(!Array.isArray(x)||x.length>max)throw Error();
  return x.map(t=>text(t));
}
const icon=v=>typeof v==='string'&&/^[sp]\d{1,8}$/.test(v)?v:'';
function thumbnails(data){
  const out={};let size=0;
  for(const [key,value] of Object.entries(data||{})){
    if(!icon(key)||typeof value!=='string'||value.length>25000||
       !/^data:image\/png;base64,iVBORw0KGgo[A-Za-z0-9+/]+=*$/.test(value))continue;
    if((size+=value.length)>260000)break;
    out[key]=value;
  }
  return out;
}
function queueInfo(x){
  const q=x.queue;
  if(x.view!=='queue'||!q||!Array.isArray(q.entries)||q.entries.length>200||!/^[a-f0-9-]{36}$/.test(q.token))return null;
  return {token:text(q.token),status:allowed(q.status,['Running','Paused','Off','Check Mac']),
    action:allowed(q.action,['play','pause','']),warning:q.warning!==false,sortable:q.sortable===true,limited:q.limited===true,
    entries:q.entries.map(e=>({name:text(e.name),detail:text(e.detail),active:e.active===true,count:text(e.count),unit:text(e.unit)}))};
}
function readMenuItem(i,x){
  if(i.action===''&&i.kind==='eventStatus'&&x.view==='battle')
    return {action:'',kind:'eventStatus',title:text(i.title),subtitle:text(i.subtitle),disabled:true};
  if(!permitted(i.action)||!i.action.includes(':'))return null;
  if(i.action.startsWith('current:')){
    const event=currentEvent(i.parent);
    if(!event||x.view!=='battle'||!Number.isInteger(x.level)||x.level<(event==='candy'?6:7))return null;
    return {action:i.action,title:'Use Current Team',parent:i.parent,row:num(i.row,3),disabled:i.disabled!==false};
  }
  const event=i.action.startsWith('calc:')&&eventKind(i.action.slice(5));
  const max=event==='bloc'?10:6;
  return {
    action:i.action,title:text(i.title),subtitle:text(i.subtitle||'',event?130:72),selected:i.selected===true,disabled:i.disabled!==false,
    ...(event?{event,note:text(i.note||''),preview:i.action.endsWith(':ahead')}:{}),
    ...(i.action.startsWith('step:')?{parent:'calc:'+i.action.slice(5,-2),done:i.done===true}:{}),
    ...(i.action.startsWith('hunt:')?{parent:text(i.parent),disabled:i.disabled!==false||i.selected===true||x.state!=='off'||!/^calc:elite:[1-9]\d*:c2$/.test(i.parent)}:{}),
    ...(/^(apply|map|fight):/.test(i.action)?{parent:text(i.parent),row:num(i.row,3),borrowed:i.borrowed===true}:{}),
    ...(i.action.startsWith('sim:')?{parent:text(i.parent),kind:text(i.kind),icon:icon(i.icon),trainingIndex:Number.isInteger(i.trainingIndex)&&i.trainingIndex>=0&&i.trainingIndex<16?i.trainingIndex:null,
      progress:text(i.progress||''),training:(i.training||[]).slice(0,16).map(t=>text(t,150)),
      stats:labels(i.stats||[]),note:text(i.note||''),running:i.running===true}:{}),
    scores:(i.scores||[]).slice(0,4).map(r=>({title:text(r.title),score:text(r.score),team:labels(r.team,max),
      ...(event==='raid'?{own:r.own==null?null:num(r.own,Math.min(r.team.length,2))}:{}),
      icons:(r.icons||[]).slice(0,max).map(icon),wins:text(r.wins||""),time:text(r.time||"")}))
  };
}
function readPanel(x){
  const menu=(x.menu||[]).slice(0,240).map(i=>readMenuItem(i,x)).filter(Boolean);
  const bays=(x.bays||[]).slice(0,20).map(i=>({title:text(i.title),state:text(i.state),team:labels(i.team)}));
  return {menu,bays,queue:queueInfo(x)};
}
const allowed=(v,set)=>set.includes(v)?v:'unknown';
const num=(v,max=1e9)=>{if(!Number.isSafeInteger(v)||v<0||v>max)throw Error();return v};
const text=(v,max=72)=>{if(typeof v!=='string'||v.length>max)throw Error();return v};
function mon(x){
  if(!x.l||typeof x.s!=='boolean')throw Error();
  return {n:text(x.n),l:num(x.l,100),r:num(x.r,5),s:x.s,at:allowed(x.at,['Team','Day Care','Underground','PC','Trade'])};
}
function readPlan(p,level){
  if(!p||!['plan','again','stop'].includes(p.command)||!Array.isArray(p.rows)||p.rows.length>10)return null;
  const action=(v,key)=>permitted(v)&&v.startsWith('dig:')&&v.split(':').slice(2).join(':')===key?v:null;
  function controls(r){
    if(p.command!=='again'||r.bay<1||r.start<1||r.team.length!==3||r.waiting)return {action:null};
    if(!r.applied)return {action:action(r.action,'apply:'+r.bay)};
    if(level<8)return {action:null};
    const step=['open','exp','start','send'].includes(r.step)?r.step:'';
    return {step,note:text(r.note||'',140),action:step?action(r.action,step+':'+r.bay):null,
      cancel:step==='send'?action(r.cancel,'cancel:'+r.bay):null};
  }
  return {command:p.command,action:action(p.action,p.command),remaining:text(p.remaining),state:text(p.state),
    rows:p.rows.map(r=>({bay:num(r.bay,10),title:text(r.title),team:labels(r.team,3),start:num(r.start,99999),
      estimate:num(r.estimate??0,99999),end:level>=8&&!r.estimate?num(r.end??0,99999):0,
      applied:r.applied===true,waiting:r.waiting===true,pick:r.pick===true,
      ...controls(r)}))};
}
function miningInfo(x,roster){
  if(!x.mining||!roster)return null;
  const keys=new Set(roster.map(m=>m.key));
  const ids=a=>a.filter(k=>keys.has(k)&&Number.isSafeInteger(k)).slice(0,keys.size);
  const {used,buttons,editor}=x.mining;
  const info={used:Array.isArray(used)?ids(used):null,buttons:[],editor:null};
  if(x.view!=='mine')return info;
  if(x.level>=7&&x.mining.plan)info.plan=readPlan(x.mining.plan,x.level);
  info.buttons=buttons.filter(b=>permitted(b.action)&&b.action.startsWith('bay:')&&/^(open|close|[1-9]|10)$/.test(b.id))
    .slice(0,12).map(({action,id})=>({action,id:text(id)}));
  if(editor&&/^[a-f0-9-]{36}$/.test(editor.token)&&editor.team.length<=3&&ids(editor.team).length===editor.team.length)
    info.editor={bay:num(editor.bay,10),token:text(editor.token),team:ids(editor.team),options:ids(editor.options)};
  return info;
}
function offeredMining(info,view){
  if(view.startsWith('dig:'))return info?.plan?.action===view||info?.plan?.rows.some(r=>r.action===view||r.cancel===view);
  if(view.startsWith('bay:'))return info?.buttons.some(b=>b.action===view);
  const e=info?.editor;
  return !!e&&view.startsWith('pick:'+e.token+':')&&e.options.includes(Number(view.split(':')[2]));
}
function timerInfo(t,team){
  if(!t||!team)return null;
  const duration=(n,days=7)=>Number.isSafeInteger(n)&&n>=0&&n<=days*86400000?n:null;
  const list=a=>Array.isArray(a)&&a.length<=4;
  return {
    bays:list(t.bays)?t.bays.map(b=>({
      name:typeof b?.name==='string'&&b.name.length<=36?b.name:'',
      free:b?.free===true&&b.left===null,left:duration(b?.left)
    })):null,
    eggs:list(t.eggs)?t.eggs.map(n=>duration(n)):null,
    training:team.map((_,i)=>{
      const v=Array.isArray(t.training)&&t.training.length===team.length?t.training[i]:null;
      return v==='measuring'||v==='paused'?v:duration(v,3650);
    })
  };
}
function clean(x){
  if(x===null)return null;
  const count=n=>n===null?null:num(n);
  return {total:num(x.total),shiny:num(x.shiny),skipped:num(x.skipped),rare:count(x.rare),big:count(x.big),
    team:x.team.map(mon),away:x.away.map(mon),candy:x.candy.map(y=>({...mon(y),kind:allowed(y.kind,['rare','big']),need:num(y.need),threshold:num(y.threshold,100)}))};
}
async function input(req){
  if(req.headers['content-type']!=='application/json')throw Error();
  let data='';
  req.setEncoding('utf8');
  for await(const s of req){data+=s;if(data.length>1024*1024)throw Error()}
  return JSON.parse(data);
}
function app(handler){
  return createServer(async(req,res)=>{
    const reply=(status,obj,type='application/json')=>{
      res.writeHead(status,{'Content-Type':type+'; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff',
        'Content-Security-Policy':"default-src 'none'; img-src data:; style-src 'self'; script-src 'self'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",
        'Referrer-Policy':'no-referrer'});
      res.end(type==='application/json'?JSON.stringify(obj):obj);
    };
    try{await handler(req,reply)}catch{reply(400,'Invalid request')}
  });
}
// Runs only on heartbeats handled by the active service. Old and staged
// builds never own timers. Use the same authenticated HTTPS API as Safari.
const stable=v=>typeof v==='string'&&/^\d{1,6}\.\d{1,6}\.\d{1,6}$/.test(v);
const buildDir=new URL('../',import.meta.url);
const policyPath=/\/build-[a-zA-Z0-9]{6}\/$/.test(buildDir.pathname)?
  new URL('../automatic.json',buildDir):buildDir.pathname.endsWith('/Mega%20Remote/host/')?
  new URL('../releases/automatic.json',buildDir):null;
export function automatic({host,now,path=policyPath,request=fetch,required=bridgeLevel}){
  let cfg={install:false,reload:false,enter:true,history:[]},busy=false,due=0,mode='Off';
  try{if(path&&existsSync(path))cfg=JSON.parse(readFileSync(path,'utf8'))}catch{}
  if(!Array.isArray(cfg?.history)||!['install','reload','enter'].every(k=>typeof cfg[k]==='boolean'))
    cfg={install:false,reload:false,enter:true,history:[]};
  function save(patch,event){
    const next={...cfg,...patch};
    if(event)next.history=[{at:now(),event},...cfg.history].slice(0,10);
    if(path){
      const tmp=String(path instanceof URL?fileURLToPath(path):path)+'.'+randomUUID();
      writeFileSync(tmp,JSON.stringify(next),{mode:0o600,flush:true});
      renameSync(tmp,path);
    }
    cfg=next;
  }
  // Detect activation on the first real request, never on staging/health checks.
  let active=false;
  function activate(){
    if(active)return;
    if(cfg.version!==version){
      const back=stable(cfg.version)&&compareBuild(version,cfg.version)<0;
      save({version,since:now(),attempt:null,...(back?{install:false,reload:false}:{})},
        (back?'Rolled Back · Automatic Updates Off · ':'Dashboard ')+version);
    }
    active=true;mode=cfg.install?'Waiting for Mac':'Off';
  }
  function configure(p){
    if(busy||!['install','reload','enter'].every(k=>typeof p?.[k]==='boolean'))throw Error();
    save({install:p.install,reload:p.reload,enter:p.enter},'Preferences Saved');
    mode=cfg.install?'Waiting for Mac':'Off';due=0;
  }
  async function post(action){
    if(!/^[a-z0-9-]+\.[a-z0-9-]+\.ts\.net:8443$/i.test(host))throw Error();
    const origin='https://'+host;
    const r=await request(origin+'/updates/'+action,{method:'POST',redirect:'error',
      headers:{Origin:origin,'X-Mega-Update':'1'},signal:AbortSignal.timeout(90000)});
    if(!r.ok)throw Error();
    return r.json();
  }
  async function tick(ready){
    if(!cfg.install||busy||now()<due||!ready())return;
    busy=true;due=now()+600000;mode='Checking';
    try{
      const s=await post('check');
      if(s.installed!==version||s.busy)throw Error();
      mode='Checked';
      if(!stable(s.available)||compareBuild(s.available,version)<=0)return;
      if(!ready()){due=now()+60000;mode='Waiting for Mac';return}
      mode='Installing';
      const result=await post('install/'+s.available);
      if(result.installed!==s.available)throw Error();
    }catch{mode='Use Phone';}finally{busy=false}
  }
  function mayReload(last){
    return cfg.reload&&cfg.attempt!==version&&now()-cfg.since>=1800000&&
      last?.guard==='Ready'&&last.level>0&&last.level<required&&
      stable(last.build)&&compareBuild(last.build,version)<0;
  }
  return {activate,configure,tick,mayReload,
    tried:()=>save({attempt:version},'Reload Requested · '+version),
    get enter(){return cfg.enter},
    status:()=>({install:cfg.install,reload:cfg.reload,enter:cfg.enter,history:cfg.history,
      attempted:cfg.attempt===version,mode,busy,next:cfg.install?due:null})};
}
// Bump the capability level only when a feature actually needs new Mac code.
const bridgeLevel=9;
const confirmations={
  queue:'Queue Request Sent',hunt:'Hunt Requested',fight:'Fight Requested',current:'Current Team Verified',
  apply:'Applied',calc:'Calculation Requested',sim:'Simulation Request Sent'
};
const miningConfirmations={
  apply:'Team Requested',stop:'Stop Requested',plan:'Plan Requested',again:'Plan Requested',
  start:'Start Requested',send:'Start Requested',cancel:'Cancelled'
};

export function services({host,login,now=Date.now,automation={}}){
  const auto=automatic({host,now,...automation});
  if(!host||!login)throw Error('Tailscale identity required');
  let images={},imageKey="",imageRevision=null;
  let metadataRequest=null,scriptRequest=null;
  function bridgeStatus(){
    const active=last&&age()<=90000?last.build:null;
    const state=!active?'Waiting':compareBuild(active,version)===0?'Current':
      compareBuild(active,version)>0?'Newer':compareBuild(active,minimumBridge)>=0?'Compatible':'Update Needed';
    return {active,level:last?.level||0,required:bridgeLevel,guard:last?.guard||'Unknown',automatic:auto.status(),minimum:minimumBridge,offered:version,state,metadataRequest,scriptRequest};
  }
  let reload=null;
  let last=null,client=null,pending=null,result=null;
  let session=null,roster=null,revision=null,encoded=null;
  const age=()=>last?Math.max(0,now()-last.at):null;
  function expire(){
    if(reload&&now()-reload.at>=90000){
      if(reload.recipient===client)result='Check Mac · Entry Timed Out';
      reload=null;
    }
    if(pending&&now()-pending.at>=((/^(queue|dig|apply|current|map|fight|hunt|event|step):/.test(pending.view)||pending.view.startsWith('reload-'))?15000:30000)){result='Timed Out';pending=null}
  }
  const collector=app(async(req,reply)=>{
    if(req.headers.host!=='127.0.0.1:47321')return reply(403,'Local only');
    // Tampermonkey can append cache-busting queries. Never accept a file path or redirect.
    const route=req.url.split('?')[0];
    if((req.method==='GET'||req.method==='HEAD')&&
       (route==='/mega-bridge.user.js'||route==='/mega-bridge.meta.js')){
      const meta=route==='/mega-bridge.meta.js';
      if(req.method==='GET'){
        if(meta)metadataRequest=now();else scriptRequest=now();
      }
      return reply(200,meta?metadata:bridge,'text/javascript');
    }
    if(req.method!=='POST'||req.url!=='/bridge'||req.headers['x-mega-bridge']!=='1')return reply(403,'Bridge only');
    const x=await input(req);
    if(![1,2].includes(x.v)||!text(x.client))return reply(400,'Update bridge');
    const report=clean(x.report);
    const info=readPanel(x);
    const next=x.v===2&&report?x.report.roster.map(m=>({...mon(m),key:num(m.key)})):null;
    if(next&&next.length!==report.total)throw Error();
    const mining=miningInfo(x,next);
    const nextString=next&&JSON.stringify(next);
    expire();
    if(client!==x.client){
      const resume=reload&&reload.id===x.resume&&reload.owner===client&&
        (!pending||pending.id===reload.id);
      if(!resume&&client&&age()<15000)return reply(409,'Another game tab is active');
      session=randomUUID();client=x.client;pending=null;result=null;encoded=null;
      if(resume&&reload.enter===false){reload=null;result='Reloaded · Continue Off'}
      else if(resume){
        pending={id:reload.id,at:now(),view:'continue-title'};
        reload={id:reload.id,at:reload.at,recipient:client};
      }else reload=null;
    }
    if(encoded!==nextString||!next){
      roster=next;encoded=nextString;revision=next?randomUUID():null;
    }
    const pics=x.view==='battle'?thumbnails(x.portraits):{};
    const signature=JSON.stringify(pics);
    if(signature!==imageKey){
      images=pics;imageKey=signature;imageRevision=Object.keys(pics).length?randomUUID():null;
    }
    const calculation=x.view==='battle'&&x.calculation?{
      name:text(x.calculation.name),state:allowed(x.calculation.state,['Running','Done','Waiting'])
    }:null;
    last={at:now(),level:Number.isInteger(x.level)&&x.level>0?x.level:0,
      timers:x.level>=9?timerInfo(x.timers,report?.team):null,
      guard:['Ready','Busy','Unknown'].includes(x.guard)?x.guard:'Unknown',mining,imageRevision,calculation,build:typeof x.build==="string"&&/^\d{1,6}\.\d{1,6}\.\d{1,6}$/.test(x.build)?x.build:null,session,report,revision,version:x.v,...info,view:allowed(x.view,['closed','absent','battle','mine','chapter','queue','slots',...controls]),
      state:allowed(x.state,['paused','off','good','bad','warn'])};
    if(pending&&x.ack?.id===pending.id){
      if(pending.view==='reload-idle'&&!x.ack.ok)reload=null;
      const message=pending.view.startsWith('dig:')?miningConfirmations[pending.view.split(':')[2]]:
        pending.view.includes(':')&&confirmations[pending.view.split(':')[0]];
      result=x.ack.ok===true?(message||'Confirmed'):'Check Mac Panel';
      pending=null;
    }
    if(reload?.recipient===client&&x.entry&&!pending){
      const states=['Waiting for Title','Title Closed','Continue Pressed','Check Mac · Entry Timed Out',
        'Check Mac · Prompt Open','Check Mac · Multiple Choices','Check Mac · No Continue'];
      if(states.includes(x.entry)){
        result=x.entry;
        if(!['Waiting for Title','Continue Pressed'].includes(result))reload=null;
      }
    }
    try{
      auto.activate();
      if(!pending&&!reload&&auto.mayReload(last)){
        auto.tried();
        pending={id:randomUUID(),view:'reload-idle',at:now()};
        reload={...pending,owner:client,enter:auto.enter};result='Waiting';
      }
      const ready=()=>!pending&&!reload&&age()<15000&&!last.calculation?.state?.match(/Running|Waiting/);
      if(ready())void auto.tick(ready);
    }catch{} // A settings storage error must not cut off manual controls.
    reply(200,pending);
  });
  const dashboard=app(async(req,reply)=>{
    // Tailscale Serve strips incoming identity headers and supplies the authenticated user's login.
    if(req.headers.host!==host||req.headers['tailscale-user-login']!==login)return reply(403,'Private dashboard');
    if(req.method==='GET'&&files.has(req.url)){
      const [type,body]=files.get(req.url);return reply(200,body,type);
    }
    expire();
    if(req.method==='GET'&&req.url==='/portraits'){
      if(!imageRevision||age()>90000)return reply(409,'No recent portraits');
      return reply(200,{imageRevision,images});
    }
    if(req.method==='GET'&&req.url==='/roster'){
      if(!roster||age()>90000)return reply(409,'No recent list');
      return reply(200,{revision,roster});
    }
    if(req.method==='POST'&&req.url==='/automatic'){
      if(req.headers.origin!=='https://'+host||req.headers['x-mega-update']!=='1')return reply(403,'Owner only');
      auto.activate();
      if(auto.status().busy||pending||reload)return reply(409,'Busy');
      auto.configure(await input(req));return reply(200,auto.status());
    }
    if(req.method==='GET'&&req.url==='/state'){
      try{auto.activate()}catch{}
      return reply(200,{bridge:bridgeStatus(),last:age()!==null&&age()<300000?last:null,age:age(),result:pending?'Waiting':result});
    }
    if(req.method==='POST'&&req.url==='/view'){
      if(req.headers.origin!=='https://'+host)return reply(403,'Same origin only');
      const {view}=await input(req);
      if(view==='reload-game'&&last?.build){
        if(!last||age()>15000||pending)return reply(409,'Unavailable');
        pending={id:randomUUID(),view,at:now()};
        reload={id:pending.id,at:pending.at,owner:client,enter:auto.enter};
        return reply(202,'Waiting');
      }
      if(!(last?.version===1?controls.includes(view):permitted(view)))return reply(400,'Unsupported view');
      if(!last||age()>90000||pending)return reply(409,'Unavailable');
      if(/^(fight|map|hunt|apply|current|step|event):/.test(view)&&(last.view!=='battle'||age()>15000))return reply(409,'Fight changed');
      if(view.startsWith('queue:')){
        if(age()>15000||last.view!=='queue'||!queuePermitted(last.queue,view))return reply(409,'Queue changed');
      }else if(/^(bay|pick|dig):/.test(view)){
        if(age()>15000||!offeredMining(last.mining,view))return reply(409,'Mining changed');
      }else if(view.includes(':')&&!last.menu.some(i=>i.action===view&&!i.disabled))return reply(409,'Panel changed');
      reload=null;
      pending={id:randomUUID(),view,at:now()};
      return reply(202,'Waiting');
    }
    reply(404,'Missing');
  });
  return {collector,dashboard,health:()=>({bridge,planner:files.get('/planner.js')[1],ui:files.get('/ui.js')[1],html:files.get('/')[1]}),
    pending:()=>{expire();return !!pending||!!reload},
    bridgeVersion:()=>last&&age()<=90000?last.build||'Legacy':null};
}
