import {Worker,isMainThread,parentPort,workerData} from 'node:worker_threads';
import {createServer} from 'node:http';
import {randomUUID} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {existsSync,writeFileSync,renameSync,readFileSync} from 'node:fs';
import {source} from '../dock/build.mjs';
export const version='0.8.6';
// Raise this only when a release actually needs a new browser capability.
const minimumBridge='0.3.2';
const compareBuild=(a,b)=>a.localeCompare(b,'en',{numeric:true});
const file=name=>readFileSync(new URL(name,import.meta.url),'utf8');
const panelSource=file('permissions.mjs').split('export {permitted}')[0];
const engine=createBattleEngine();
if(!isMainThread&&workerData?.kind==='mega-sim'){
  try{parentPort.postMessage({result:engine.solve(workerData.snapshot,workerData.request)})}
  catch(e){parentPort.postMessage({error:e.message})}
}
function runSim(snapshot,request){
  return new Promise((resolve,reject)=>{
    const worker=new Worker(new URL(import.meta.url),{execArgv:[],workerData:{kind:'mega-sim',snapshot,request}});
    const timer=setTimeout(()=>{resolve({error:'Calc timed out. Try again.'});void worker.terminate()},15000);
    worker.once('message',resolve);
    worker.once('error',reject);
    worker.once('exit',()=>{clearTimeout(timer);reject(Error('Calc stopped'))});
  });
}
// Sim groups Mythicals and Legendaries. Training follows the separate
// mythical flags from v0.6.421, including alternate forms via their base.
const mythical=new Set([151,251,385,386,489,490,491,492,493,494,647,648,649,719,720,721]);
const carriers=[...engine.dex.values()].filter(d=>d.mega||d.legend&&!mythical.has(d.base));
const carrierNames=new Set(carriers.map(d=>d.name));
export const bridge=file('bridge.js')
  .replace('/* INSERT CARRIERS */[]',JSON.stringify(carriers.map(d=>d.id)))
  .replace('/* INSERT REGIONS */[]',JSON.stringify(engine.shinyRegions))
  .replace('/* INSERT CARD BASES */{}',JSON.stringify(Object.fromEntries(
    [...engine.dex.values()].filter(d=>d.mega&&d.base!==d.id).map(d=>[d.id,d.base]))))
  .replace('/* INSERT FORMS */{}',JSON.stringify(engine.alternateBases))
  .replace('// INSERT PLANNER',()=>source).replace('// INSERT PANEL',()=>panelSource+file('panel-reader.js'));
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
function careInfo(c){
  const stock=v=>Number.isSafeInteger(v)&&v>=0&&v<=1e9;
  if(!c||![c.charges,c.belue,c.oran,c.pecha,c.fed,c.hatched].every(stock)||c.charges>4)return null;
  const phase=allowed(c.phase,['off','opening','hidden','prompt','away','sync','setup','full','empty','checking','hatch','belue','oran','pecha','error']);
  if(phase==='unknown')return null;
  return {phase,charges:c.charges,belue:c.belue,oran:c.oran,pecha:c.pecha,fed:c.fed,hatched:c.hatched};
}
function cleanBag(rows){
  if(!Array.isArray(rows)||rows.length>750)return null;
  const groups=['Currency','Balls','Candies','Berries','Pokéblocks','Evolution','Gems','Geodes','Plates','Fossils','Mega Stones','Items'];
  return rows.filter(r=>groups.includes(r?.group)&&typeof r.name==='string'&&r.name.length<=64&&
    !/[<>\u0000-\u001f]/.test(r.name)&&Number.isSafeInteger(r.count)&&r.count>0)
    .map(({group,name,count,linked})=>({group,name,count,
      ...(Number.isSafeInteger(linked)&&linked>0&&linked<=count?{linked}:{})}));
}
// Only the bridge can offer the exact active slots, costs and native rank dialog.
function trainingInfo(v,list,level){
  try{
    if(!v||!list||!Array.isArray(v.slots)||v.slots.length!==6||!/^[a-f0-9-]{36}$/.test(v.token))return null;
    const index=new Map(list.map(m=>[m.key,m]));
    const key=k=>{if(k===null)return null;if(!index.has(k))throw Error();return num(k)};
    const quantities=values=>{
      if(!Array.isArray(values)||values.length!==5)throw Error();
      return values.map(x=>num(x));
    };
    const slots=v.slots.map(s=>({key:key(s.key),lock:key(s.lock),next:key(s.next),listed:s.listed===true,
      plan:s.plan?{use:quantities(s.plan.use),afterExp:num(s.plan.afterExp,100),to:num(s.plan.to,100)}:null}));
    const team=slots.filter(s=>s.key!==null);
    let backup=null;
    if(v.backup){
      const b=v.backup,choices=b.choices.map(key);
      if(!['wait','any','pick'].includes(b.mode)||new Set(choices).size!==choices.length||
        choices.some(k=>{
          const m=index.get(k);
          return !m?.s||m.at!=='PC'||m.r!==5||!carrierNames.has(m.n)||slots.some(s=>s.lock===k);
        }))return null;
      backup={mode:b.mode,key:key(b.key),choices,next:key(b.next),away:key(b.away)};
      if(b.mode!=='pick'&&b.key!==null||b.away!==null&&!['Underground','PC'].includes(index.get(b.away)?.at)||
        b.next!==(b.mode==='any'?choices[0]??null:choices.includes(b.key)?b.key:null))return null;
    }
    if(!!slots[0].key===!!backup?.away||new Set(team.map(s=>s.key)).size!==team.length||team.some(s=>index.get(s.key).at!=='Team'))return null;
    const o=v.offer;
    if(o&&(!Array.isArray(o.gems)||![1,2].includes(o.gems.length)))return null;
    const spend=level>=14&&v.spend&&/^[a-f0-9-]{36}$/.test(v.spend.token)&&
      Array.isArray(v.spend.fighters)&&v.spend.fighters.length<=6?
      {token:v.spend.token,zone:level>=16&&v.spend.zone===true,fighters:v.spend.fighters.map(key)}:null;
    return {slots,backup,spend,token:v.token,bag:v.bag?quantities(v.bag):null,auto:v.auto===true,notice:text(v.notice,128),
      spendWait:level>=15&&!spend&&['SeaL Rules','SeaL Notice','SeaL Mode','SeaL','Chapter Battle','Zone Battle',
        'Special Battle','Game Paused','Boss Battle','Team Selection','Adventure','Mac Game Tab','Open Prompt'].includes(v.spendWait)?v.spendWait:'',
      farm:['Ready','Team 1','Giant Chasm','Chapter Battle','Adventure','SeaL','Trainee in Battle','Mac Game Tab','Open Prompt'].includes(v.farm)?v.farm:'',
      offer:o?{key:key(o.key),blocked:o.blocked===true,need:num(o.need,5),warning:o.warning===true,gems:o.gems.map(g=>({name:text(g.name),have:num(g.have)}))}:null};
  }catch{return null}
}
function trainingAction(q,t,list){
  if(!t||!q||q.token!==t.token||q.confirm!==true)return null;
  const {op,slot,key}=q,cmd={op,token:t.token};
  if(op==='pause')return cmd;
  if(['level','review','rank'].includes(op)&&t.farm&&(!t.spend||t.spend.fighters.includes(key)))return null;
  if(t.offer){
    if(key!==t.offer.key||!['cancel','rank'].includes(op))return null;
    if(op==='cancel')return {...cmd,key};
    if(t.offer.blocked)return null;
    const {split}=q,{gems,need}=t.offer;
    if(!Array.isArray(split)||split.length!==gems.length||split.some((n,i)=>!Number.isInteger(n)||n<0||n>gems[i].have)||
       split.reduce((s,n)=>s+n,0)!==need)return null;
    return {...cmd,key,split};
  }
  if(op==='backup'&&t.backup){
    if(q.mode==='pick'&&t.backup.choices.includes(key))return {...cmd,mode:'pick',key};
    if(['wait','any'].includes(q.mode)&&key==null)return {...cmd,mode:q.mode};
    return null;
  }
  if(op==='start')return cmd;
  if(t.backup?.away)return null;
  if(!Number.isInteger(slot)||slot<1||slot>5)return null;
  const s=t.slots[slot],m=list.find(m=>m.key===key);
  if(op==='unlock')return {...cmd,slot};
  if(!m||key===t.slots[0].key)return null;
  if(op==='choose'&&key!==t.backup?.key&&m.at==='PC'&&m.l<100&&t.slots[slot-1].key!=null&&!t.slots.some(s=>s.lock===key)||
     op==='lock'&&s.key===key&&!(m.r===5&&m.l===100)||
     op==='review'&&(key===s.key||key===s.lock)&&m.l===100&&m.r<5&&['Team','PC'].includes(m.at)||
     op==='level'&&key===s.key&&m.l<100&&s.plan?.use.some(Boolean))return {...cmd,slot,key};
  return null;
}
// During the wait for Chrome, catches and XP gains can change the report.
// Bind Set to the chosen copy and a farming start to the same eligible team.
// While farming, unrelated catches and another trainee gaining XP can change
// the report during delivery. Bind spending to the same team, exact copy,
// farming session, item counts and approved quantities.
function spendContext(t,list,cmd){
  if(!t?.spend||t.spend.fighters.includes(cmd.key))return null;
  const m=list?.find(m=>m.key===cmd.key);
  if(!m)return null;
  return JSON.stringify([t.spend.token,t.auto,t.slots.map(s=>[s.key,s.lock]),m,
    t.bag,t.slots[cmd.slot]?.plan,t.offer]);
}
function swapContext(t,list,cmd){
  if(!t||t.offer)return null;
  let target;
  if(cmd.op==='start'){
    if(t.farm!=='Ready')return null;
  }else if(cmd.op==='backup'){
    if(!t.backup||cmd.mode==='pick'&&!t.backup.choices.includes(cmd.key))return null;
    target=list?.find(m=>m.key===cmd.key);
  }else{
    target=list?.find(m=>m.key===cmd.key);
    if(target?.at!=='PC'||target.l>=100)return null;
  }
  return JSON.stringify([target,t.auto,t.backup?.mode,t.backup?.key,t.backup?.away,t.slots.map(s=>[s.key,s.lock])]);
}
function nestInfo(nest){
  if(!Number.isSafeInteger(nest?.id)||nest.id<=0||nest.id>999999||
     !Array.isArray(nest.shiny)||![1,2].includes(nest.shiny.length))return null;
  return {id:nest.id,shiny:nest.shiny.map(v=>typeof v==='boolean'?v:null)};
}
function timerInfo(t,team,level){
  if(!t||!team)return null;
  const duration=(n,days=7)=>Number.isSafeInteger(n)&&n>=0&&n<=days*86400000?n:null;
  const list=a=>Array.isArray(a)&&a.length<=4;
  return {
    bays:list(t.bays)?t.bays.map(b=>({
      name:typeof b?.name==='string'&&b.name.length<=36?b.name:'',
      free:b?.free===true&&b.left===null,left:duration(b?.left)
    })):null,
    eggs:list(t.eggs)?t.eggs.map(n=>duration(n)):null,
    ...(level>=11&&list(t.eggs)&&list(t.incubator)&&t.eggs.length===t.incubator.length
      ?{incubator:t.incubator.map(nestInfo)}:{}),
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
// Load only public game sprites. Never forward the phone's headers, URL or report.
function spriteReader(request){
  const cache=new Map();
  async function read(id,shiny){
    const url='https://pokecatch-online.app/assets/pokemon/'+(shiny?'shiny/':'')+id+'.png?i=2012';
    const r=await request(url,{redirect:'error',credentials:'omit',signal:AbortSignal.timeout(6000)});
    if(!r.ok||r.headers.get('content-type')?.split(';')[0]!=='image/png'||+r.headers.get('content-length')>65536)return null;
    const chunks=[];let size=0;
    for await(const bytes of r.body){
      if((size+=bytes.length)>65536)return null;
      chunks.push(bytes);
    }
    const png=Buffer.concat(chunks);
    return png.length>=24&&png.subarray(0,8).toString('hex')==='89504e470d0a1a0a'&&
      png.readUInt32BE(16)<=512&&png.readUInt32BE(20)<=512?png:null;
  }
  return async(path,reply)=>{
    const match=/^\/sprite\/([1-9]\d{0,5})\.png(\?shiny=1)?$/.exec(path);
    if(!match||!engine.dex.has(+match[1]))return reply(404,'No sprite');
    if(!cache.has(path)){
      if(cache.size>=320)cache.delete(cache.keys().next().value);
      cache.set(path,read(match[1],!!match[2]).catch(()=>null));
    }
    const png=await cache.get(path);
    if(!png){cache.delete(path);return reply(404,'No sprite')}
    return reply(200,png,'image/png');
  };
}
function app(handler){
  return createServer(async(req,res)=>{
    const reply=(status,obj,type='application/json')=>{
      const image=type==='image/png';
      res.writeHead(status,{'Content-Type':image?type:type+'; charset=utf-8','Cache-Control':image?'private, max-age=86400':'no-store','X-Content-Type-Options':'nosniff',
        'Content-Security-Policy':"default-src 'none'; img-src 'self' data:; style-src 'self'; script-src 'self'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",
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
const bridgeLevel=17;
const confirmations={
  queue:'Queue Request Sent',hunt:'Hunt Requested',fight:'Fight Requested',current:'Current Team Verified',
  apply:'Applied',calc:'Calculation Requested',sim:'Simulation Request Sent'
};
const miningConfirmations={
  apply:'Team Requested',stop:'Stop Requested',plan:'Plan Requested',again:'Plan Requested',
  start:'Start Requested',send:'Start Requested',cancel:'Cancelled'
};

export function services({host,login,now=Date.now,automation={},spriteRequest=fetch}){
  const sprite=spriteReader(spriteRequest);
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
  let reload=null,careRun=null;
  let last=null,client=null,pending=null,result=null;
  let battle=null,simRunning=false;
  let session=null,roster=null,revision=null,encoded=null;
  const age=()=>last?Math.max(0,now()-last.at):null;
  function expire(){
    if(careRun&&age()>15000)careRun=null;
    if(reload&&now()-reload.at>=90000){
      if(reload.recipient===client)result='Check Mac · Entry Timed Out';
      reload=null;
    }
    if(pending&&now()-pending.at>=((/^(queue|dig|apply|current|map|fight|hunt|event|step):/.test(pending.view)||pending.view==='training'||pending.view.startsWith('reload-'))?15000:30000)){result='Timed Out';pending=null}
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
    const incoming=next?engine.snapshot(next,x.sim):null;
    const nextString=next&&JSON.stringify([next,incoming]);
    expire();
    if(client!==x.client){
      const resume=reload&&reload.id===x.resume&&reload.owner===client&&
        (!pending||pending.id===reload.id);
      if(!resume&&client&&age()<15000)return reply(409,'Another game tab is active');
      careRun=null;session=randomUUID();client=x.client;pending=null;result=null;encoded=null;
      if(resume&&reload.enter===false){reload=null;result='Reloaded · Continue Off'}
      else if(resume){
        pending={id:reload.id,at:now(),view:'continue-title'};
        reload={id:reload.id,at:reload.at,recipient:client};
      }else reload=null;
    }
    const choosing=pending?.view==='training'&&pending.training.op==='choose';
    const farmStart=pending?.view==='training'&&pending.training.op==='start'&&last?.training?.farm==='Ready';
    const pickingBackup=pending?.view==='training'&&pending.training.op==='backup';
    const spending=pending?.view==='training'&&last?.training?.spend&&['level','review','rank'].includes(pending.training.op);
    const priorSpend=spending&&spendContext(last.training,roster,pending.training);
    const priorSwap=(choosing||farmStart||pickingBackup)&&swapContext(last?.training,roster,pending.training);
    if(encoded!==nextString||!next){
      roster=next;battle=incoming;encoded=nextString;revision=next?randomUUID():null;
    }
    const pics=x.view==='battle'?thumbnails(x.portraits):{};
    const signature=JSON.stringify(pics);
    if(signature!==imageKey){
      images=pics;imageKey=signature;imageRevision=Object.keys(pics).length?randomUUID():null;
    }
    const calculation=x.view==='battle'&&x.calculation?{
      name:text(x.calculation.name),state:allowed(x.calculation.state,['Running','Done','Waiting'])
    }:null;
    const care=Number.isInteger(x.level)&&x.level>=10&&report&&Array.isArray(x.timers?.eggs)&&
      x.timers.eggs.length<=4?careInfo(x.care):null;
    if(!care||careRun&&x.care.run===careRun&&care.phase==='error')careRun=null;
    last={care,bag:x.level>=12?cleanBag(x.bag):null,training:x.level>=12?trainingInfo(x.training,next,x.level):null,at:now(),level:Number.isInteger(x.level)&&x.level>0?x.level:0,
      timers:x.level>=9?timerInfo(x.timers,report?.team,x.level):null,
      guard:['Ready','Busy','Unknown'].includes(x.guard)?x.guard:'Unknown',mining,imageRevision,calculation,build:typeof x.build==="string"&&/^\d{1,6}\.\d{1,6}\.\d{1,6}$/.test(x.build)?x.build:null,session,report,revision,version:x.v,...info,view:allowed(x.view,['closed','absent','battle','mine','chapter','queue','slots',...controls]),
      state:allowed(x.state,['paused','off','good','bad','warn'])};
    if(pending&&x.ack?.id===pending.id){
      if(pending.view==='reload-idle'&&!x.ack.ok)reload=null;
      const message=pending.view.startsWith('dig:')?miningConfirmations[pending.view.split(':')[2]]:
        pending.view.includes(':')&&confirmations[pending.view.split(':')[0]];
      if(choosing){
        const {slot,key}=pending.training,actual=last.training?.slots[slot];
        const notice=last.training?.notice;
        if(x.ack.ok===true&&actual?.key===key&&actual.lock===key)result='Confirmed';
        else if(x.ack.ok===false&&notice&&!notice.endsWith(' Ready'))result=notice;
        else result='Move not confirmed · Check Slot '+(slot+1)+' on Mac';
      }else result=pending.view==='training'?(x.ack.ok===true?'Confirmed':'Check Team and Inventory on Mac'):
          x.ack.ok===true?(message||'Confirmed'):'Check Mac Panel';
      pending=null;
    }
    if(pending&&spending){
      if(priorSpend&&priorSpend===spendContext(last.training,roster,pending.training)){
        pending.revision=revision;
        pending.training.token=last.training.token;
      }else{
        pending=null;result='Battle, Team or Inventory Changed · Review Training';
      }
    }else if(pending&&(choosing||farmStart||pickingBackup)){
      if(priorSwap&&priorSwap===swapContext(last.training,roster,pending.training)){
        pending.revision=revision;
        pending.training.token=last.training.token;
      }else{
        pending=null;result=farmStart?'Farming changed · Check Team 1':pickingBackup?'Backup changed · Choose again':'Team or trainee changed · Try again';
      }
    }else if(pending?.view==='training'&&pending.training.op!=='pause'&&
      (pending.revision!==revision||pending.training.token!==last.training?.token)){
      pending=null;result='Team or Inventory Changed · Review Training';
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
      if(!last.training?.offer&&!careRun&&!pending&&!reload&&auto.mayReload(last)){
        auto.tried();
        pending={id:randomUUID(),view:'reload-idle',at:now()};
        reload={...pending,owner:client,enter:auto.enter};result='Waiting';
      }
      const ready=()=>!last.training?.offer&&(!careRun||['full','empty'].includes(last?.care?.phase))&&!pending&&!reload&&age()<15000&&!last.calculation?.state?.match(/Running|Waiting/);
      if(ready())void auto.tick(ready);
    }catch{} // A settings storage error must not cut off manual controls.
    reply(200,pending||(careRun?{careRun}:null));
  });
  const dashboard=app(async(req,reply)=>{
    // Tailscale Serve strips incoming identity headers and supplies the authenticated user's login.
    if(req.headers.host!==host||req.headers['tailscale-user-login']!==login)return reply(403,'Private dashboard');
    if(req.method==='GET'&&req.url.startsWith('/sprite/'))return sprite(req.url,reply);
    if(req.method==='GET'&&files.has(req.url)){
      const [type,body]=files.get(req.url);return reply(200,body,type);
    }
    expire();
    if(req.method==='GET'&&req.url==='/portraits'){
      if(!imageRevision||age()>90000)return reply(409,'No recent portraits');
      return reply(200,{imageRevision,images});
    }
    if(req.url==='/sim'&&['GET','POST'].includes(req.method)){
      if(req.method==='POST'&&(req.headers.origin!=='https://'+host||req.headers['x-mega-sim']!=='1'))return reply(403,'Owner only');
      const q=req.method==='POST'?await input(req):null;
      if(!battle||age()>30000)return reply(409,'Waiting for a fresh Mac report.');
      if(req.method==='GET')return reply(200,{revision,targets:engine.targets,basic:battle.basic,
        away:battle.mons.filter(p=>p.at==='Underground').length,
        loans:battle.loans.map(p=>({key:p.key,n:engine.dex.get(p.id).name,s:p.shiny,l:p.level,r:p.rank}))});
      if(q?.revision!==revision)return reply(409,'Collection changed. Run Calc again.');
      if(simRunning)return reply(409,'Another calculation is running.');
      simRunning=true;
      try{
        const {result,error}=await runSim(battle,q);
        if(error)return reply(400,error);
        if(q.revision!==revision||age()>30000)return reply(409,'Collection changed. Run Calc again.');
        return reply(200,result);
      }finally{simRunning=false}
    }
    if(req.method==='GET'&&req.url==='/roster'){
      if(!roster||age()>90000)return reply(409,'No recent list');
      return reply(200,{revision,roster});
    }
    if(req.method==='POST'&&req.url==='/training'){
      if(req.headers.origin!=='https://'+host||req.headers['x-mega-training']!=='1')return reply(403,'Owner only');
      const q=await input(req);
      // A backup is a preference for an exact copy. An unrelated PC change
      // can advance the roster revision while the confirmed team token holds.
      if(!last?.training||q?.session!==last.session||q.op!=='backup'&&q.revision!==revision||age()>15000||
        pending||reload||careRun||auto.status().busy)return reply(409,'Check Team');
      const training=trainingAction(q,last.training,roster);
      if(!training)return reply(400,'Review Training');
      pending={id:randomUUID(),view:'training',training,revision,at:now()};return reply(202,'Waiting');
    }
    if(req.method==='POST'&&req.url==='/day-care'){
      if(req.headers.origin!=='https://'+host||req.headers['x-mega-care']!=='1')return reply(403,'Owner only');
      const q=await input(req);
      if(q?.action==='stop'){careRun=null;return reply(200,'Paused')}
      if(q?.action!=='start'||q.confirm!==true)return reply(400,'Confirm Auto Hatch');
      if(!last?.care||last.session!==q.session||age()>15000||pending||reload||auto.status().busy||careRun)
        return reply(409,'Check Mac Day Care');
      careRun=randomUUID();
      return reply(202,'Waiting');
    }
    if(req.method==='POST'&&req.url==='/automatic'){
      if(req.headers.origin!=='https://'+host||req.headers['x-mega-update']!=='1')return reply(403,'Owner only');
      auto.activate();
      if(auto.status().busy||pending||reload)return reply(409,'Busy');
      auto.configure(await input(req));return reply(200,auto.status());
    }
    if(req.method==='GET'&&req.url==='/state'){
      try{auto.activate()}catch{}
      return reply(200,{autoHatch:!!careRun,bridge:bridgeStatus(),last:age()!==null&&age()<300000?last:null,age:age(),result:pending?'Waiting':result});
    }
    if(req.method==='POST'&&req.url==='/view'){
      if(req.headers.origin!=='https://'+host)return reply(403,'Same origin only');
      const {view}=await input(req);
      if(view==='reload-game'&&last?.build){
        careRun=null;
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
      if(view!=='refresh')careRun=null;
      pending={id:randomUUID(),view,at:now()};
      return reply(202,'Waiting');
    }
    reply(404,'Missing');
  });
  return {collector,dashboard,health:()=>({bridge,planner:files.get('/planner.js')[1],ui:files.get('/ui.js')[1],html:files.get('/')[1]}),
    pending:()=>{expire();return !!pending||!!reload},
    bridgeVersion:()=>last&&age()<=90000?last.build||'Legacy':null};
}

// Generated by node sim/build.mjs. Edit sim/ and regenerate.
function createBattleEngine(){
const {data}=(()=>{
// Numeric battle facts, app.b24eef4629.js. English labels from Tracker. See README.md.
const data = {"version":"0.6.41","build":"b24eef4629","rules":{"MAX_LEVEL":100,"TEAM_SIZE":6,"TEAM_APART":[[643,[64602]],[644,[64601]]],"SHINY_DEX":{"ON":true,"MAX":0.2,"STEPS":10},"TYPE_EFF_MIN":0,"TYPE_EFF_MAX":4,"LEVEL_GAP":1.06,"CRIT_CHANCE":0.041666666666666664,"CRIT_MULT":1.5,"MULTI_HIT_ODDS":[0.35,0.35,0.15,0.15],"STATUS_FX":{"STAT":{"burn":["atk",0.75],"poison":["spa",0.75],"sleep":["def",0.75],"freeze":["spd",0.75]},"DOT_TURNS":5,"PARA_TURNS":3},"BOSS_STATUS":{"HURT":60,"DOT_TURNS":4,"LOCK_MAX":2,"LOCK_CD":2,"PARA_BLOCK":0.2,"FADE":{"sleep":[2,1],"freeze":[2,1],"paralysis":[3,2,1]}},"THAW_CHANCE":0.2,"FULL_PARA_CHANCE":0.25,"CONFUSION_SELF_HIT":0.33,"STATUS_MOVE_CHANCE":0.3,"STATUS_RESIST":{"STEP":0.6,"FLOOR":0.25,"EDGE_LANDS":6,"ON":["sleep","freeze","paralysis"]},"STALL_ROUNDS":8,"MAX_ROUNDS":200,"LEGEND_ZONE":{"ROAM_HP":4,"ROAM_POWER":0.6,"WILD":4,"WILD_LV":[12,6],"HP":3,"POWER":0.5,"COUNTER":0.3,"RAGE":8,"BURST":1,"RAGE_TEAM":true,"RIDDLE_WAIT":120000,"AURA":1},"BOSS_ZONE_TOTAL":1,"NIGHT_SLEEP":0.35,"XP_ACTIVE_BONUS":1.1,"BUDDY_XP_MULT":1.3,"HP_LEVEL_SCALE":1.5,"HP_LEVEL_MAX":2.5,"HP_BOOST":1.1,"ENEMY_HP_PER_ALLY":0.7,"ENEMY_DAMAGE":{"wild":0.85,"trainer":0.9,"static":1},"NIGHT_DAMAGE":{"ghost":1.1,"dark":1.1},"ACC_CURVE":[40,150,80],"MOVE_POWER_OVERRIDES":{"seismic-toss":60,"night-shade":60,"dragon-rage":60,"sonic-boom":40,"psywave":50,"super-fang":60,"bide":0,"magnitude":70,"flail":40,"reversal":40,"present":40,"hidden-power":60,"beat-up":30,"heavy-slam":80,"heat-crash":80,"crush-grip":100,"low-kick":60,"grass-knot":60,"gyro-ball":60,"electro-ball":60,"fling":40,"roar-of-time":100,"prismatic-laser":100,"eternabeam":100,"meteor-assault":100,"rock-wrecker":100,"blast-burn":100,"hydro-cannon":100,"frenzy-plant":100,"hyper-beam":90,"giga-impact":90,"blue-flare":140},"SIGNATURE_POWER":{"psystrike":130,"aeroblast":150,"sacred-fire":160,"origin-pulse":160,"roar-of-time":140,"spacial-rend":140,"magma-storm":140,"mist-ball":130,"luster-purge":130,"secret-sword":130,"sacred-sword":130,"oblivion-wing":150,"thousand-arrows":110,"thousand-waves":110,"lands-wrath":110,"core-enforcer":130,"diamond-storm":130,"hyperspace-hole":130,"hyperspace-fury":105,"crush-grip":120,"geomancy":130},"MULTI_HIT":{"double-kick":2,"bonemerang":2,"twineedle":2,"double-hit":2,"dual-chop":2,"gear-grind":2,"twin-beam":2,"double-iron-bash":2,"dragon-darts":2,"dual-wingbeat":2,"surging-strikes":3,"triple-dive":3,"triple-kick":[10,20,30],"triple-axel":[20,40,60],"fury-attack":"2-5","fury-swipes":"2-5","pin-missile":"2-5","bullet-seed":"2-5","icicle-spear":"2-5","rock-blast":"2-5","arm-thrust":"2-5","bone-rush":"2-5","double-slap":"2-5","comet-punch":"2-5","spike-cannon":"2-5","barrage":"2-5","tail-slap":"2-5","water-shuriken":"2-5","scale-shot":"2-5"},"DRAIN":{},"MOVE_BLACKLIST":["self-destruct","explosion","dream-eater","fissure","guillotine","horn-drill","counter","snore","last-resort","focus-punch","fake-out","belch","synchronoise","upper-hand"],"TASTES":{"MAX":25,"CAP":0.2,"LIN":0.4,"DIS0":0.2,"RAISED":2},"UG":{"RANK_MAX":5,"RANK_STAT":1.15,"TEAM":3,"LV0":30,"STEP":0.7,"FLOORS":1000,"CAMP":0.17,"GUARD_EVERY":10,"GUARD_MULT":2,"GUARD_POOL":10,"FOE_RANKS":{"FROM":100,"EVERY":50,"AFTER":0.01},"EXTRA_FIGHTS":{"FROM":250,"TO":400,"MAX":2},"START_FLOORS":[25,50,75,100,150]},"weather":{"rain":{"water":1.1,"fire":0.9},"storm":{"water":1.1,"electric":1.1,"fire":0.9},"sun":{"fire":1.1,"water":0.9},"sand":{},"snow":{},"ash":{},"fog":{"ghost":1.1},"blizzard":{"ice":1.1,"fire":0.9},"breeze":{},"gale":{"flying":1.1},"psyche":{"psychic":1.1}},"ELITE":{"LEGENDS":1,"OVER":0.1,"HURT":{"1":44,"2":48,"3":52,"4":56,"5":60},"RESIST":{"1":0.92,"2":0.84,"3":0.76,"4":0.68,"5":0.6},"BASE":{"hp":2.7,"power":1},"HP":{"1":1,"2":1,"3":1,"4":1,"5":1},"POWER":{"1":1,"2":1,"3":1,"4":1,"5":1}},"adjust":{"144":[[2.322,0.952],[1.906,1.243],[1.763,1.499],[1.613,1.738],[1.452,1.92]],"145":[[1.719,0.867],[1.523,1.051],[1.354,1.263],[1.086,1.598],[0.998,1.67]],"146":[[2.565,0.654],[2.303,0.789],[1.889,1.09],[1.873,1.114],[1.579,1.291]],"150":[[1.061,1.206],[0.981,1.416],[0.922,1.328],[0.811,1.506],[0.718,1.63]],"151":[[1.119,1.643],[0.934,2.187],[0.885,2.341],[0.795,2.544],[0.716,2.561]],"243":[[1.609,1.767],[1.546,1.902],[1.403,2.313],[1.311,2.555],[1.141,2.811]],"244":[[1.471,1.234],[1.323,1.525],[1.153,1.919],[1.044,2.252],[0.971,2.275]],"245":[[1.003,1.334],[0.872,1.722],[0.777,2.133],[0.587,3.025],[0.614,2.749]],"249":[[0.93,1.315],[0.829,1.561],[0.808,1.762],[0.654,2.223],[0.579,2.474]],"250":[[3.004,0.898],[2.481,1.205],[2.269,1.536],[2.03,1.712],[1.804,1.854]],"251":[[1.581,1.33],[1.413,1.559],[1.292,1.888],[1.155,2.263],[1.03,2.458]],"377":[[1.329,1.419],[1.139,1.888],[1.041,2.315],[0.963,2.524],[0.861,2.6]],"378":[[1.734,1.075],[1.412,1.776],[1.278,2.138],[1.148,2.298],[1.046,2.338]],"379":[[1.124,2.251],[1.06,2.563],[0.963,3.038],[0.834,3.433],[0.783,3.465]],"380":[[1.416,1.078],[1.299,1.276],[1.015,1.808],[0.927,1.97],[0.839,2.018]],"381":[[1.255,1.217],[1.134,1.422],[1.026,1.77],[0.927,1.936],[0.838,2.026]],"382":[[1.294,0.799],[1.199,0.914],[1.084,1.117],[1.02,1.254],[0.905,1.334]],"383":[[1.601,0.744],[1.494,0.861],[1.325,0.966],[1.189,0.984],[1.03,1.136]],"384":[[1.963,0.749],[1.821,0.881],[1.63,0.993],[1.54,1.09],[1.28,1.253]],"385":[[1.473,1.386],[1.303,1.733],[1.136,2.098],[1.048,2.152],[0.871,2.53]],"386":[[3.209,1.151],[2.886,1.442],[2.574,1.867],[2.297,2.216],[2.07,2.596]],"480":[[1.037,3.14],[0.926,3.863],[0.802,4.574],[0.75,4.55],[0.673,4.756]],"481":[[1.154,2.935],[1.035,3.523],[0.927,3.871],[0.844,4.106],[0.745,4.402]],"482":[[1.634,2.013],[1.57,2.346],[1.417,2.876],[1.294,3.1],[1.157,3.18]],"483":[[1.191,0.515],[0.969,0.686],[0.933,0.701],[0.844,0.744],[0.766,0.766]],"484":[[1.057,0.665],[0.881,0.829],[0.783,0.972],[0.72,1.017],[0.64,1.075]],"485":[[1.775,1.206],[1.714,1.39],[1.527,1.621],[1.465,1.665],[1.264,1.827]],"486":[[1.112,0.617],[0.999,0.773],[0.901,0.984],[0.839,1.157],[0.767,1.164]],"487":[[0.907,0.712],[0.783,0.898],[0.753,1.074],[0.628,1.283],[0.59,1.304]],"488":[[0.833,2.352],[0.747,2.843],[0.611,3.714],[0.548,4.082],[0.483,4.595]],"491":[[1.873,1.845],[1.649,2.226],[1.475,2.705],[1.223,3.318],[1.116,3.486]],"492":[[1.487,3.198],[1.317,3.967],[1.19,4.111],[1.046,4.634],[1.016,4.861]],"493":[[0.81,1.223],[0.81,1.223],[0.81,1.223],[0.81,1.223],[0.81,1.223]],"494":[[1.244,1.008],[1.102,1.275],[0.983,1.686],[0.963,1.645],[0.846,1.761]],"638":[[2.086,1.104],[1.984,1.462],[1.833,1.756],[1.483,2.101],[1.417,2.059]],"639":[[1.736,1.006],[1.54,1.187],[1.369,1.496],[1.224,1.691],[1.064,1.853]],"640":[[3.235,1.632],[2.866,1.952],[2.619,2.349],[2.323,2.686],[2.053,2.682]],"641":[[2.044,0.977],[1.831,1.17],[1.805,1.31],[1.501,1.615],[1.42,1.674]],"642":[[1.894,0.918],[1.802,1.103],[1.623,1.347],[1.424,1.496],[1.3,1.553]],"643":[[1.164,0.68],[1.036,0.818],[0.936,0.999],[0.837,1.084],[0.726,1.107]],"644":[[1.07,0.734],[0.952,0.9],[0.88,1.097],[0.744,1.392],[0.658,1.509]],"645":[[3.311,0.613],[2.958,0.734],[2.579,0.892],[2.465,0.952],[2.097,1.077]],"646":[[0.933,1.13],[0.865,1.243],[0.78,1.519],[0.664,1.889],[0.596,2.093]],"647":[[1.448,1.494],[1.304,1.84],[1.175,2.087],[1.085,2.372],[0.913,2.758]],"648":[[1.13,1.268],[1.064,1.44],[0.942,1.759],[0.854,1.94],[0.771,2.114]],"649":[[4.199,0.925],[3.285,1.281],[3.451,1.344],[2.691,1.756],[2.721,1.678]],"716":[[1.12,1.021],[0.991,1.28],[0.864,1.595],[0.786,1.747],[0.741,1.804]],"717":[[1.206,0.795],[1.084,0.965],[0.947,1.262],[0.857,1.41],[0.801,1.462]],"718":[[2.304,0.858],[2.019,1.321],[1.931,1.45],[1.546,1.856],[1.507,1.784]],"719":[[2.077,1.372],[1.85,1.639],[1.68,2.018],[1.579,2.25],[1.383,2.492]],"720":[[4.021,1.149],[3.367,1.457],[3.03,1.776],[2.732,2.032],[2.399,2.217]],"721":[[1.106,1.252],[0.993,1.531],[0.843,1.957],[0.819,2.105],[0.747,2.236]],"38601":[[7.803,0.829],[6.681,1.031],[6.277,1.228],[5.742,1.418],[4.619,1.593]],"38602":[[1.098,2.506],[0.977,2.935],[0.884,3.65],[0.801,4.059],[0.709,4.142]],"38603":[[1.909,1.938],[1.705,2.333],[1.529,2.813],[1.37,3.081],[1.218,3.311]],"48701":[[1.056,0.584],[0.921,0.74],[0.883,0.88],[0.739,1.13],[0.664,1.208]],"49201":[[2.193,1.689],[1.956,2.087],[1.863,2.356],[1.554,2.61],[1.364,2.816]],"49301":[[0.847,1.638],[0.847,1.638],[0.847,1.638],[0.847,1.638],[0.847,1.638]],"49302":[[0.79,1.781],[0.79,1.781],[0.79,1.781],[0.79,1.781],[0.79,1.781]],"49303":[[1.021,2.203],[1.021,2.203],[1.021,2.203],[1.021,2.203],[1.021,2.203]],"49304":[[0.748,1.369],[0.748,1.369],[0.748,1.369],[0.748,1.369],[0.748,1.369]],"49305":[[1.062,1.207],[1.062,1.207],[1.062,1.207],[1.062,1.207],[1.062,1.207]],"49306":[[0.806,2.465],[0.806,2.465],[0.806,2.465],[0.806,2.465],[0.806,2.465]],"49307":[[0.784,1.308],[0.784,1.308],[0.784,1.308],[0.784,1.308],[0.784,1.308]],"49308":[[0.825,1.752],[0.825,1.752],[0.825,1.752],[0.825,1.752],[0.825,1.752]],"49309":[[0.771,1.12],[0.771,1.12],[0.771,1.12],[0.771,1.12],[0.771,1.12]],"49310":[[0.808,1.197],[0.808,1.197],[0.808,1.197],[0.808,1.197],[0.808,1.197]],"49311":[[0.935,1.934],[0.935,1.934],[0.935,1.934],[0.935,1.934],[0.935,1.934]],"49312":[[0.889,1.322],[0.889,1.322],[0.889,1.322],[0.889,1.322],[0.889,1.322]],"49313":[[0.711,1.25],[0.711,1.25],[0.711,1.25],[0.711,1.25],[0.711,1.25]],"49314":[[0.665,1.528],[0.665,1.528],[0.665,1.528],[0.665,1.528],[0.665,1.528]],"49315":[[0.805,1.528],[0.805,1.528],[0.805,1.528],[0.805,1.528],[0.805,1.528]],"49316":[[0.997,1.794],[0.997,1.794],[0.997,1.794],[0.997,1.794],[0.997,1.794]],"49317":[[0.688,1.691],[0.688,1.691],[0.688,1.691],[0.688,1.691],[0.688,1.691]],"64101":[[1.908,1.009],[1.686,1.23],[1.566,1.45],[1.37,1.673],[1.194,1.868]],"64201":[[2.162,0.66],[1.816,0.827],[1.609,1.004],[1.434,1.182],[1.263,1.265]],"64501":[[4.003,0.4],[3.268,0.527],[2.92,0.638],[2.66,0.729],[2.36,0.784]],"64601":[[0.925,0.966],[0.814,1.178],[0.76,1.387],[0.657,1.666],[0.599,1.724]],"64602":[[1.477,0.374],[1.09,0.556],[0.953,0.723],[0.861,0.857],[0.874,0.813]],"64801":[[1.534,1.378],[1.373,1.648],[1.226,2.063],[1.076,2.363],[0.973,2.449]],"71501":[[1.011,0.864],[0.907,1.041],[0.819,1.269],[0.728,1.464],[0.641,1.612]],"71502":[[1.961,0.553],[1.746,0.663],[1.552,0.77],[1.38,0.822],[1.235,0.859]],"72001":[[2.581,0.74],[2.43,0.85],[2.212,1.032],[1.979,1.135],[1.839,1.181]],"73801":[[1.086,0.728],[0.959,0.91],[0.862,1.101],[0.754,1.279],[0.671,1.38]],"73811":[[1.522,0.533],[1.356,0.657],[1.222,0.869],[1.081,1.025],[0.974,1.121]],"73821":[[1.449,0.486],[1.304,0.572],[1.152,0.706],[1.026,0.797],[0.914,0.859]],"73831":[[1.563,0.393],[1.38,0.474],[1.233,0.584],[1.089,0.675],[0.966,0.721]],"73841":[[1.295,0.554],[1.163,0.648],[1.05,0.778],[0.937,0.916],[0.84,1.003]],"77191":[[1.967,0.777],[1.761,0.934],[1.582,1.1],[1.412,1.264],[1.272,1.364]]},"chroma":{"144":[0.843,0.778],"145":[0.894,0.742],"146":[0.813,0.821],"150":[0.792,0.861],"151":[0.842,0.805],"243":[0.832,0.798],"244":[0.839,0.753],"245":[0.836,0.772],"249":[0.816,0.808],"250":[0.83,0.809],"251":[0.815,0.815],"377":[0.787,0.859],"378":[0.806,0.829],"379":[0.801,0.824],"380":[0.909,0.734],"381":[0.78,0.86],"382":[0.811,0.826],"383":[0.866,0.769],"384":[0.82,0.819],"385":[0.889,0.773],"386":[0.822,0.789],"480":[0.795,0.874],"481":[0.843,0.795],"482":[0.826,0.838],"483":[0.802,0.811],"484":[0.777,0.864],"485":[0.801,0.836],"486":[0.82,0.796],"487":[0.822,0.808],"488":[0.848,0.796],"491":[0.792,0.846],"492":[0.784,0.842],"493":[0.79,0.889],"494":[0.779,0.834],"638":[0.756,0.865],"639":[0.835,0.794],"640":[0.801,0.831],"641":[0.799,0.835],"642":[0.799,0.825],"643":[0.912,0.699],"644":[0.772,0.871],"645":[0.782,0.88],"646":[0.84,0.792],"647":[0.794,0.841],"648":[0.868,0.759],"649":[0.807,0.809],"716":[0.8,0.849],"717":[0.835,0.799],"718":[0.766,0.891],"719":[0.813,0.83],"720":[0.825,0.823],"721":[0.807,0.824],"38601":[0.864,0.765],"38602":[0.784,1.244],"38603":[0.793,1.14],"48701":[0.893,0.757],"49201":[0.812,0.816],"49301":[0.769,0.933],"49302":[0.796,0.896],"49303":[0.787,0.926],"49304":[0.78,0.93],"49305":[0.756,0.937],"49306":[0.782,0.9],"49307":[0.789,0.887],"49308":[0.802,0.875],"49309":[0.759,0.943],"49310":[0.784,0.899],"49311":[0.786,0.934],"49312":[0.78,0.971],"49313":[0.783,0.94],"49314":[0.765,0.972],"49315":[0.788,0.886],"49316":[0.777,0.905],"49317":[0.792,0.908],"64101":[0.869,0.77],"64201":[0.777,0.877],"64501":[0.795,0.859],"64601":[0.812,0.813],"64602":[0.799,0.825],"64801":[0.816,0.82],"64901":[0.807,0.429],"71501":[0.785,0.846],"71502":[0.782,0.858],"72001":[0.799,0.887],"73801":[0.779,0.866],"73811":[0.786,0.855],"73821":[0.793,0.837],"73831":[0.789,0.859],"73841":[0.78,0.851],"77191":[0.786,0.834]},"foeBonus":0.1,"quest":[442,479,47901,47902,47903,47904,47905,636,637,610,611,612,17201],"POWER_IF":{"hex":{"foe":["burn","poison","paralysis","sleep","freeze"]},"venoshock":{"foe":["poison"]},"facade":{"self":["burn","poison","paralysis"],"fullAtk":true},"brine":{"half":true},"wake-up-slap":{"foe":["sleep"],"cure":true},"smelling-salts":{"foe":["paralysis"],"cure":true}},"POWER_HP":{"eruption":{"user":true},"water-spout":{"user":true},"crush-grip":{"foe":true},"flail":{"low":[[1,200],[4,150],[9,100],[16,80],[32,40],[48,20]]},"reversal":{"low":[[1,200],[4,150],[9,100],[16,80],[32,40],[48,20]]}},"POWER_HP_MEAN":0.6,"ACTION_MS":2800,"SPEEDS":[1,4],"SPEED_PACE":{"4":2.5}},"types":{"normal":{"rock":0.5,"ghost":0,"steel":0.5},"fire":{"fire":0.5,"water":0.5,"grass":2,"ice":2,"bug":2,"rock":0.5,"dragon":0.5,"steel":2},"water":{"fire":2,"water":0.5,"grass":0.5,"ground":2,"rock":2,"dragon":0.5},"electric":{"water":2,"electric":0.5,"grass":0.5,"ground":0,"flying":2,"dragon":0.5},"grass":{"fire":0.5,"water":2,"grass":0.5,"poison":0.5,"ground":2,"flying":0.5,"bug":0.5,"rock":2,"dragon":0.5,"steel":0.5},"ice":{"fire":0.5,"water":0.5,"grass":2,"ice":0.5,"ground":2,"flying":2,"dragon":2,"steel":0.5},"fighting":{"normal":2,"ice":2,"poison":0.5,"flying":0.5,"psychic":0.5,"bug":0.5,"rock":2,"ghost":0,"dark":2,"steel":2,"fairy":0.5},"poison":{"grass":2,"poison":0.5,"ground":0.5,"rock":0.5,"ghost":0.5,"steel":0,"fairy":2},"ground":{"fire":2,"electric":2,"grass":0.5,"poison":2,"flying":0,"bug":0.5,"rock":2,"steel":2},"flying":{"electric":0.5,"grass":2,"fighting":2,"bug":2,"rock":0.5,"steel":0.5},"psychic":{"fighting":2,"poison":2,"psychic":0.5,"dark":0,"steel":0.5},"bug":{"fire":0.5,"grass":2,"fighting":0.5,"poison":0.5,"flying":0.5,"psychic":2,"ghost":0.5,"dark":2,"steel":0.5,"fairy":0.5},"rock":{"fire":2,"ice":2,"fighting":0.5,"ground":0.5,"flying":2,"bug":2,"steel":0.5},"ghost":{"normal":0,"psychic":2,"ghost":2,"dark":0.5},"dragon":{"dragon":2,"steel":0.5,"fairy":0},"dark":{"fighting":0.5,"psychic":2,"ghost":2,"dark":0.5,"fairy":0.5},"steel":{"fire":0.5,"water":0.5,"electric":0.5,"ice":2,"rock":2,"steel":0.5,"fairy":2},"fairy":{"fire":0.5,"fighting":2,"poison":0.5,"dragon":2,"dark":2,"steel":0.5}},"status":{"ember":["burn",10],"fire-punch":["burn",10],"flamethrower":["burn",10],"fire-blast":["burn",10],"flame-wheel":["burn",10],"sacred-fire":["burn",50],"fire-fang":["burn",10],"lava-plume":["burn",30],"heat-wave":["burn",10],"flare-blitz":["burn",10],"blaze-kick":["burn",10],"inferno":["burn",100],"will-o-wisp":["burn",85],"thunder-fang":["paralysis",10],"discharge":["paralysis",30],"nuzzle":["paralysis",100],"bounce":["paralysis",30],"dragon-breath":["paralysis",30],"scald":["burn",30],"steam-eruption":["burn",30],"searing-shot":["burn",30],"scorching-sands":["burn",30],"ice-burn":["burn",30],"blue-flare":["burn",20],"sandsear-storm":["burn",20],"freeze-shock":["paralysis",30],"bolt-strike":["paralysis",20],"force-palm":["paralysis",30],"wildbolt-storm":["paralysis",20],"relic-song":["sleep",10],"chatter":["confusion",100],"rock-climb":["confusion",20],"signal-beam":["confusion",10],"axe-kick":["confusion",30],"poison-jab":["poison",30],"poison-fang":["poison",50],"cross-poison":["poison",10],"gunk-shot":["poison",30],"sludge-wave":["poison",10],"poison-tail":["poison",10],"toxic":["poison",90],"ice-fang":["freeze",10],"freeze-dry":["freeze",10],"dynamic-punch":["confusion",100],"hurricane":["confusion",30],"water-pulse":["confusion",20],"thunder-shock":["paralysis",10],"thunder-punch":["paralysis",10],"thunderbolt":["paralysis",10],"thunder":["paralysis",30],"spark":["paralysis",30],"zap-cannon":["paralysis",100],"body-slam":["paralysis",30],"lick":["paralysis",30],"poison-sting":["poison",30],"sludge":["poison",30],"sludge-bomb":["poison",30],"smog":["poison",40],"twineedle":["poison",20],"ice-beam":["freeze",10],"ice-punch":["freeze",10],"blizzard":["freeze",10],"powder-snow":["freeze",10],"confusion":["confusion",10],"psybeam":["confusion",10],"dizzy-punch":["confusion",20],"tri-attack":["tri",20],"sleep-powder":["sleep",75],"spore":["sleep",100],"hypnosis":["sleep",60],"sing":["sleep",55],"lovely-kiss":["sleep",75],"dark-void":["sleep",60],"stun-spore":["paralysis",75],"thunder-wave":["paralysis",100],"glare":["paralysis",75],"poison-powder":["poison",75],"poison-gas":["poison",55],"confuse-ray":["confusion",100],"supersonic":["confusion",55],"sweet-kiss":["confusion",75]},"moves":{"vine-whip":{"type":"grass","cat":"phys","power":45,"acc":100},"growl":{"type":"normal","cat":"status","power":0,"acc":100},"pin-missile":{"type":"bug","cat":"phys","power":25,"acc":95},"leech-seed":{"type":"grass","cat":"status","power":0,"acc":90},"rollout":{"type":"rock","cat":"phys","power":30,"acc":90},"take-down":{"type":"normal","cat":"phys","power":90,"acc":85},"bite":{"type":"dark","cat":"phys","power":60,"acc":100},"wood-hammer":{"type":"grass","cat":"phys","power":120,"acc":100},"seed-bomb":{"type":"grass","cat":"phys","power":80,"acc":100},"pain-split":{"type":"normal","cat":"status","power":0,"acc":100},"mud-shot":{"type":"ground","cat":"spec","power":55,"acc":95},"body-slam":{"type":"normal","cat":"phys","power":85,"acc":100},"spiky-shield":{"type":"grass","cat":"status","power":0,"acc":100},"bulk-up":{"type":"fighting","cat":"status","power":0,"acc":100},"giga-impact":{"type":"normal","cat":"phys","power":150,"acc":90},"ember":{"type":"fire","cat":"spec","power":40,"acc":100},"scratch":{"type":"normal","cat":"phys","power":40,"acc":100},"tail-whip":{"type":"normal","cat":"status","power":0,"acc":100},"flame-charge":{"type":"fire","cat":"phys","power":50,"acc":100},"howl":{"type":"normal","cat":"status","power":0,"acc":100},"fire-spin":{"type":"fire","cat":"spec","power":35,"acc":85},"psyshock":{"type":"psychic","cat":"spec","power":80,"acc":100},"light-screen":{"type":"psychic","cat":"status","power":0,"acc":100},"psychic":{"type":"psychic","cat":"spec","power":90,"acc":100},"flamethrower":{"type":"fire","cat":"spec","power":90,"acc":100},"psybeam":{"type":"psychic","cat":"spec","power":65,"acc":100},"will-o-wisp":{"type":"fire","cat":"status","power":0,"acc":85},"fire-blast":{"type":"fire","cat":"spec","power":110,"acc":85},"mystical-fire":{"type":"fire","cat":"spec","power":75,"acc":100},"quick-attack":{"type":"normal","cat":"phys","power":40,"acc":100},"sunny-day":{"type":"fire","cat":"status","power":0,"acc":100},"pound":{"type":"normal","cat":"phys","power":40,"acc":100},"magic-room":{"type":"psychic","cat":"status","power":0,"acc":100},"lick":{"type":"ghost","cat":"phys","power":30,"acc":100},"water-gun":{"type":"water","cat":"spec","power":40,"acc":100},"smokescreen":{"type":"normal","cat":"status","power":0,"acc":100},"water-pulse":{"type":"water","cat":"spec","power":60,"acc":100},"smack-down":{"type":"rock","cat":"phys","power":50,"acc":100},"fling":{"type":"dark","cat":"phys","power":0,"acc":100},"round":{"type":"normal","cat":"spec","power":60,"acc":100},"bounce":{"type":"flying","cat":"phys","power":85,"acc":85},"double-team":{"type":"normal","cat":"status","power":0,"acc":100},"substitute":{"type":"normal","cat":"status","power":0,"acc":100},"shadow-sneak":{"type":"ghost","cat":"phys","power":40,"acc":100},"water-shuriken":{"type":"water","cat":"spec","power":15,"acc":100},"spikes":{"type":"ground","cat":"status","power":0,"acc":100},"hydro-pump":{"type":"water","cat":"spec","power":110,"acc":80},"aerial-ace":{"type":"flying","cat":"phys","power":60,"acc":100},"extrasensory":{"type":"psychic","cat":"spec","power":80,"acc":100},"laser-focus":{"type":"normal","cat":"status","power":0,"acc":100},"flail":{"type":"normal","cat":"phys","power":0,"acc":100},"leer":{"type":"normal","cat":"status","power":0,"acc":100},"double-kick":{"type":"fighting","cat":"phys","power":30,"acc":100},"mud-slap":{"type":"ground","cat":"spec","power":20,"acc":100},"tackle":{"type":"normal","cat":"phys","power":40,"acc":100},"bulldoze":{"type":"ground","cat":"phys","power":60,"acc":100},"swords-dance":{"type":"normal","cat":"status","power":0,"acc":100},"super-fang":{"type":"normal","cat":"phys","power":0,"acc":90},"dig":{"type":"ground","cat":"phys","power":80,"acc":100},"earthquake":{"type":"ground","cat":"phys","power":100,"acc":100},"hammer-arm":{"type":"fighting","cat":"phys","power":100,"acc":90},"peck":{"type":"flying","cat":"phys","power":35,"acc":100},"steel-wing":{"type":"steel","cat":"phys","power":70,"acc":90},"tailwind":{"type":"flying","cat":"status","power":0,"acc":100},"fly":{"type":"flying","cat":"phys","power":90,"acc":95},"agility":{"type":"psychic","cat":"status","power":0,"acc":100},"brave-bird":{"type":"flying","cat":"phys","power":120,"acc":100},"roost":{"type":"flying","cat":"status","power":0,"acc":100},"bug-bite":{"type":"bug","cat":"phys","power":60,"acc":100},"stun-spore":{"type":"grass","cat":"status","power":0,"acc":75},"acrobatics":{"type":"flying","cat":"phys","power":55,"acc":100},"string-shot":{"type":"bug","cat":"status","power":0,"acc":95},"protect":{"type":"normal","cat":"status","power":0,"acc":100},"draining-kiss":{"type":"fairy","cat":"spec","power":50,"acc":100},"quiver-dance":{"type":"bug","cat":"status","power":0,"acc":100},"hurricane":{"type":"flying","cat":"spec","power":110,"acc":70},"gust":{"type":"flying","cat":"spec","power":40,"acc":100},"supersonic":{"type":"normal","cat":"status","power":0,"acc":55},"bug-buzz":{"type":"bug","cat":"spec","power":90,"acc":100},"safeguard":{"type":"normal","cat":"status","power":0,"acc":100},"noble-roar":{"type":"normal","cat":"status","power":0,"acc":100},"fire-fang":{"type":"fire","cat":"phys","power":65,"acc":95},"work-up":{"type":"normal","cat":"status","power":0,"acc":100},"endeavor":{"type":"normal","cat":"phys","power":0,"acc":100},"headbutt":{"type":"normal","cat":"phys","power":70,"acc":100},"echoed-voice":{"type":"normal","cat":"spec","power":40,"acc":100},"crunch":{"type":"dark","cat":"phys","power":80,"acc":100},"fairy-wind":{"type":"fairy","cat":"spec","power":40,"acc":100},"razor-leaf":{"type":"grass","cat":"phys","power":55,"acc":95},"overheat":{"type":"fire","cat":"spec","power":130,"acc":90},"hyper-voice":{"type":"normal","cat":"spec","power":90,"acc":100},"incinerate":{"type":"fire","cat":"spec","power":60,"acc":100},"magical-leaf":{"type":"grass","cat":"spec","power":60,"acc":100},"grassy-terrain":{"type":"grass","cat":"status","power":0,"acc":100},"petal-blizzard":{"type":"grass","cat":"phys","power":90,"acc":100},"misty-terrain":{"type":"fairy","cat":"status","power":0,"acc":100},"wish":{"type":"normal","cat":"status","power":0,"acc":100},"synthesis":{"type":"grass","cat":"status","power":0,"acc":100},"moonblast":{"type":"fairy","cat":"spec","power":95,"acc":100},"petal-dance":{"type":"grass","cat":"spec","power":120,"acc":100},"worry-seed":{"type":"grass","cat":"status","power":0,"acc":100},"solar-beam":{"type":"grass","cat":"spec","power":120,"acc":100},"growth":{"type":"normal","cat":"status","power":0,"acc":100},"leaf-blade":{"type":"grass","cat":"phys","power":90,"acc":100},"horn-leech":{"type":"grass","cat":"phys","power":75,"acc":100},"double-edge":{"type":"normal","cat":"phys","power":120,"acc":100},"milk-drink":{"type":"normal","cat":"status","power":0,"acc":100},"circle-throw":{"type":"fighting","cat":"phys","power":60,"acc":90},"arm-thrust":{"type":"fighting","cat":"phys","power":15,"acc":100},"taunt":{"type":"dark","cat":"status","power":0,"acc":100},"parting-shot":{"type":"dark","cat":"status","power":0,"acc":100},"slash":{"type":"normal","cat":"phys","power":70,"acc":100},"vital-throw":{"type":"fighting","cat":"phys","power":70,"acc":100},"odor-sleuth":{"type":"normal","cat":"status","power":0,"acc":100},"low-sweep":{"type":"fighting","cat":"phys","power":65,"acc":100},"entrainment":{"type":"normal","cat":"status","power":0,"acc":100},"night-slash":{"type":"dark","cat":"phys","power":70,"acc":100},"sand-attack":{"type":"ground","cat":"status","power":0,"acc":100},"baby-doll-eyes":{"type":"fairy","cat":"status","power":0,"acc":100},"retaliate":{"type":"normal","cat":"phys","power":70,"acc":100},"charm":{"type":"fairy","cat":"status","power":0,"acc":100},"sucker-punch":{"type":"dark","cat":"phys","power":70,"acc":100},"fake-out":{"type":"normal","cat":"phys","power":40,"acc":100},"disarming-voice":{"type":"fairy","cat":"spec","power":40,"acc":100},"cotton-guard":{"type":"grass","cat":"status","power":0,"acc":100},"reflect":{"type":"psychic","cat":"status","power":0,"acc":100},"confusion":{"type":"psychic","cat":"spec","power":50,"acc":100},"fury-cutter":{"type":"bug","cat":"phys","power":40,"acc":95},"role-play":{"type":"psychic","cat":"status","power":0,"acc":100},"covet":{"type":"normal","cat":"phys","power":60,"acc":100},"imprison":{"type":"psychic","cat":"status","power":0,"acc":100},"helping-hand":{"type":"normal","cat":"status","power":0,"acc":100},"autotomize":{"type":"steel","cat":"status","power":0,"acc":100},"quick-guard":{"type":"fighting","cat":"status","power":0,"acc":100},"metal-sound":{"type":"steel","cat":"status","power":0,"acc":85},"power-trick":{"type":"psychic","cat":"status","power":0,"acc":100},"iron-head":{"type":"steel","cat":"phys","power":80,"acc":100},"iron-defense":{"type":"steel","cat":"status","power":0,"acc":100},"sweet-kiss":{"type":"fairy","cat":"status","power":0,"acc":75},"sweet-scent":{"type":"normal","cat":"status","power":0,"acc":100},"kings-shield":{"type":"steel","cat":"status","power":0,"acc":100},"attract":{"type":"normal","cat":"status","power":0,"acc":100},"aromatherapy":{"type":"grass","cat":"status","power":0,"acc":100},"skill-swap":{"type":"psychic","cat":"status","power":0,"acc":100},"sacred-sword":{"type":"fighting","cat":"phys","power":90,"acc":100},"calm-mind":{"type":"psychic","cat":"status","power":0,"acc":100},"play-nice":{"type":"normal","cat":"status","power":0,"acc":100},"cotton-spore":{"type":"grass","cat":"status","power":0,"acc":100},"fake-tears":{"type":"dark","cat":"status","power":0,"acc":100},"psych-up":{"type":"normal","cat":"status","power":0,"acc":100},"play-rough":{"type":"fairy","cat":"phys","power":90,"acc":90},"energy-ball":{"type":"grass","cat":"spec","power":90,"acc":100},"pluck":{"type":"flying","cat":"phys","power":60,"acc":100},"psycho-cut":{"type":"psychic","cat":"phys","power":70,"acc":100},"wrap":{"type":"normal","cat":"phys","power":15,"acc":90},"switcheroo":{"type":"dark","cat":"status","power":0,"acc":100},"payback":{"type":"dark","cat":"phys","power":50,"acc":100},"swagger":{"type":"normal","cat":"status","power":0,"acc":85},"topsy-turvy":{"type":"dark","cat":"status","power":0,"acc":100},"hypnosis":{"type":"psychic","cat":"status","power":0,"acc":60},"foul-play":{"type":"dark","cat":"phys","power":95,"acc":100},"sticky-web":{"type":"bug","cat":"status","power":0,"acc":100},"superpower":{"type":"fighting","cat":"phys","power":120,"acc":100},"withdraw":{"type":"water","cat":"status","power":0,"acc":100},"razor-shell":{"type":"water","cat":"phys","power":75,"acc":95},"fury-swipes":{"type":"normal","cat":"phys","power":18,"acc":80},"shell-smash":{"type":"normal","cat":"status","power":0,"acc":100},"rock-polish":{"type":"rock","cat":"status","power":0,"acc":100},"hone-claws":{"type":"dark","cat":"status","power":0,"acc":100},"ancient-power":{"type":"rock","cat":"spec","power":60,"acc":100},"acid":{"type":"poison","cat":"spec","power":40,"acc":100},"poison-tail":{"type":"poison","cat":"phys","power":50,"acc":100},"dragon-pulse":{"type":"dragon","cat":"spec","power":85,"acc":100},"stone-edge":{"type":"rock","cat":"phys","power":100,"acc":80},"toxic":{"type":"poison","cat":"status","power":0,"acc":90},"cross-chop":{"type":"fighting","cat":"phys","power":100,"acc":80},"aqua-tail":{"type":"water","cat":"phys","power":90,"acc":90},"aura-sphere":{"type":"fighting","cat":"spec","power":80,"acc":100},"sludge-bomb":{"type":"poison","cat":"spec","power":90,"acc":100},"outrage":{"type":"dragon","cat":"phys","power":120,"acc":100},"vice-grip":{"type":"normal","cat":"phys","power":55,"acc":100},"splash":{"type":"normal","cat":"status","power":0,"acc":100},"muddy-water":{"type":"water","cat":"spec","power":90,"acc":85},"crabhammer":{"type":"water","cat":"phys","power":100,"acc":90},"aqua-jet":{"type":"water","cat":"phys","power":40,"acc":100},"charge":{"type":"electric","cat":"status","power":0,"acc":100},"thunder-shock":{"type":"electric","cat":"spec","power":40,"acc":100},"volt-switch":{"type":"electric","cat":"spec","power":70,"acc":100},"electrify":{"type":"electric","cat":"status","power":0,"acc":100},"thunder-wave":{"type":"electric","cat":"status","power":0,"acc":90},"thunderbolt":{"type":"electric","cat":"spec","power":90,"acc":100},"parabolic-charge":{"type":"electric","cat":"spec","power":65,"acc":100},"dragon-tail":{"type":"dragon","cat":"phys","power":60,"acc":90},"thunder":{"type":"electric","cat":"spec","power":110,"acc":70},"dragon-claw":{"type":"dragon","cat":"phys","power":80,"acc":100},"thrash":{"type":"normal","cat":"phys","power":120,"acc":100},"stomp":{"type":"normal","cat":"phys","power":65,"acc":100},"roar":{"type":"normal","cat":"status","power":0,"acc":100},"horn-drill":{"type":"normal","cat":"phys","power":0,"acc":30},"head-smash":{"type":"rock","cat":"phys","power":150,"acc":80},"powder-snow":{"type":"ice","cat":"spec","power":40,"acc":100},"rock-slide":{"type":"rock","cat":"phys","power":75,"acc":90},"icy-wind":{"type":"ice","cat":"spec","power":55,"acc":95},"aurora-beam":{"type":"ice","cat":"spec","power":65,"acc":100},"freeze-dry":{"type":"ice","cat":"spec","power":70,"acc":100},"encore":{"type":"normal","cat":"status","power":0,"acc":100},"mist":{"type":"ice","cat":"status","power":0,"acc":100},"hail":{"type":"ice","cat":"status","power":0,"acc":100},"nature-power":{"type":"normal","cat":"status","power":0,"acc":100},"ice-beam":{"type":"ice","cat":"spec","power":90,"acc":100},"swift":{"type":"normal","cat":"spec","power":60,"acc":100},"last-resort":{"type":"normal","cat":"phys","power":140,"acc":100},"blizzard":{"type":"ice","cat":"spec","power":110,"acc":70},"wing-attack":{"type":"flying","cat":"phys","power":60,"acc":100},"hyper-beam":{"type":"normal","cat":"spec","power":150,"acc":90},"detect":{"type":"fighting","cat":"status","power":0,"acc":100},"flying-press":{"type":"fighting","cat":"phys","power":100,"acc":95},"brick-break":{"type":"fighting","cat":"phys","power":75,"acc":100},"nuzzle":{"type":"electric","cat":"phys","power":20,"acc":100},"feather-dance":{"type":"flying","cat":"status","power":0,"acc":100},"sky-attack":{"type":"flying","cat":"phys","power":140,"acc":90},"high-jump-kick":{"type":"fighting","cat":"phys","power":130,"acc":90},"harden":{"type":"normal","cat":"status","power":0,"acc":100},"discharge":{"type":"electric","cat":"spec","power":80,"acc":100},"snore":{"type":"normal","cat":"spec","power":50,"acc":100},"power-gem":{"type":"rock","cat":"spec","power":80,"acc":100},"rest":{"type":"psychic","cat":"status","power":0,"acc":100},"guard-split":{"type":"psychic","cat":"status","power":0,"acc":100},"stealth-rock":{"type":"rock","cat":"status","power":0,"acc":100},"absorb":{"type":"grass","cat":"spec","power":20,"acc":100},"curse":{"type":"ghost","cat":"status","power":0,"acc":100},"dragon-breath":{"type":"dragon","cat":"spec","power":60,"acc":100},"rain-dance":{"type":"water","cat":"status","power":0,"acc":100},"acid-spray":{"type":"poison","cat":"spec","power":40,"acc":100},"astonish":{"type":"ghost","cat":"phys","power":30,"acc":100},"power-whip":{"type":"grass","cat":"phys","power":120,"acc":85},"torment":{"type":"dark","cat":"status","power":0,"acc":100},"recycle":{"type":"normal","cat":"status","power":0,"acc":100},"fairy-lock":{"type":"fairy","cat":"status","power":0,"acc":100},"flash-cannon":{"type":"steel","cat":"spec","power":80,"acc":100},"confuse-ray":{"type":"ghost","cat":"status","power":0,"acc":100},"hex":{"type":"ghost","cat":"spec","power":65,"acc":100},"branch-poke":{"type":"grass","cat":"phys","power":40,"acc":100},"forests-curse":{"type":"grass","cat":"status","power":0,"acc":100},"trick-or-treat":{"type":"ghost","cat":"status","power":0,"acc":100},"shadow-claw":{"type":"ghost","cat":"phys","power":70,"acc":100},"scary-face":{"type":"normal","cat":"status","power":0,"acc":100},"destiny-bond":{"type":"ghost","cat":"status","power":0,"acc":100},"ingrain":{"type":"grass","cat":"status","power":0,"acc":100},"bullet-seed":{"type":"grass","cat":"phys","power":25,"acc":100},"phantom-force":{"type":"ghost","cat":"phys","power":90,"acc":100},"avalanche":{"type":"ice","cat":"phys","power":60,"acc":100},"ice-fang":{"type":"ice","cat":"phys","power":65,"acc":95},"trick":{"type":"psychic","cat":"status","power":0,"acc":100},"recover":{"type":"normal","cat":"status","power":0,"acc":100},"rapid-spin":{"type":"normal","cat":"phys","power":50,"acc":100},"shadow-ball":{"type":"ghost","cat":"spec","power":80,"acc":100},"icicle-crash":{"type":"ice","cat":"phys","power":85,"acc":90},"air-cutter":{"type":"flying","cat":"spec","power":60,"acc":95},"whirlwind":{"type":"normal","cat":"status","power":0,"acc":100},"screech":{"type":"normal","cat":"status","power":0,"acc":85},"air-slash":{"type":"flying","cat":"spec","power":75,"acc":95},"boomburst":{"type":"normal","cat":"spec","power":140,"acc":100},"heal-pulse":{"type":"psychic","cat":"status","power":0,"acc":100},"geomancy":{"type":"fairy","cat":"spec","power":100,"acc":100},"megahorn":{"type":"bug","cat":"phys","power":120,"acc":85},"close-combat":{"type":"fighting","cat":"phys","power":120,"acc":100},"gravity":{"type":"psychic","cat":"status","power":0,"acc":100},"snarl":{"type":"dark","cat":"spec","power":55,"acc":95},"disable":{"type":"normal","cat":"status","power":0,"acc":100},"dragon-rush":{"type":"dragon","cat":"phys","power":100,"acc":75},"oblivion-wing":{"type":"flying","cat":"spec","power":80,"acc":100},"dark-pulse":{"type":"dark","cat":"spec","power":80,"acc":100},"focus-blast":{"type":"fighting","cat":"spec","power":120,"acc":70},"thousand-arrows":{"type":"ground","cat":"phys","power":90,"acc":100},"core-enforcer":{"type":"dragon","cat":"spec","power":100,"acc":100},"bind":{"type":"normal","cat":"phys","power":15,"acc":85},"haze":{"type":"ice","cat":"status","power":0,"acc":100},"glare":{"type":"normal","cat":"status","power":0,"acc":100},"lands-wrath":{"type":"ground","cat":"phys","power":90,"acc":100},"coil":{"type":"poison","cat":"status","power":0,"acc":100},"thousand-waves":{"type":"ground","cat":"phys","power":90,"acc":100},"sandstorm":{"type":"rock","cat":"status","power":0,"acc":100},"diamond-storm":{"type":"rock","cat":"phys","power":100,"acc":95},"power-split":{"type":"psychic","cat":"status","power":0,"acc":100},"ally-switch":{"type":"psychic","cat":"status","power":0,"acc":100},"steam-eruption":{"type":"water","cat":"spec","power":110,"acc":95},"trick-room":{"type":"psychic","cat":"status","power":0,"acc":100},"wonder-room":{"type":"psychic","cat":"status","power":0,"acc":100},"scald":{"type":"water","cat":"spec","power":80,"acc":100},"hyperspace-hole":{"type":"psychic","cat":"spec","power":80,"acc":100},"hyperspace-fury":{"type":"dark","cat":"phys","power":100,"acc":100},"explosion":{"type":"normal","cat":"phys","power":250,"acc":100},"weather-ball":{"type":"normal","cat":"spec","power":50,"acc":100},"nasty-plot":{"type":"dark","cat":"status","power":0,"acc":100},"zen-headbutt":{"type":"psychic","cat":"phys","power":80,"acc":90},"struggle":{"type":"normal","cat":"phys","power":50,"acc":100},"flare-blitz":{"type":"fire","cat":"phys","power":120,"acc":100},"focus-energy":{"type":"normal","cat":"status","power":0,"acc":100},"inferno":{"type":"fire","cat":"spec","power":100,"acc":50},"stored-power":{"type":"psychic","cat":"spec","power":20,"acc":100},"endure":{"type":"normal","cat":"status","power":0,"acc":100},"reversal":{"type":"fighting","cat":"phys","power":0,"acc":100},"final-gambit":{"type":"fighting","cat":"spec","power":0,"acc":100},"giga-drain":{"type":"grass","cat":"spec","power":75,"acc":100},"slam":{"type":"normal","cat":"phys","power":80,"acc":75},"mega-drain":{"type":"grass","cat":"spec","power":40,"acc":100},"gastro-acid":{"type":"poison","cat":"status","power":0,"acc":100},"leaf-storm":{"type":"grass","cat":"spec","power":130,"acc":90},"defense-curl":{"type":"normal","cat":"status","power":0,"acc":100},"smog":{"type":"poison","cat":"spec","power":30,"acc":70},"heat-crash":{"type":"fire","cat":"phys","power":0,"acc":100},"soak":{"type":"water","cat":"status","power":0,"acc":100},"assurance":{"type":"dark","cat":"phys","power":60,"acc":100},"bide":{"type":"normal","cat":"phys","power":0,"acc":100},"v-create":{"type":"fire","cat":"phys","power":180,"acc":95},"searing-shot":{"type":"fire","cat":"spec","power":100,"acc":100},"after-you":{"type":"normal","cat":"status","power":0,"acc":100},"hyper-fang":{"type":"normal","cat":"phys","power":80,"acc":90},"baton-pass":{"type":"normal","cat":"status","power":0,"acc":100},"yawn":{"type":"normal","cat":"status","power":0,"acc":100},"grass-knot":{"type":"grass","cat":"spec","power":0,"acc":100},"natural-gift":{"type":"normal","cat":"phys","power":0,"acc":100},"flame-burst":{"type":"fire","cat":"spec","power":70,"acc":100},"amnesia":{"type":"psychic","cat":"status","power":0,"acc":100},"water-sport":{"type":"water","cat":"status","power":0,"acc":100},"moonlight":{"type":"fairy","cat":"status","power":0,"acc":100},"magic-coat":{"type":"psychic","cat":"status","power":0,"acc":100},"future-sight":{"type":"psychic","cat":"spec","power":120,"acc":100},"dream-eater":{"type":"psychic","cat":"spec","power":100,"acc":100},"mean-look":{"type":"normal","cat":"status","power":0,"acc":100},"shock-wave":{"type":"electric","cat":"spec","power":60,"acc":100},"spark":{"type":"electric","cat":"phys","power":65,"acc":100},"wild-charge":{"type":"electric","cat":"phys","power":90,"acc":100},"rock-blast":{"type":"rock","cat":"phys","power":25,"acc":90},"simple-beam":{"type":"normal","cat":"status","power":0,"acc":100},"brine":{"type":"water","cat":"spec","power":65,"acc":100},"crush-claw":{"type":"normal","cat":"phys","power":75,"acc":95},"drill-run":{"type":"ground","cat":"phys","power":80,"acc":95},"metal-claw":{"type":"steel","cat":"phys","power":50,"acc":95},"fissure":{"type":"ground","cat":"phys","power":0,"acc":30},"low-kick":{"type":"fighting","cat":"phys","power":0,"acc":100},"rock-throw":{"type":"rock","cat":"phys","power":50,"acc":90},"dynamic-punch":{"type":"fighting","cat":"phys","power":100,"acc":50},"bubble-beam":{"type":"water","cat":"spec","power":65,"acc":100},"aqua-ring":{"type":"water","cat":"status","power":0,"acc":100},"uproar":{"type":"normal","cat":"spec","power":90,"acc":100},"life-dew":{"type":"water","cat":"status","power":0,"acc":100},"drain-punch":{"type":"fighting","cat":"phys","power":75,"acc":100},"focus-punch":{"type":"fighting","cat":"phys","power":150,"acc":100},"wide-guard":{"type":"rock","cat":"status","power":0,"acc":100},"revenge":{"type":"fighting","cat":"phys","power":60,"acc":100},"storm-throw":{"type":"fighting","cat":"phys","power":60,"acc":100},"seismic-toss":{"type":"fighting","cat":"phys","power":0,"acc":100},"rock-smash":{"type":"fighting","cat":"phys","power":40,"acc":100},"counter":{"type":"fighting","cat":"phys","power":0,"acc":100},"fell-stinger":{"type":"bug","cat":"phys","power":50,"acc":100},"poison-sting":{"type":"poison","cat":"phys","power":15,"acc":100},"venoshock":{"type":"poison","cat":"spec","power":65,"acc":100},"venom-drench":{"type":"poison","cat":"status","power":0,"acc":100},"poison-powder":{"type":"poison","cat":"status","power":0,"acc":75},"sleep-powder":{"type":"grass","cat":"status","power":0,"acc":75},"wave-crash":{"type":"water","cat":"phys","power":120,"acc":100},"sand-tomb":{"type":"ground","cat":"phys","power":35,"acc":85},"struggle-bug":{"type":"bug","cat":"spec","power":50,"acc":100},"belly-drum":{"type":"normal","cat":"status","power":0,"acc":100},"fire-punch":{"type":"fire","cat":"phys","power":75,"acc":100},"x-scissor":{"type":"bug","cat":"phys","power":80,"acc":100},"acupressure":{"type":"normal","cat":"status","power":0,"acc":100},"rock-wrecker":{"type":"rock","cat":"phys","power":150,"acc":90},"beat-up":{"type":"dark","cat":"phys","power":0,"acc":100},"cosmic-power":{"type":"psychic","cat":"status","power":0,"acc":100},"facade":{"type":"normal","cat":"phys","power":70,"acc":100},"night-shade":{"type":"ghost","cat":"spec","power":0,"acc":100},"crafty-shield":{"type":"fairy","cat":"status","power":0,"acc":100},"power-trip":{"type":"dark","cat":"phys","power":20,"acc":100},"u-turn":{"type":"bug","cat":"phys","power":70,"acc":100},"poison-gas":{"type":"poison","cat":"status","power":0,"acc":90},"stockpile":{"type":"normal","cat":"status","power":0,"acc":100},"toxic-spikes":{"type":"poison","cat":"status","power":0,"acc":100},"swallow":{"type":"normal","cat":"status","power":0,"acc":100},"sludge":{"type":"poison","cat":"spec","power":65,"acc":100},"belch":{"type":"poison","cat":"spec","power":120,"acc":90},"gunk-shot":{"type":"poison","cat":"phys","power":120,"acc":80},"night-daze":{"type":"dark","cat":"spec","power":85,"acc":95},"knock-off":{"type":"dark","cat":"phys","power":65,"acc":100},"sing":{"type":"normal","cat":"status","power":0,"acc":55},"tail-slap":{"type":"normal","cat":"phys","power":25,"acc":85},"flatter":{"type":"dark","cat":"status","power":0,"acc":100},"tickle":{"type":"normal","cat":"status","power":0,"acc":100},"defog":{"type":"flying","cat":"status","power":0,"acc":100},"grudge":{"type":"ghost","cat":"status","power":0,"acc":100},"acid-armor":{"type":"poison","cat":"status","power":0,"acc":100},"mirror-coat":{"type":"psychic","cat":"spec","power":0,"acc":100},"metal-burst":{"type":"steel","cat":"phys","power":0,"acc":100},"clear-smog":{"type":"poison","cat":"spec","power":50,"acc":100},"false-swipe":{"type":"normal","cat":"phys","power":40,"acc":100},"rage-powder":{"type":"bug","cat":"status","power":0,"acc":100},"spore":{"type":"grass","cat":"status","power":0,"acc":100},"water-spout":{"type":"water","cat":"spec","power":150,"acc":100},"whirlpool":{"type":"water","cat":"spec","power":35,"acc":85},"healing-wish":{"type":"psychic","cat":"status","power":0,"acc":100},"electro-ball":{"type":"electric","cat":"spec","power":0,"acc":100},"electroweb":{"type":"electric","cat":"spec","power":55,"acc":95},"self-destruct":{"type":"normal","cat":"phys","power":200,"acc":100},"gyro-ball":{"type":"steel","cat":"phys","power":0,"acc":100},"charge-beam":{"type":"electric","cat":"spec","power":50,"acc":90},"gear-grind":{"type":"steel","cat":"phys","power":50,"acc":85},"shift-gear":{"type":"steel","cat":"status","power":0,"acc":100},"lock-on":{"type":"normal","cat":"status","power":0,"acc":100},"zap-cannon":{"type":"electric","cat":"spec","power":120,"acc":50},"teleport":{"type":"psychic","cat":"status","power":0,"acc":100},"minimize":{"type":"normal","cat":"status","power":0,"acc":100},"icicle-spear":{"type":"ice","cat":"phys","power":25,"acc":100},"breaking-swipe":{"type":"dragon","cat":"phys","power":60,"acc":100},"dragon-dance":{"type":"dragon","cat":"status","power":0,"acc":100},"sheer-cold":{"type":"ice","cat":"spec","power":0,"acc":30},"guillotine":{"type":"normal","cat":"phys","power":0,"acc":30},"electric-terrain":{"type":"electric","cat":"status","power":0,"acc":100},"memento":{"type":"dark","cat":"status","power":0,"acc":100},"snowscape":{"type":"ice","cat":"status","power":0,"acc":100},"guard-swap":{"type":"psychic","cat":"status","power":0,"acc":100},"ice-shard":{"type":"ice","cat":"phys","power":40,"acc":100},"power-swap":{"type":"psychic","cat":"status","power":0,"acc":100},"shadow-punch":{"type":"ghost","cat":"phys","power":60,"acc":100},"mega-punch":{"type":"normal","cat":"phys","power":80,"acc":85},"fury-attack":{"type":"normal","cat":"phys","power":15,"acc":85},"throat-chop":{"type":"dark","cat":"phys","power":80,"acc":100},"horn-attack":{"type":"normal","cat":"phys","power":65,"acc":100},"heavy-slam":{"type":"steel","cat":"phys","power":0,"acc":100},"bone-rush":{"type":"ground","cat":"phys","power":25,"acc":90},"fire-lash":{"type":"fire","cat":"phys","power":80,"acc":100},"spit-up":{"type":"normal","cat":"spec","power":0,"acc":100},"flame-wheel":{"type":"fire","cat":"phys","power":60,"acc":100},"leech-life":{"type":"bug","cat":"phys","power":80,"acc":100},"heat-wave":{"type":"fire","cat":"spec","power":95,"acc":90},"wildbolt-storm":{"type":"electric","cat":"spec","power":100,"acc":80},"blue-flare":{"type":"fire","cat":"spec","power":130,"acc":85},"thunder-fang":{"type":"electric","cat":"phys","power":65,"acc":95},"freeze-shock":{"type":"ice","cat":"phys","power":140,"acc":90},"ice-burn":{"type":"ice","cat":"spec","power":140,"acc":90},"fusion-bolt":{"type":"electric","cat":"phys","power":100,"acc":100},"block":{"type":"normal","cat":"status","power":0,"acc":100},"frost-breath":{"type":"ice","cat":"spec","power":60,"acc":90},"rock-tomb":{"type":"rock","cat":"phys","power":60,"acc":95},"force-palm":{"type":"fighting","cat":"phys","power":60,"acc":100},"stomping-tantrum":{"type":"ground","cat":"phys","power":75,"acc":100},"secret-sword":{"type":"fighting","cat":"spec","power":85,"acc":100},"glaciate":{"type":"ice","cat":"spec","power":65,"acc":95},"teeter-dance":{"type":"normal","cat":"status","power":0,"acc":100},"head-charge":{"type":"normal","cat":"phys","power":120,"acc":100},"magnet-rise":{"type":"electric","cat":"status","power":0,"acc":100},"fusion-flare":{"type":"fire","cat":"spec","power":100,"acc":100},"bolt-strike":{"type":"electric","cat":"phys","power":130,"acc":85},"earth-power":{"type":"ground","cat":"spec","power":90,"acc":100},"sandsear-storm":{"type":"ground","cat":"spec","power":100,"acc":80},"perish-song":{"type":"normal","cat":"status","power":0,"acc":100},"bleakwind-storm":{"type":"flying","cat":"spec","power":100,"acc":80},"relic-song":{"type":"normal","cat":"spec","power":75,"acc":100},"techno-blast":{"type":"normal","cat":"spec","power":120,"acc":100},"headlong-rush":{"type":"ground","cat":"phys","power":120,"acc":100},"mach-punch":{"type":"fighting","cat":"phys","power":40,"acc":100},"slack-off":{"type":"normal","cat":"status","power":0,"acc":100},"raging-fury":{"type":"fire","cat":"phys","power":120,"acc":100},"feint":{"type":"normal","cat":"phys","power":30,"acc":100},"drill-peck":{"type":"flying","cat":"phys","power":80,"acc":100},"infestation":{"type":"bug","cat":"spec","power":20,"acc":100},"lunge":{"type":"bug","cat":"phys","power":80,"acc":100},"defend-order":{"type":"bug","cat":"status","power":0,"acc":100},"aromatic-mist":{"type":"fairy","cat":"status","power":0,"acc":100},"attack-order":{"type":"bug","cat":"phys","power":90,"acc":100},"leafage":{"type":"grass","cat":"phys","power":40,"acc":100},"morning-sun":{"type":"normal","cat":"status","power":0,"acc":100},"liquidation":{"type":"water","cat":"phys","power":85,"acc":100},"double-hit":{"type":"normal","cat":"phys","power":35,"acc":90},"comeuppance":{"type":"dark","cat":"phys","power":1,"acc":100},"tearful-look":{"type":"normal","cat":"status","power":0,"acc":100},"mimic":{"type":"normal","cat":"status","power":0,"acc":100},"copycat":{"type":"normal","cat":"status","power":0,"acc":100},"dazzling-gleam":{"type":"fairy","cat":"spec","power":80,"acc":100},"chatter":{"type":"flying","cat":"spec","power":65,"acc":100},"spite":{"type":"ghost","cat":"status","power":0,"acc":100},"confide":{"type":"normal","cat":"status","power":0,"acc":100},"metronome":{"type":"normal","cat":"status","power":0,"acc":100},"vacuum-wave":{"type":"fighting","cat":"spec","power":40,"acc":100},"extreme-speed":{"type":"normal","cat":"phys","power":80,"acc":100},"meteor-mash":{"type":"steel","cat":"phys","power":90,"acc":90},"poison-fang":{"type":"poison","cat":"phys","power":50,"acc":100},"cross-poison":{"type":"poison","cat":"phys","power":70,"acc":100},"poison-jab":{"type":"poison","cat":"phys","power":80,"acc":100},"leaf-tornado":{"type":"grass","cat":"spec","power":65,"acc":90},"ice-punch":{"type":"ice","cat":"phys","power":75,"acc":100},"thunder-punch":{"type":"electric","cat":"phys","power":75,"acc":100},"lava-plume":{"type":"fire","cat":"spec","power":80,"acc":100},"conversion":{"type":"normal","cat":"status","power":0,"acc":100},"conversion-2":{"type":"normal","cat":"status","power":0,"acc":100},"tri-attack":{"type":"normal","cat":"spec","power":80,"acc":100},"aurora-veil":{"type":"ice","cat":"status","power":0,"acc":100},"mystical-power":{"type":"psychic","cat":"spec","power":70,"acc":90},"iron-tail":{"type":"steel","cat":"phys","power":100,"acc":75},"spacial-rend":{"type":"dragon","cat":"spec","power":100,"acc":95},"roar-of-time":{"type":"dragon","cat":"spec","power":150,"acc":90},"magma-storm":{"type":"fire","cat":"spec","power":100,"acc":75},"body-press":{"type":"fighting","cat":"phys","power":80,"acc":100},"crush-grip":{"type":"normal","cat":"phys","power":0,"acc":100},"lunar-blessing":{"type":"psychic","cat":"status","power":0,"acc":100},"lunar-dance":{"type":"psychic","cat":"status","power":0,"acc":100},"shadow-force":{"type":"ghost","cat":"phys","power":120,"acc":100},"dive":{"type":"water","cat":"phys","power":80,"acc":100},"take-heart":{"type":"psychic","cat":"status","power":0,"acc":100},"tail-glow":{"type":"bug","cat":"status","power":0,"acc":100},"dark-void":{"type":"dark","cat":"status","power":0,"acc":60},"seed-flare":{"type":"grass","cat":"spec","power":120,"acc":85},"judgment":{"type":"normal","cat":"spec","power":100,"acc":100},"heart-swap":{"type":"psychic","cat":"status","power":0,"acc":100},"twister":{"type":"dragon","cat":"spec","power":40,"acc":100},"follow-me":{"type":"normal","cat":"status","power":0,"acc":100},"pay-day":{"type":"normal","cat":"phys","power":40,"acc":100},"rage-fist":{"type":"ghost","cat":"phys","power":50,"acc":100},"strength":{"type":"normal","cat":"phys","power":80,"acc":100},"dual-chop":{"type":"dragon","cat":"phys","power":40,"acc":90},"surf":{"type":"water","cat":"spec","power":90,"acc":100},"sludge-wave":{"type":"poison","cat":"spec","power":95,"acc":100},"smart-strike":{"type":"steel","cat":"phys","power":70,"acc":100},"cut":{"type":"normal","cat":"phys","power":50,"acc":95},"eerie-impulse":{"type":"electric","cat":"status","power":0,"acc":100},"bonemerang":{"type":"ground","cat":"phys","power":50,"acc":90},"axe-kick":{"type":"fighting","cat":"phys","power":120,"acc":90},"blaze-kick":{"type":"fire","cat":"phys","power":85,"acc":90},"mega-kick":{"type":"normal","cat":"phys","power":120,"acc":75},"bullet-punch":{"type":"steel","cat":"phys","power":40,"acc":100},"soft-boiled":{"type":"normal","cat":"status","power":0,"acc":100},"waterfall":{"type":"water","cat":"phys","power":80,"acc":100},"lovely-kiss":{"type":"normal","cat":"status","power":0,"acc":75},"submission":{"type":"fighting","cat":"phys","power":80,"acc":80},"raging-bull":{"type":"normal","cat":"phys","power":90,"acc":100},"transform":{"type":"normal","cat":"status","power":0,"acc":100},"high-horsepower":{"type":"ground","cat":"phys","power":95,"acc":95},"sleep-talk":{"type":"normal","cat":"status","power":0,"acc":100},"magnetic-flux":{"type":"electric","cat":"status","power":0,"acc":100},"reflect-type":{"type":"normal","cat":"status","power":0,"acc":100},"psystrike":{"type":"psychic","cat":"spec","power":100,"acc":100},"eruption":{"type":"fire","cat":"spec","power":150,"acc":100},"toxic-thread":{"type":"poison","cat":"status","power":0,"acc":100},"psycho-shift":{"type":"psychic","cat":"status","power":0,"acc":100},"twin-beam":{"type":"psychic","cat":"spec","power":40,"acc":100},"quash":{"type":"dark","cat":"status","power":0,"acc":100},"hyper-drill":{"type":"normal","cat":"phys","power":100,"acc":100},"hidden-power":{"type":"normal","cat":"spec","power":60,"acc":100},"octazooka":{"type":"water","cat":"spec","power":65,"acc":85},"present":{"type":"normal","cat":"phys","power":0,"acc":90},"sketch":{"type":"normal","cat":"status","power":0,"acc":100},"triple-kick":{"type":"fighting","cat":"phys","power":10,"acc":90},"heal-bell":{"type":"normal","cat":"status","power":0,"acc":100},"aeroblast":{"type":"flying","cat":"spec","power":100,"acc":95},"mind-reader":{"type":"normal","cat":"status","power":0,"acc":100},"sacred-fire":{"type":"fire","cat":"phys","power":100,"acc":95},"mist-ball":{"type":"psychic","cat":"spec","power":95,"acc":100},"luster-purge":{"type":"psychic","cat":"spec","power":95,"acc":100},"origin-pulse":{"type":"water","cat":"spec","power":110,"acc":85},"thief":{"type":"dark","cat":"phys","power":60,"acc":100},"precipice-blades":{"type":"ground","cat":"phys","power":120,"acc":85},"dragon-ascent":{"type":"flying","cat":"phys","power":120,"acc":100},"psycho-boost":{"type":"psychic","cat":"spec","power":140,"acc":90},"doom-desire":{"type":"steel","cat":"spec","power":140,"acc":100},"alluring-voice":{"type":"fairy","cat":"spec","power":80,"acc":100},"assist":{"type":"normal","cat":"status","power":0,"acc":100},"barrage":{"type":"normal","cat":"phys","power":15,"acc":85},"barrier":{"type":"psychic","cat":"status","power":0,"acc":100},"bestow":{"type":"normal","cat":"status","power":0,"acc":100},"bone-club":{"type":"ground","cat":"phys","power":65,"acc":85},"bubble":{"type":"water","cat":"spec","power":40,"acc":100},"burning-jealousy":{"type":"fire","cat":"spec","power":70,"acc":100},"camouflage":{"type":"normal","cat":"status","power":0,"acc":100},"captivate":{"type":"normal","cat":"status","power":0,"acc":100},"chilling-water":{"type":"water","cat":"spec","power":50,"acc":100},"chip-away":{"type":"normal","cat":"phys","power":70,"acc":100},"clamp":{"type":"water","cat":"phys","power":35,"acc":85},"comet-punch":{"type":"normal","cat":"phys","power":18,"acc":85},"constrict":{"type":"normal","cat":"phys","power":10,"acc":100},"dizzy-punch":{"type":"normal","cat":"phys","power":70,"acc":100},"double-slap":{"type":"normal","cat":"phys","power":15,"acc":85},"draco-meteor":{"type":"dragon","cat":"spec","power":130,"acc":90},"dragon-rage":{"type":"dragon","cat":"spec","power":0,"acc":100},"dual-wingbeat":{"type":"flying","cat":"phys","power":40,"acc":90},"egg-bomb":{"type":"normal","cat":"phys","power":100,"acc":75},"embargo":{"type":"dark","cat":"status","power":0,"acc":100},"expanding-force":{"type":"psychic","cat":"spec","power":80,"acc":100},"feint-attack":{"type":"dark","cat":"phys","power":60,"acc":100},"fire-pledge":{"type":"fire","cat":"spec","power":80,"acc":100},"flash":{"type":"normal","cat":"status","power":0,"acc":100},"flip-turn":{"type":"water","cat":"phys","power":60,"acc":100},"foresight":{"type":"normal","cat":"status","power":0,"acc":100},"frustration":{"type":"normal","cat":"phys","power":0,"acc":100},"grass-pledge":{"type":"grass","cat":"spec","power":80,"acc":100},"grass-whistle":{"type":"grass","cat":"status","power":0,"acc":55},"grassy-glide":{"type":"grass","cat":"phys","power":55,"acc":100},"heal-block":{"type":"psychic","cat":"status","power":0,"acc":100},"heal-order":{"type":"bug","cat":"status","power":0,"acc":100},"heart-stamp":{"type":"psychic","cat":"phys","power":60,"acc":100},"ice-spinner":{"type":"ice","cat":"phys","power":80,"acc":100},"ion-deluge":{"type":"electric","cat":"status","power":0,"acc":100},"jump-kick":{"type":"fighting","cat":"phys","power":100,"acc":95},"kinesis":{"type":"psychic","cat":"status","power":0,"acc":80},"lash-out":{"type":"dark","cat":"phys","power":75,"acc":100},"lucky-chant":{"type":"normal","cat":"status","power":0,"acc":100},"magnet-bomb":{"type":"steel","cat":"phys","power":60,"acc":100},"magnitude":{"type":"ground","cat":"phys","power":0,"acc":100},"mat-block":{"type":"fighting","cat":"status","power":0,"acc":100},"me-first":{"type":"normal","cat":"status","power":0,"acc":100},"meditate":{"type":"psychic","cat":"status","power":0,"acc":100},"meteor-beam":{"type":"rock","cat":"spec","power":120,"acc":90},"miracle-eye":{"type":"psychic","cat":"status","power":0,"acc":100},"mirror-move":{"type":"flying","cat":"status","power":0,"acc":100},"mirror-shot":{"type":"steel","cat":"spec","power":65,"acc":85},"mud-bomb":{"type":"ground","cat":"spec","power":65,"acc":85},"mud-sport":{"type":"ground","cat":"status","power":0,"acc":100},"needle-arm":{"type":"grass","cat":"phys","power":60,"acc":100},"nightmare":{"type":"ghost","cat":"status","power":0,"acc":100},"ominous-wind":{"type":"ghost","cat":"spec","power":60,"acc":100},"poltergeist":{"type":"ghost","cat":"phys","power":110,"acc":90},"pounce":{"type":"bug","cat":"phys","power":50,"acc":100},"power-up-punch":{"type":"fighting","cat":"phys","power":40,"acc":100},"psychic-fangs":{"type":"psychic","cat":"phys","power":85,"acc":100},"psychic-noise":{"type":"psychic","cat":"spec","power":75,"acc":100},"psywave":{"type":"psychic","cat":"spec","power":0,"acc":100},"punishment":{"type":"dark","cat":"phys","power":0,"acc":100},"pursuit":{"type":"dark","cat":"phys","power":40,"acc":100},"rage":{"type":"normal","cat":"phys","power":20,"acc":100},"razor-wind":{"type":"normal","cat":"spec","power":80,"acc":100},"refresh":{"type":"normal","cat":"status","power":0,"acc":100},"return":{"type":"normal","cat":"phys","power":0,"acc":100},"rock-climb":{"type":"normal","cat":"phys","power":90,"acc":85},"scale-shot":{"type":"dragon","cat":"phys","power":25,"acc":90},"scorching-sands":{"type":"ground","cat":"spec","power":70,"acc":100},"secret-power":{"type":"normal","cat":"phys","power":70,"acc":100},"sharpen":{"type":"normal","cat":"status","power":0,"acc":100},"signal-beam":{"type":"bug","cat":"spec","power":75,"acc":100},"silver-wind":{"type":"bug","cat":"spec","power":60,"acc":100},"skitter-smack":{"type":"bug","cat":"phys","power":70,"acc":90},"skull-bash":{"type":"normal","cat":"phys","power":130,"acc":100},"sky-drop":{"type":"flying","cat":"phys","power":60,"acc":100},"sky-uppercut":{"type":"fighting","cat":"phys","power":85,"acc":90},"smelling-salts":{"type":"normal","cat":"phys","power":70,"acc":100},"snatch":{"type":"dark","cat":"status","power":0,"acc":100},"solar-blade":{"type":"grass","cat":"phys","power":125,"acc":100},"sonic-boom":{"type":"normal","cat":"spec","power":0,"acc":90},"spider-web":{"type":"bug","cat":"status","power":0,"acc":100},"spike-cannon":{"type":"normal","cat":"phys","power":20,"acc":100},"steamroller":{"type":"bug","cat":"phys","power":65,"acc":100},"supercell-slam":{"type":"electric","cat":"phys","power":100,"acc":95},"synchronoise":{"type":"psychic","cat":"spec","power":120,"acc":100},"telekinesis":{"type":"psychic","cat":"status","power":0,"acc":100},"temper-flare":{"type":"fire","cat":"phys","power":75,"acc":100},"tera-blast":{"type":"normal","cat":"spec","power":80,"acc":100},"trailblaze":{"type":"grass","cat":"phys","power":50,"acc":100},"triple-axel":{"type":"ice","cat":"phys","power":20,"acc":90},"trump-card":{"type":"normal","cat":"spec","power":0,"acc":100},"twineedle":{"type":"bug","cat":"phys","power":25,"acc":100},"wake-up-slap":{"type":"fighting","cat":"phys","power":70,"acc":100},"wring-out":{"type":"normal","cat":"spec","power":0,"acc":100},"darkest-lariat":{"type":"dark","cat":"phys","power":85,"acc":100},"karate-chop":{"type":"fighting","cat":"phys","power":50,"acc":100},"powder":{"type":"bug","cat":"status","power":0,"acc":100},"judgment-fire":{"type":"fire","cat":"spec","power":100,"acc":100},"judgment-water":{"type":"water","cat":"spec","power":100,"acc":100},"judgment-grass":{"type":"grass","cat":"spec","power":100,"acc":100},"judgment-electric":{"type":"electric","cat":"spec","power":100,"acc":100},"judgment-ice":{"type":"ice","cat":"spec","power":100,"acc":100},"judgment-fighting":{"type":"fighting","cat":"spec","power":100,"acc":100},"judgment-poison":{"type":"poison","cat":"spec","power":100,"acc":100},"judgment-ground":{"type":"ground","cat":"spec","power":100,"acc":100},"judgment-flying":{"type":"flying","cat":"spec","power":100,"acc":100},"judgment-psychic":{"type":"psychic","cat":"spec","power":100,"acc":100},"judgment-bug":{"type":"bug","cat":"spec","power":100,"acc":100},"judgment-rock":{"type":"rock","cat":"spec","power":100,"acc":100},"judgment-ghost":{"type":"ghost","cat":"spec","power":100,"acc":100},"judgment-dragon":{"type":"dragon","cat":"spec","power":100,"acc":100},"judgment-dark":{"type":"dark","cat":"spec","power":100,"acc":100},"judgment-steel":{"type":"steel","cat":"spec","power":100,"acc":100},"judgment-fairy":{"type":"fairy","cat":"spec","power":100,"acc":100},"techno-blast-water":{"type":"water","cat":"spec","power":120,"acc":100},"techno-blast-electric":{"type":"electric","cat":"spec","power":120,"acc":100},"techno-blast-fire":{"type":"fire","cat":"spec","power":120,"acc":100},"techno-blast-ice":{"type":"ice","cat":"spec","power":120,"acc":100}},"cards":[{"id":1,"name":"Bulbasaur","base":1,"legend":false,"mega":false,"types":["grass","poison"],"stats":{"hp":45,"atk":49,"def":49,"spa":65,"spd":65,"spe":45},"learn":[[1,"tackle"],[6,"vine-whip"],[12,"razor-leaf"],[16,"acid-spray"],[20,"magical-leaf"],[25,"venoshock"],[30,"poison-powder"],[34,"sleep-powder"],[38,"seed-bomb"],[43,"take-down"],[48,"giga-drain"],[52,"grass-pledge"],[56,"sludge-bomb"],[65,"power-whip"],[85,"double-edge"],[89,"solar-beam"],[93,"leaf-storm"]],"wild":true,"evolves":[2]},
{"id":2,"name":"Ivysaur","base":2,"legend":false,"mega":false,"types":["grass","poison"],"stats":{"hp":60,"atk":62,"def":63,"spa":80,"spd":80,"spe":60},"learn":[[1,"tackle"],[5,"vine-whip"],[12,"razor-leaf"],[17,"acid-spray"],[21,"magical-leaf"],[25,"venoshock"],[30,"poison-powder"],[35,"sleep-powder"],[39,"seed-bomb"],[43,"take-down"],[48,"giga-drain"],[53,"grass-pledge"],[57,"sludge-bomb"],[65,"double-edge"],[85,"power-whip"],[89,"solar-beam"],[93,"leaf-storm"]],"wild":true,"evolves":[3]},
{"id":3,"name":"Venusaur","base":3,"legend":false,"mega":false,"types":["grass","poison"],"stats":{"hp":80,"atk":82,"def":83,"spa":100,"spd":100,"spe":80},"learn":[[1,"tackle"],[5,"vine-whip"],[12,"razor-leaf"],[17,"acid-spray"],[22,"magical-leaf"],[26,"venoshock"],[30,"poison-powder"],[35,"sleep-powder"],[40,"seed-bomb"],[44,"petal-blizzard"],[48,"take-down"],[53,"poison-jab"],[57,"giga-drain"],[61,"grass-pledge"],[66,"sludge-bomb"],[71,"power-whip"],[85,"double-edge"],[89,"petal-dance"],[94,"solar-beam"],[99,"leaf-storm"]],"wild":true,"evolves":[]},
{"id":4,"name":"Charmander","base":4,"legend":false,"mega":false,"types":["fire"],"stats":{"hp":39,"atk":52,"def":43,"spa":60,"spd":50,"spe":65},"learn":[[1,"scratch"],[6,"ember"],[12,"dragon-breath"],[16,"metal-claw"],[21,"flame-charge"],[26,"incinerate"],[30,"fury-swipes"],[34,"slash"],[39,"flamethrower"],[44,"inferno"],[64,"fire-blast"],[84,"overheat"]],"wild":true,"evolves":[5]},
{"id":5,"name":"Charmeleon","base":5,"legend":false,"mega":false,"types":["fire"],"stats":{"hp":58,"atk":64,"def":58,"spa":80,"spd":65,"spe":80},"learn":[[1,"scratch"],[6,"ember"],[12,"dragon-breath"],[16,"metal-claw"],[20,"incinerate"],[25,"fury-swipes"],[29,"slash"],[33,"flamethrower"],[50,"inferno"],[65,"fire-blast"],[85,"overheat"]],"wild":true,"evolves":[6]},
{"id":6,"name":"Charizard","base":6,"legend":false,"mega":false,"types":["fire","flying"],"stats":{"hp":78,"atk":84,"def":78,"spa":109,"spd":85,"spe":100},"learn":[[1,"scratch"],[5,"ember"],[12,"dragon-breath"],[16,"metal-claw"],[20,"incinerate"],[25,"fury-swipes"],[30,"slash"],[34,"flamethrower"],[50,"air-slash"],[65,"inferno"],[70,"hurricane"],[74,"fire-blast"],[85,"overheat"]],"wild":true,"evolves":[]},
{"id":7,"name":"Squirtle","base":7,"legend":false,"mega":false,"types":["water"],"stats":{"hp":44,"atk":48,"def":65,"spa":50,"spd":64,"spe":43},"learn":[[1,"tackle"],[5,"water-gun"],[10,"rapid-spin"],[15,"bite"],[19,"water-pulse"],[23,"bubble-beam"],[28,"aqua-tail"],[36,"headbutt"],[56,"hydro-pump"],[76,"wave-crash"],[85,"skull-bash"]],"wild":true,"evolves":[8]},
{"id":8,"name":"Wartortle","base":8,"legend":false,"mega":false,"types":["water"],"stats":{"hp":59,"atk":63,"def":80,"spa":65,"spd":80,"spe":58},"learn":[[1,"tackle"],[5,"water-gun"],[9,"rapid-spin"],[14,"bite"],[19,"water-pulse"],[23,"bubble-beam"],[30,"aqua-tail"],[36,"headbutt"],[56,"hydro-pump"],[76,"skull-bash"],[85,"wave-crash"]],"wild":true,"evolves":[9]},
{"id":9,"name":"Blastoise","base":9,"legend":false,"mega":false,"types":["water"],"stats":{"hp":79,"atk":83,"def":100,"spa":85,"spd":105,"spe":78},"learn":[[1,"tackle"],[6,"water-gun"],[10,"rapid-spin"],[14,"bite"],[19,"water-pulse"],[24,"bubble-beam"],[30,"aqua-tail"],[36,"headbutt"],[41,"flash-cannon"],[56,"hydro-pump"],[76,"skull-bash"],[85,"wave-crash"]],"wild":true,"evolves":[]},
{"id":10,"name":"Caterpie","base":10,"legend":false,"mega":false,"types":["bug"],"stats":{"hp":45,"atk":30,"def":35,"spa":20,"spd":20,"spe":45},"learn":[[1,"tackle"],[9,"bug-bite"]],"wild":true,"evolves":[11]},
{"id":11,"name":"Metapod","base":11,"legend":false,"mega":false,"types":["bug"],"stats":{"hp":50,"atk":20,"def":55,"spa":25,"spd":25,"spe":30},"learn":[[1,"tackle"],[9,"bug-bite"]],"wild":true,"evolves":[12]},
{"id":12,"name":"Butterfree","base":12,"legend":false,"mega":false,"types":["bug","flying"],"stats":{"hp":60,"atk":45,"def":50,"spa":90,"spd":80,"spe":70},"learn":[[1,"tackle"],[5,"supersonic"],[9,"confusion"],[14,"bug-bite"],[18,"poison-powder"],[22,"stun-spore"],[27,"sleep-powder"],[32,"struggle-bug"],[36,"psybeam"],[40,"gust"],[45,"silver-wind"],[50,"air-slash"],[54,"bug-buzz"],[58,"hurricane"]],"wild":true,"evolves":[]},
{"id":13,"name":"Weedle","base":13,"legend":false,"mega":false,"types":["bug","poison"],"stats":{"hp":40,"atk":35,"def":30,"spa":20,"spd":20,"spe":50},"learn":[[1,"poison-sting"],[9,"bug-bite"]],"wild":true,"evolves":[14]},
{"id":14,"name":"Kakuna","base":14,"legend":false,"mega":false,"types":["bug","poison"],"stats":{"hp":45,"atk":25,"def":50,"spa":25,"spd":25,"spe":35},"learn":[[1,"poison-sting"],[9,"bug-bite"]],"wild":true,"evolves":[15]},
{"id":15,"name":"Beedrill","base":15,"legend":false,"mega":false,"types":["bug","poison"],"stats":{"hp":65,"atk":90,"def":40,"spa":45,"spd":80,"spe":75},"learn":[[1,"poison-sting"],[6,"twineedle"],[11,"bug-bite"],[15,"fury-attack"],[19,"pursuit"],[24,"venoshock"],[29,"assurance"],[33,"u-turn"],[37,"x-scissor"],[42,"poison-jab"],[55,"outrage"]],"wild":true,"evolves":[]},
{"id":16,"name":"Pidgey","base":16,"legend":false,"mega":false,"types":["normal","flying"],"stats":{"hp":40,"atk":45,"def":40,"spa":35,"spd":35,"spe":56},"learn":[[1,"tackle"],[9,"gust"],[15,"swift"],[20,"pluck"],[24,"twister"],[29,"razor-wind"],[34,"headbutt"],[45,"fly"],[49,"take-down"],[65,"double-edge"],[85,"sky-attack"]],"wild":true,"evolves":[17]},
{"id":17,"name":"Pidgeotto","base":17,"legend":false,"mega":false,"types":["normal","flying"],"stats":{"hp":63,"atk":60,"def":55,"spa":50,"spd":50,"spe":71},"learn":[[1,"tackle"],[9,"gust"],[15,"swift"],[20,"pluck"],[25,"twister"],[29,"razor-wind"],[33,"headbutt"],[45,"fly"],[49,"take-down"],[65,"hurricane"],[85,"double-edge"],[90,"sky-attack"]],"wild":true,"evolves":[18]},
{"id":18,"name":"Pidgeot","base":18,"legend":false,"mega":false,"types":["normal","flying"],"stats":{"hp":83,"atk":80,"def":75,"spa":70,"spd":70,"spe":101},"learn":[[1,"tackle"],[9,"gust"],[15,"swift"],[19,"pluck"],[24,"twister"],[29,"razor-wind"],[45,"fly"],[50,"take-down"],[65,"hurricane"],[85,"double-edge"],[89,"sky-attack"]],"wild":true,"evolves":[]},
{"id":19,"name":"Rattata","base":19,"legend":false,"mega":false,"types":["normal"],"stats":{"hp":30,"atk":56,"def":35,"spa":25,"spd":35,"spe":72},"learn":[[1,"tackle"],[10,"bite"],[15,"cut"],[19,"take-down"],[24,"crunch"],[29,"super-fang"],[48,"double-edge"],[68,"skull-bash"]],"wild":true,"evolves":[20]},
{"id":20,"name":"Raticate","base":20,"legend":false,"mega":false,"types":["normal"],"stats":{"hp":55,"atk":81,"def":60,"spa":50,"spd":70,"spe":97},"learn":[[1,"tackle"],[10,"bite"],[15,"cut"],[19,"take-down"],[24,"crunch"],[34,"super-fang"],[54,"double-edge"],[74,"skull-bash"]],"wild":true,"evolves":[]},
{"id":21,"name":"Spearow","base":21,"legend":false,"mega":false,"types":["normal","flying"],"stats":{"hp":40,"atk":60,"def":30,"spa":31,"spd":31,"spe":70},"learn":[[1,"peck"],[8,"assurance"],[13,"fury-attack"],[18,"aerial-ace"],[22,"take-down"],[36,"drill-peck"],[45,"fly"],[65,"double-edge"],[85,"sky-attack"]],"wild":true,"evolves":[22]},
{"id":22,"name":"Fearow","base":22,"legend":false,"mega":false,"types":["normal","flying"],"stats":{"hp":65,"atk":90,"def":65,"spa":61,"spd":61,"spe":100},"learn":[[1,"peck"],[8,"assurance"],[12,"fury-attack"],[17,"aerial-ace"],[23,"take-down"],[41,"drill-peck"],[45,"drill-run"],[50,"fly"],[65,"double-edge"],[85,"sky-attack"]],"wild":true,"evolves":[]},
{"id":23,"name":"Ekans","base":23,"legend":false,"mega":false,"types":["poison"],"stats":{"hp":35,"atk":60,"def":44,"spa":40,"spd":54,"spe":55},"learn":[[1,"wrap"],[6,"poison-sting"],[10,"bite"],[14,"glare"],[19,"poison-tail"],[24,"poison-jab"],[28,"slam"],[33,"mud-bomb"],[38,"toxic"],[53,"gunk-shot"],[85,"belch"]],"wild":true,"evolves":[24]},
{"id":24,"name":"Arbok","base":24,"legend":false,"mega":false,"types":["poison"],"stats":{"hp":60,"atk":95,"def":69,"spa":65,"spd":79,"spe":80},"learn":[[1,"wrap"],[6,"poison-sting"],[11,"bite"],[15,"glare"],[19,"crunch"],[24,"poison-tail"],[29,"poison-jab"],[33,"slam"],[38,"mud-bomb"],[43,"toxic"],[53,"gunk-shot"],[85,"belch"]],"wild":true,"evolves":[]},
{"id":25,"name":"Pikachu","base":25,"legend":false,"mega":false,"types":["electric"],"stats":{"hp":35,"atk":55,"def":40,"spa":50,"spd":50,"spe":90},"learn":[[1,"thunder-shock"],[5,"thunder-wave"],[10,"quick-attack"],[14,"sweet-kiss"],[18,"double-kick"],[23,"electro-ball"],[28,"charge-beam"],[32,"electroweb"],[36,"shock-wave"],[41,"spark"],[46,"swift"],[50,"slam"],[54,"thunder-punch"],[59,"thunderbolt"],[64,"wild-charge"],[68,"iron-tail"],[72,"thunder"],[85,"zap-cannon"]],"wild":true,"evolves":[26]},
{"id":26,"name":"Raichu","base":26,"legend":false,"mega":false,"types":["electric"],"stats":{"hp":60,"atk":90,"def":55,"spa":90,"spd":80,"spe":110},"learn":[[1,"thunder-shock"],[5,"thunder-punch"],[10,"thunder-wave"],[15,"thunderbolt"],[19,"quick-attack"],[23,"sweet-kiss"],[28,"double-kick"],[33,"electro-ball"],[37,"swift"],[41,"slam"],[48,"iron-tail"],[65,"thunder"],[85,"zap-cannon"]],"wild":true,"evolves":[]},
{"id":27,"name":"Sandshrew","base":27,"legend":false,"mega":false,"types":["ground"],"stats":{"hp":50,"atk":75,"def":85,"spa":20,"spd":30,"spe":40},"learn":[[1,"scratch"],[5,"poison-sting"],[9,"rollout"],[14,"fury-cutter"],[19,"magnitude"],[23,"rapid-spin"],[27,"bulldoze"],[32,"fury-swipes"],[37,"slash"],[41,"stomping-tantrum"],[45,"dig"],[50,"gyro-ball"],[56,"earthquake"]],"wild":true,"evolves":[28]},
{"id":28,"name":"Sandslash","base":28,"legend":false,"mega":false,"types":["ground"],"stats":{"hp":75,"atk":100,"def":110,"spa":45,"spd":55,"spe":65},"learn":[[1,"scratch"],[6,"poison-sting"],[10,"rollout"],[14,"fury-cutter"],[19,"magnitude"],[24,"rapid-spin"],[28,"bulldoze"],[32,"fury-swipes"],[37,"stomping-tantrum"],[42,"drill-run"],[46,"slash"],[50,"crush-claw"],[55,"gyro-ball"],[65,"earthquake"]],"wild":true,"evolves":[]},
{"id":29,"name":"Nidoran♀","base":29,"legend":false,"mega":false,"types":["poison"],"stats":{"hp":55,"atk":47,"def":52,"spa":40,"spd":40,"spe":41},"learn":[[1,"poison-sting"],[6,"tackle"],[15,"venoshock"],[19,"fury-swipes"],[25,"double-kick"],[30,"super-fang"],[35,"bite"],[39,"poison-jab"],[43,"toxic"],[50,"crunch"],[55,"earth-power"]],"wild":true,"evolves":[30]},
{"id":30,"name":"Nidorina","base":30,"legend":false,"mega":false,"types":["poison"],"stats":{"hp":70,"atk":62,"def":67,"spa":55,"spd":55,"spe":56},"learn":[[1,"poison-sting"],[5,"tackle"],[15,"fury-swipes"],[20,"venoshock"],[27,"super-fang"],[31,"double-kick"],[36,"poison-jab"],[41,"bite"],[50,"toxic"],[56,"crunch"],[71,"earth-power"]],"wild":true,"evolves":[31]},
{"id":31,"name":"Nidoqueen","base":31,"legend":false,"mega":false,"types":["poison","ground"],"stats":{"hp":90,"atk":92,"def":87,"spa":75,"spd":85,"spe":76},"learn":[[1,"poison-sting"],[5,"tackle"],[15,"mud-slap"],[20,"sand-tomb"],[25,"mud-shot"],[29,"venoshock"],[34,"fury-swipes"],[39,"bulldoze"],[43,"body-slam"],[47,"super-fang"],[52,"double-kick"],[57,"stomping-tantrum"],[61,"dig"],[65,"poison-jab"],[70,"bite"],[75,"high-horsepower"],[79,"toxic"],[83,"crunch"],[88,"earthquake"],[93,"superpower"]],"wild":true,"evolves":[]},
{"id":32,"name":"Nidoran♂","base":32,"legend":false,"mega":false,"types":["poison"],"stats":{"hp":46,"atk":57,"def":40,"spa":40,"spd":40,"spe":50},"learn":[[1,"poison-sting"],[6,"tackle"],[10,"peck"],[15,"venoshock"],[20,"fury-attack"],[25,"double-kick"],[30,"horn-attack"],[40,"toxic"],[45,"sludge-bomb"],[50,"poison-jab"],[55,"earth-power"]],"wild":true,"evolves":[33]},
{"id":33,"name":"Nidorino","base":33,"legend":false,"mega":false,"types":["poison"],"stats":{"hp":61,"atk":72,"def":57,"spa":55,"spd":55,"spe":65},"learn":[[1,"poison-sting"],[6,"tackle"],[10,"peck"],[15,"fury-attack"],[20,"venoshock"],[29,"double-kick"],[36,"horn-attack"],[45,"sludge-bomb"],[50,"toxic"],[64,"poison-jab"],[71,"earth-power"]],"wild":true,"evolves":[34]},
{"id":34,"name":"Nidoking","base":34,"legend":false,"mega":false,"types":["poison","ground"],"stats":{"hp":81,"atk":102,"def":77,"spa":85,"spd":75,"spe":85},"learn":[[1,"poison-sting"],[6,"tackle"],[11,"peck"],[15,"mud-slap"],[19,"sand-tomb"],[24,"mud-shot"],[29,"fury-attack"],[33,"venoshock"],[37,"bulldoze"],[42,"double-kick"],[47,"stomping-tantrum"],[51,"dig"],[55,"poison-jab"],[60,"horn-attack"],[65,"high-horsepower"],[69,"toxic"],[74,"earthquake"],[85,"megahorn"],[89,"thrash"]],"wild":true,"evolves":[]},
{"id":35,"name":"Clefairy","base":35,"legend":false,"mega":false,"types":["fairy"],"stats":{"hp":70,"atk":45,"def":48,"spa":60,"spd":65,"spe":35},"learn":[[1,"pound"],[5,"stored-power"],[10,"sing"],[15,"sweet-kiss"],[19,"double-slap"],[23,"disarming-voice"],[28,"draining-kiss"],[33,"magical-leaf"],[37,"wake-up-slap"],[41,"body-slam"],[46,"dazzling-gleam"],[51,"meteor-mash"],[55,"moonblast"]],"wild":true,"evolves":[36]},
{"id":36,"name":"Clefable","base":36,"legend":false,"mega":false,"types":["fairy"],"stats":{"hp":95,"atk":70,"def":73,"spa":95,"spd":90,"spe":60},"learn":[[1,"pound"],[5,"stored-power"],[9,"sing"],[14,"sweet-kiss"],[19,"double-slap"],[23,"disarming-voice"],[27,"draining-kiss"],[32,"magical-leaf"],[37,"wake-up-slap"],[41,"body-slam"],[46,"dazzling-gleam"],[51,"meteor-mash"],[55,"moonblast"]],"wild":true,"evolves":[]},
{"id":37,"name":"Vulpix","base":37,"legend":false,"mega":false,"types":["fire"],"stats":{"hp":38,"atk":41,"def":40,"spa":50,"spd":65,"spe":65},"learn":[[1,"tackle"],[6,"ember"],[15,"flame-charge"],[19,"incinerate"],[24,"payback"],[29,"confuse-ray"],[33,"feint-attack"],[38,"will-o-wisp"],[43,"hex"],[47,"flame-burst"],[51,"extrasensory"],[56,"mystical-fire"],[61,"flamethrower"],[65,"heat-wave"],[69,"inferno"],[74,"fire-blast"],[85,"overheat"]],"wild":true,"evolves":[38]},
{"id":38,"name":"Ninetales","base":38,"legend":false,"mega":false,"types":["fire"],"stats":{"hp":73,"atk":76,"def":75,"spa":81,"spd":100,"spe":100},"learn":[[1,"tackle"],[6,"ember"],[15,"flame-charge"],[19,"incinerate"],[24,"payback"],[29,"confuse-ray"],[33,"feint-attack"],[37,"will-o-wisp"],[42,"hex"],[47,"flame-burst"],[51,"extrasensory"],[55,"mystical-fire"],[60,"flamethrower"],[65,"heat-wave"],[69,"inferno"],[73,"fire-blast"],[85,"overheat"]],"wild":true,"evolves":[]},
{"id":39,"name":"Jigglypuff","base":39,"legend":false,"mega":false,"types":["normal","fairy"],"stats":{"hp":115,"atk":45,"def":20,"spa":45,"spd":25,"spe":20},"learn":[[1,"pound"],[6,"sing"],[11,"covet"],[15,"sweet-kiss"],[19,"disarming-voice"],[24,"draining-kiss"],[29,"rollout"],[33,"body-slam"],[37,"wake-up-slap"],[42,"dazzling-gleam"],[47,"gyro-ball"],[51,"hyper-voice"],[55,"play-rough"],[60,"double-edge"],[80,"skull-bash"]],"wild":true,"evolves":[40]},
{"id":40,"name":"Wigglytuff","base":40,"legend":false,"mega":false,"types":["normal","fairy"],"stats":{"hp":140,"atk":70,"def":45,"spa":85,"spd":50,"spe":45},"learn":[[1,"pound"],[5,"sing"],[10,"echoed-voice"],[15,"play-rough"],[19,"covet"],[23,"sweet-kiss"],[28,"swift"],[33,"rollout"],[37,"body-slam"],[41,"wake-up-slap"],[46,"dazzling-gleam"],[51,"tera-blast"],[55,"gyro-ball"],[59,"hyper-voice"],[64,"double-edge"],[76,"skull-bash"]],"wild":true,"evolves":[]},
{"id":41,"name":"Zubat","base":41,"legend":false,"mega":false,"types":["poison","flying"],"stats":{"hp":40,"atk":45,"def":35,"spa":30,"spd":40,"spe":55},"learn":[[1,"absorb"],[5,"supersonic"],[9,"wing-attack"],[14,"astonish"],[19,"swift"],[23,"poison-fang"],[28,"toxic"],[33,"bite"],[45,"sludge-bomb"],[49,"fly"],[53,"confuse-ray"],[58,"leech-life"],[75,"brave-bird"]],"wild":true,"evolves":[42]},
{"id":42,"name":"Golbat","base":42,"legend":false,"mega":false,"types":["poison","flying"],"stats":{"hp":75,"atk":80,"def":70,"spa":65,"spd":75,"spe":90},"learn":[[1,"absorb"],[6,"supersonic"],[10,"wing-attack"],[14,"astonish"],[19,"swift"],[24,"poison-fang"],[28,"toxic"],[34,"bite"],[39,"crunch"],[45,"sludge-bomb"],[49,"fly"],[55,"confuse-ray"],[65,"leech-life"],[85,"brave-bird"]],"wild":true,"evolves":[169]},
{"id":43,"name":"Oddish","base":43,"legend":false,"mega":false,"types":["grass","poison"],"stats":{"hp":45,"atk":50,"def":55,"spa":75,"spd":65,"spe":30},"learn":[[1,"absorb"],[6,"acid"],[12,"mega-drain"],[16,"poison-powder"],[20,"magical-leaf"],[25,"venoshock"],[30,"stun-spore"],[34,"sleep-powder"],[39,"giga-drain"],[44,"toxic"],[48,"moonblast"],[52,"sludge-bomb"],[65,"petal-dance"],[85,"leaf-storm"]],"wild":true,"evolves":[44]},
{"id":44,"name":"Gloom","base":44,"legend":false,"mega":false,"types":["grass","poison"],"stats":{"hp":60,"atk":65,"def":70,"spa":85,"spd":75,"spe":40},"learn":[[1,"absorb"],[5,"acid"],[12,"mega-drain"],[17,"poison-powder"],[21,"magical-leaf"],[26,"venoshock"],[31,"stun-spore"],[35,"sleep-powder"],[39,"giga-drain"],[44,"toxic"],[49,"moonblast"],[53,"sludge-bomb"],[65,"petal-dance"],[85,"leaf-storm"]],"wild":true,"evolves":[45,182]},
{"id":45,"name":"Vileplume","base":45,"legend":false,"mega":false,"types":["grass","poison"],"stats":{"hp":75,"atk":80,"def":85,"spa":110,"spd":90,"spe":50},"learn":[[1,"absorb"],[5,"acid"],[12,"mega-drain"],[17,"poison-powder"],[21,"magical-leaf"],[25,"venoshock"],[30,"stun-spore"],[35,"petal-blizzard"],[39,"sleep-powder"],[43,"giga-drain"],[48,"toxic"],[53,"moonblast"],[57,"sludge-bomb"],[61,"sludge-wave"],[66,"petal-dance"],[85,"leaf-storm"]],"wild":true,"evolves":[]},
{"id":46,"name":"Paras","base":46,"legend":false,"mega":false,"types":["bug","grass"],"stats":{"hp":35,"atk":70,"def":55,"spa":45,"spd":55,"spe":25},"learn":[[1,"scratch"],[5,"sleep-powder"],[9,"poison-powder"],[14,"stun-spore"],[19,"absorb"],[23,"mega-drain"],[27,"struggle-bug"],[32,"grass-knot"],[37,"fury-swipes"],[41,"fury-cutter"],[45,"spore"],[50,"leech-life"],[55,"slash"],[59,"bullet-seed"]],"wild":true,"evolves":[47]},
{"id":47,"name":"Parasect","base":47,"legend":false,"mega":false,"types":["bug","grass"],"stats":{"hp":60,"atk":95,"def":80,"spa":60,"spd":80,"spe":30},"learn":[[1,"scratch"],[6,"sleep-powder"],[10,"poison-powder"],[14,"stun-spore"],[19,"absorb"],[24,"mega-drain"],[28,"struggle-bug"],[32,"grass-knot"],[37,"fury-swipes"],[42,"fury-cutter"],[46,"spore"],[50,"leech-life"],[55,"slash"],[60,"bullet-seed"]],"wild":true,"evolves":[]},
{"id":48,"name":"Venonat","base":48,"legend":false,"mega":false,"types":["bug","poison"],"stats":{"hp":60,"atk":55,"def":50,"spa":40,"spd":55,"spe":45},"learn":[[1,"struggle-bug"],[6,"tackle"],[11,"supersonic"],[15,"confusion"],[19,"poison-powder"],[24,"acid-spray"],[29,"venoshock"],[33,"pounce"],[37,"bug-bite"],[42,"psybeam"],[47,"stun-spore"],[51,"mega-drain"],[55,"bug-buzz"],[60,"sleep-powder"],[64,"skitter-smack"],[68,"lunge"],[73,"zen-headbutt"],[78,"poison-fang"],[82,"sludge-bomb"]],"wild":true,"evolves":[49]},
{"id":49,"name":"Venomoth","base":49,"legend":false,"mega":false,"types":["bug","poison"],"stats":{"hp":70,"atk":65,"def":60,"spa":90,"spd":75,"spe":90},"learn":[[1,"tackle"],[5,"struggle-bug"],[10,"supersonic"],[15,"confusion"],[19,"poison-powder"],[23,"acid-spray"],[28,"silver-wind"],[33,"venoshock"],[37,"psybeam"],[42,"stun-spore"],[47,"mega-drain"],[51,"bug-buzz"],[55,"sleep-powder"],[60,"air-slash"],[65,"sludge-bomb"],[69,"sludge-wave"],[73,"psychic"]],"wild":true,"evolves":[]},
{"id":50,"name":"Diglett","base":50,"legend":false,"mega":false,"types":["ground"],"stats":{"hp":10,"atk":55,"def":25,"spa":35,"spd":45,"spe":95},"learn":[[1,"scratch"],[8,"astonish"],[12,"mud-slap"],[17,"magnitude"],[22,"fury-swipes"],[26,"bulldoze"],[31,"sucker-punch"],[36,"slash"],[40,"stomping-tantrum"],[44,"dig"],[52,"earthquake"]],"wild":true,"evolves":[51]},
{"id":51,"name":"Dugtrio","base":51,"legend":false,"mega":false,"types":["ground"],"stats":{"hp":35,"atk":100,"def":50,"spa":50,"spd":70,"spe":120},"learn":[[1,"scratch"],[8,"astonish"],[12,"tri-attack"],[17,"mud-slap"],[22,"sand-tomb"],[26,"magnitude"],[30,"fury-swipes"],[35,"bulldoze"],[40,"sucker-punch"],[44,"slash"],[48,"stomping-tantrum"],[53,"dig"],[58,"earthquake"]],"wild":true,"evolves":[]},
{"id":52,"name":"Meowth","base":52,"legend":false,"mega":false,"types":["normal"],"stats":{"hp":40,"atk":45,"def":35,"spa":40,"spd":40,"spe":90},"learn":[[1,"fake-out"],[4,"feint"],[9,"scratch"],[13,"pay-day"],[17,"cut"],[22,"swift"],[27,"bite"],[31,"fury-swipes"],[35,"headbutt"],[40,"tera-blast"],[45,"play-rough"],[49,"body-slam"],[53,"take-down"],[58,"night-slash"],[69,"double-edge"],[85,"skull-bash"]],"wild":true,"evolves":[53]},
{"id":53,"name":"Persian","base":53,"legend":false,"mega":false,"types":["normal"],"stats":{"hp":65,"atk":70,"def":60,"spa":65,"spd":65,"spe":115},"learn":[[1,"fake-out"],[4,"feint"],[9,"scratch"],[14,"pay-day"],[18,"cut"],[22,"swift"],[27,"bite"],[32,"power-gem"],[36,"headbutt"],[40,"tera-blast"],[45,"body-slam"],[50,"take-down"],[54,"night-slash"],[58,"play-rough"],[74,"double-edge"],[85,"skull-bash"]],"wild":true,"evolves":[]},
{"id":54,"name":"Psyduck","base":54,"legend":false,"mega":false,"types":["water"],"stats":{"hp":50,"atk":52,"def":48,"spa":65,"spd":50,"spe":55},"learn":[[1,"scratch"],[5,"water-gun"],[10,"confusion"],[15,"fury-swipes"],[19,"water-pulse"],[23,"bubble-beam"],[28,"zen-headbutt"],[33,"aqua-tail"],[37,"psybeam"],[41,"scald"],[46,"surf"],[56,"hydro-pump"]],"wild":true,"evolves":[55]},
{"id":55,"name":"Golduck","base":55,"legend":false,"mega":false,"types":["water"],"stats":{"hp":80,"atk":82,"def":78,"spa":95,"spd":80,"spe":85},"learn":[[1,"scratch"],[5,"water-gun"],[9,"confusion"],[14,"fury-swipes"],[19,"water-pulse"],[23,"bubble-beam"],[27,"zen-headbutt"],[32,"aqua-tail"],[37,"scald"],[41,"surf"],[56,"hydro-pump"]],"wild":true,"evolves":[]},
{"id":56,"name":"Mankey","base":56,"legend":false,"mega":false,"types":["fighting"],"stats":{"hp":40,"atk":80,"def":35,"spa":35,"spd":45,"spe":70},"learn":[[1,"scratch"],[6,"covet"],[10,"mud-slap"],[14,"low-kick"],[19,"pursuit"],[24,"seismic-toss"],[28,"low-sweep"],[32,"retaliate"],[37,"assurance"],[41,"u-turn"],[45,"stomping-tantrum"],[60,"cross-chop"],[80,"thrash"],[85,"close-combat"],[89,"outrage"],[94,"skull-bash"]],"wild":true,"evolves":[57]},
{"id":57,"name":"Primeape","base":57,"legend":false,"mega":false,"types":["fighting"],"stats":{"hp":65,"atk":105,"def":60,"spa":60,"spd":70,"spe":95},"learn":[[1,"rage"],[6,"scratch"],[11,"covet"],[15,"mud-slap"],[19,"low-kick"],[24,"pursuit"],[28,"seismic-toss"],[32,"low-sweep"],[37,"retaliate"],[42,"assurance"],[46,"u-turn"],[50,"rage-fist"],[55,"stomping-tantrum"],[65,"cross-chop"],[85,"thrash"],[89,"close-combat"],[94,"outrage"],[99,"skull-bash"]],"wild":true,"evolves":[]},
{"id":58,"name":"Growlithe","base":58,"legend":false,"mega":false,"types":["fire"],"stats":{"hp":55,"atk":70,"def":45,"spa":70,"spd":50,"spe":60},"learn":[[1,"ember"],[8,"bite"],[13,"flame-wheel"],[24,"fire-fang"],[28,"heat-wave"],[33,"retaliate"],[38,"crunch"],[42,"take-down"],[48,"play-rough"],[53,"reversal"],[72,"outrage"],[85,"flare-blitz"],[89,"overheat"]],"wild":true,"evolves":[59]},
{"id":59,"name":"Arcanine","base":59,"legend":false,"mega":false,"types":["fire"],"stats":{"hp":90,"atk":110,"def":80,"spa":100,"spd":80,"spe":95},"learn":[[1,"ember"],[5,"flamethrower"],[10,"bite"],[24,"heat-wave"],[28,"retaliate"],[32,"extreme-speed"],[37,"crunch"],[42,"take-down"],[48,"play-rough"],[52,"reversal"],[72,"outrage"],[85,"overheat"],[89,"flare-blitz"]],"wild":true,"evolves":[]},
{"id":60,"name":"Poliwag","base":60,"legend":false,"mega":false,"types":["water"],"stats":{"hp":40,"atk":50,"def":40,"spa":40,"spd":40,"spe":90},"learn":[[1,"water-gun"],[5,"hypnosis"],[9,"pound"],[14,"mud-shot"],[19,"chilling-water"],[23,"water-pulse"],[27,"double-slap"],[32,"bubble-beam"],[37,"low-kick"],[41,"waterfall"],[45,"body-slam"],[50,"wake-up-slap"],[55,"earth-power"],[59,"hydro-pump"],[76,"double-edge"]],"wild":true,"evolves":[61]},
{"id":61,"name":"Poliwhirl","base":61,"legend":false,"mega":false,"types":["water"],"stats":{"hp":65,"atk":65,"def":65,"spa":50,"spd":50,"spe":90},"learn":[[1,"water-gun"],[6,"hypnosis"],[10,"pound"],[14,"mud-shot"],[19,"chilling-water"],[24,"water-pulse"],[28,"double-slap"],[32,"bubble-beam"],[37,"low-kick"],[42,"waterfall"],[46,"body-slam"],[50,"wake-up-slap"],[55,"earth-power"],[59,"liquidation"],[65,"double-edge"]],"wild":true,"evolves":[62,186]},
{"id":62,"name":"Poliwrath","base":62,"legend":false,"mega":false,"types":["water","fighting"],"stats":{"hp":90,"atk":95,"def":95,"spa":70,"spd":90,"spe":70},"learn":[[1,"water-gun"],[6,"hypnosis"],[11,"pound"],[15,"mud-shot"],[19,"chilling-water"],[24,"water-pulse"],[29,"bubble-beam"],[33,"double-slap"],[37,"low-kick"],[42,"waterfall"],[46,"body-slam"],[50,"wake-up-slap"],[55,"earth-power"],[60,"liquidation"],[65,"dynamic-punch"],[85,"superpower"],[90,"double-edge"]],"wild":true,"evolves":[]},
{"id":63,"name":"Abra","base":63,"legend":false,"mega":false,"types":["psychic"],"stats":{"hp":25,"atk":20,"def":15,"spa":105,"spd":55,"spe":90},"learn":[[15,"psywave"],[30,"psyshock"],[45,"psychic"]],"wild":true,"evolves":[64]},
{"id":64,"name":"Kadabra","base":64,"legend":false,"mega":false,"types":["psychic"],"stats":{"hp":40,"atk":35,"def":30,"spa":120,"spd":70,"spe":105},"learn":[[1,"confusion"],[5,"psybeam"],[15,"psywave"],[20,"night-shade"],[30,"psyshock"],[35,"psychic"],[55,"future-sight"]],"wild":true,"evolves":[65]},
{"id":65,"name":"Alakazam","base":65,"legend":false,"mega":false,"types":["psychic"],"stats":{"hp":55,"atk":50,"def":45,"spa":135,"spd":95,"spe":120},"learn":[[1,"confusion"],[5,"psybeam"],[15,"psywave"],[20,"night-shade"],[30,"psyshock"],[35,"psychic"],[55,"future-sight"]],"wild":true,"evolves":[]},
{"id":66,"name":"Machop","base":66,"legend":false,"mega":false,"types":["fighting"],"stats":{"hp":70,"atk":80,"def":50,"spa":35,"spd":35,"spe":35},"learn":[[1,"low-kick"],[8,"revenge"],[12,"low-sweep"],[16,"knock-off"],[21,"brick-break"],[26,"submission"],[30,"strength"],[34,"dual-chop"],[40,"seismic-toss"],[60,"dynamic-punch"],[80,"superpower"],[85,"double-edge"]],"wild":true,"evolves":[67]},
{"id":67,"name":"Machoke","base":67,"legend":false,"mega":false,"types":["fighting"],"stats":{"hp":80,"atk":100,"def":70,"spa":50,"spd":60,"spe":45},"learn":[[1,"low-kick"],[8,"revenge"],[13,"low-sweep"],[17,"knock-off"],[21,"brick-break"],[26,"submission"],[31,"strength"],[36,"dual-chop"],[48,"seismic-toss"],[65,"dynamic-punch"],[85,"double-edge"],[89,"superpower"]],"wild":true,"evolves":[68]},
{"id":68,"name":"Machamp","base":68,"legend":false,"mega":false,"types":["fighting"],"stats":{"hp":90,"atk":130,"def":80,"spa":65,"spd":85,"spe":55},"learn":[[1,"low-kick"],[8,"revenge"],[13,"low-sweep"],[18,"knock-off"],[22,"brick-break"],[26,"submission"],[31,"strength"],[36,"dual-chop"],[48,"seismic-toss"],[65,"dynamic-punch"],[85,"double-edge"],[89,"superpower"]],"wild":true,"evolves":[]},
{"id":69,"name":"Bellsprout","base":69,"legend":false,"mega":false,"types":["grass","poison"],"stats":{"hp":50,"atk":75,"def":35,"spa":70,"spd":30,"spe":40},"learn":[[1,"vine-whip"],[11,"wrap"],[15,"sleep-powder"],[20,"acid-spray"],[25,"trailblaze"],[29,"grassy-glide"],[33,"magical-leaf"],[38,"venoshock"],[42,"poison-powder"],[46,"stun-spore"],[51,"knock-off"],[56,"giga-drain"],[60,"bullet-seed"],[64,"seed-bomb"],[69,"poison-jab"],[74,"sludge-bomb"],[78,"energy-ball"],[82,"sludge-wave"],[87,"slam"],[92,"power-whip"],[96,"leaf-storm"]],"wild":true,"evolves":[70]},
{"id":70,"name":"Weepinbell","base":70,"legend":false,"mega":false,"types":["grass","poison"],"stats":{"hp":65,"atk":90,"def":50,"spa":85,"spd":45,"spe":55},"learn":[[1,"vine-whip"],[11,"wrap"],[15,"sleep-powder"],[19,"acid-spray"],[24,"trailblaze"],[28,"grassy-glide"],[32,"magical-leaf"],[37,"venoshock"],[42,"poison-powder"],[46,"stun-spore"],[50,"knock-off"],[55,"giga-drain"],[60,"bullet-seed"],[64,"seed-bomb"],[68,"sludge-bomb"],[73,"energy-ball"],[78,"sludge-wave"],[82,"slam"],[86,"power-whip"],[91,"leaf-storm"]],"wild":true,"evolves":[71]},
{"id":71,"name":"Victreebel","base":71,"legend":false,"mega":false,"types":["grass","poison"],"stats":{"hp":80,"atk":105,"def":65,"spa":100,"spd":70,"spe":70},"learn":[[1,"vine-whip"],[11,"wrap"],[15,"sleep-powder"],[19,"acid-spray"],[24,"trailblaze"],[29,"grassy-glide"],[33,"magical-leaf"],[37,"venoshock"],[42,"poison-powder"],[47,"stun-spore"],[51,"knock-off"],[55,"giga-drain"],[60,"bullet-seed"],[65,"poison-jab"],[69,"seed-bomb"],[73,"leaf-blade"],[78,"sludge-bomb"],[83,"sludge-wave"],[87,"slam"],[91,"power-whip"],[96,"leaf-storm"]],"wild":true,"evolves":[]},
{"id":72,"name":"Tentacool","base":72,"legend":false,"mega":false,"types":["water","poison"],"stats":{"hp":40,"atk":40,"def":35,"spa":50,"spd":100,"spe":70},"learn":[[1,"poison-sting"],[6,"water-gun"],[11,"constrict"],[15,"acid"],[19,"wrap"],[24,"supersonic"],[29,"chilling-water"],[33,"brine"],[37,"venoshock"],[42,"hex"],[47,"scald"],[51,"surf"],[55,"sludge-wave"],[64,"hydro-pump"],[84,"gunk-shot"]],"wild":true,"evolves":[73]},
{"id":73,"name":"Tentacruel","base":73,"legend":false,"mega":false,"types":["water","poison"],"stats":{"hp":80,"atk":70,"def":65,"spa":80,"spd":120,"spe":100},"learn":[[1,"poison-sting"],[5,"water-gun"],[10,"constrict"],[15,"acid"],[19,"wrap"],[23,"supersonic"],[28,"chilling-water"],[33,"brine"],[37,"venoshock"],[41,"hex"],[46,"scald"],[51,"poison-jab"],[55,"surf"],[59,"sludge-wave"],[65,"hydro-pump"],[85,"gunk-shot"]],"wild":true,"evolves":[]},
{"id":74,"name":"Geodude","base":74,"legend":false,"mega":false,"types":["rock","ground"],"stats":{"hp":40,"atk":80,"def":100,"spa":30,"spd":30,"spe":20},"learn":[[1,"tackle"],[10,"rollout"],[14,"bulldoze"],[19,"magnitude"],[24,"rock-tomb"],[28,"take-down"],[32,"rock-slide"],[37,"stomping-tantrum"],[42,"rock-blast"],[46,"dig"],[50,"earthquake"],[65,"stone-edge"],[85,"self-destruct"],[85,"explosion"],[85,"double-edge"]],"wild":true,"evolves":[75]},
{"id":75,"name":"Graveler","base":75,"legend":false,"mega":false,"types":["rock","ground"],"stats":{"hp":55,"atk":95,"def":115,"spa":45,"spd":45,"spe":35},"learn":[[1,"tackle"],[10,"rollout"],[14,"bulldoze"],[18,"magnitude"],[23,"rock-tomb"],[28,"take-down"],[32,"rock-slide"],[36,"stomping-tantrum"],[41,"dig"],[45,"rock-blast"],[54,"earthquake"],[65,"stone-edge"],[85,"self-destruct"],[85,"explosion"],[85,"double-edge"]],"wild":true,"evolves":[76]},
{"id":76,"name":"Golem","base":76,"legend":false,"mega":false,"types":["rock","ground"],"stats":{"hp":80,"atk":120,"def":130,"spa":55,"spd":65,"spe":45},"learn":[[1,"tackle"],[10,"rollout"],[15,"steamroller"],[19,"magnitude"],[23,"rock-tomb"],[28,"take-down"],[32,"bulldoze"],[36,"rock-slide"],[41,"stomping-tantrum"],[46,"dig"],[50,"rock-blast"],[54,"heavy-slam"],[65,"earthquake"],[70,"stone-edge"],[85,"self-destruct"],[85,"explosion"],[85,"double-edge"]],"wild":true,"evolves":[]},
{"id":77,"name":"Ponyta","base":77,"legend":false,"mega":false,"types":["fire"],"stats":{"hp":50,"atk":85,"def":55,"spa":65,"spd":65,"spe":90},"learn":[[1,"tackle"],[10,"ember"],[15,"flame-charge"],[19,"double-kick"],[25,"flame-wheel"],[30,"stomp"],[41,"take-down"],[45,"bounce"],[65,"inferno"],[70,"fire-blast"],[85,"flare-blitz"]],"wild":true,"evolves":[78]},
{"id":78,"name":"Rapidash","base":78,"legend":false,"mega":false,"types":["fire"],"stats":{"hp":65,"atk":100,"def":70,"spa":80,"spd":80,"spe":105},"learn":[[1,"tackle"],[10,"ember"],[15,"flame-charge"],[20,"double-kick"],[24,"fury-attack"],[28,"flame-wheel"],[33,"stomp"],[40,"smart-strike"],[44,"take-down"],[48,"bounce"],[65,"inferno"],[70,"fire-blast"],[85,"flare-blitz"]],"wild":true,"evolves":[]},
{"id":79,"name":"Slowpoke","base":79,"legend":false,"mega":false,"types":["water","psychic"],"stats":{"hp":90,"atk":65,"def":65,"spa":40,"spd":40,"spe":15},"learn":[[1,"tackle"],[6,"water-gun"],[12,"confusion"],[17,"chilling-water"],[22,"psybeam"],[26,"bubble-beam"],[30,"headbutt"],[35,"zen-headbutt"],[40,"surf"],[44,"waterfall"],[48,"liquidation"]],"wild":true,"evolves":[80,199]},
{"id":80,"name":"Slowbro","base":80,"legend":false,"mega":false,"types":["water","psychic"],"stats":{"hp":95,"atk":75,"def":110,"spa":100,"spd":80,"spe":30},"learn":[[1,"tackle"],[6,"water-gun"],[12,"confusion"],[16,"chilling-water"],[21,"psybeam"],[26,"bubble-beam"],[30,"headbutt"],[34,"psychic-noise"],[39,"psyshock"],[44,"surf"],[48,"psychic"],[56,"hydro-pump"],[76,"future-sight"]],"wild":true,"evolves":[]},
{"id":81,"name":"Magnemite","base":81,"legend":false,"mega":false,"types":["electric","steel"],"stats":{"hp":25,"atk":35,"def":70,"spa":95,"spd":55,"spe":45},"learn":[[1,"tackle"],[6,"thunder-shock"],[11,"supersonic"],[15,"thunder-wave"],[19,"magnet-bomb"],[24,"electro-ball"],[29,"sonic-boom"],[33,"gyro-ball"],[37,"mirror-shot"],[42,"thunderbolt"],[47,"flash-cannon"],[51,"swift"],[58,"thunder"],[78,"zap-cannon"]],"wild":true,"evolves":[82]},
{"id":82,"name":"Magneton","base":82,"legend":false,"mega":false,"types":["electric","steel"],"stats":{"hp":50,"atk":60,"def":95,"spa":120,"spd":70,"spe":70},"learn":[[1,"tackle"],[5,"thunder-shock"],[10,"supersonic"],[15,"thunder-wave"],[19,"magnet-bomb"],[23,"electro-ball"],[28,"sonic-boom"],[33,"gyro-ball"],[37,"mirror-shot"],[42,"thunderbolt"],[47,"flash-cannon"],[51,"swift"],[55,"tri-attack"],[63,"thunder"],[83,"zap-cannon"]],"wild":true,"evolves":[462]},
{"id":83,"name":"Farfetch’d","base":83,"legend":false,"mega":false,"types":["normal","flying"],"stats":{"hp":52,"atk":90,"def":55,"spa":58,"spd":62,"spe":60},"learn":[[1,"feint"],[5,"peck"],[9,"quick-attack"],[14,"poison-jab"],[18,"fury-cutter"],[22,"razor-leaf"],[27,"cut"],[32,"acrobatics"],[36,"pluck"],[40,"knock-off"],[45,"headbutt"],[50,"night-slash"],[54,"body-slam"],[58,"take-down"],[63,"leaf-blade"],[75,"brave-bird"],[85,"double-edge"],[89,"skull-bash"],[94,"sky-attack"]],"wild":true,"evolves":[]},
{"id":84,"name":"Doduo","base":84,"legend":false,"mega":false,"types":["normal","flying"],"stats":{"hp":35,"atk":85,"def":45,"spa":35,"spd":35,"spe":75},"learn":[[1,"peck"],[5,"quick-attack"],[9,"fury-attack"],[14,"pluck"],[19,"pursuit"],[23,"double-hit"],[36,"drill-peck"],[41,"lunge"],[46,"fly"],[65,"jump-kick"],[85,"thrash"],[90,"brave-bird"],[95,"skull-bash"],[99,"sky-attack"]],"wild":true,"evolves":[85]},
{"id":85,"name":"Dodrio","base":85,"legend":false,"mega":false,"types":["normal","flying"],"stats":{"hp":60,"atk":110,"def":70,"spa":60,"spd":60,"spe":110},"learn":[[1,"peck"],[6,"quick-attack"],[10,"tri-attack"],[14,"fury-attack"],[19,"pursuit"],[24,"pluck"],[28,"double-hit"],[38,"drill-peck"],[43,"lunge"],[48,"fly"],[65,"jump-kick"],[85,"thrash"],[90,"brave-bird"],[95,"skull-bash"],[99,"sky-attack"]],"wild":true,"evolves":[]},
{"id":86,"name":"Seel","base":86,"legend":false,"mega":false,"types":["water"],"stats":{"hp":65,"atk":45,"def":55,"spa":45,"spd":70,"spe":45},"learn":[[1,"headbutt"],[7,"water-gun"],[12,"icy-wind"],[16,"chilling-water"],[20,"water-pulse"],[25,"bubble-beam"],[30,"aurora-beam"],[34,"waterfall"],[38,"take-down"],[43,"aqua-tail"],[48,"ice-beam"],[65,"hydro-pump"],[85,"double-edge"]],"wild":true,"evolves":[87]},
{"id":87,"name":"Dewgong","base":87,"legend":false,"mega":false,"types":["water","ice"],"stats":{"hp":90,"atk":70,"def":80,"spa":70,"spd":95,"spe":70},"learn":[[1,"headbutt"],[7,"water-gun"],[12,"signal-beam"],[17,"icy-wind"],[21,"chilling-water"],[25,"avalanche"],[30,"water-pulse"],[35,"bubble-beam"],[39,"aurora-beam"],[43,"icicle-spear"],[48,"waterfall"],[53,"ice-spinner"],[57,"take-down"],[62,"aqua-tail"],[67,"ice-beam"],[71,"blizzard"],[75,"hydro-pump"],[85,"triple-axel"],[90,"double-edge"]],"wild":true,"evolves":[]},
{"id":88,"name":"Grimer","base":88,"legend":false,"mega":false,"types":["poison"],"stats":{"hp":80,"atk":80,"def":50,"spa":40,"spd":50,"spe":25},"learn":[[1,"pound"],[5,"poison-gas"],[9,"mud-slap"],[15,"sludge"],[20,"mud-shot"],[24,"mud-bomb"],[28,"fling"],[33,"toxic"],[38,"sludge-bomb"],[42,"poison-jab"],[50,"gunk-shot"],[85,"belch"]],"wild":true,"evolves":[89]},
{"id":89,"name":"Muk","base":89,"legend":false,"mega":false,"types":["poison"],"stats":{"hp":105,"atk":105,"def":75,"spa":65,"spd":100,"spe":50},"learn":[[1,"pound"],[6,"poison-gas"],[10,"mud-slap"],[15,"sludge"],[20,"mud-shot"],[25,"mud-bomb"],[29,"fling"],[34,"toxic"],[39,"sludge-bomb"],[43,"poison-jab"],[50,"gunk-shot"],[85,"belch"]],"wild":true,"evolves":[]},
{"id":90,"name":"Shellder","base":90,"legend":false,"mega":false,"types":["water"],"stats":{"hp":30,"atk":65,"def":100,"spa":45,"spd":25,"spe":40},"learn":[[1,"water-gun"],[6,"tackle"],[11,"ice-shard"],[15,"icicle-spear"],[20,"chilling-water"],[25,"water-pulse"],[29,"bubble-beam"],[33,"supersonic"],[38,"waterfall"],[45,"liquidation"]],"wild":true,"evolves":[91]},
{"id":91,"name":"Cloyster","base":91,"legend":false,"mega":false,"types":["water","ice"],"stats":{"hp":50,"atk":95,"def":180,"spa":85,"spd":45,"spe":70},"learn":[[1,"water-gun"],[6,"tackle"],[11,"razor-shell"],[15,"spike-cannon"],[19,"ice-shard"],[24,"supersonic"],[29,"aurora-beam"],[33,"icicle-spear"],[37,"ice-spinner"],[42,"waterfall"],[47,"ice-beam"],[51,"liquidation"],[55,"icicle-crash"],[65,"blizzard"],[70,"hydro-pump"]],"wild":true,"evolves":[]},
{"id":92,"name":"Gastly","base":92,"legend":false,"mega":false,"types":["ghost","poison"],"stats":{"hp":30,"atk":35,"def":30,"spa":100,"spd":35,"spe":80},"learn":[[1,"lick"],[5,"smog"],[10,"confuse-ray"],[15,"hypnosis"],[19,"poison-gas"],[23,"payback"],[28,"will-o-wisp"],[33,"acid-spray"],[37,"venoshock"],[41,"toxic"],[46,"hex"],[51,"night-shade"],[55,"sucker-punch"],[59,"dark-pulse"],[64,"shadow-ball"],[65,"dream-eater"],[69,"sludge-bomb"],[73,"sludge-wave"]],"wild":true,"evolves":[93]},
{"id":93,"name":"Haunter","base":93,"legend":false,"mega":false,"types":["ghost","poison"],"stats":{"hp":45,"atk":50,"def":45,"spa":115,"spd":55,"spe":95},"learn":[[1,"lick"],[5,"smog"],[9,"confuse-ray"],[14,"hypnosis"],[19,"poison-gas"],[23,"payback"],[27,"shadow-punch"],[32,"will-o-wisp"],[37,"acid-spray"],[41,"venoshock"],[45,"toxic"],[50,"hex"],[55,"night-shade"],[59,"sucker-punch"],[64,"dark-pulse"],[65,"dream-eater"],[69,"sludge-bomb"],[73,"sludge-wave"],[77,"shadow-ball"]],"wild":true,"evolves":[94]},
{"id":94,"name":"Gengar","base":94,"legend":false,"mega":false,"types":["ghost","poison"],"stats":{"hp":60,"atk":65,"def":60,"spa":130,"spd":75,"spe":110},"learn":[[1,"lick"],[6,"smog"],[10,"confuse-ray"],[14,"hypnosis"],[19,"poison-gas"],[24,"payback"],[28,"shadow-punch"],[32,"will-o-wisp"],[37,"acid-spray"],[42,"venoshock"],[46,"toxic"],[51,"hex"],[56,"night-shade"],[60,"sucker-punch"],[64,"dark-pulse"],[65,"dream-eater"],[69,"sludge-bomb"],[74,"sludge-wave"],[78,"shadow-ball"]],"wild":true,"evolves":[]},
{"id":95,"name":"Onix","base":95,"legend":false,"mega":false,"types":["rock","ground"],"stats":{"hp":35,"atk":45,"def":160,"spa":30,"spd":45,"spe":70},"learn":[[1,"bind"],[6,"tackle"],[11,"rock-throw"],[15,"rock-tomb"],[19,"dragon-breath"],[24,"mud-slap"],[29,"bulldoze"],[33,"gyro-ball"],[38,"rock-slide"],[43,"stomping-tantrum"],[47,"rock-blast"],[51,"drill-run"],[56,"slam"],[61,"earthquake"],[65,"iron-tail"],[69,"stone-edge"],[85,"double-edge"]],"wild":true,"evolves":[208]},
{"id":96,"name":"Drowzee","base":96,"legend":false,"mega":false,"types":["psychic"],"stats":{"hp":60,"atk":48,"def":45,"spa":43,"spd":90,"spe":42},"learn":[[1,"pound"],[5,"hypnosis"],[10,"confusion"],[15,"headbutt"],[19,"poison-gas"],[24,"psybeam"],[29,"wake-up-slap"],[33,"zen-headbutt"],[37,"psychic"],[57,"future-sight"],[65,"dream-eater"],[85,"synchronoise"]],"wild":true,"evolves":[97]},
{"id":97,"name":"Hypno","base":97,"legend":false,"mega":false,"types":["psychic"],"stats":{"hp":85,"atk":73,"def":70,"spa":73,"spd":115,"spe":67},"learn":[[1,"pound"],[5,"hypnosis"],[10,"confusion"],[15,"headbutt"],[19,"poison-gas"],[23,"psybeam"],[29,"wake-up-slap"],[34,"zen-headbutt"],[42,"psychic"],[62,"future-sight"],[65,"dream-eater"],[85,"synchronoise"]],"wild":true,"evolves":[]},
{"id":98,"name":"Krabby","base":98,"legend":false,"mega":false,"types":["water"],"stats":{"hp":30,"atk":105,"def":90,"spa":25,"spd":25,"spe":50},"learn":[[1,"water-gun"],[5,"vice-grip"],[9,"metal-claw"],[14,"mud-shot"],[19,"water-pulse"],[23,"brine"],[27,"stomp"],[32,"flail"],[37,"dive"],[41,"slam"],[56,"crabhammer"]],"wild":true,"evolves":[99]},
{"id":99,"name":"Kingler","base":99,"legend":false,"mega":false,"types":["water"],"stats":{"hp":55,"atk":130,"def":115,"spa":50,"spd":50,"spe":75},"learn":[[1,"water-gun"],[6,"vice-grip"],[10,"metal-claw"],[14,"mud-shot"],[19,"water-pulse"],[24,"brine"],[28,"stomp"],[32,"dive"],[37,"flail"],[42,"slam"],[52,"hammer-arm"],[62,"crabhammer"]],"wild":true,"evolves":[]},
{"id":100,"name":"Voltorb","base":100,"legend":false,"mega":false,"types":["electric"],"stats":{"hp":40,"atk":30,"def":50,"spa":55,"spd":55,"spe":100},"learn":[[1,"tackle"],[6,"thunder-shock"],[11,"sonic-boom"],[15,"rollout"],[19,"electroweb"],[24,"shock-wave"],[29,"swift"],[33,"electro-ball"],[37,"volt-switch"],[42,"thunderbolt"],[47,"gyro-ball"],[65,"thunder"],[85,"self-destruct"],[85,"explosion"],[85,"zap-cannon"]],"wild":true,"evolves":[101]},
{"id":101,"name":"Electrode","base":101,"legend":false,"mega":false,"types":["electric"],"stats":{"hp":60,"atk":50,"def":70,"spa":80,"spd":80,"spe":150},"learn":[[1,"tackle"],[5,"thunder-shock"],[10,"sonic-boom"],[15,"spark"],[19,"rollout"],[23,"electroweb"],[28,"shock-wave"],[33,"swift"],[37,"electro-ball"],[42,"volt-switch"],[47,"thunderbolt"],[51,"gyro-ball"],[65,"thunder"],[85,"self-destruct"],[85,"explosion"],[85,"zap-cannon"]],"wild":true,"evolves":[]},
{"id":102,"name":"Exeggcute","base":102,"legend":false,"mega":false,"types":["grass","psychic"],"stats":{"hp":60,"atk":40,"def":80,"spa":60,"spd":45,"spe":40},"learn":[[1,"absorb"],[5,"barrage"],[9,"hypnosis"],[15,"stored-power"],[20,"mega-drain"],[24,"psywave"],[29,"grass-knot"],[34,"stun-spore"],[38,"poison-powder"],[42,"confusion"],[47,"sleep-powder"],[52,"psybeam"],[56,"bullet-seed"],[60,"psychic-noise"],[65,"psyshock"],[70,"giga-drain"],[74,"uproar"],[78,"energy-ball"],[83,"psychic"],[88,"solar-beam"],[92,"leaf-storm"]],"wild":true,"evolves":[103]},
{"id":103,"name":"Exeggutor","base":103,"legend":false,"mega":false,"types":["grass","psychic"],"stats":{"hp":95,"atk":95,"def":85,"spa":125,"spd":75,"spe":55},"learn":[[1,"absorb"],[5,"barrage"],[9,"hypnosis"],[15,"stored-power"],[19,"mega-drain"],[23,"psywave"],[27,"grass-knot"],[31,"psybeam"],[35,"stun-spore"],[39,"poison-powder"],[43,"sleep-powder"],[47,"stomp"],[51,"bullet-seed"],[55,"giga-drain"],[59,"psychic-noise"],[63,"psyshock"],[67,"psychic"],[71,"energy-ball"],[75,"egg-bomb"],[79,"uproar"],[85,"wood-hammer"],[89,"future-sight"],[93,"solar-beam"],[97,"leaf-storm"]],"wild":true,"evolves":[]},
{"id":104,"name":"Cubone","base":104,"legend":false,"mega":false,"types":["ground"],"stats":{"hp":50,"atk":50,"def":95,"spa":40,"spd":50,"spe":35},"learn":[[1,"mud-slap"],[8,"false-swipe"],[12,"bone-club"],[16,"headbutt"],[21,"fling"],[26,"stomping-tantrum"],[30,"bone-rush"],[34,"dig"],[50,"bonemerang"],[70,"thrash"]],"wild":true,"evolves":[105]},
{"id":105,"name":"Marowak","base":105,"legend":false,"mega":false,"types":["ground"],"stats":{"hp":60,"atk":80,"def":110,"spa":50,"spd":80,"spe":45},"learn":[[1,"mud-slap"],[8,"false-swipe"],[13,"bone-club"],[17,"headbutt"],[21,"fling"],[26,"stomping-tantrum"],[31,"dig"],[50,"bonemerang"],[70,"thrash"]],"wild":true,"evolves":[]},
{"id":106,"name":"Hitmonlee","base":106,"legend":false,"mega":false,"types":["fighting"],"stats":{"hp":50,"atk":120,"def":53,"spa":35,"spd":110,"spe":87},"learn":[[1,"tackle"],[1,"fake-out"],[5,"double-kick"],[10,"low-kick"],[15,"low-sweep"],[19,"sucker-punch"],[24,"blaze-kick"],[29,"facade"],[40,"reversal"],[44,"brick-break"],[60,"jump-kick"],[80,"mega-kick"],[85,"close-combat"],[89,"high-jump-kick"]],"wild":true,"evolves":[]},
{"id":107,"name":"Hitmonchan","base":107,"legend":false,"mega":false,"types":["fighting"],"stats":{"hp":50,"atk":105,"def":79,"spa":35,"spd":110,"spe":76},"learn":[[1,"tackle"],[1,"fake-out"],[5,"mach-punch"],[11,"pursuit"],[16,"comet-punch"],[21,"low-kick"],[25,"low-sweep"],[29,"bullet-punch"],[34,"fire-punch"],[39,"ice-punch"],[43,"thunder-punch"],[48,"dizzy-punch"],[53,"drain-punch"],[57,"brick-break"],[61,"submission"],[66,"mega-punch"],[71,"close-combat"],[85,"focus-punch"]],"wild":true,"evolves":[]},
{"id":108,"name":"Lickitung","base":108,"legend":false,"mega":false,"types":["normal"],"stats":{"hp":90,"atk":55,"def":75,"spa":60,"spd":75,"spe":30},"learn":[[1,"lick"],[6,"rollout"],[10,"acid"],[14,"supersonic"],[19,"rage"],[24,"cut"],[28,"hidden-power"],[33,"stomp"],[38,"headbutt"],[42,"mega-punch"],[46,"knock-off"],[56,"thrash"],[76,"power-whip"],[85,"skull-bash"]],"wild":true,"evolves":[463]},
{"id":109,"name":"Koffing","base":109,"legend":false,"mega":false,"types":["poison"],"stats":{"hp":40,"atk":65,"def":95,"spa":60,"spd":45,"spe":35},"learn":[[1,"tackle"],[6,"poison-gas"],[11,"smog"],[15,"clear-smog"],[20,"venoshock"],[25,"assurance"],[29,"gyro-ball"],[33,"sludge-bomb"],[38,"toxic"],[45,"sludge-wave"],[65,"gunk-shot"],[85,"self-destruct"],[85,"belch"],[85,"explosion"]],"wild":true,"evolves":[110]},
{"id":110,"name":"Weezing","base":110,"legend":false,"mega":false,"types":["poison"],"stats":{"hp":65,"atk":90,"def":120,"spa":85,"spd":70,"spe":60},"learn":[[1,"tackle"],[6,"poison-gas"],[11,"smog"],[15,"double-hit"],[19,"clear-smog"],[24,"venoshock"],[29,"assurance"],[33,"gyro-ball"],[37,"sludge-bomb"],[42,"toxic"],[47,"sludge-wave"],[55,"heat-wave"],[65,"gunk-shot"],[85,"self-destruct"],[85,"belch"],[85,"explosion"]],"wild":true,"evolves":[]},
{"id":111,"name":"Rhyhorn","base":111,"legend":false,"mega":false,"types":["ground","rock"],"stats":{"hp":80,"atk":85,"def":95,"spa":30,"spd":30,"spe":25},"learn":[[1,"tackle"],[5,"smack-down"],[10,"fury-attack"],[15,"bulldoze"],[19,"rock-tomb"],[23,"horn-attack"],[28,"chip-away"],[33,"stomping-tantrum"],[37,"rock-blast"],[41,"dig"],[46,"take-down"],[60,"earthquake"],[65,"stone-edge"],[85,"megahorn"]],"wild":true,"evolves":[112]},
{"id":112,"name":"Rhydon","base":112,"legend":false,"mega":false,"types":["ground","rock"],"stats":{"hp":105,"atk":130,"def":120,"spa":45,"spd":45,"spe":40},"learn":[[1,"tackle"],[5,"smack-down"],[9,"fury-attack"],[14,"bulldoze"],[19,"rock-tomb"],[23,"horn-attack"],[27,"chip-away"],[32,"stomping-tantrum"],[37,"rock-blast"],[41,"dig"],[45,"take-down"],[60,"hammer-arm"],[65,"earthquake"],[69,"stone-edge"],[85,"megahorn"]],"wild":true,"evolves":[464]},
{"id":113,"name":"Chansey","base":113,"legend":false,"mega":false,"types":["normal"],"stats":{"hp":250,"atk":5,"def":5,"spa":35,"spd":105,"spe":50},"learn":[[1,"pound"],[6,"covet"],[10,"disarming-voice"],[14,"sweet-kiss"],[19,"echoed-voice"],[24,"hidden-power"],[28,"sing"],[32,"fling"],[37,"tera-blast"],[45,"uproar"],[85,"last-resort"]],"wild":true,"evolves":[242]},
{"id":114,"name":"Tangela","base":114,"legend":false,"mega":false,"types":["grass"],"stats":{"hp":65,"atk":55,"def":115,"spa":100,"spd":40,"spe":60},"learn":[[1,"bind"],[6,"absorb"],[11,"stun-spore"],[15,"confusion"],[19,"mega-drain"],[24,"grass-knot"],[29,"poison-powder"],[33,"ancient-power"],[37,"knock-off"],[42,"giga-drain"],[46,"sleep-powder"],[50,"slam"],[55,"energy-ball"],[65,"solar-beam"],[85,"leaf-storm"]],"wild":true,"evolves":[465]},
{"id":115,"name":"Kangaskhan","base":115,"legend":false,"mega":false,"types":["normal"],"stats":{"hp":105,"atk":95,"def":80,"spa":40,"spd":80,"spe":90},"learn":[[1,"pound"],[5,"comet-punch"],[8,"fake-out"],[12,"bite"],[17,"stomp"],[24,"headbutt"],[28,"sucker-punch"],[33,"mega-punch"],[37,"crunch"],[44,"reversal"],[49,"body-slam"],[54,"take-down"],[65,"outrage"],[85,"last-resort"],[85,"mega-kick"],[90,"skull-bash"]],"wild":true,"evolves":[]},
{"id":116,"name":"Horsea","base":116,"legend":false,"mega":false,"types":["water"],"stats":{"hp":30,"atk":40,"def":70,"spa":70,"spd":25,"spe":60},"learn":[[1,"water-gun"],[10,"twister"],[15,"chilling-water"],[20,"brine"],[24,"dragon-breath"],[30,"scald"],[40,"dragon-pulse"],[60,"hydro-pump"]],"wild":true,"evolves":[117]},
{"id":117,"name":"Seadra","base":117,"legend":false,"mega":false,"types":["water"],"stats":{"hp":55,"atk":65,"def":95,"spa":95,"spd":45,"spe":85},"learn":[[1,"water-gun"],[10,"twister"],[15,"chilling-water"],[20,"brine"],[25,"dragon-breath"],[30,"scald"],[44,"dragon-pulse"],[64,"hydro-pump"]],"wild":true,"evolves":[230]},
{"id":118,"name":"Goldeen","base":118,"legend":false,"mega":false,"types":["water"],"stats":{"hp":45,"atk":67,"def":60,"spa":35,"spd":50,"spe":63},"learn":[[1,"peck"],[6,"supersonic"],[10,"water-pulse"],[14,"quick-attack"],[19,"bubble-beam"],[24,"horn-attack"],[30,"flail"],[34,"dive"],[50,"megahorn"]],"wild":true,"evolves":[119]},
{"id":119,"name":"Seaking","base":119,"legend":false,"mega":false,"types":["water"],"stats":{"hp":80,"atk":92,"def":65,"spa":65,"spd":80,"spe":68},"learn":[[1,"peck"],[6,"supersonic"],[11,"quick-attack"],[15,"water-pulse"],[19,"bubble-beam"],[24,"horn-attack"],[30,"flail"],[34,"dive"],[50,"megahorn"]],"wild":true,"evolves":[]},
{"id":120,"name":"Staryu","base":120,"legend":false,"mega":false,"types":["water"],"stats":{"hp":30,"atk":45,"def":55,"spa":70,"spd":55,"spe":85},"learn":[[1,"tackle"],[5,"water-gun"],[10,"psywave"],[15,"confuse-ray"],[19,"rapid-spin"],[23,"water-pulse"],[28,"swift"],[33,"gyro-ball"],[37,"psybeam"],[41,"bubble-beam"],[46,"scald"],[50,"power-gem"],[54,"psychic"],[59,"surf"],[64,"hydro-pump"]],"wild":true,"evolves":[121]},
{"id":121,"name":"Starmie","base":121,"legend":false,"mega":false,"types":["water","psychic"],"stats":{"hp":60,"atk":75,"def":85,"spa":100,"spd":85,"spe":115},"learn":[[1,"tackle"],[5,"water-gun"],[9,"psywave"],[14,"confuse-ray"],[19,"rapid-spin"],[23,"water-pulse"],[27,"bubble-beam"],[32,"swift"],[36,"gyro-ball"],[40,"psybeam"],[45,"psyshock"],[50,"scald"],[54,"power-gem"],[58,"psychic"],[63,"surf"],[68,"hydro-pump"]],"wild":true,"evolves":[]},
{"id":122,"name":"Mr. Mime","base":122,"legend":false,"mega":false,"types":["psychic","fairy"],"stats":{"hp":40,"atk":45,"def":65,"spa":100,"spd":120,"spe":90},"learn":[[1,"pound"],[11,"double-slap"],[15,"confusion"],[22,"magical-leaf"],[28,"psybeam"],[32,"psyshock"],[40,"sucker-punch"],[45,"dazzling-gleam"],[50,"psychic"],[68,"future-sight"]],"wild":true,"evolves":[]},
{"id":123,"name":"Scyther","base":123,"legend":false,"mega":false,"types":["bug","flying"],"stats":{"hp":70,"atk":110,"def":80,"spa":55,"spd":80,"spe":105},"learn":[[1,"vacuum-wave"],[6,"quick-attack"],[10,"fury-cutter"],[14,"pursuit"],[19,"wing-attack"],[24,"pounce"],[28,"bug-bite"],[32,"double-hit"],[37,"u-turn"],[42,"lunge"],[46,"dual-wingbeat"],[50,"night-slash"]],"wild":true,"evolves":[212]},
{"id":124,"name":"Jynx","base":124,"legend":false,"mega":false,"types":["ice","psychic"],"stats":{"hp":65,"atk":50,"def":35,"spa":115,"spd":95,"spe":95},"learn":[[1,"lick"],[6,"pound"],[11,"powder-snow"],[15,"confusion"],[19,"icy-wind"],[24,"frost-breath"],[29,"covet"],[33,"sing"],[37,"body-slam"],[42,"psyshock"],[47,"wake-up-slap"],[51,"psychic"],[55,"sweet-kiss"],[60,"lovely-kiss"],[65,"ice-beam"],[69,"blizzard"],[85,"thrash"],[90,"future-sight"]],"wild":true,"evolves":[]},
{"id":125,"name":"Electabuzz","base":125,"legend":false,"mega":false,"types":["electric"],"stats":{"hp":65,"atk":83,"def":57,"spa":95,"spd":85,"spe":105},"learn":[[1,"quick-attack"],[5,"thunder-shock"],[12,"swift"],[17,"charge-beam"],[21,"electroweb"],[25,"electro-ball"],[30,"shock-wave"],[35,"thunder-wave"],[39,"thunder-punch"],[43,"volt-switch"],[48,"discharge"],[53,"low-kick"],[57,"thunderbolt"],[64,"giga-impact"],[69,"thunder"],[85,"zap-cannon"]],"wild":true,"evolves":[466]},
{"id":126,"name":"Magmar","base":126,"legend":false,"mega":false,"types":["fire"],"stats":{"hp":65,"atk":95,"def":57,"spa":100,"spd":85,"spe":93},"learn":[[1,"smog"],[5,"ember"],[12,"clear-smog"],[17,"feint-attack"],[22,"flame-charge"],[26,"incinerate"],[30,"confuse-ray"],[35,"flame-burst"],[40,"fire-punch"],[44,"lava-plume"],[48,"low-kick"],[53,"heat-wave"],[64,"hyper-beam"],[68,"fire-blast"],[85,"flare-blitz"],[90,"overheat"]],"wild":true,"evolves":[467]},
{"id":127,"name":"Pinsir","base":127,"legend":false,"mega":false,"types":["bug"],"stats":{"hp":65,"atk":125,"def":100,"spa":55,"spd":70,"spe":85},"learn":[[1,"vice-grip"],[12,"seismic-toss"],[16,"fury-cutter"],[20,"bug-bite"],[25,"brick-break"],[30,"double-hit"],[34,"x-scissor"],[38,"strength"],[44,"submission"],[64,"thrash"],[84,"superpower"]],"wild":true,"evolves":[]},
{"id":128,"name":"Tauros","base":128,"legend":false,"mega":false,"types":["normal"],"stats":{"hp":75,"atk":100,"def":95,"spa":40,"spd":70,"spe":110},"learn":[[1,"tackle"],[10,"payback"],[15,"assurance"],[20,"horn-attack"],[30,"headbutt"],[35,"zen-headbutt"],[39,"strength"],[43,"raging-bull"],[55,"giga-impact"],[75,"thrash"],[85,"outrage"]],"wild":true,"evolves":[]},
{"id":129,"name":"Magikarp","base":129,"legend":false,"mega":false,"types":["water"],"stats":{"hp":20,"atk":10,"def":55,"spa":15,"spd":20,"spe":80},"learn":[[15,"tackle"],[25,"flail"],[45,"hydro-pump"]],"wild":true,"evolves":[130]},
{"id":130,"name":"Gyarados","base":130,"legend":false,"mega":false,"types":["water","flying"],"stats":{"hp":95,"atk":125,"def":79,"spa":60,"spd":100,"spe":81},"learn":[[4,"whirlpool"],[8,"ice-fang"],[13,"dragon-rage"],[18,"brine"],[22,"tackle"],[26,"bite"],[31,"waterfall"],[36,"crunch"],[40,"flail"],[44,"dragon-tail"],[49,"aqua-tail"],[54,"bounce"],[58,"hyper-beam"],[72,"outrage"],[85,"thrash"]],"wild":true,"evolves":[]},
{"id":131,"name":"Lapras","base":131,"legend":false,"mega":false,"types":["water","ice"],"stats":{"hp":130,"atk":85,"def":80,"spa":85,"spd":95,"spe":60},"learn":[[1,"water-gun"],[5,"sing"],[15,"chilling-water"],[20,"icy-wind"],[25,"avalanche"],[29,"bubble-beam"],[33,"confuse-ray"],[38,"icicle-spear"],[43,"waterfall"],[47,"body-slam"],[51,"ice-beam"],[56,"surf"],[61,"dragon-pulse"],[65,"hydro-pump"],[69,"blizzard"]],"wild":true,"evolves":[]},
{"id":132,"name":"Ditto","base":132,"legend":false,"mega":false,"types":["normal"],"stats":{"hp":48,"atk":48,"def":48,"spa":48,"spd":48,"spe":48},"learn":[],"wild":true,"evolves":[]},
{"id":133,"name":"Eevee","base":133,"legend":false,"mega":false,"types":["normal"],"stats":{"hp":55,"atk":55,"def":50,"spa":45,"spd":65,"spe":55},"learn":[[1,"tackle"],[6,"covet"],[11,"double-kick"],[25,"bite"],[30,"headbutt"],[40,"take-down"],[60,"double-edge"],[80,"skull-bash"],[85,"last-resort"]],"wild":true,"evolves":[134,135,136,196,197,470,471,700]},
{"id":134,"name":"Vaporeon","base":134,"legend":false,"mega":false,"types":["water"],"stats":{"hp":130,"atk":65,"def":60,"spa":110,"spd":95,"spe":65},"learn":[[1,"tackle"],[5,"covet"],[10,"double-kick"],[15,"water-gun"],[19,"chilling-water"],[23,"bubble-beam"],[28,"swift"],[32,"bite"],[36,"aurora-beam"],[41,"scald"],[46,"muddy-water"],[60,"hydro-pump"],[80,"double-edge"],[85,"last-resort"],[85,"skull-bash"]],"wild":true,"evolves":[]},
{"id":135,"name":"Jolteon","base":135,"legend":false,"mega":false,"types":["electric"],"stats":{"hp":65,"atk":65,"def":60,"spa":110,"spd":95,"spe":130},"learn":[[1,"tackle"],[5,"covet"],[10,"thunder-shock"],[15,"charge-beam"],[19,"electroweb"],[23,"shock-wave"],[28,"swift"],[33,"thunder-wave"],[37,"double-kick"],[41,"bite"],[46,"volt-switch"],[51,"pin-missile"],[55,"discharge"],[59,"thunderbolt"],[65,"thunder"],[85,"last-resort"],[85,"double-edge"],[89,"skull-bash"],[93,"zap-cannon"]],"wild":true,"evolves":[]},
{"id":136,"name":"Flareon","base":136,"legend":false,"mega":false,"types":["fire"],"stats":{"hp":65,"atk":130,"def":60,"spa":95,"spd":110,"spe":65},"learn":[[1,"tackle"],[5,"covet"],[10,"ember"],[15,"double-kick"],[20,"flame-charge"],[24,"smog"],[28,"bite"],[33,"fire-fang"],[38,"headbutt"],[42,"temper-flare"],[46,"take-down"],[60,"fire-blast"],[80,"flare-blitz"],[85,"last-resort"],[85,"double-edge"],[89,"skull-bash"]],"wild":true,"evolves":[]},
{"id":137,"name":"Porygon","base":137,"legend":false,"mega":false,"types":["normal"],"stats":{"hp":65,"atk":60,"def":70,"spa":85,"spd":75,"spe":40},"learn":[[1,"tackle"],[15,"thunder-shock"],[19,"swift"],[23,"psybeam"],[28,"thunder-wave"],[33,"signal-beam"],[37,"tera-blast"],[41,"discharge"],[46,"hyper-beam"],[60,"double-edge"],[80,"zap-cannon"]],"wild":true,"evolves":[]},
{"id":138,"name":"Omanyte","base":138,"legend":false,"mega":false,"types":["rock","water"],"stats":{"hp":35,"atk":40,"def":100,"spa":90,"spd":55,"spe":35},"learn":[[1,"bind"],[6,"rollout"],[15,"smack-down"],[19,"rock-tomb"],[23,"water-gun"],[28,"water-pulse"],[33,"bubble-beam"],[37,"bite"],[41,"mud-shot"],[46,"ancient-power"],[51,"scald"],[55,"horn-attack"],[59,"muddy-water"],[65,"hydro-pump"]],"wild":true,"evolves":[139]},
{"id":139,"name":"Omastar","base":139,"legend":false,"mega":false,"types":["rock","water"],"stats":{"hp":70,"atk":60,"def":125,"spa":115,"spd":70,"spe":55},"learn":[[1,"bind"],[5,"rollout"],[15,"smack-down"],[20,"rock-tomb"],[24,"water-gun"],[28,"water-pulse"],[33,"bubble-beam"],[38,"spike-cannon"],[42,"bite"],[46,"mud-shot"],[51,"crunch"],[56,"ancient-power"],[60,"scald"],[65,"horn-attack"],[70,"muddy-water"],[74,"hydro-pump"]],"wild":true,"evolves":[]},
{"id":140,"name":"Kabuto","base":140,"legend":false,"mega":false,"types":["rock","water"],"stats":{"hp":30,"atk":80,"def":90,"spa":55,"spd":45,"spe":55},"learn":[[1,"absorb"],[5,"scratch"],[15,"rollout"],[20,"aqua-jet"],[25,"water-pulse"],[29,"bubble-beam"],[33,"smack-down"],[38,"rock-tomb"],[43,"mud-shot"],[47,"rock-blast"],[52,"waterfall"],[57,"mega-drain"],[61,"slash"],[65,"leech-life"],[70,"liquidation"],[75,"stone-edge"]],"wild":true,"evolves":[141]},
{"id":141,"name":"Kabutops","base":141,"legend":false,"mega":false,"types":["rock","water"],"stats":{"hp":60,"atk":115,"def":105,"spa":65,"spd":70,"spe":80},"learn":[[1,"absorb"],[6,"scratch"],[10,"slash"],[15,"rollout"],[20,"water-pulse"],[24,"bubble-beam"],[28,"aqua-jet"],[33,"smack-down"],[38,"rock-tomb"],[42,"mud-shot"],[46,"rock-blast"],[51,"waterfall"],[56,"mega-drain"],[60,"leech-life"],[64,"liquidation"],[70,"stone-edge"],[75,"night-slash"]],"wild":true,"evolves":[]},
{"id":142,"name":"Aerodactyl","base":142,"legend":false,"mega":false,"types":["rock","flying"],"stats":{"hp":80,"atk":105,"def":65,"spa":60,"spd":75,"spe":130},"learn":[[1,"ancient-power"],[6,"bite"],[10,"thunder-fang"],[14,"ice-fang"],[19,"fire-fang"],[24,"supersonic"],[28,"wing-attack"],[32,"smack-down"],[37,"rock-tomb"],[42,"rock-slide"],[46,"rock-blast"],[50,"crunch"],[55,"iron-head"],[60,"take-down"],[64,"fly"],[68,"hyper-beam"],[73,"giga-impact"],[78,"stone-edge"],[85,"sky-attack"]],"wild":true,"evolves":[]},
{"id":143,"name":"Snorlax","base":143,"legend":false,"mega":false,"types":["normal"],"stats":{"hp":160,"atk":110,"def":65,"spa":65,"spd":110,"spe":30},"learn":[[1,"lick"],[6,"tackle"],[11,"flail"],[15,"fling"],[19,"covet"],[20,"snore"],[24,"bite"],[29,"chip-away"],[33,"crunch"],[37,"body-slam"],[42,"heavy-slam"],[47,"rollout"],[51,"high-horsepower"],[55,"take-down"],[60,"giga-impact"],[65,"hammer-arm"],[85,"last-resort"],[85,"double-edge"],[85,"belch"],[89,"superpower"]],"wild":true,"evolves":[]},
{"id":144,"name":"Articuno","base":144,"legend":true,"mega":false,"types":["ice","flying"],"stats":{"hp":90,"atk":85,"def":100,"spa":95,"spd":125,"spe":85},"learn":[[1,"gust"],[5,"powder-snow"],[15,"icy-wind"],[20,"air-cutter"],[24,"frost-breath"],[28,"ancient-power"],[33,"icicle-spear"],[38,"ice-spinner"],[42,"air-slash"],[46,"fly"],[51,"ice-beam"],[65,"hurricane"],[69,"blizzard"],[85,"sky-attack"]],"wild":false,"evolves":[]},
{"id":145,"name":"Zapdos","base":145,"legend":true,"mega":false,"types":["electric","flying"],"stats":{"hp":90,"atk":90,"def":85,"spa":125,"spd":90,"spe":100},"learn":[[1,"peck"],[5,"thunder-wave"],[9,"thunder-shock"],[15,"pluck"],[20,"charge-beam"],[24,"air-cutter"],[28,"shock-wave"],[33,"ancient-power"],[38,"volt-switch"],[42,"thunderbolt"],[46,"fly"],[65,"thunder"],[70,"hurricane"],[85,"zap-cannon"]],"wild":false,"evolves":[]},
{"id":146,"name":"Moltres","base":146,"legend":true,"mega":false,"types":["fire","flying"],"stats":{"hp":90,"atk":100,"def":90,"spa":125,"spd":85,"spe":90},"learn":[[1,"gust"],[6,"ember"],[15,"wing-attack"],[19,"air-cutter"],[25,"ancient-power"],[30,"incinerate"],[34,"dual-wingbeat"],[38,"burning-jealousy"],[43,"mystical-fire"],[48,"flamethrower"],[52,"air-slash"],[57,"heat-wave"],[65,"hurricane"],[85,"sky-attack"],[89,"solar-beam"],[94,"overheat"]],"wild":false,"evolves":[]},
{"id":147,"name":"Dratini","base":147,"legend":false,"mega":false,"types":["dragon"],"stats":{"hp":41,"atk":64,"def":45,"spa":50,"spd":50,"spe":50},"learn":[[1,"wrap"],[6,"twister"],[11,"thunder-wave"],[15,"dragon-rage"],[19,"dragon-tail"],[25,"slam"],[30,"scale-shot"],[34,"aqua-tail"],[51,"hyper-beam"],[65,"dragon-rush"],[85,"outrage"]],"wild":true,"evolves":[148]},
{"id":148,"name":"Dragonair","base":148,"legend":false,"mega":false,"types":["dragon"],"stats":{"hp":61,"atk":84,"def":65,"spa":70,"spd":70,"spe":70},"learn":[[1,"wrap"],[5,"twister"],[10,"thunder-wave"],[15,"dragon-rage"],[19,"dragon-tail"],[25,"slam"],[30,"scale-shot"],[34,"aqua-tail"],[53,"dragon-rush"],[73,"hyper-beam"],[85,"outrage"]],"wild":true,"evolves":[149]},
{"id":149,"name":"Dragonite","base":149,"legend":false,"mega":false,"types":["dragon","flying"],"stats":{"hp":91,"atk":134,"def":95,"spa":100,"spd":100,"spe":80},"learn":[[1,"wrap"],[5,"twister"],[10,"thunder-wave"],[15,"dragon-rage"],[19,"dragon-tail"],[25,"slam"],[30,"scale-shot"],[35,"dragon-claw"],[39,"aqua-tail"],[45,"hurricane"],[65,"fly"],[70,"dragon-rush"],[80,"hyper-beam"],[85,"outrage"]],"wild":true,"evolves":[]},
{"id":150,"name":"Mewtwo","base":150,"legend":true,"mega":false,"types":["psychic"],"stats":{"hp":106,"atk":110,"def":90,"spa":154,"spd":90,"spe":130},"learn":[[1,"confusion"],[5,"swift"],[9,"confuse-ray"],[14,"ancient-power"],[22,"psybeam"],[30,"psychic-noise"],[34,"psyshock"],[40,"aura-sphere"],[48,"psychic"],[68,"psystrike"],[88,"future-sight"]],"wild":false,"evolves":[]},
{"id":151,"name":"Mew","base":151,"legend":true,"mega":false,"types":["psychic"],"stats":{"hp":100,"atk":100,"def":100,"spa":100,"spd":100,"spe":100},"learn":[[1,"pound"],[6,"confusion"],[11,"swift"],[15,"psybeam"],[30,"ancient-power"],[35,"psycho-cut"],[39,"psychic-noise"],[43,"zen-headbutt"],[48,"psychic-fangs"],[55,"mega-punch"],[75,"future-sight"],[90,"aura-sphere"]],"wild":false,"evolves":[]},
{"id":152,"name":"Chikorita","base":152,"legend":false,"mega":false,"types":["grass"],"stats":{"hp":45,"atk":49,"def":65,"spa":49,"spd":65,"spe":45},"learn":[[1,"tackle"],[6,"razor-leaf"],[11,"poison-powder"],[15,"grass-knot"],[20,"magical-leaf"],[30,"bullet-seed"],[35,"seed-bomb"],[39,"body-slam"],[54,"solar-beam"],[74,"solar-blade"],[85,"leaf-storm"]],"wild":true,"evolves":[153]},
{"id":153,"name":"Bayleef","base":153,"legend":false,"mega":false,"types":["grass"],"stats":{"hp":60,"atk":62,"def":80,"spa":63,"spd":80,"spe":60},"learn":[[1,"tackle"],[6,"razor-leaf"],[11,"poison-powder"],[16,"grass-knot"],[22,"magical-leaf"],[30,"bullet-seed"],[35,"seed-bomb"],[40,"grass-pledge"],[44,"body-slam"],[60,"solar-beam"],[80,"solar-blade"],[85,"leaf-storm"]],"wild":true,"evolves":[154]},
{"id":154,"name":"Meganium","base":154,"legend":false,"mega":false,"types":["grass"],"stats":{"hp":80,"atk":82,"def":100,"spa":83,"spd":100,"spe":80},"learn":[[1,"tackle"],[6,"razor-leaf"],[10,"poison-powder"],[15,"grass-knot"],[22,"magical-leaf"],[30,"bullet-seed"],[35,"seed-bomb"],[40,"grass-pledge"],[46,"body-slam"],[66,"petal-dance"],[85,"solar-beam"],[90,"solar-blade"],[94,"leaf-storm"]],"wild":true,"evolves":[]},
{"id":155,"name":"Cyndaquil","base":155,"legend":false,"mega":false,"types":["fire"],"stats":{"hp":39,"atk":52,"def":43,"spa":60,"spd":50,"spe":65},"learn":[[1,"tackle"],[10,"ember"],[15,"incinerate"],[30,"burning-jealousy"],[35,"fire-pledge"],[39,"swift"],[43,"flamethrower"],[48,"heat-wave"],[53,"rollout"],[65,"inferno"],[85,"double-edge"],[90,"overheat"],[95,"eruption"]],"wild":true,"evolves":[156]},
{"id":156,"name":"Quilava","base":156,"legend":false,"mega":false,"types":["fire"],"stats":{"hp":58,"atk":64,"def":58,"spa":80,"spd":65,"spe":80},"learn":[[1,"tackle"],[10,"ember"],[15,"incinerate"],[30,"burning-jealousy"],[35,"fire-pledge"],[40,"swift"],[45,"heat-wave"],[57,"rollout"],[65,"inferno"],[85,"double-edge"],[89,"overheat"],[93,"eruption"]],"wild":true,"evolves":[157]},
{"id":157,"name":"Typhlosion","base":157,"legend":false,"mega":false,"types":["fire"],"stats":{"hp":78,"atk":84,"def":78,"spa":109,"spd":85,"spe":100},"learn":[[1,"tackle"],[10,"ember"],[15,"incinerate"],[30,"burning-jealousy"],[34,"fire-pledge"],[39,"swift"],[45,"heat-wave"],[61,"rollout"],[65,"inferno"],[85,"double-edge"],[90,"overheat"],[94,"eruption"]],"wild":true,"evolves":[]},
{"id":158,"name":"Totodile","base":158,"legend":false,"mega":false,"types":["water"],"stats":{"hp":50,"atk":65,"def":64,"spa":44,"spd":48,"spe":43},"learn":[[1,"scratch"],[6,"water-gun"],[11,"mud-slap"],[16,"bite"],[20,"chilling-water"],[24,"water-pulse"],[29,"flip-turn"],[34,"ice-fang"],[38,"flail"],[42,"crunch"],[47,"low-kick"],[52,"chip-away"],[56,"waterfall"],[61,"aqua-tail"],[66,"thrash"],[81,"superpower"]],"wild":true,"evolves":[159]},
{"id":159,"name":"Croconaw","base":159,"legend":false,"mega":false,"types":["water"],"stats":{"hp":65,"atk":80,"def":80,"spa":59,"spd":63,"spe":58},"learn":[[1,"scratch"],[6,"water-gun"],[10,"mud-slap"],[15,"bite"],[20,"chilling-water"],[24,"water-pulse"],[28,"flip-turn"],[33,"ice-fang"],[38,"flail"],[42,"low-kick"],[47,"chip-away"],[52,"crunch"],[56,"waterfall"],[60,"aqua-tail"],[67,"thrash"],[85,"superpower"]],"wild":true,"evolves":[160]},
{"id":160,"name":"Feraligatr","base":160,"legend":false,"mega":false,"types":["water"],"stats":{"hp":85,"atk":105,"def":100,"spa":79,"spd":83,"spe":78},"learn":[[1,"scratch"],[6,"water-gun"],[10,"mud-slap"],[14,"bite"],[19,"chilling-water"],[24,"water-pulse"],[28,"flip-turn"],[33,"ice-fang"],[38,"flail"],[42,"low-kick"],[46,"chip-away"],[51,"waterfall"],[56,"crunch"],[60,"aqua-tail"],[72,"thrash"],[85,"superpower"]],"wild":true,"evolves":[]},
{"id":161,"name":"Sentret","base":161,"legend":false,"mega":false,"types":["normal"],"stats":{"hp":35,"atk":46,"def":34,"spa":35,"spd":45,"spe":20},"learn":[[1,"scratch"],[13,"fury-swipes"],[18,"super-fang"],[25,"slam"],[31,"sucker-punch"],[42,"reversal"],[62,"double-edge"]],"wild":true,"evolves":[162]},
{"id":162,"name":"Furret","base":162,"legend":false,"mega":false,"types":["normal"],"stats":{"hp":85,"atk":76,"def":64,"spa":45,"spd":55,"spe":90},"learn":[[1,"scratch"],[13,"fury-swipes"],[18,"super-fang"],[28,"slam"],[36,"sucker-punch"],[42,"reversal"],[62,"double-edge"]],"wild":true,"evolves":[]},
{"id":163,"name":"Hoothoot","base":163,"legend":false,"mega":false,"types":["normal","flying"],"stats":{"hp":60,"atk":30,"def":30,"spa":36,"spd":56,"spe":50},"learn":[[1,"peck"],[5,"tackle"],[10,"echoed-voice"],[15,"confusion"],[19,"acrobatics"],[23,"swift"],[28,"air-cutter"],[33,"zen-headbutt"],[37,"air-slash"],[41,"extrasensory"],[46,"take-down"],[51,"uproar"],[55,"moonblast"],[59,"hypnosis"],[64,"hurricane"],[65,"dream-eater"],[85,"synchronoise"]],"wild":true,"evolves":[164]},
{"id":164,"name":"Noctowl","base":164,"legend":false,"mega":false,"types":["normal","flying"],"stats":{"hp":100,"atk":50,"def":50,"spa":86,"spd":96,"spe":70},"learn":[[1,"peck"],[5,"tackle"],[9,"echoed-voice"],[14,"confusion"],[19,"acrobatics"],[23,"swift"],[27,"air-cutter"],[32,"air-slash"],[37,"extrasensory"],[41,"uproar"],[45,"moonblast"],[50,"hypnosis"],[63,"hurricane"],[65,"dream-eater"],[85,"synchronoise"]],"wild":true,"evolves":[]},
{"id":165,"name":"Ledyba","base":165,"legend":false,"mega":false,"types":["bug","flying"],"stats":{"hp":40,"atk":20,"def":30,"spa":40,"spd":80,"spe":55},"learn":[[1,"tackle"],[6,"supersonic"],[10,"swift"],[15,"mach-punch"],[20,"infestation"],[25,"acrobatics"],[29,"aerial-ace"],[33,"silver-wind"],[38,"bug-buzz"],[43,"air-slash"]],"wild":true,"evolves":[166]},
{"id":166,"name":"Ledian","base":166,"legend":false,"mega":false,"types":["bug","flying"],"stats":{"hp":55,"atk":35,"def":50,"spa":55,"spd":110,"spe":85},"learn":[[1,"tackle"],[6,"supersonic"],[11,"swift"],[15,"infestation"],[19,"mach-punch"],[24,"acrobatics"],[29,"aerial-ace"],[33,"silver-wind"],[38,"bug-buzz"],[43,"air-slash"],[62,"double-edge"]],"wild":true,"evolves":[]},
{"id":167,"name":"Spinarak","base":167,"legend":false,"mega":false,"types":["bug","poison"],"stats":{"hp":40,"atk":60,"def":40,"spa":40,"spd":40,"spe":30},"learn":[[1,"constrict"],[5,"poison-sting"],[10,"absorb"],[15,"infestation"],[19,"acid-spray"],[24,"struggle-bug"],[29,"night-shade"],[33,"venoshock"],[37,"pounce"],[42,"bug-bite"],[47,"shadow-sneak"],[51,"fury-swipes"],[55,"sucker-punch"],[60,"leech-life"],[65,"psychic"],[69,"poison-jab"]],"wild":true,"evolves":[168]},
{"id":168,"name":"Ariados","base":168,"legend":false,"mega":false,"types":["bug","poison"],"stats":{"hp":70,"atk":90,"def":70,"spa":60,"spd":70,"spe":40},"learn":[[1,"constrict"],[5,"poison-sting"],[10,"absorb"],[15,"infestation"],[19,"acid-spray"],[23,"struggle-bug"],[28,"night-shade"],[33,"venoshock"],[37,"pounce"],[41,"bug-bite"],[46,"shadow-sneak"],[51,"fury-swipes"],[55,"sucker-punch"],[59,"leech-life"],[64,"psychic"],[69,"poison-jab"]],"wild":true,"evolves":[]},
{"id":169,"name":"Crobat","base":169,"legend":false,"mega":false,"types":["poison","flying"],"stats":{"hp":85,"atk":90,"def":80,"spa":70,"spd":80,"spe":130},"learn":[[1,"absorb"],[5,"supersonic"],[9,"wing-attack"],[14,"astonish"],[19,"swift"],[23,"poison-fang"],[28,"toxic"],[34,"bite"],[39,"crunch"],[45,"sludge-bomb"],[49,"fly"],[54,"cross-poison"],[59,"confuse-ray"],[69,"leech-life"],[85,"brave-bird"]],"wild":true,"evolves":[]},
{"id":170,"name":"Chinchou","base":170,"legend":false,"mega":false,"types":["water","electric"],"stats":{"hp":75,"atk":38,"def":38,"spa":56,"spd":56,"spe":67},"learn":[[1,"water-gun"],[6,"supersonic"],[10,"electro-ball"],[14,"thunder-wave"],[19,"bubble-beam"],[24,"confuse-ray"],[28,"spark"],[32,"signal-beam"],[37,"discharge"],[42,"scald"],[46,"flail"],[50,"take-down"],[55,"thunderbolt"],[65,"hydro-pump"],[69,"thunder"],[85,"zap-cannon"]],"wild":true,"evolves":[171]},
{"id":171,"name":"Lanturn","base":171,"legend":false,"mega":false,"types":["water","electric"],"stats":{"hp":125,"atk":58,"def":58,"spa":76,"spd":76,"spe":67},"learn":[[1,"water-gun"],[6,"supersonic"],[11,"electro-ball"],[15,"thunder-wave"],[19,"bubble-beam"],[24,"confuse-ray"],[29,"spark"],[33,"signal-beam"],[37,"discharge"],[42,"scald"],[47,"flail"],[51,"thunderbolt"],[55,"take-down"],[65,"hydro-pump"],[69,"thunder"],[85,"zap-cannon"]],"wild":true,"evolves":[]},
{"id":172,"name":"Pichu","base":172,"legend":false,"mega":false,"types":["electric"],"stats":{"hp":20,"atk":40,"def":15,"spa":35,"spd":35,"spe":60},"learn":[[1,"thunder-shock"],[8,"sweet-kiss"],[15,"charge-beam"],[20,"electroweb"],[24,"shock-wave"],[28,"thunder-wave"],[33,"volt-switch"],[38,"thunder-punch"],[45,"thunderbolt"],[49,"wild-charge"],[65,"thunder"],[85,"zap-cannon"]],"wild":false,"evolves":[25]},
{"id":173,"name":"Cleffa","base":173,"legend":false,"mega":false,"types":["fairy"],"stats":{"hp":50,"atk":25,"def":28,"spa":45,"spd":55,"spe":15},"learn":[[1,"pound"],[5,"sing"],[9,"sweet-kiss"],[14,"disarming-voice"],[19,"draining-kiss"],[23,"magical-leaf"],[30,"dazzling-gleam"]],"wild":false,"evolves":[35]},
{"id":174,"name":"Igglybuff","base":174,"legend":false,"mega":false,"types":["normal","fairy"],"stats":{"hp":90,"atk":30,"def":15,"spa":40,"spd":20,"spe":15},"learn":[[1,"pound"],[6,"sing"],[10,"sweet-kiss"],[14,"disarming-voice"],[19,"echoed-voice"],[23,"draining-kiss"],[27,"swift"],[32,"dazzling-gleam"],[37,"tera-blast"],[45,"uproar"]],"wild":false,"evolves":[39]},
{"id":175,"name":"Togepi","base":175,"legend":false,"mega":false,"types":["fairy"],"stats":{"hp":35,"atk":20,"def":65,"spa":40,"spd":65,"spe":20},"learn":[[1,"pound"],[6,"sweet-kiss"],[15,"draining-kiss"],[19,"ancient-power"],[30,"dazzling-gleam"],[50,"double-edge"],[85,"last-resort"]],"wild":false,"evolves":[176]},
{"id":176,"name":"Togetic","base":176,"legend":false,"mega":false,"types":["fairy","flying"],"stats":{"hp":55,"atk":40,"def":85,"spa":80,"spd":105,"spe":40},"learn":[[1,"pound"],[6,"sweet-kiss"],[11,"fairy-wind"],[15,"aerial-ace"],[19,"draining-kiss"],[24,"ancient-power"],[30,"dazzling-gleam"],[45,"fly"],[65,"double-edge"],[85,"last-resort"]],"wild":true,"evolves":[468]},
{"id":177,"name":"Natu","base":177,"legend":false,"mega":false,"types":["psychic","flying"],"stats":{"hp":40,"atk":50,"def":45,"spa":70,"spd":45,"spe":70},"learn":[[1,"peck"],[5,"stored-power"],[15,"aerial-ace"],[20,"confuse-ray"],[24,"night-shade"],[30,"zen-headbutt"],[35,"air-slash"],[40,"psyshock"],[44,"psychic"],[55,"future-sight"]],"wild":true,"evolves":[178]},
{"id":178,"name":"Xatu","base":178,"legend":false,"mega":false,"types":["psychic","flying"],"stats":{"hp":65,"atk":75,"def":70,"spa":95,"spd":70,"spe":95},"learn":[[1,"peck"],[5,"stored-power"],[15,"aerial-ace"],[20,"confuse-ray"],[25,"night-shade"],[29,"air-slash"],[33,"zen-headbutt"],[38,"psyshock"],[43,"psychic"],[61,"future-sight"]],"wild":true,"evolves":[]},
{"id":179,"name":"Mareep","base":179,"legend":false,"mega":false,"types":["electric"],"stats":{"hp":55,"atk":40,"def":40,"spa":65,"spd":45,"spe":35},"learn":[[1,"tackle"],[6,"thunder-wave"],[10,"thunder-shock"],[15,"charge-beam"],[20,"electroweb"],[25,"shock-wave"],[29,"take-down"],[33,"electro-ball"],[38,"confuse-ray"],[42,"power-gem"],[46,"volt-switch"],[51,"discharge"],[56,"signal-beam"],[60,"dazzling-gleam"],[64,"thunderbolt"],[69,"thunder"],[85,"zap-cannon"]],"wild":true,"evolves":[180]},
{"id":180,"name":"Flaaffy","base":180,"legend":false,"mega":false,"types":["electric"],"stats":{"hp":70,"atk":55,"def":55,"spa":80,"spd":60,"spe":45},"learn":[[1,"tackle"],[6,"thunder-shock"],[11,"thunder-wave"],[15,"charge-beam"],[19,"electroweb"],[24,"shock-wave"],[28,"take-down"],[32,"electro-ball"],[37,"confuse-ray"],[42,"volt-switch"],[46,"power-gem"],[50,"discharge"],[55,"signal-beam"],[60,"thunderbolt"],[64,"dazzling-gleam"],[68,"thunder"],[85,"zap-cannon"]],"wild":true,"evolves":[181]},
{"id":181,"name":"Ampharos","base":181,"legend":false,"mega":false,"types":["electric"],"stats":{"hp":90,"atk":75,"def":85,"spa":115,"spd":90,"spe":55},"learn":[[1,"tackle"],[6,"thunder-shock"],[11,"thunder-wave"],[15,"thunder-punch"],[19,"charge-beam"],[24,"electroweb"],[29,"shock-wave"],[33,"take-down"],[37,"electro-ball"],[42,"confuse-ray"],[47,"volt-switch"],[51,"power-gem"],[55,"signal-beam"],[60,"discharge"],[65,"thunderbolt"],[69,"dazzling-gleam"],[73,"dragon-pulse"],[78,"thunder"],[85,"zap-cannon"]],"wild":true,"evolves":[]},
{"id":182,"name":"Bellossom","base":182,"legend":false,"mega":false,"types":["grass"],"stats":{"hp":75,"atk":80,"def":95,"spa":90,"spd":100,"spe":50},"learn":[[1,"absorb"],[5,"acid"],[12,"mega-drain"],[17,"poison-powder"],[21,"magical-leaf"],[25,"venoshock"],[30,"stun-spore"],[35,"sleep-powder"],[39,"giga-drain"],[43,"toxic"],[48,"moonblast"],[53,"sludge-bomb"],[57,"petal-blizzard"],[73,"petal-dance"],[85,"leaf-storm"]],"wild":true,"evolves":[]},
{"id":183,"name":"Marill","base":183,"legend":false,"mega":false,"types":["water","fairy"],"stats":{"hp":70,"atk":20,"def":50,"spa":20,"spd":50,"spe":40},"learn":[[1,"rollout"],[5,"tackle"],[9,"water-gun"],[14,"bubble-beam"],[19,"slam"],[23,"draining-kiss"],[27,"bounce"],[32,"aqua-tail"],[37,"alluring-voice"],[41,"play-rough"],[45,"body-slam"],[50,"take-down"],[65,"hydro-pump"],[85,"double-edge"],[89,"superpower"]],"wild":true,"evolves":[184]},
{"id":184,"name":"Azumarill","base":184,"legend":false,"mega":false,"types":["water","fairy"],"stats":{"hp":100,"atk":90,"def":80,"spa":60,"spd":80,"spe":50},"learn":[[1,"water-gun"],[6,"rollout"],[10,"tackle"],[14,"bubble-beam"],[19,"slam"],[24,"draining-kiss"],[28,"bounce"],[32,"aqua-tail"],[37,"alluring-voice"],[42,"play-rough"],[46,"body-slam"],[50,"take-down"],[65,"double-edge"],[85,"superpower"]],"wild":true,"evolves":[]},
{"id":185,"name":"Sudowoodo","base":185,"legend":false,"mega":false,"types":["rock"],"stats":{"hp":70,"atk":100,"def":115,"spa":30,"spd":65,"spe":30},"learn":[[1,"flail"],[6,"rock-throw"],[19,"feint-attack"],[23,"rock-tomb"],[28,"sucker-punch"],[33,"rock-blast"],[38,"low-kick"],[56,"hammer-arm"],[65,"stone-edge"],[80,"slam"],[85,"wood-hammer"],[89,"double-edge"],[94,"head-smash"]],"wild":true,"evolves":[]},
{"id":186,"name":"Politoed","base":186,"legend":false,"mega":false,"types":["water"],"stats":{"hp":90,"atk":75,"def":75,"spa":90,"spd":100,"spe":70},"learn":[[1,"water-gun"],[5,"hypnosis"],[10,"pound"],[15,"mud-shot"],[19,"chilling-water"],[23,"water-pulse"],[28,"double-slap"],[32,"bubble-beam"],[36,"low-kick"],[41,"waterfall"],[46,"scald"],[50,"body-slam"],[54,"wake-up-slap"],[59,"bounce"],[64,"earth-power"],[68,"hyper-voice"],[72,"hydro-pump"],[85,"double-edge"]],"wild":true,"evolves":[]},
{"id":187,"name":"Hoppip","base":187,"legend":false,"mega":false,"types":["grass","flying"],"stats":{"hp":35,"atk":35,"def":40,"spa":35,"spd":55,"spe":50},"learn":[[1,"tackle"],[6,"absorb"],[10,"fairy-wind"],[15,"poison-powder"],[19,"stun-spore"],[23,"sleep-powder"],[28,"bullet-seed"],[33,"aerial-ace"],[37,"u-turn"],[41,"seed-bomb"],[46,"bounce"],[51,"energy-ball"],[65,"solar-beam"],[85,"leaf-storm"]],"wild":true,"evolves":[188]},
{"id":188,"name":"Skiploom","base":188,"legend":false,"mega":false,"types":["grass","flying"],"stats":{"hp":55,"atk":45,"def":50,"spa":45,"spd":65,"spe":80},"learn":[[6,"absorb"],[10,"tackle"],[14,"fairy-wind"],[19,"poison-powder"],[24,"stun-spore"],[28,"sleep-powder"],[32,"aerial-ace"],[37,"bullet-seed"],[42,"seed-bomb"],[46,"u-turn"],[50,"bounce"],[55,"energy-ball"],[65,"solar-beam"],[85,"leaf-storm"]],"wild":true,"evolves":[189]},
{"id":189,"name":"Jumpluff","base":189,"legend":false,"mega":false,"types":["grass","flying"],"stats":{"hp":75,"atk":55,"def":70,"spa":55,"spd":95,"spe":110},"learn":[[6,"absorb"],[11,"tackle"],[15,"fairy-wind"],[19,"poison-powder"],[24,"stun-spore"],[29,"sleep-powder"],[33,"aerial-ace"],[37,"bullet-seed"],[42,"seed-bomb"],[47,"u-turn"],[51,"energy-ball"],[55,"bounce"],[69,"solar-beam"],[85,"leaf-storm"]],"wild":true,"evolves":[]},
{"id":190,"name":"Aipom","base":190,"legend":false,"mega":false,"types":["normal"],"stats":{"hp":55,"atk":70,"def":55,"spa":40,"spd":55,"spe":85},"learn":[[1,"scratch"],[8,"astonish"],[15,"cut"],[19,"fury-swipes"],[30,"headbutt"],[35,"strength"],[40,"fling"],[45,"take-down"],[65,"double-edge"],[85,"last-resort"]],"wild":true,"evolves":[424]},
{"id":191,"name":"Sunkern","base":191,"legend":false,"mega":false,"types":["grass"],"stats":{"hp":30,"atk":30,"def":30,"spa":30,"spd":30,"spe":30},"learn":[[1,"tackle"],[7,"absorb"],[12,"mega-drain"],[17,"trailblaze"],[21,"magical-leaf"],[25,"giga-drain"],[30,"bullet-seed"],[39,"seed-bomb"],[59,"solar-beam"],[79,"double-edge"],[85,"leaf-storm"]],"wild":true,"evolves":[192]},
{"id":192,"name":"Sunflora","base":192,"legend":false,"mega":false,"types":["grass"],"stats":{"hp":75,"atk":75,"def":55,"spa":105,"spd":85,"spe":30},"learn":[[1,"tackle"],[7,"absorb"],[11,"mega-drain"],[16,"magical-leaf"],[22,"giga-drain"],[42,"petal-dance"],[62,"double-edge"],[82,"leaf-storm"]],"wild":true,"evolves":[]},
{"id":193,"name":"Yanma","base":193,"legend":false,"mega":false,"types":["bug","flying"],"stats":{"hp":65,"atk":65,"def":45,"spa":75,"spd":45,"spe":95},"learn":[[1,"tackle"],[6,"gust"],[14,"sonic-boom"],[18,"air-cutter"],[23,"struggle-bug"],[27,"silver-wind"],[31,"supersonic"],[36,"uproar"],[41,"pursuit"],[45,"skitter-smack"],[49,"leech-life"],[54,"ancient-power"],[59,"hypnosis"],[63,"air-slash"],[67,"bug-buzz"]],"wild":true,"evolves":[469]},
{"id":194,"name":"Wooper","base":194,"legend":false,"mega":false,"types":["water","ground"],"stats":{"hp":55,"atk":45,"def":45,"spa":25,"spd":25,"spe":15},"learn":[[1,"water-gun"],[8,"mud-shot"],[15,"chilling-water"],[19,"water-pulse"],[24,"bulldoze"],[29,"slam"],[33,"aqua-tail"],[37,"stomping-tantrum"],[42,"dig"],[47,"toxic"],[51,"earthquake"]],"wild":true,"evolves":[195]},
{"id":195,"name":"Quagsire","base":195,"legend":false,"mega":false,"types":["water","ground"],"stats":{"hp":95,"atk":85,"def":85,"spa":65,"spd":65,"spe":35},"learn":[[1,"water-gun"],[8,"mud-shot"],[15,"chilling-water"],[19,"water-pulse"],[23,"bulldoze"],[28,"slam"],[33,"aqua-tail"],[37,"stomping-tantrum"],[41,"dig"],[46,"toxic"],[51,"earthquake"]],"wild":true,"evolves":[]},
{"id":196,"name":"Espeon","base":196,"legend":false,"mega":false,"types":["psychic"],"stats":{"hp":65,"atk":65,"def":60,"spa":130,"spd":95,"spe":110},"learn":[[1,"tackle"],[5,"covet"],[10,"double-kick"],[20,"confusion"],[24,"swift"],[28,"bite"],[33,"psybeam"],[38,"psychic-noise"],[42,"psyshock"],[46,"psychic"],[60,"future-sight"],[80,"skull-bash"],[85,"last-resort"]],"wild":true,"evolves":[]},
{"id":197,"name":"Umbreon","base":197,"legend":false,"mega":false,"types":["dark"],"stats":{"hp":95,"atk":65,"def":110,"spa":60,"spd":130,"spe":65},"learn":[[1,"tackle"],[5,"covet"],[10,"snarl"],[15,"double-kick"],[20,"thief"],[24,"confuse-ray"],[30,"headbutt"],[35,"lash-out"],[40,"crunch"],[44,"take-down"],[48,"foul-play"],[65,"double-edge"],[85,"last-resort"],[85,"skull-bash"]],"wild":true,"evolves":[]},
{"id":198,"name":"Murkrow","base":198,"legend":false,"mega":false,"types":["dark","flying"],"stats":{"hp":60,"atk":85,"def":42,"spa":85,"spd":42,"spe":91},"learn":[[1,"astonish"],[6,"peck"],[10,"gust"],[14,"pursuit"],[19,"payback"],[24,"snarl"],[28,"wing-attack"],[32,"thief"],[37,"night-shade"],[42,"air-slash"],[46,"lash-out"],[51,"dark-pulse"],[56,"dual-wingbeat"],[60,"foul-play"],[64,"fly"],[69,"hurricane"],[85,"brave-bird"]],"wild":true,"evolves":[430]},
{"id":199,"name":"Slowking","base":199,"legend":false,"mega":false,"types":["water","psychic"],"stats":{"hp":95,"atk":75,"def":80,"spa":100,"spd":110,"spe":30},"learn":[[1,"tackle"],[6,"water-gun"],[12,"confusion"],[16,"chilling-water"],[20,"psybeam"],[25,"bubble-beam"],[29,"headbutt"],[33,"psychic-noise"],[38,"psyshock"],[43,"surf"],[47,"psychic"],[56,"hydro-pump"],[76,"future-sight"]],"wild":true,"evolves":[]},
{"id":200,"name":"Misdreavus","base":200,"legend":false,"mega":false,"types":["ghost"],"stats":{"hp":60,"atk":60,"def":60,"spa":85,"spd":85,"spe":85},"learn":[[1,"confusion"],[10,"astonish"],[15,"confuse-ray"],[19,"night-shade"],[23,"hex"],[28,"psybeam"],[37,"payback"],[41,"shadow-ball"],[50,"power-gem"]],"wild":true,"evolves":[429]},
{"id":201,"name":"Unown A","base":201,"legend":false,"mega":false,"types":["psychic"],"stats":{"hp":48,"atk":72,"def":48,"spa":72,"spd":48,"spe":48},"learn":[[1,"hidden-power"]],"wild":true,"evolves":[]},
{"id":202,"name":"Wobbuffet","base":202,"legend":false,"mega":false,"types":["psychic"],"stats":{"hp":190,"atk":33,"def":58,"spa":33,"spd":58,"spe":33},"learn":[[1,"confusion"],[21,"psychic"]],"wild":true,"evolves":[]},
{"id":203,"name":"Girafarig","base":203,"legend":false,"mega":false,"types":["normal","psychic"],"stats":{"hp":70,"atk":80,"def":65,"spa":90,"spd":65,"spe":85},"learn":[[1,"astonish"],[6,"tackle"],[10,"confusion"],[14,"assurance"],[19,"stomp"],[24,"swift"],[28,"psybeam"],[32,"double-hit"],[37,"strength"],[42,"psychic-noise"],[46,"psyshock"],[50,"tera-blast"],[55,"twin-beam"],[60,"crunch"],[64,"uproar"],[69,"psychic"],[74,"double-edge"],[85,"future-sight"]],"wild":true,"evolves":[]},
{"id":204,"name":"Pineco","base":204,"legend":false,"mega":false,"types":["bug"],"stats":{"hp":50,"atk":65,"def":90,"spa":35,"spd":35,"spe":15},"learn":[[1,"tackle"],[9,"bug-bite"],[14,"take-down"],[20,"rollout"],[30,"lunge"],[35,"payback"],[42,"gyro-ball"],[62,"double-edge"],[85,"self-destruct"],[85,"explosion"]],"wild":true,"evolves":[205]},
{"id":205,"name":"Forretress","base":205,"legend":false,"mega":false,"types":["bug","steel"],"stats":{"hp":75,"atk":90,"def":140,"spa":60,"spd":60,"spe":40},"learn":[[1,"tackle"],[9,"bug-bite"],[14,"take-down"],[20,"rollout"],[30,"lunge"],[34,"heavy-slam"],[39,"payback"],[46,"gyro-ball"],[66,"double-edge"],[85,"explosion"],[85,"zap-cannon"],[85,"self-destruct"]],"wild":true,"evolves":[]},
{"id":206,"name":"Dunsparce","base":206,"legend":false,"mega":false,"types":["normal"],"stats":{"hp":100,"atk":70,"def":70,"spa":65,"spd":65,"spe":45},"learn":[[1,"flail"],[5,"mud-slap"],[9,"rollout"],[14,"pursuit"],[19,"glare"],[23,"hidden-power"],[28,"ancient-power"],[33,"drill-run"],[37,"headbutt"],[41,"strength"],[46,"air-slash"],[63,"hyper-drill"],[67,"dragon-rush"],[85,"double-edge"]],"wild":true,"evolves":[]},
{"id":207,"name":"Gligar","base":207,"legend":false,"mega":false,"types":["ground","flying"],"stats":{"hp":65,"atk":75,"def":105,"spa":35,"spd":65,"spe":85},"learn":[[1,"poison-sting"],[10,"knock-off"],[14,"quick-attack"],[19,"sand-tomb"],[24,"aerial-ace"],[28,"bulldoze"],[32,"fury-cutter"],[37,"poison-tail"],[42,"slash"],[46,"u-turn"],[50,"dig"],[55,"dual-wingbeat"],[60,"x-scissor"],[64,"sky-uppercut"],[68,"crabhammer"],[73,"earthquake"]],"wild":true,"evolves":[472]},
{"id":208,"name":"Steelix","base":208,"legend":false,"mega":false,"types":["steel","ground"],"stats":{"hp":75,"atk":85,"def":200,"spa":55,"spd":65,"spe":30},"learn":[[1,"bind"],[6,"tackle"],[10,"rock-throw"],[14,"rock-tomb"],[19,"dragon-breath"],[24,"mud-slap"],[28,"gyro-ball"],[32,"bulldoze"],[37,"rock-slide"],[42,"stomping-tantrum"],[46,"rock-blast"],[50,"iron-head"],[55,"drill-run"],[60,"slam"],[64,"crunch"],[68,"earthquake"],[73,"iron-tail"],[78,"stone-edge"],[85,"double-edge"]],"wild":true,"evolves":[]},
{"id":209,"name":"Snubbull","base":209,"legend":false,"mega":false,"types":["fairy"],"stats":{"hp":60,"atk":80,"def":50,"spa":40,"spd":40,"spe":30},"learn":[[1,"tackle"],[6,"thunder-fang"],[11,"ice-fang"],[15,"fire-fang"],[19,"bite"],[24,"lick"],[29,"headbutt"],[33,"dazzling-gleam"],[37,"play-rough"],[42,"take-down"],[49,"crunch"],[85,"last-resort"]],"wild":true,"evolves":[210]},
{"id":210,"name":"Granbull","base":210,"legend":false,"mega":false,"types":["fairy"],"stats":{"hp":90,"atk":120,"def":75,"spa":60,"spd":60,"spe":45},"learn":[[1,"tackle"],[5,"thunder-fang"],[10,"ice-fang"],[15,"fire-fang"],[19,"bite"],[23,"lick"],[28,"headbutt"],[33,"dazzling-gleam"],[37,"take-down"],[43,"play-rough"],[59,"crunch"],[79,"outrage"],[85,"last-resort"]],"wild":true,"evolves":[]},
{"id":211,"name":"Qwilfish","base":211,"legend":false,"mega":false,"types":["water","poison"],"stats":{"hp":65,"atk":95,"def":85,"spa":55,"spd":55,"spe":85},"learn":[[1,"poison-sting"],[5,"tackle"],[9,"water-gun"],[14,"fell-stinger"],[19,"acid-spray"],[23,"poison-tail"],[27,"rollout"],[32,"brine"],[37,"revenge"],[41,"poison-jab"],[46,"waterfall"],[51,"pin-missile"],[55,"toxic"],[59,"liquidation"],[64,"aqua-tail"],[69,"take-down"],[73,"gunk-shot"]],"wild":true,"evolves":[]},
{"id":212,"name":"Scizor","base":212,"legend":false,"mega":false,"types":["bug","steel"],"stats":{"hp":70,"atk":130,"def":100,"spa":55,"spd":80,"spe":65},"learn":[[1,"vacuum-wave"],[6,"quick-attack"],[10,"fury-cutter"],[14,"bullet-punch"],[19,"pursuit"],[24,"metal-claw"],[28,"wing-attack"],[33,"pounce"],[38,"bug-bite"],[42,"double-hit"],[46,"steel-wing"],[51,"u-turn"],[56,"lunge"],[60,"dual-wingbeat"],[64,"iron-head"],[69,"night-slash"]],"wild":true,"evolves":[]},
{"id":213,"name":"Shuckle","base":213,"legend":false,"mega":false,"types":["bug","rock"],"stats":{"hp":20,"atk":10,"def":230,"spa":10,"spd":230,"spe":5},"learn":[[1,"wrap"],[6,"rollout"],[11,"struggle-bug"],[15,"rock-throw"],[20,"rock-tomb"],[30,"bug-bite"],[34,"rock-blast"],[50,"stone-edge"]],"wild":true,"evolves":[]},
{"id":214,"name":"Heracross","base":214,"legend":false,"mega":false,"types":["bug","fighting"],"stats":{"hp":80,"atk":125,"def":75,"spa":40,"spd":95,"spe":85},"learn":[[1,"tackle"],[6,"arm-thrust"],[11,"night-slash"],[15,"bullet-seed"],[19,"fury-attack"],[24,"fury-cutter"],[29,"pounce"],[33,"aerial-ace"],[37,"low-kick"],[42,"bug-bite"],[47,"chip-away"],[51,"skitter-smack"],[55,"brick-break"],[60,"lunge"],[65,"take-down"],[69,"throat-chop"],[73,"thrash"],[80,"megahorn"],[85,"close-combat"]],"wild":true,"evolves":[]},
{"id":215,"name":"Sneasel","base":215,"legend":false,"mega":false,"types":["dark","ice"],"stats":{"hp":55,"atk":95,"def":55,"spa":35,"spd":75,"spe":115},"learn":[[1,"scratch"],[10,"feint-attack"],[15,"avalanche"],[20,"knock-off"],[24,"metal-claw"],[30,"fury-swipes"],[35,"ice-punch"],[40,"lash-out"],[44,"icicle-spear"],[48,"throat-chop"],[53,"beat-up"],[58,"foul-play"],[62,"slash"],[80,"triple-axel"]],"wild":true,"evolves":[461]},
{"id":216,"name":"Teddiursa","base":216,"legend":false,"mega":false,"types":["normal"],"stats":{"hp":60,"atk":80,"def":50,"spa":50,"spd":50,"spe":40},"learn":[[1,"lick"],[5,"scratch"],[9,"fling"],[14,"covet"],[19,"payback"],[23,"feint-attack"],[27,"slash"],[32,"play-rough"],[37,"strength"],[37,"snore"],[50,"thrash"]],"wild":true,"evolves":[217]},
{"id":217,"name":"Ursaring","base":217,"legend":false,"mega":false,"types":["normal"],"stats":{"hp":90,"atk":130,"def":75,"spa":75,"spd":75,"spe":55},"learn":[[1,"lick"],[6,"scratch"],[10,"fling"],[14,"covet"],[19,"payback"],[24,"feint-attack"],[28,"slash"],[32,"play-rough"],[37,"strength"],[41,"snore"],[48,"high-horsepower"],[65,"hammer-arm"],[85,"thrash"]],"wild":true,"evolves":[]},
{"id":218,"name":"Slugma","base":218,"legend":false,"mega":false,"types":["fire"],"stats":{"hp":40,"atk":40,"def":40,"spa":70,"spd":40,"spe":20},"learn":[[1,"smog"],[6,"ember"],[11,"rock-throw"],[20,"clear-smog"],[24,"ancient-power"],[29,"incinerate"],[34,"flame-burst"],[38,"lava-plume"],[43,"body-slam"],[48,"heat-wave"],[52,"earth-power"],[65,"fire-blast"],[85,"overheat"]],"wild":true,"evolves":[219]},
{"id":219,"name":"Magcargo","base":219,"legend":false,"mega":false,"types":["fire","rock"],"stats":{"hp":60,"atk":50,"def":120,"spa":90,"spd":80,"spe":30},"learn":[[1,"smog"],[6,"ember"],[11,"rock-throw"],[16,"rock-tomb"],[20,"clear-smog"],[25,"ancient-power"],[30,"incinerate"],[34,"flame-burst"],[38,"power-gem"],[43,"lava-plume"],[48,"body-slam"],[52,"heat-wave"],[56,"earth-power"],[65,"fire-blast"],[85,"overheat"]],"wild":true,"evolves":[]},
{"id":220,"name":"Swinub","base":220,"legend":false,"mega":false,"types":["ice","ground"],"stats":{"hp":50,"atk":50,"def":40,"spa":30,"spd":30,"spe":50},"learn":[[1,"mud-slap"],[5,"tackle"],[10,"powder-snow"],[15,"flail"],[19,"sand-tomb"],[23,"ice-shard"],[28,"avalanche"],[33,"bulldoze"],[37,"ice-fang"],[41,"stomping-tantrum"],[46,"icicle-spear"],[51,"dig"],[55,"take-down"],[60,"earthquake"]],"wild":true,"evolves":[221]},
{"id":221,"name":"Piloswine","base":221,"legend":false,"mega":false,"types":["ice","ground"],"stats":{"hp":100,"atk":100,"def":80,"spa":60,"spd":60,"spe":50},"learn":[[1,"mud-slap"],[5,"tackle"],[9,"powder-snow"],[14,"flail"],[19,"sand-tomb"],[23,"ice-shard"],[27,"avalanche"],[32,"bulldoze"],[37,"fury-attack"],[41,"ice-fang"],[45,"stomping-tantrum"],[50,"icicle-spear"],[55,"dig"],[59,"take-down"],[64,"earthquake"],[84,"thrash"]],"wild":true,"evolves":[473]},
{"id":222,"name":"Corsola","base":222,"legend":false,"mega":false,"types":["water","rock"],"stats":{"hp":65,"atk":55,"def":95,"spa":65,"spd":95,"spe":35},"learn":[[1,"tackle"],[6,"bubble"],[15,"rollout"],[19,"rock-tomb"],[24,"water-pulse"],[29,"brine"],[33,"spike-cannon"],[37,"ancient-power"],[42,"flail"],[47,"rock-slide"],[51,"scald"],[55,"rock-blast"],[60,"power-gem"],[65,"earth-power"],[69,"surf"],[73,"stone-edge"],[78,"hydro-pump"]],"wild":true,"evolves":[]},
{"id":223,"name":"Remoraid","base":223,"legend":false,"mega":false,"types":["water"],"stats":{"hp":35,"atk":65,"def":35,"spa":65,"spd":35,"spe":65},"learn":[[1,"water-gun"],[6,"water-pulse"],[12,"psybeam"],[16,"brine"],[20,"aurora-beam"],[28,"bullet-seed"],[33,"signal-beam"],[37,"waterfall"],[41,"ice-beam"],[46,"hyper-beam"],[64,"hydro-pump"]],"wild":true,"evolves":[224]},
{"id":224,"name":"Octillery","base":224,"legend":false,"mega":false,"types":["water"],"stats":{"hp":75,"atk":105,"def":75,"spa":105,"spd":75,"spe":45},"learn":[[1,"water-gun"],[5,"water-pulse"],[10,"constrict"],[15,"psybeam"],[19,"brine"],[23,"aurora-beam"],[28,"octazooka"],[33,"signal-beam"],[37,"bullet-seed"],[42,"waterfall"],[47,"ice-beam"],[54,"hyper-beam"],[65,"hydro-pump"]],"wild":true,"evolves":[]},
{"id":225,"name":"Delibird","base":225,"legend":false,"mega":false,"types":["ice","flying"],"stats":{"hp":45,"atk":55,"def":45,"spa":65,"spd":45,"spe":75},"learn":[[1,"present"],[15,"acrobatics"],[19,"icy-wind"],[24,"air-cutter"],[29,"frost-breath"],[33,"drill-peck"],[38,"ice-punch"],[43,"icicle-spear"],[47,"ice-spinner"],[51,"air-slash"],[56,"fly"],[61,"ice-beam"],[65,"blizzard"],[85,"brave-bird"]],"wild":true,"evolves":[]},
{"id":226,"name":"Mantine","base":226,"legend":false,"mega":false,"types":["water","flying"],"stats":{"hp":85,"atk":40,"def":70,"spa":80,"spd":140,"spe":70},"learn":[[1,"tackle"],[6,"wing-attack"],[10,"bullet-seed"],[15,"water-gun"],[20,"psybeam"],[24,"supersonic"],[28,"confuse-ray"],[33,"water-pulse"],[38,"brine"],[42,"headbutt"],[46,"scald"],[51,"air-slash"],[56,"take-down"],[60,"surf"],[65,"hydro-pump"],[70,"hurricane"]],"wild":true,"evolves":[]},
{"id":227,"name":"Skarmory","base":227,"legend":false,"mega":false,"types":["steel","flying"],"stats":{"hp":65,"atk":80,"def":140,"spa":40,"spd":70,"spe":70},"learn":[[1,"peck"],[8,"fury-attack"],[12,"metal-claw"],[16,"aerial-ace"],[24,"slash"],[29,"steel-wing"],[33,"iron-head"],[37,"dual-wingbeat"],[42,"payback"],[47,"fly"],[53,"night-slash"],[73,"brave-bird"]],"wild":true,"evolves":[]},
{"id":228,"name":"Houndour","base":228,"legend":false,"mega":false,"types":["dark","fire"],"stats":{"hp":45,"atk":60,"def":30,"spa":80,"spd":50,"spe":65},"learn":[[1,"ember"],[8,"smog"],[15,"payback"],[19,"snarl"],[23,"incinerate"],[28,"beat-up"],[33,"lash-out"],[37,"burning-jealousy"],[41,"dark-pulse"],[46,"flamethrower"],[51,"heat-wave"],[65,"inferno"],[69,"fire-blast"],[85,"overheat"]],"wild":true,"evolves":[229]},
{"id":229,"name":"Houndoom","base":229,"legend":false,"mega":false,"types":["dark","fire"],"stats":{"hp":75,"atk":90,"def":50,"spa":110,"spd":80,"spe":95},"learn":[[1,"ember"],[8,"smog"],[15,"flame-charge"],[20,"payback"],[24,"snarl"],[28,"incinerate"],[33,"beat-up"],[38,"lash-out"],[42,"burning-jealousy"],[46,"dark-pulse"],[51,"heat-wave"],[65,"inferno"],[69,"fire-blast"],[85,"overheat"]],"wild":true,"evolves":[]},
{"id":230,"name":"Kingdra","base":230,"legend":false,"mega":false,"types":["water","dragon"],"stats":{"hp":75,"atk":95,"def":95,"spa":95,"spd":95,"spe":85},"learn":[[1,"water-gun"],[10,"twister"],[15,"chilling-water"],[20,"breaking-swipe"],[25,"brine"],[30,"scale-shot"],[34,"scald"],[44,"dragon-pulse"],[64,"hydro-pump"],[84,"wave-crash"],[88,"outrage"],[93,"draco-meteor"]],"wild":true,"evolves":[]},
{"id":231,"name":"Phanpy","base":231,"legend":false,"mega":false,"types":["ground"],"stats":{"hp":90,"atk":60,"def":60,"spa":40,"spd":40,"spe":40},"learn":[[1,"tackle"],[6,"flail"],[10,"rollout"],[15,"bulldoze"],[24,"slam"],[29,"take-down"],[33,"stomping-tantrum"],[37,"dig"],[45,"high-horsepower"],[65,"earthquake"],[85,"last-resort"],[85,"double-edge"]],"wild":true,"evolves":[232]},
{"id":232,"name":"Donphan","base":232,"legend":false,"mega":false,"types":["ground"],"stats":{"hp":90,"atk":120,"def":120,"spa":60,"spd":60,"spe":50},"learn":[[1,"tackle"],[6,"fury-attack"],[11,"flail"],[15,"rapid-spin"],[19,"rollout"],[24,"assurance"],[28,"bulldoze"],[32,"knock-off"],[37,"slam"],[42,"take-down"],[46,"rock-tomb"],[50,"stomping-tantrum"],[55,"dig"],[60,"high-horsepower"],[64,"giga-impact"],[68,"earthquake"],[85,"last-resort"],[85,"double-edge"]],"wild":true,"evolves":[]},
{"id":233,"name":"Porygon2","base":233,"legend":false,"mega":false,"types":["normal"],"stats":{"hp":85,"atk":80,"def":90,"spa":105,"spd":95,"spe":60},"learn":[[1,"tackle"],[15,"thunder-shock"],[20,"swift"],[24,"psybeam"],[28,"thunder-wave"],[33,"signal-beam"],[38,"tera-blast"],[42,"discharge"],[60,"hyper-beam"],[80,"double-edge"],[85,"zap-cannon"]],"wild":true,"evolves":[]},
{"id":234,"name":"Stantler","base":234,"legend":false,"mega":false,"types":["normal"],"stats":{"hp":73,"atk":95,"def":62,"spa":85,"spd":65,"spe":85},"learn":[[1,"tackle"],[7,"astonish"],[12,"hypnosis"],[17,"stomp"],[21,"take-down"],[25,"confuse-ray"],[37,"zen-headbutt"],[43,"lunge"],[63,"jump-kick"],[83,"double-edge"]],"wild":true,"evolves":[]},
{"id":235,"name":"Smeargle","base":235,"legend":false,"mega":false,"types":["normal"],"stats":{"hp":55,"atk":20,"def":35,"spa":20,"spd":45,"spe":75},"learn":[[1,"tackle"],[21,"body-slam"]],"wild":true,"evolves":[]},
{"id":236,"name":"Tyrogue","base":236,"legend":false,"mega":false,"types":["fighting"],"stats":{"hp":35,"atk":35,"def":35,"spa":35,"spd":35,"spe":35},"learn":[[1,"tackle"],[1,"fake-out"],[15,"rock-smash"],[19,"low-kick"],[23,"low-sweep"],[30,"brick-break"]],"wild":false,"evolves":[106,107,237]},
{"id":237,"name":"Hitmontop","base":237,"legend":false,"mega":false,"types":["fighting"],"stats":{"hp":50,"atk":95,"def":95,"spa":35,"spd":110,"spe":70},"learn":[[1,"tackle"],[1,"fake-out"],[8,"gyro-ball"],[13,"pursuit"],[17,"rock-smash"],[21,"triple-kick"],[26,"low-kick"],[31,"low-sweep"],[35,"rapid-spin"],[39,"sucker-punch"],[44,"brick-break"],[48,"dig"],[52,"close-combat"]],"wild":true,"evolves":[]},
{"id":238,"name":"Smoochum","base":238,"legend":false,"mega":false,"types":["ice","psychic"],"stats":{"hp":45,"atk":30,"def":15,"spa":85,"spd":65,"spe":65},"learn":[[1,"lick"],[5,"pound"],[10,"powder-snow"],[15,"confusion"],[19,"icy-wind"],[23,"frost-breath"],[28,"covet"],[32,"sing"],[36,"psyshock"],[41,"psychic"],[46,"sweet-kiss"],[50,"ice-beam"],[65,"blizzard"]],"wild":false,"evolves":[124]},
{"id":239,"name":"Elekid","base":239,"legend":false,"mega":false,"types":["electric"],"stats":{"hp":45,"atk":63,"def":37,"spa":65,"spd":55,"spe":95},"learn":[[1,"quick-attack"],[5,"thunder-shock"],[12,"swift"],[17,"charge-beam"],[21,"electroweb"],[25,"electro-ball"],[30,"shock-wave"],[35,"thunder-wave"],[39,"thunder-punch"],[43,"discharge"],[48,"low-kick"],[53,"thunderbolt"],[60,"thunder"],[80,"zap-cannon"]],"wild":false,"evolves":[125]},
{"id":240,"name":"Magby","base":240,"legend":false,"mega":false,"types":["fire"],"stats":{"hp":45,"atk":75,"def":37,"spa":70,"spd":55,"spe":83},"learn":[[1,"smog"],[5,"ember"],[12,"clear-smog"],[17,"feint-attack"],[22,"flame-charge"],[26,"incinerate"],[30,"flame-wheel"],[35,"confuse-ray"],[40,"flame-burst"],[44,"fire-punch"],[48,"low-kick"],[53,"flamethrower"],[58,"heat-wave"],[65,"fire-blast"],[85,"flare-blitz"],[90,"overheat"]],"wild":false,"evolves":[126]},
{"id":241,"name":"Miltank","base":241,"legend":false,"mega":false,"types":["normal"],"stats":{"hp":95,"atk":80,"def":105,"spa":40,"spd":70,"spe":100},"learn":[[1,"tackle"],[6,"rollout"],[15,"stomp"],[25,"headbutt"],[30,"zen-headbutt"],[35,"mega-punch"],[40,"body-slam"],[44,"gyro-ball"],[49,"play-rough"],[54,"wake-up-slap"],[58,"high-horsepower"],[75,"mega-kick"]],"wild":true,"evolves":[]},
{"id":242,"name":"Blissey","base":242,"legend":false,"mega":false,"types":["normal"],"stats":{"hp":255,"atk":10,"def":10,"spa":75,"spd":135,"spe":55},"learn":[[1,"pound"],[6,"covet"],[11,"disarming-voice"],[15,"sweet-kiss"],[19,"echoed-voice"],[24,"hidden-power"],[29,"sing"],[33,"fling"],[37,"tera-blast"],[45,"uproar"],[85,"last-resort"]],"wild":true,"evolves":[]},
{"id":243,"name":"Raikou","base":243,"legend":true,"mega":false,"types":["electric"],"stats":{"hp":90,"atk":85,"def":75,"spa":115,"spd":100,"spe":115},"learn":[[1,"quick-attack"],[5,"thunder-shock"],[10,"extreme-speed"],[15,"spark"],[19,"bite"],[23,"charge-beam"],[28,"electroweb"],[33,"shock-wave"],[37,"volt-switch"],[42,"crunch"],[47,"thunderbolt"],[51,"extrasensory"],[68,"thunder"],[85,"zap-cannon"]],"wild":false,"evolves":[]},
{"id":244,"name":"Entei","base":244,"legend":true,"mega":false,"types":["fire"],"stats":{"hp":115,"atk":115,"def":85,"spa":90,"spd":75,"spe":100},"learn":[[1,"ember"],[5,"stomp"],[9,"extreme-speed"],[14,"flame-wheel"],[19,"bite"],[30,"fire-fang"],[42,"crunch"],[48,"extrasensory"],[65,"sacred-fire"],[85,"eruption"],[90,"flare-blitz"]],"wild":false,"evolves":[]},
{"id":245,"name":"Suicune","base":245,"legend":true,"mega":false,"types":["water"],"stats":{"hp":100,"atk":75,"def":115,"spa":90,"spd":115,"spe":85},"learn":[[1,"gust"],[6,"water-gun"],[10,"bubble-beam"],[14,"extreme-speed"],[19,"bite"],[29,"aurora-beam"],[33,"waterfall"],[38,"scald"],[43,"crunch"],[48,"extrasensory"],[54,"surf"],[72,"hydro-pump"],[78,"blizzard"]],"wild":false,"evolves":[]},
{"id":246,"name":"Larvitar","base":246,"legend":false,"mega":false,"types":["rock","ground"],"stats":{"hp":50,"atk":64,"def":50,"spa":45,"spd":50,"spe":41},"learn":[[1,"tackle"],[6,"rock-throw"],[10,"payback"],[14,"bite"],[19,"chip-away"],[24,"mud-slap"],[28,"sand-tomb"],[32,"mud-shot"],[37,"bulldoze"],[42,"rock-slide"],[46,"stomping-tantrum"],[50,"crunch"],[55,"rock-blast"],[60,"dig"],[64,"hyper-beam"],[68,"earthquake"],[73,"stone-edge"],[85,"thrash"]],"wild":true,"evolves":[247]},
{"id":247,"name":"Pupitar","base":247,"legend":false,"mega":false,"types":["rock","ground"],"stats":{"hp":70,"atk":84,"def":70,"spa":65,"spd":70,"spe":51},"learn":[[1,"tackle"],[6,"rock-throw"],[11,"payback"],[15,"bite"],[19,"chip-away"],[24,"mud-slap"],[29,"sand-tomb"],[33,"mud-shot"],[37,"bulldoze"],[42,"rock-slide"],[47,"stomping-tantrum"],[51,"dark-pulse"],[55,"crunch"],[60,"rock-blast"],[65,"dig"],[69,"hyper-beam"],[73,"earthquake"],[78,"stone-edge"],[85,"thrash"]],"wild":true,"evolves":[248]},
{"id":248,"name":"Tyranitar","base":248,"legend":false,"mega":false,"types":["rock","dark"],"stats":{"hp":100,"atk":134,"def":110,"spa":95,"spd":100,"spe":61},"learn":[[1,"tackle"],[5,"rock-throw"],[10,"payback"],[15,"bite"],[19,"chip-away"],[23,"mud-slap"],[28,"sand-tomb"],[33,"mud-shot"],[37,"bulldoze"],[41,"knock-off"],[46,"rock-slide"],[51,"stomping-tantrum"],[55,"crunch"],[59,"rock-blast"],[64,"dig"],[68,"foul-play"],[72,"hyper-beam"],[77,"giga-impact"],[82,"earthquake"],[86,"stone-edge"],[90,"thrash"]],"wild":true,"evolves":[]},
{"id":249,"name":"Lugia","base":249,"legend":true,"mega":false,"types":["psychic","flying"],"stats":{"hp":106,"atk":90,"def":130,"spa":90,"spd":154,"spe":110},"learn":[[1,"gust"],[5,"weather-ball"],[9,"ancient-power"],[15,"acrobatics"],[20,"air-cutter"],[30,"air-slash"],[34,"psychic-noise"],[39,"zen-headbutt"],[44,"dual-wingbeat"],[48,"swift"],[52,"fly"],[57,"psychic"],[65,"dragon-rush"],[69,"aeroblast"],[74,"hurricane"],[79,"hydro-pump"],[85,"future-sight"],[89,"brave-bird"],[94,"sky-attack"]],"wild":false,"evolves":[]},
{"id":250,"name":"Ho-Oh","base":250,"legend":true,"mega":false,"types":["fire","flying"],"stats":{"hp":106,"atk":130,"def":90,"spa":110,"spd":154,"spe":90},"learn":[[1,"gust"],[6,"weather-ball"],[10,"ancient-power"],[15,"fire-spin"],[20,"flame-charge"],[25,"incinerate"],[30,"mystical-fire"],[36,"extrasensory"],[43,"swift"],[47,"flamethrower"],[51,"heat-wave"],[65,"sacred-fire"],[85,"future-sight"],[89,"brave-bird"],[93,"flare-blitz"],[98,"sky-attack"]],"wild":false,"evolves":[]},
{"id":251,"name":"Celebi","base":251,"legend":true,"mega":false,"types":["psychic","grass"],"stats":{"hp":100,"atk":100,"def":100,"spa":100,"spd":100,"spe":100},"learn":[[1,"confusion"],[10,"magical-leaf"],[30,"ancient-power"],[34,"psycho-cut"],[38,"giga-drain"],[43,"seed-bomb"],[47,"zen-headbutt"],[51,"psychic"],[56,"leaf-blade"],[65,"future-sight"],[85,"solar-beam"],[89,"solar-blade"],[94,"leaf-storm"]],"wild":false,"evolves":[]},
{"id":252,"name":"Treecko","base":252,"legend":false,"mega":false,"types":["grass"],"stats":{"hp":40,"atk":45,"def":35,"spa":65,"spd":55,"spe":70},"learn":[[1,"pound"],[5,"leafage"],[10,"mega-drain"],[15,"magical-leaf"],[19,"pursuit"],[24,"assurance"],[29,"giga-drain"],[33,"slam"],[37,"energy-ball"],[50,"leaf-storm"]],"wild":true,"evolves":[253]},
{"id":253,"name":"Grovyle","base":253,"legend":false,"mega":false,"types":["grass"],"stats":{"hp":50,"atk":65,"def":45,"spa":85,"spd":65,"spe":95},"learn":[[1,"pound"],[5,"leafage"],[10,"mega-drain"],[15,"magical-leaf"],[19,"pursuit"],[23,"assurance"],[28,"giga-drain"],[33,"slam"],[37,"energy-ball"],[41,"fury-cutter"],[46,"x-scissor"],[63,"leaf-storm"]],"wild":true,"evolves":[254]},
{"id":254,"name":"Sceptile","base":254,"legend":false,"mega":false,"types":["grass"],"stats":{"hp":70,"atk":85,"def":65,"spa":105,"spd":85,"spe":120},"learn":[[1,"pound"],[5,"leafage"],[9,"mega-drain"],[15,"magical-leaf"],[20,"pursuit"],[24,"assurance"],[28,"leaf-blade"],[33,"giga-drain"],[38,"slam"],[42,"energy-ball"],[46,"dual-chop"],[51,"fury-cutter"],[56,"x-scissor"],[63,"leaf-storm"]],"wild":true,"evolves":[]},
{"id":255,"name":"Torchic","base":255,"legend":false,"mega":false,"types":["fire"],"stats":{"hp":45,"atk":60,"def":40,"spa":70,"spd":50,"spe":45},"learn":[[1,"scratch"],[6,"ember"],[10,"flame-charge"],[14,"peck"],[19,"incinerate"],[24,"aerial-ace"],[28,"slash"],[32,"bounce"],[37,"flame-burst"],[42,"flamethrower"],[46,"reversal"],[56,"fire-blast"],[76,"overheat"]],"wild":true,"evolves":[256]},
{"id":256,"name":"Combusken","base":256,"legend":false,"mega":false,"types":["fire","fighting"],"stats":{"hp":60,"atk":85,"def":60,"spa":85,"spd":60,"spe":55},"learn":[[1,"scratch"],[6,"ember"],[11,"flame-charge"],[15,"double-kick"],[19,"peck"],[24,"incinerate"],[29,"low-sweep"],[33,"aerial-ace"],[37,"slash"],[42,"flame-burst"],[47,"brick-break"],[51,"bounce"],[56,"flamethrower"],[61,"reversal"],[65,"sky-uppercut"],[69,"fire-blast"],[85,"flare-blitz"],[90,"close-combat"],[94,"overheat"]],"wild":true,"evolves":[257]},
{"id":257,"name":"Blaziken","base":257,"legend":false,"mega":false,"types":["fire","fighting"],"stats":{"hp":80,"atk":120,"def":70,"spa":110,"spd":70,"spe":80},"learn":[[1,"scratch"],[5,"ember"],[10,"flame-charge"],[15,"double-kick"],[19,"peck"],[23,"incinerate"],[28,"low-sweep"],[33,"aerial-ace"],[37,"slash"],[42,"flame-burst"],[47,"brick-break"],[51,"flamethrower"],[55,"bounce"],[60,"blaze-kick"],[65,"reversal"],[69,"sky-uppercut"],[73,"fire-blast"],[85,"overheat"],[90,"flare-blitz"],[94,"brave-bird"],[98,"close-combat"]],"wild":true,"evolves":[]},
{"id":258,"name":"Mudkip","base":258,"legend":false,"mega":false,"types":["water"],"stats":{"hp":50,"atk":70,"def":50,"spa":50,"spd":50,"spe":40},"learn":[[1,"tackle"],[5,"water-gun"],[9,"rock-smash"],[14,"mud-slap"],[18,"rock-throw"],[22,"chilling-water"],[27,"supersonic"],[32,"water-pulse"],[36,"rock-slide"],[40,"take-down"],[45,"surf"],[50,"waterfall"],[54,"liquidation"]],"wild":true,"evolves":[259]},
{"id":259,"name":"Marshtomp","base":259,"legend":false,"mega":false,"types":["water","ground"],"stats":{"hp":70,"atk":85,"def":70,"spa":60,"spd":70,"spe":50},"learn":[[1,"tackle"],[5,"water-gun"],[9,"rock-smash"],[14,"mud-slap"],[19,"rock-throw"],[23,"mud-shot"],[27,"chilling-water"],[32,"bulldoze"],[37,"supersonic"],[41,"water-pulse"],[45,"rock-slide"],[50,"surf"],[55,"dig"],[59,"waterfall"],[63,"take-down"],[68,"liquidation"],[73,"earthquake"]],"wild":true,"evolves":[260]},
{"id":260,"name":"Swampert","base":260,"legend":false,"mega":false,"types":["water","ground"],"stats":{"hp":100,"atk":110,"def":90,"spa":85,"spd":90,"spe":60},"learn":[[1,"tackle"],[6,"water-gun"],[10,"rock-smash"],[14,"mud-slap"],[19,"rock-throw"],[24,"mud-shot"],[28,"chilling-water"],[32,"flip-turn"],[37,"bulldoze"],[42,"supersonic"],[46,"rock-slide"],[50,"surf"],[55,"dig"],[60,"waterfall"],[64,"take-down"],[68,"liquidation"],[73,"high-horsepower"],[78,"hammer-arm"],[82,"earthquake"]],"wild":true,"evolves":[]},
{"id":261,"name":"Poochyena","base":261,"legend":false,"mega":false,"types":["dark"],"stats":{"hp":35,"atk":55,"def":35,"spa":30,"spd":30,"spe":35},"learn":[[1,"tackle"],[10,"bite"],[15,"mud-slap"],[28,"headbutt"],[32,"lash-out"],[37,"crunch"],[42,"take-down"],[46,"play-rough"],[50,"foul-play"]],"wild":true,"evolves":[262]},
{"id":262,"name":"Mightyena","base":262,"legend":false,"mega":false,"types":["dark"],"stats":{"hp":70,"atk":90,"def":70,"spa":60,"spd":60,"spe":70},"learn":[[1,"tackle"],[5,"snarl"],[10,"bite"],[15,"mud-slap"],[28,"headbutt"],[32,"lash-out"],[37,"crunch"],[45,"foul-play"],[49,"take-down"],[56,"play-rough"]],"wild":true,"evolves":[]},
{"id":263,"name":"Zigzagoon","base":263,"legend":false,"mega":false,"types":["normal"],"stats":{"hp":38,"atk":30,"def":41,"spa":30,"spd":41,"spe":60},"learn":[[1,"tackle"],[9,"covet"],[13,"headbutt"],[18,"pin-missile"],[24,"take-down"],[28,"fling"],[32,"flail"],[50,"double-edge"]],"wild":true,"evolves":[264]},
{"id":264,"name":"Linoone","base":264,"legend":false,"mega":false,"types":["normal"],"stats":{"hp":78,"atk":70,"def":61,"spa":50,"spd":61,"spe":100},"learn":[[1,"tackle"],[9,"covet"],[13,"headbutt"],[18,"pin-missile"],[23,"slash"],[28,"take-down"],[33,"fling"],[38,"flail"],[58,"double-edge"]],"wild":true,"evolves":[]},
{"id":265,"name":"Wurmple","base":265,"legend":false,"mega":false,"types":["bug"],"stats":{"hp":45,"atk":45,"def":35,"spa":20,"spd":30,"spe":20},"learn":[[1,"tackle"],[6,"poison-sting"],[15,"bug-bite"]],"wild":true,"evolves":[266,268]},
{"id":266,"name":"Silcoon","base":266,"legend":false,"mega":false,"types":["bug"],"stats":{"hp":50,"atk":35,"def":55,"spa":25,"spd":25,"spe":15},"learn":[[1,"tackle"],[6,"poison-sting"],[15,"bug-bite"]],"wild":true,"evolves":[267]},
{"id":267,"name":"Beautifly","base":267,"legend":false,"mega":false,"types":["bug","flying"],"stats":{"hp":60,"atk":70,"def":50,"spa":100,"spd":50,"spe":65},"learn":[[1,"tackle"],[5,"poison-sting"],[10,"gust"],[15,"absorb"],[19,"aerial-ace"],[23,"bug-bite"],[28,"struggle-bug"],[33,"stun-spore"],[37,"air-cutter"],[41,"mega-drain"],[46,"leech-life"],[51,"silver-wind"],[55,"giga-drain"],[59,"bug-buzz"]],"wild":true,"evolves":[]},
{"id":268,"name":"Cascoon","base":268,"legend":false,"mega":false,"types":["bug"],"stats":{"hp":50,"atk":35,"def":55,"spa":25,"spd":25,"spe":15},"learn":[[1,"tackle"],[5,"poison-sting"],[15,"bug-bite"]],"wild":true,"evolves":[269]},
{"id":269,"name":"Dustox","base":269,"legend":false,"mega":false,"types":["bug","poison"],"stats":{"hp":60,"atk":50,"def":70,"spa":50,"spd":90,"spe":65},"learn":[[1,"tackle"],[6,"poison-sting"],[10,"gust"],[14,"confusion"],[19,"bug-bite"],[24,"poison-powder"],[28,"venoshock"],[32,"psybeam"],[37,"leech-life"],[42,"toxic"],[46,"bug-buzz"],[51,"sludge-bomb"]],"wild":true,"evolves":[]},
{"id":270,"name":"Lotad","base":270,"legend":false,"mega":false,"types":["water","grass"],"stats":{"hp":40,"atk":30,"def":30,"spa":40,"spd":50,"spe":30},"learn":[[1,"astonish"],[6,"absorb"],[11,"water-gun"],[15,"mega-drain"],[19,"grassy-glide"],[24,"chilling-water"],[29,"magical-leaf"],[33,"water-pulse"],[38,"flail"],[43,"bubble-beam"],[47,"giga-drain"],[51,"scald"],[56,"zen-headbutt"],[61,"energy-ball"],[65,"surf"],[69,"solar-beam"]],"wild":true,"evolves":[271]},
{"id":271,"name":"Lombre","base":271,"legend":false,"mega":false,"types":["water","grass"],"stats":{"hp":60,"atk":50,"def":50,"spa":60,"spd":70,"spe":50},"learn":[[1,"astonish"],[5,"absorb"],[10,"water-gun"],[15,"mega-drain"],[16,"fake-out"],[19,"grassy-glide"],[24,"chilling-water"],[29,"magical-leaf"],[33,"water-pulse"],[37,"flail"],[42,"fury-swipes"],[47,"bubble-beam"],[51,"scald"],[55,"uproar"],[60,"knock-off"],[65,"giga-drain"],[69,"surf"],[73,"zen-headbutt"],[78,"energy-ball"],[83,"hydro-pump"],[87,"solar-beam"]],"wild":true,"evolves":[272]},
{"id":272,"name":"Ludicolo","base":272,"legend":false,"mega":false,"types":["water","grass"],"stats":{"hp":80,"atk":70,"def":70,"spa":90,"spd":100,"spe":70},"learn":[[1,"astonish"],[5,"absorb"],[10,"water-gun"],[15,"mega-drain"],[16,"fake-out"],[19,"grassy-glide"],[23,"chilling-water"],[28,"magical-leaf"],[33,"water-pulse"],[37,"flail"],[41,"fury-swipes"],[46,"bubble-beam"],[51,"scald"],[55,"uproar"],[59,"knock-off"],[64,"giga-drain"],[69,"surf"],[73,"zen-headbutt"],[77,"energy-ball"],[82,"hydro-pump"],[87,"solar-beam"],[91,"leaf-storm"]],"wild":true,"evolves":[]},
{"id":273,"name":"Seedot","base":273,"legend":false,"mega":false,"types":["grass"],"stats":{"hp":40,"atk":40,"def":50,"spa":30,"spd":30,"spe":30},"learn":[[1,"tackle"],[5,"absorb"],[9,"astonish"],[14,"rollout"],[19,"mega-drain"],[23,"trailblaze"],[27,"grassy-glide"],[32,"payback"],[37,"headbutt"],[41,"giga-drain"],[45,"sucker-punch"],[50,"bullet-seed"],[55,"seed-bomb"],[59,"solar-beam"],[70,"leaf-storm"],[85,"explosion"]],"wild":true,"evolves":[274]},
{"id":274,"name":"Nuzleaf","base":274,"legend":false,"mega":false,"types":["grass","dark"],"stats":{"hp":70,"atk":70,"def":40,"spa":60,"spd":40,"spe":60},"learn":[[1,"tackle"],[5,"absorb"],[9,"astonish"],[12,"fake-out"],[13,"rollout"],[17,"beat-up"],[21,"fling"],[25,"snarl"],[29,"trailblaze"],[33,"grassy-glide"],[37,"thief"],[41,"knock-off"],[45,"razor-wind"],[49,"headbutt"],[53,"razor-leaf"],[57,"giga-drain"],[61,"lash-out"],[65,"bullet-seed"],[69,"seed-bomb"],[73,"extrasensory"],[77,"foul-play"],[81,"leaf-blade"],[85,"explosion"],[85,"solar-beam"],[89,"leaf-storm"],[93,"solar-blade"]],"wild":true,"evolves":[275]},
{"id":275,"name":"Shiftry","base":275,"legend":false,"mega":false,"types":["grass","dark"],"stats":{"hp":90,"atk":100,"def":60,"spa":90,"spd":60,"spe":80},"learn":[[1,"tackle"],[5,"absorb"],[9,"astonish"],[12,"fake-out"],[13,"rollout"],[17,"beat-up"],[21,"fling"],[25,"snarl"],[29,"trailblaze"],[33,"grassy-glide"],[37,"thief"],[41,"knock-off"],[45,"razor-wind"],[49,"razor-leaf"],[53,"giga-drain"],[57,"lash-out"],[61,"bullet-seed"],[65,"throat-chop"],[69,"seed-bomb"],[73,"extrasensory"],[77,"foul-play"],[81,"leaf-blade"],[85,"hurricane"],[85,"explosion"],[89,"solar-beam"],[93,"leaf-storm"],[97,"solar-blade"]],"wild":true,"evolves":[]},
{"id":276,"name":"Taillow","base":276,"legend":false,"mega":false,"types":["normal","flying"],"stats":{"hp":40,"atk":55,"def":30,"spa":30,"spd":30,"spe":85},"learn":[[1,"peck"],[9,"quick-attack"],[14,"wing-attack"],[30,"facade"],[45,"reversal"],[65,"brave-bird"]],"wild":true,"evolves":[277]},
{"id":277,"name":"Swellow","base":277,"legend":false,"mega":false,"types":["normal","flying"],"stats":{"hp":60,"atk":85,"def":60,"spa":75,"spd":50,"spe":125},"learn":[[1,"peck"],[9,"quick-attack"],[13,"wing-attack"],[18,"hidden-power"],[30,"facade"],[34,"air-slash"],[53,"reversal"],[73,"brave-bird"]],"wild":true,"evolves":[]},
{"id":278,"name":"Wingull","base":278,"legend":false,"mega":false,"types":["water","flying"],"stats":{"hp":40,"atk":30,"def":30,"spa":55,"spd":30,"spe":85},"learn":[[1,"water-gun"],[6,"quick-attack"],[10,"supersonic"],[15,"wing-attack"],[20,"chilling-water"],[24,"brine"],[28,"air-cutter"],[33,"pursuit"],[38,"air-slash"],[42,"scald"],[46,"surf"],[65,"hurricane"],[70,"hydro-pump"]],"wild":true,"evolves":[279]},
{"id":279,"name":"Pelipper","base":279,"legend":false,"mega":false,"types":["water","flying"],"stats":{"hp":60,"atk":50,"def":100,"spa":95,"spd":70,"spe":65},"learn":[[1,"water-gun"],[6,"quick-attack"],[10,"supersonic"],[15,"wing-attack"],[20,"chilling-water"],[25,"air-cutter"],[29,"brine"],[33,"payback"],[38,"air-slash"],[43,"scald"],[47,"fling"],[51,"surf"],[65,"hurricane"],[70,"hydro-pump"]],"wild":true,"evolves":[]},
{"id":280,"name":"Ralts","base":280,"legend":false,"mega":false,"types":["psychic","fairy"],"stats":{"hp":28,"atk":25,"def":25,"spa":45,"spd":35,"spe":40},"learn":[[1,"disarming-voice"],[6,"confusion"],[11,"hypnosis"],[15,"draining-kiss"],[19,"magical-leaf"],[24,"psybeam"],[30,"dazzling-gleam"],[34,"psychic"],[50,"future-sight"],[65,"dream-eater"]],"wild":true,"evolves":[281]},
{"id":281,"name":"Kirlia","base":281,"legend":false,"mega":false,"types":["psychic","fairy"],"stats":{"hp":38,"atk":35,"def":35,"spa":65,"spd":55,"spe":50},"learn":[[1,"disarming-voice"],[6,"confusion"],[11,"hypnosis"],[16,"draining-kiss"],[20,"magical-leaf"],[24,"psybeam"],[30,"dazzling-gleam"],[38,"psychic"],[58,"future-sight"],[65,"dream-eater"]],"wild":true,"evolves":[282,475]},
{"id":282,"name":"Gardevoir","base":282,"legend":false,"mega":false,"types":["psychic","fairy"],"stats":{"hp":68,"atk":65,"def":65,"spa":125,"spd":115,"spe":80},"learn":[[1,"disarming-voice"],[6,"confusion"],[10,"hypnosis"],[15,"draining-kiss"],[20,"magical-leaf"],[24,"psybeam"],[31,"dazzling-gleam"],[42,"psychic"],[49,"moonblast"],[65,"dream-eater"],[69,"future-sight"]],"wild":true,"evolves":[]},
{"id":283,"name":"Surskit","base":283,"legend":false,"mega":false,"types":["bug","water"],"stats":{"hp":40,"atk":30,"def":32,"spa":50,"spd":52,"spe":65},"learn":[[1,"water-gun"],[6,"quick-attack"],[15,"infestation"],[19,"struggle-bug"],[24,"chilling-water"],[29,"water-pulse"],[33,"bubble-beam"],[38,"scald"],[45,"surf"],[49,"bug-buzz"],[65,"hydro-pump"]],"wild":true,"evolves":[284]},
{"id":284,"name":"Masquerain","base":284,"legend":false,"mega":false,"types":["bug","flying"],"stats":{"hp":70,"atk":60,"def":62,"spa":100,"spd":82,"spe":80},"learn":[[1,"water-gun"],[6,"quick-attack"],[15,"infestation"],[19,"acrobatics"],[24,"aerial-ace"],[29,"struggle-bug"],[33,"chilling-water"],[37,"water-pulse"],[42,"gust"],[47,"bubble-beam"],[51,"air-cutter"],[55,"stun-spore"],[60,"scald"],[65,"silver-wind"],[69,"air-slash"],[73,"supersonic"],[78,"giga-drain"],[83,"bug-buzz"],[87,"surf"],[91,"hurricane"],[96,"hydro-pump"]],"wild":true,"evolves":[]},
{"id":285,"name":"Shroomish","base":285,"legend":false,"mega":false,"types":["grass"],"stats":{"hp":60,"atk":40,"def":60,"spa":40,"spd":60,"spe":35},"learn":[[1,"absorb"],[6,"tackle"],[11,"stun-spore"],[15,"mega-drain"],[19,"magical-leaf"],[24,"headbutt"],[29,"poison-powder"],[33,"giga-drain"],[37,"bullet-seed"],[42,"toxic"],[47,"seed-bomb"],[51,"spore"],[55,"energy-ball"],[65,"solar-beam"]],"wild":true,"evolves":[286]},
{"id":286,"name":"Breloom","base":286,"legend":false,"mega":false,"types":["grass","fighting"],"stats":{"hp":60,"atk":130,"def":80,"spa":60,"spd":60,"spe":70},"learn":[[1,"absorb"],[5,"tackle"],[10,"stun-spore"],[15,"mach-punch"],[19,"mega-drain"],[23,"magical-leaf"],[28,"low-kick"],[33,"low-sweep"],[37,"headbutt"],[41,"poison-powder"],[46,"giga-drain"],[51,"drain-punch"],[55,"bullet-seed"],[59,"toxic"],[64,"sky-uppercut"],[69,"spore"],[73,"seed-bomb"],[77,"dynamic-punch"],[84,"close-combat"],[85,"focus-punch"]],"wild":true,"evolves":[]},
{"id":287,"name":"Slakoth","base":287,"legend":false,"mega":false,"types":["normal"],"stats":{"hp":60,"atk":60,"def":60,"spa":35,"spd":35,"spe":30},"learn":[[1,"scratch"],[14,"feint-attack"],[18,"headbutt"],[25,"throat-chop"],[30,"strength"],[34,"flail"],[38,"play-rough"],[45,"body-slam"],[50,"take-down"]],"wild":true,"evolves":[288]},
{"id":288,"name":"Vigoroth","base":288,"legend":false,"mega":false,"types":["normal"],"stats":{"hp":80,"atk":80,"def":80,"spa":55,"spd":55,"spe":90},"learn":[[1,"scratch"],[9,"uproar"],[14,"feint-attack"],[18,"headbutt"],[27,"throat-chop"],[32,"strength"],[36,"flail"],[40,"play-rough"],[45,"reversal"],[50,"body-slam"],[54,"take-down"],[65,"double-edge"],[85,"focus-punch"]],"wild":true,"evolves":[289]},
{"id":289,"name":"Slaking","base":289,"legend":false,"mega":false,"types":["normal"],"stats":{"hp":150,"atk":100,"def":100,"spa":60,"spd":65,"spe":60},"learn":[[1,"scratch"],[9,"uproar"],[14,"fury-swipes"],[18,"feint-attack"],[22,"headbutt"],[27,"throat-chop"],[32,"strength"],[38,"play-rough"],[42,"flail"],[47,"reversal"],[51,"fling"],[55,"body-slam"],[60,"take-down"],[65,"hammer-arm"],[85,"mega-kick"],[85,"focus-punch"]],"wild":true,"evolves":[]},
{"id":290,"name":"Nincada","base":290,"legend":false,"mega":false,"types":["bug","ground"],"stats":{"hp":31,"atk":45,"def":90,"spa":30,"spd":30,"spe":40},"learn":[[1,"scratch"],[5,"leech-life"],[15,"mud-slap"],[21,"absorb"],[25,"metal-claw"],[30,"fury-swipes"],[40,"dig"]],"wild":true,"evolves":[291,292]},
{"id":291,"name":"Ninjask","base":291,"legend":false,"mega":false,"types":["bug","flying"],"stats":{"hp":61,"atk":90,"def":45,"spa":50,"spd":50,"spe":160},"learn":[[1,"fury-cutter"],[5,"scratch"],[9,"leech-life"],[15,"mud-slap"],[19,"acrobatics"],[23,"aerial-ace"],[28,"absorb"],[33,"metal-claw"],[37,"fury-swipes"],[41,"dig"],[50,"slash"]],"wild":true,"evolves":[]},
{"id":292,"name":"Shedinja","base":292,"legend":false,"mega":false,"types":["bug","ghost"],"stats":{"hp":1,"atk":90,"def":45,"spa":30,"spd":30,"spe":40},"learn":[[1,"scratch"],[5,"leech-life"],[15,"mud-slap"],[20,"hex"],[25,"confuse-ray"],[29,"absorb"],[33,"metal-claw"],[38,"shadow-sneak"],[43,"shadow-claw"],[47,"fury-swipes"],[51,"dig"],[60,"phantom-force"]],"wild":true,"evolves":[]},
{"id":293,"name":"Whismur","base":293,"legend":false,"mega":false,"types":["normal"],"stats":{"hp":64,"atk":51,"def":23,"spa":51,"spd":23,"spe":28},"learn":[[1,"astonish"],[6,"pound"],[15,"hidden-power"],[21,"stomp"],[30,"facade"],[35,"mega-punch"],[39,"supersonic"],[43,"uproar"],[55,"mega-kick"],[85,"synchronoise"]],"wild":true,"evolves":[294]},
{"id":294,"name":"Loudred","base":294,"legend":false,"mega":false,"types":["normal"],"stats":{"hp":84,"atk":71,"def":43,"spa":71,"spd":43,"spe":48},"learn":[[1,"astonish"],[6,"pound"],[15,"hidden-power"],[20,"bite"],[24,"stomp"],[30,"facade"],[35,"mega-punch"],[39,"supersonic"],[43,"uproar"],[63,"mega-kick"],[85,"synchronoise"]],"wild":true,"evolves":[295]},
{"id":295,"name":"Exploud","base":295,"legend":false,"mega":false,"types":["normal"],"stats":{"hp":104,"atk":91,"def":63,"spa":91,"spd":73,"spe":68},"learn":[[1,"astonish"],[5,"pound"],[15,"hidden-power"],[20,"bite"],[24,"stomp"],[28,"crunch"],[33,"facade"],[38,"mega-punch"],[42,"supersonic"],[46,"uproar"],[65,"hyper-beam"],[85,"synchronoise"],[85,"mega-kick"],[89,"boomburst"]],"wild":true,"evolves":[]},
{"id":296,"name":"Makuhita","base":296,"legend":false,"mega":false,"types":["fighting"],"stats":{"hp":72,"atk":60,"def":30,"spa":20,"spd":30,"spe":25},"learn":[[1,"tackle"],[7,"arm-thrust"],[10,"fake-out"],[13,"force-palm"],[18,"low-sweep"],[23,"knock-off"],[27,"vital-throw"],[31,"smelling-salts"],[36,"brick-break"],[40,"body-press"],[44,"seismic-toss"],[49,"reversal"],[54,"heavy-slam"],[66,"close-combat"],[85,"focus-punch"]],"wild":true,"evolves":[297]},
{"id":297,"name":"Hariyama","base":297,"legend":false,"mega":false,"types":["fighting"],"stats":{"hp":144,"atk":120,"def":60,"spa":40,"spd":60,"spe":50},"learn":[[1,"tackle"],[7,"arm-thrust"],[10,"fake-out"],[13,"force-palm"],[17,"low-sweep"],[22,"knock-off"],[26,"vital-throw"],[30,"smelling-salts"],[35,"brick-break"],[40,"body-press"],[44,"seismic-toss"],[50,"reversal"],[55,"heavy-slam"],[74,"close-combat"],[85,"focus-punch"],[85,"headlong-rush"]],"wild":true,"evolves":[]},
{"id":298,"name":"Azurill","base":298,"legend":false,"mega":false,"types":["normal","fairy"],"stats":{"hp":50,"atk":20,"def":40,"spa":20,"spd":40,"spe":20},"learn":[[1,"water-gun"],[6,"bubble-beam"],[12,"slam"],[16,"draining-kiss"],[21,"bounce"],[30,"alluring-voice"],[45,"body-slam"],[49,"take-down"]],"wild":false,"evolves":[183]},
{"id":299,"name":"Nosepass","base":299,"legend":false,"mega":false,"types":["rock"],"stats":{"hp":30,"atk":45,"def":135,"spa":45,"spd":90,"spe":30},"learn":[[1,"tackle"],[10,"rock-throw"],[15,"thunder-wave"],[19,"rock-tomb"],[23,"spark"],[28,"rock-slide"],[33,"power-gem"],[37,"discharge"],[41,"earth-power"],[57,"stone-edge"],[77,"zap-cannon"],[85,"meteor-beam"]],"wild":true,"evolves":[476]},
{"id":300,"name":"Skitty","base":300,"legend":false,"mega":false,"types":["normal"],"stats":{"hp":50,"atk":45,"def":45,"spa":35,"spd":35,"spe":50},"learn":[[1,"fake-out"],[4,"tackle"],[8,"sing"],[13,"disarming-voice"],[18,"hidden-power"],[22,"fury-swipes"],[26,"payback"],[31,"feint-attack"],[36,"wake-up-slap"],[40,"secret-power"],[46,"play-rough"],[66,"double-edge"]],"wild":true,"evolves":[301]},
{"id":301,"name":"Delcatty","base":301,"legend":false,"mega":false,"types":["normal"],"stats":{"hp":70,"atk":65,"def":65,"spa":55,"spd":55,"spe":90},"learn":[[1,"fake-out"],[4,"tackle"],[8,"sing"],[13,"disarming-voice"],[18,"hidden-power"],[23,"fury-swipes"],[27,"payback"],[31,"feint-attack"],[36,"wake-up-slap"],[41,"secret-power"],[45,"strength"],[49,"play-rough"],[66,"double-edge"]],"wild":true,"evolves":[]},
{"id":302,"name":"Sableye","base":302,"legend":false,"mega":false,"types":["dark","ghost"],"stats":{"hp":50,"atk":75,"def":75,"spa":65,"spd":65,"spe":50},"learn":[[1,"scratch"],[6,"astonish"],[10,"confuse-ray"],[12,"fake-out"],[14,"shadow-sneak"],[19,"fling"],[24,"payback"],[28,"hex"],[32,"thief"],[37,"night-shade"],[41,"fury-swipes"],[45,"knock-off"],[50,"lash-out"],[55,"throat-chop"],[59,"shadow-claw"],[63,"power-gem"],[68,"zen-headbutt"],[73,"phantom-force"],[77,"foul-play"],[81,"poltergeist"]],"wild":true,"evolves":[]},
{"id":303,"name":"Mawile","base":303,"legend":false,"mega":false,"types":["steel","fairy"],"stats":{"hp":50,"atk":85,"def":85,"spa":55,"spd":55,"spe":50},"learn":[[1,"astonish"],[6,"fairy-wind"],[12,"bite"],[16,"draining-kiss"],[20,"vice-grip"],[25,"sucker-punch"],[29,"crunch"],[33,"flash-cannon"],[38,"iron-head"],[48,"play-rough"]],"wild":true,"evolves":[]},
{"id":304,"name":"Aron","base":304,"legend":false,"mega":false,"types":["steel","rock"],"stats":{"hp":50,"atk":70,"def":100,"spa":40,"spd":40,"spe":30},"learn":[[1,"tackle"],[5,"mud-slap"],[10,"metal-claw"],[14,"rock-tomb"],[18,"headbutt"],[24,"rock-slide"],[29,"iron-head"],[36,"take-down"],[52,"heavy-slam"],[65,"iron-tail"],[85,"double-edge"]],"wild":true,"evolves":[305]},
{"id":305,"name":"Lairon","base":305,"legend":false,"mega":false,"types":["steel","rock"],"stats":{"hp":60,"atk":90,"def":140,"spa":50,"spd":50,"spe":40},"learn":[[1,"tackle"],[5,"mud-slap"],[10,"metal-claw"],[15,"rock-tomb"],[19,"headbutt"],[24,"rock-slide"],[29,"iron-head"],[34,"rock-blast"],[40,"take-down"],[60,"heavy-slam"],[65,"iron-tail"],[70,"stone-edge"],[85,"double-edge"]],"wild":true,"evolves":[306]},
{"id":306,"name":"Aggron","base":306,"legend":false,"mega":false,"types":["steel","rock"],"stats":{"hp":70,"atk":110,"def":180,"spa":60,"spd":60,"spe":50},"learn":[[1,"tackle"],[5,"mud-slap"],[9,"metal-claw"],[14,"rock-tomb"],[19,"headbutt"],[24,"rock-slide"],[28,"iron-head"],[33,"rock-blast"],[40,"take-down"],[60,"iron-tail"],[65,"stone-edge"],[72,"heavy-slam"],[85,"double-edge"]],"wild":true,"evolves":[]},
{"id":307,"name":"Meditite","base":307,"legend":false,"mega":false,"types":["fighting","psychic"],"stats":{"hp":30,"atk":40,"def":55,"spa":40,"spd":55,"spe":60},"learn":[[1,"pound"],[6,"confusion"],[10,"low-kick"],[15,"low-sweep"],[20,"hidden-power"],[25,"psybeam"],[29,"zen-headbutt"],[39,"reversal"],[45,"psychic"],[65,"high-jump-kick"]],"wild":true,"evolves":[308]},
{"id":308,"name":"Medicham","base":308,"legend":false,"mega":false,"types":["fighting","psychic"],"stats":{"hp":60,"atk":100,"def":75,"spa":60,"spd":75,"spe":80},"learn":[[1,"confusion"],[6,"pound"],[11,"low-kick"],[15,"low-sweep"],[20,"hidden-power"],[25,"psybeam"],[30,"zen-headbutt"],[39,"reversal"],[59,"axe-kick"],[79,"high-jump-kick"]],"wild":true,"evolves":[]},
{"id":309,"name":"Electrike","base":309,"legend":false,"mega":false,"types":["electric"],"stats":{"hp":40,"atk":45,"def":40,"spa":65,"spd":40,"spe":65},"learn":[[1,"tackle"],[5,"thunder-wave"],[13,"spark"],[18,"charge-beam"],[22,"electro-ball"],[26,"shock-wave"],[31,"bite"],[35,"volt-switch"],[39,"discharge"],[52,"thunder"]],"wild":true,"evolves":[310]},
{"id":310,"name":"Manectric","base":310,"legend":false,"mega":false,"types":["electric"],"stats":{"hp":70,"atk":75,"def":60,"spa":105,"spd":60,"spe":105},"learn":[[1,"tackle"],[5,"thunder-wave"],[13,"spark"],[18,"charge-beam"],[22,"electro-ball"],[26,"shock-wave"],[31,"bite"],[36,"volt-switch"],[40,"discharge"],[56,"thunder"]],"wild":true,"evolves":[]},
{"id":311,"name":"Plusle","base":311,"legend":false,"mega":false,"types":["electric"],"stats":{"hp":60,"atk":50,"def":40,"spa":85,"spd":75,"spe":95},"learn":[[1,"nuzzle"],[5,"quick-attack"],[9,"thunder-wave"],[14,"spark"],[19,"charge-beam"],[23,"electroweb"],[27,"shock-wave"],[32,"swift"],[37,"electro-ball"],[41,"volt-switch"],[45,"discharge"],[51,"thunder"],[85,"last-resort"]],"wild":true,"evolves":[]},
{"id":312,"name":"Minun","base":312,"legend":false,"mega":false,"types":["electric"],"stats":{"hp":60,"atk":40,"def":50,"spa":75,"spd":85,"spe":95},"learn":[[1,"nuzzle"],[6,"quick-attack"],[10,"thunder-wave"],[14,"spark"],[19,"charge-beam"],[24,"electroweb"],[28,"shock-wave"],[32,"swift"],[37,"electro-ball"],[42,"volt-switch"],[46,"discharge"],[51,"thunder"],[85,"last-resort"]],"wild":true,"evolves":[]},
{"id":313,"name":"Volbeat","base":313,"legend":false,"mega":false,"types":["bug"],"stats":{"hp":65,"atk":73,"def":75,"spa":47,"spd":85,"spe":85},"learn":[[1,"tackle"],[8,"confuse-ray"],[15,"struggle-bug"],[19,"pounce"],[23,"bug-bite"],[29,"zen-headbutt"],[34,"u-turn"],[38,"lunge"],[42,"play-rough"],[60,"double-edge"]],"wild":true,"evolves":[]},
{"id":314,"name":"Illumise","base":314,"legend":false,"mega":false,"types":["bug"],"stats":{"hp":65,"atk":47,"def":75,"spa":73,"spd":85,"spe":85},"learn":[[1,"tackle"],[15,"struggle-bug"],[20,"silver-wind"],[33,"zen-headbutt"],[40,"bug-buzz"],[44,"play-rough"],[49,"covet"]],"wild":true,"evolves":[]},
{"id":315,"name":"Roselia","base":315,"legend":false,"mega":false,"types":["grass","poison"],"stats":{"hp":50,"atk":60,"def":45,"spa":100,"spd":80,"spe":65},"learn":[[1,"absorb"],[5,"stun-spore"],[9,"mega-drain"],[14,"poison-sting"],[19,"magical-leaf"],[23,"grass-knot"],[27,"venoshock"],[32,"giga-drain"],[40,"toxic"],[45,"sludge-bomb"],[50,"energy-ball"],[65,"petal-dance"],[85,"leaf-storm"]],"wild":true,"evolves":[407]},
{"id":316,"name":"Gulpin","base":316,"legend":false,"mega":false,"types":["poison"],"stats":{"hp":70,"atk":43,"def":53,"spa":43,"spd":53,"spe":40},"learn":[[1,"pound"],[8,"poison-gas"],[12,"sludge"],[25,"toxic"],[30,"poison-jab"],[34,"sludge-bomb"],[45,"sludge-wave"],[65,"gunk-shot"],[85,"belch"]],"wild":true,"evolves":[317]},
{"id":317,"name":"Swalot","base":317,"legend":false,"mega":false,"types":["poison"],"stats":{"hp":100,"atk":73,"def":83,"spa":73,"spd":83,"spe":55},"learn":[[1,"pound"],[6,"body-slam"],[10,"poison-gas"],[14,"sludge"],[25,"toxic"],[30,"poison-jab"],[37,"sludge-bomb"],[45,"sludge-wave"],[65,"gunk-shot"],[85,"belch"]],"wild":true,"evolves":[]},
{"id":318,"name":"Carvanha","base":318,"legend":false,"mega":false,"types":["water","dark"],"stats":{"hp":45,"atk":90,"def":20,"spa":65,"spd":20,"spe":65},"learn":[[1,"aqua-jet"],[6,"rage"],[11,"poison-fang"],[15,"water-pulse"],[19,"brine"],[24,"assurance"],[29,"ice-fang"],[33,"waterfall"],[37,"crunch"],[42,"liquidation"],[47,"take-down"]],"wild":true,"evolves":[319]},
{"id":319,"name":"Sharpedo","base":319,"legend":false,"mega":false,"types":["water","dark"],"stats":{"hp":70,"atk":120,"def":40,"spa":95,"spd":40,"spe":95},"learn":[[1,"aqua-jet"],[5,"rage"],[10,"poison-fang"],[15,"water-pulse"],[19,"brine"],[23,"assurance"],[28,"ice-fang"],[33,"slash"],[37,"dark-pulse"],[41,"waterfall"],[46,"crunch"],[51,"liquidation"],[55,"take-down"],[65,"hydro-pump"],[85,"skull-bash"]],"wild":true,"evolves":[]},
{"id":320,"name":"Wailmer","base":320,"legend":false,"mega":false,"types":["water"],"stats":{"hp":130,"atk":70,"def":35,"spa":70,"spd":35,"spe":60},"learn":[[6,"astonish"],[10,"rollout"],[14,"water-gun"],[19,"water-pulse"],[24,"heavy-slam"],[28,"brine"],[32,"dive"],[37,"bounce"],[42,"body-slam"],[56,"hydro-pump"],[76,"water-spout"]],"wild":true,"evolves":[321]},
{"id":321,"name":"Wailord","base":321,"legend":false,"mega":false,"types":["water"],"stats":{"hp":170,"atk":90,"def":45,"spa":90,"spd":45,"spe":60},"learn":[[6,"astonish"],[11,"rollout"],[15,"water-gun"],[19,"water-pulse"],[24,"heavy-slam"],[29,"brine"],[33,"dive"],[37,"bounce"],[42,"body-slam"],[56,"hydro-pump"],[76,"water-spout"]],"wild":true,"evolves":[]},
{"id":322,"name":"Numel","base":322,"legend":false,"mega":false,"types":["fire","ground"],"stats":{"hp":60,"atk":60,"def":40,"spa":65,"spd":45,"spe":35},"learn":[[1,"tackle"],[6,"ember"],[12,"bulldoze"],[16,"magnitude"],[20,"incinerate"],[25,"flame-burst"],[30,"lava-plume"],[34,"earth-power"],[39,"take-down"],[44,"flamethrower"],[48,"heat-wave"],[65,"earthquake"],[70,"fire-blast"],[85,"double-edge"],[89,"flare-blitz"],[93,"overheat"]],"wild":true,"evolves":[323]},
{"id":323,"name":"Camerupt","base":323,"legend":false,"mega":false,"types":["fire","ground"],"stats":{"hp":70,"atk":100,"def":70,"spa":105,"spd":75,"spe":40},"learn":[[1,"tackle"],[5,"ember"],[12,"bulldoze"],[17,"magnitude"],[21,"incinerate"],[26,"flame-burst"],[31,"lava-plume"],[35,"earth-power"],[39,"take-down"],[44,"rock-slide"],[49,"flamethrower"],[53,"heat-wave"],[65,"earthquake"],[70,"fire-blast"],[85,"double-edge"],[89,"flare-blitz"],[93,"overheat"],[98,"eruption"]],"wild":true,"evolves":[]},
{"id":324,"name":"Torkoal","base":324,"legend":false,"mega":false,"types":["fire"],"stats":{"hp":70,"atk":85,"def":140,"spa":85,"spd":70,"spe":20},"learn":[[1,"smog"],[5,"ember"],[10,"rapid-spin"],[15,"flame-charge"],[19,"incinerate"],[23,"clear-smog"],[28,"lava-plume"],[33,"body-slam"],[40,"flamethrower"],[48,"heat-wave"],[65,"inferno"],[85,"eruption"]],"wild":true,"evolves":[]},
{"id":325,"name":"Spoink","base":325,"legend":false,"mega":false,"types":["psychic"],"stats":{"hp":60,"atk":25,"def":35,"spa":70,"spd":80,"spe":60},"learn":[[7,"confusion"],[14,"psybeam"],[22,"confuse-ray"],[29,"power-gem"],[33,"snore"],[34,"expanding-force"],[40,"payback"],[44,"psychic"],[50,"bounce"],[70,"future-sight"]],"wild":true,"evolves":[326]},
{"id":326,"name":"Grumpig","base":326,"legend":false,"mega":false,"types":["psychic"],"stats":{"hp":80,"atk":45,"def":65,"spa":90,"spd":110,"spe":80},"learn":[[7,"confusion"],[14,"psybeam"],[22,"confuse-ray"],[29,"power-gem"],[34,"expanding-force"],[35,"snore"],[46,"payback"],[52,"psychic"],[60,"bounce"],[80,"future-sight"]],"wild":true,"evolves":[]},
{"id":327,"name":"Spinda","base":327,"legend":false,"mega":false,"types":["normal"],"stats":{"hp":60,"atk":60,"def":60,"spa":60,"spd":60,"spe":60},"learn":[[1,"tackle"],[10,"feint-attack"],[15,"psybeam"],[19,"hidden-power"],[23,"hypnosis"],[28,"body-slam"],[33,"sucker-punch"],[37,"uproar"],[50,"flail"],[70,"double-edge"]],"wild":true,"evolves":[]},
{"id":328,"name":"Trapinch","base":328,"legend":false,"mega":false,"types":["ground"],"stats":{"hp":45,"atk":100,"def":45,"spa":45,"spd":45,"spe":10},"learn":[[1,"astonish"],[5,"feint-attack"],[12,"mud-slap"],[17,"mud-shot"],[21,"rock-slide"],[25,"sand-tomb"],[30,"bulldoze"],[35,"dig"],[39,"crunch"],[44,"feint"],[49,"hyper-beam"],[63,"earthquake"],[83,"superpower"]],"wild":true,"evolves":[329]},
{"id":329,"name":"Vibrava","base":329,"legend":false,"mega":false,"types":["ground","dragon"],"stats":{"hp":50,"atk":70,"def":50,"spa":50,"spd":50,"spe":70},"learn":[[1,"astonish"],[5,"feint-attack"],[12,"mud-slap"],[17,"mud-shot"],[22,"dragon-breath"],[26,"bulldoze"],[31,"rock-slide"],[36,"supersonic"],[40,"dragon-tail"],[44,"dig"],[49,"bug-buzz"],[54,"crunch"],[58,"feint"],[62,"dragon-claw"],[67,"hyper-beam"],[72,"uproar"],[76,"earthquake"],[80,"dragon-rush"],[85,"boomburst"],[90,"outrage"],[94,"superpower"]],"wild":true,"evolves":[330]},
{"id":330,"name":"Flygon","base":330,"legend":false,"mega":false,"types":["ground","dragon"],"stats":{"hp":80,"atk":100,"def":80,"spa":80,"spd":80,"spe":100},"learn":[[1,"astonish"],[6,"feint-attack"],[12,"mud-slap"],[17,"mud-shot"],[22,"dragon-breath"],[26,"bulldoze"],[30,"rock-slide"],[35,"supersonic"],[40,"dragon-tail"],[44,"dig"],[48,"bug-buzz"],[53,"crunch"],[58,"feint"],[62,"hyper-beam"],[66,"dragon-claw"],[71,"uproar"],[76,"earthquake"],[80,"dragon-rush"],[85,"boomburst"],[90,"outrage"],[95,"superpower"]],"wild":true,"evolves":[]},
{"id":331,"name":"Cacnea","base":331,"legend":false,"mega":false,"types":["grass"],"stats":{"hp":50,"atk":85,"def":40,"spa":85,"spd":40,"spe":35},"learn":[[1,"poison-sting"],[6,"absorb"],[15,"trailblaze"],[19,"grassy-glide"],[24,"magical-leaf"],[29,"bullet-seed"],[33,"poison-jab"],[37,"power-trip"],[42,"feint-attack"],[47,"seed-bomb"],[51,"sucker-punch"],[55,"pin-missile"],[60,"energy-ball"],[65,"solar-beam"],[82,"leaf-storm"]],"wild":true,"evolves":[332]},
{"id":332,"name":"Cacturne","base":332,"legend":false,"mega":false,"types":["grass","dark"],"stats":{"hp":70,"atk":115,"def":60,"spa":115,"spd":60,"spe":55},"learn":[[1,"poison-sting"],[6,"absorb"],[15,"fling"],[19,"trailblaze"],[23,"grassy-glide"],[28,"thief"],[33,"magical-leaf"],[37,"knock-off"],[41,"bullet-seed"],[46,"poison-jab"],[51,"lash-out"],[55,"dark-pulse"],[59,"seed-bomb"],[64,"pin-missile"],[69,"energy-ball"],[73,"foul-play"],[78,"solar-beam"],[85,"leaf-storm"]],"wild":true,"evolves":[]},
{"id":333,"name":"Swablu","base":333,"legend":false,"mega":false,"types":["normal","flying"],"stats":{"hp":45,"atk":40,"def":60,"spa":40,"spd":75,"spe":50},"learn":[[1,"peck"],[5,"astonish"],[10,"disarming-voice"],[15,"fury-attack"],[19,"acrobatics"],[23,"swift"],[28,"aerial-ace"],[33,"dragon-breath"],[37,"sing"],[41,"facade"],[46,"dual-wingbeat"],[51,"tera-blast"],[55,"take-down"],[60,"dragon-pulse"],[65,"moonblast"],[69,"fly"],[73,"hurricane"],[85,"brave-bird"]],"wild":true,"evolves":[334]},
{"id":334,"name":"Altaria","base":334,"legend":false,"mega":false,"types":["dragon","flying"],"stats":{"hp":75,"atk":70,"def":90,"spa":70,"spd":105,"spe":80},"learn":[[1,"peck"],[5,"astonish"],[9,"disarming-voice"],[14,"fury-attack"],[19,"acrobatics"],[23,"swift"],[27,"aerial-ace"],[32,"dragon-breath"],[37,"sing"],[41,"facade"],[46,"dual-wingbeat"],[51,"tera-blast"],[55,"take-down"],[59,"moonblast"],[64,"fly"],[69,"dragon-pulse"],[73,"hurricane"],[85,"outrage"],[90,"brave-bird"],[95,"draco-meteor"],[99,"sky-attack"]],"wild":true,"evolves":[]},
{"id":335,"name":"Zangoose","base":335,"legend":false,"mega":false,"types":["normal"],"stats":{"hp":73,"atk":115,"def":60,"spa":60,"spd":60,"spe":90},"learn":[[1,"scratch"],[8,"fury-cutter"],[12,"pursuit"],[16,"metal-claw"],[21,"aerial-ace"],[26,"slash"],[30,"revenge"],[35,"crush-claw"],[40,"strength"],[44,"x-scissor"],[48,"body-slam"],[53,"take-down"],[65,"close-combat"],[85,"double-edge"]],"wild":true,"evolves":[]},
{"id":336,"name":"Seviper","base":336,"legend":false,"mega":false,"types":["poison"],"stats":{"hp":73,"atk":100,"def":60,"spa":100,"spd":60,"spe":65},"learn":[[1,"wrap"],[6,"bite"],[11,"lick"],[15,"poison-tail"],[20,"feint"],[25,"glare"],[29,"venoshock"],[33,"night-slash"],[38,"poison-jab"],[43,"crunch"],[47,"sludge-wave"],[65,"gunk-shot"],[85,"belch"]],"wild":true,"evolves":[]},
{"id":337,"name":"Lunatone","base":337,"legend":false,"mega":false,"types":["rock","psychic"],"stats":{"hp":90,"atk":55,"def":65,"spa":95,"spd":85,"spe":70},"learn":[[1,"tackle"],[6,"rock-throw"],[11,"confusion"],[15,"power-gem"],[19,"moonblast"],[24,"hypnosis"],[29,"psyshock"],[33,"psychic"],[50,"future-sight"],[85,"explosion"]],"wild":true,"evolves":[]},
{"id":338,"name":"Solrock","base":338,"legend":false,"mega":false,"types":["rock","psychic"],"stats":{"hp":90,"atk":95,"def":85,"spa":55,"spd":65,"spe":70},"learn":[[1,"confusion"],[5,"tackle"],[10,"rock-throw"],[15,"hypnosis"],[19,"rock-slide"],[23,"zen-headbutt"],[30,"rock-blast"],[50,"stone-edge"],[70,"flare-blitz"],[85,"solar-beam"],[85,"explosion"]],"wild":true,"evolves":[]},
{"id":339,"name":"Barboach","base":339,"legend":false,"mega":false,"types":["water","ground"],"stats":{"hp":50,"atk":48,"def":43,"spa":46,"spd":41,"spe":60},"learn":[[1,"mud-slap"],[5,"water-gun"],[6,"snore"],[12,"water-pulse"],[17,"mud-bomb"],[22,"magnitude"],[26,"aqua-tail"],[30,"stomping-tantrum"],[50,"earthquake"],[65,"hydro-pump"],[85,"future-sight"]],"wild":true,"evolves":[340]},
{"id":340,"name":"Whiscash","base":340,"legend":false,"mega":false,"types":["water","ground"],"stats":{"hp":110,"atk":78,"def":73,"spa":76,"spd":71,"spe":60},"learn":[[1,"mud-slap"],[6,"water-gun"],[6,"snore"],[12,"water-pulse"],[16,"mud-bomb"],[21,"magnitude"],[26,"aqua-tail"],[30,"stomping-tantrum"],[34,"zen-headbutt"],[50,"earthquake"],[65,"hydro-pump"],[85,"future-sight"],[90,"thrash"]],"wild":true,"evolves":[]},
{"id":341,"name":"Corphish","base":341,"legend":false,"mega":false,"types":["water"],"stats":{"hp":43,"atk":80,"def":65,"spa":50,"spd":35,"spe":35},"learn":[[1,"water-gun"],[7,"vice-grip"],[12,"bubble-beam"],[16,"knock-off"],[20,"double-hit"],[28,"night-slash"],[33,"waterfall"],[40,"crunch"],[60,"crabhammer"]],"wild":true,"evolves":[342]},
{"id":342,"name":"Crawdaunt","base":342,"legend":false,"mega":false,"types":["water","dark"],"stats":{"hp":63,"atk":120,"def":85,"spa":90,"spd":55,"spe":55},"learn":[[1,"water-gun"],[5,"swift"],[10,"vice-grip"],[15,"bubble-beam"],[19,"fling"],[24,"payback"],[29,"thief"],[33,"knock-off"],[37,"double-hit"],[42,"night-slash"],[47,"lash-out"],[51,"waterfall"],[55,"crunch"],[65,"crabhammer"]],"wild":true,"evolves":[]},
{"id":343,"name":"Baltoy","base":343,"legend":false,"mega":false,"types":["ground","psychic"],"stats":{"hp":40,"atk":40,"def":55,"spa":40,"spd":70,"spe":55},"learn":[[1,"mud-slap"],[5,"rapid-spin"],[10,"confusion"],[15,"rock-tomb"],[19,"sand-tomb"],[23,"bulldoze"],[28,"psybeam"],[33,"extrasensory"],[37,"earth-power"],[45,"psychic"],[65,"earthquake"],[85,"self-destruct"],[85,"explosion"]],"wild":true,"evolves":[344]},
{"id":344,"name":"Claydol","base":344,"legend":false,"mega":false,"types":["ground","psychic"],"stats":{"hp":60,"atk":70,"def":105,"spa":70,"spd":120,"spe":75},"learn":[[1,"mud-slap"],[5,"rapid-spin"],[9,"confusion"],[14,"rock-tomb"],[19,"sand-tomb"],[23,"bulldoze"],[27,"psybeam"],[32,"extrasensory"],[37,"earth-power"],[41,"hyper-beam"],[45,"psychic"],[65,"earthquake"],[85,"self-destruct"],[85,"explosion"],[85,"future-sight"]],"wild":true,"evolves":[]},
{"id":345,"name":"Lileep","base":345,"legend":false,"mega":false,"types":["rock","grass"],"stats":{"hp":66,"atk":41,"def":77,"spa":61,"spd":87,"spe":23},"learn":[[1,"wrap"],[6,"astonish"],[10,"acid"],[14,"confuse-ray"],[19,"smack-down"],[24,"rock-tomb"],[28,"grass-knot"],[32,"ancient-power"],[37,"mega-drain"],[42,"brine"],[46,"giga-drain"],[50,"energy-ball"],[64,"solar-beam"]],"wild":true,"evolves":[346]},
{"id":346,"name":"Cradily","base":346,"legend":false,"mega":false,"types":["rock","grass"],"stats":{"hp":86,"atk":81,"def":97,"spa":81,"spd":107,"spe":43},"learn":[[1,"wrap"],[6,"astonish"],[11,"acid"],[15,"confuse-ray"],[19,"smack-down"],[24,"rock-tomb"],[29,"grass-knot"],[33,"mega-drain"],[37,"brine"],[42,"rock-slide"],[47,"bullet-seed"],[51,"rock-blast"],[55,"seed-bomb"],[60,"energy-ball"],[65,"stone-edge"],[85,"solar-beam"]],"wild":true,"evolves":[]},
{"id":347,"name":"Anorith","base":347,"legend":false,"mega":false,"types":["rock","bug"],"stats":{"hp":45,"atk":95,"def":50,"spa":40,"spd":50,"spe":75},"learn":[[1,"fury-cutter"],[5,"scratch"],[10,"water-gun"],[15,"smack-down"],[19,"metal-claw"],[23,"rock-tomb"],[28,"bug-bite"],[33,"brine"],[37,"slash"],[41,"rock-slide"],[46,"crush-claw"],[50,"rock-blast"],[54,"x-scissor"]],"wild":true,"evolves":[348]},
{"id":348,"name":"Armaldo","base":348,"legend":false,"mega":false,"types":["rock","bug"],"stats":{"hp":75,"atk":125,"def":100,"spa":70,"spd":80,"spe":45},"learn":[[1,"fury-cutter"],[5,"scratch"],[9,"water-gun"],[14,"smack-down"],[19,"metal-claw"],[23,"rock-tomb"],[27,"bug-bite"],[32,"brine"],[36,"slash"],[40,"rock-slide"],[45,"crush-claw"],[50,"rock-blast"],[54,"x-scissor"],[65,"stone-edge"]],"wild":true,"evolves":[]},
{"id":349,"name":"Feebas","base":349,"legend":false,"mega":false,"types":["water"],"stats":{"hp":20,"atk":15,"def":20,"spa":10,"spd":55,"spe":80},"learn":[[15,"whirlpool"],[20,"chilling-water"],[24,"tackle"],[28,"water-pulse"],[33,"brine"],[37,"flail"],[41,"waterfall"]],"wild":true,"evolves":[350]},
{"id":350,"name":"Milotic","base":350,"legend":false,"mega":false,"types":["water"],"stats":{"hp":95,"atk":60,"def":79,"spa":100,"spd":125,"spe":81},"learn":[[4,"disarming-voice"],[9,"wrap"],[13,"twister"],[17,"tackle"],[22,"whirlpool"],[27,"chilling-water"],[31,"water-pulse"],[35,"brine"],[40,"flail"],[45,"scald"],[49,"surf"],[60,"hydro-pump"]],"wild":true,"evolves":[]},
{"id":351,"name":"Castform","base":351,"legend":false,"mega":false,"types":["normal"],"stats":{"hp":70,"atk":70,"def":70,"spa":70,"spd":70,"spe":70},"learn":[[1,"tackle"],[10,"ember"],[15,"water-gun"],[19,"powder-snow"],[23,"headbutt"],[35,"hydro-pump"],[55,"blizzard"],[65,"fire-blast"],[69,"hurricane"]],"wild":true,"evolves":[]},
{"id":352,"name":"Kecleon","base":352,"legend":false,"mega":false,"types":["normal"],"stats":{"hp":60,"atk":90,"def":70,"spa":60,"spd":120,"spe":40},"learn":[[1,"lick"],[5,"scratch"],[10,"thief"],[15,"shadow-sneak"],[19,"fury-swipes"],[23,"psybeam"],[28,"ancient-power"],[33,"slash"],[37,"strength"],[41,"shadow-claw"],[46,"sucker-punch"],[51,"foul-play"],[85,"synchronoise"]],"wild":true,"evolves":[]},
{"id":353,"name":"Shuppet","base":353,"legend":false,"mega":false,"types":["ghost"],"stats":{"hp":44,"atk":75,"def":35,"spa":63,"spd":33,"spe":45},"learn":[[1,"astonish"],[5,"knock-off"],[9,"night-shade"],[16,"will-o-wisp"],[21,"shadow-sneak"],[25,"hex"],[30,"shadow-ball"],[38,"sucker-punch"],[48,"phantom-force"],[65,"poltergeist"]],"wild":true,"evolves":[354]},
{"id":354,"name":"Banette","base":354,"legend":false,"mega":false,"types":["ghost"],"stats":{"hp":64,"atk":115,"def":65,"spa":83,"spd":63,"spe":65},"learn":[[1,"astonish"],[7,"night-shade"],[16,"will-o-wisp"],[20,"shadow-sneak"],[25,"hex"],[30,"shadow-ball"],[34,"shadow-claw"],[38,"knock-off"],[43,"sucker-punch"],[53,"phantom-force"],[65,"poltergeist"]],"wild":true,"evolves":[]},
{"id":355,"name":"Duskull","base":355,"legend":false,"mega":false,"types":["ghost"],"stats":{"hp":20,"atk":40,"def":90,"spa":30,"spd":90,"spe":25},"learn":[[1,"astonish"],[8,"shadow-sneak"],[13,"confuse-ray"],[17,"night-shade"],[21,"payback"],[26,"will-o-wisp"],[32,"hex"],[40,"shadow-ball"],[45,"phantom-force"],[65,"poltergeist"],[85,"future-sight"]],"wild":true,"evolves":[356]},
{"id":356,"name":"Dusclops","base":356,"legend":false,"mega":false,"types":["ghost"],"stats":{"hp":40,"atk":70,"def":130,"spa":60,"spd":130,"spe":25},"learn":[[1,"astonish"],[8,"shadow-sneak"],[13,"confuse-ray"],[17,"night-shade"],[21,"payback"],[26,"will-o-wisp"],[32,"hex"],[37,"shadow-punch"],[42,"shadow-ball"],[47,"phantom-force"],[65,"poltergeist"],[85,"future-sight"]],"wild":true,"evolves":[477]},
{"id":357,"name":"Tropius","base":357,"legend":false,"mega":false,"types":["grass","flying"],"stats":{"hp":99,"atk":68,"def":83,"spa":72,"spd":87,"spe":51},"learn":[[1,"gust"],[5,"razor-leaf"],[10,"stomp"],[15,"air-cutter"],[19,"magical-leaf"],[30,"dual-wingbeat"],[41,"body-slam"],[46,"fly"],[65,"hurricane"],[85,"outrage"],[90,"solar-beam"],[95,"leaf-storm"]],"wild":true,"evolves":[]},
{"id":358,"name":"Chimecho","base":358,"legend":false,"mega":false,"types":["psychic"],"stats":{"hp":75,"atk":50,"def":80,"spa":95,"spd":90,"spe":65},"learn":[[1,"wrap"],[5,"astonish"],[9,"confusion"],[15,"psybeam"],[20,"take-down"],[24,"extrasensory"],[32,"uproar"],[45,"psychic"],[65,"future-sight"],[85,"synchronoise"],[85,"last-resort"]],"wild":true,"evolves":[]},
{"id":359,"name":"Absol","base":359,"legend":false,"mega":false,"types":["dark"],"stats":{"hp":65,"atk":130,"def":60,"spa":75,"spd":60,"spe":75},"learn":[[1,"quick-attack"],[10,"knock-off"],[25,"slash"],[30,"night-slash"],[35,"throat-chop"],[40,"psycho-cut"],[45,"foul-play"]],"wild":true,"evolves":[]},
{"id":360,"name":"Wynaut","base":360,"legend":false,"mega":false,"types":["psychic"],"stats":{"hp":95,"atk":23,"def":48,"spa":23,"spd":48,"spe":23},"learn":[[1,"confusion"]],"wild":false,"evolves":[202]},
{"id":361,"name":"Snorunt","base":361,"legend":false,"mega":false,"types":["ice"],"stats":{"hp":50,"atk":50,"def":50,"spa":50,"spd":50,"spe":50},"learn":[[1,"astonish"],[5,"powder-snow"],[10,"headbutt"],[15,"avalanche"],[30,"icicle-spear"],[34,"ice-spinner"],[39,"ice-beam"],[43,"bite"],[55,"crunch"],[65,"blizzard"]],"wild":true,"evolves":[362,478]},
{"id":362,"name":"Glalie","base":362,"legend":false,"mega":false,"types":["ice"],"stats":{"hp":80,"atk":80,"def":80,"spa":80,"spd":80,"spe":80},"learn":[[1,"astonish"],[5,"powder-snow"],[9,"headbutt"],[15,"avalanche"],[23,"freeze-dry"],[30,"icicle-spear"],[35,"ice-spinner"],[40,"ice-beam"],[44,"bite"],[55,"crunch"],[68,"blizzard"]],"wild":true,"evolves":[]},
{"id":363,"name":"Spheal","base":363,"legend":false,"mega":false,"types":["ice","water"],"stats":{"hp":70,"atk":40,"def":50,"spa":55,"spd":50,"spe":25},"learn":[[1,"rollout"],[8,"water-gun"],[12,"powder-snow"],[17,"icy-wind"],[20,"snore"],[22,"water-pulse"],[26,"frost-breath"],[30,"brine"],[35,"aurora-beam"],[40,"body-slam"],[44,"surf"],[60,"blizzard"]],"wild":true,"evolves":[364]},
{"id":364,"name":"Sealeo","base":364,"legend":false,"mega":false,"types":["ice","water"],"stats":{"hp":90,"atk":60,"def":70,"spa":75,"spd":70,"spe":45},"learn":[[1,"rollout"],[8,"water-gun"],[12,"powder-snow"],[16,"icy-wind"],[20,"snore"],[21,"water-pulse"],[26,"frost-breath"],[30,"brine"],[34,"aurora-beam"],[40,"body-slam"],[46,"surf"],[65,"blizzard"]],"wild":true,"evolves":[365]},
{"id":365,"name":"Walrein","base":365,"legend":false,"mega":false,"types":["ice","water"],"stats":{"hp":110,"atk":80,"def":90,"spa":95,"spd":90,"spe":65},"learn":[[1,"rollout"],[8,"water-gun"],[13,"powder-snow"],[17,"ice-fang"],[20,"snore"],[21,"icy-wind"],[26,"water-pulse"],[31,"frost-breath"],[35,"brine"],[39,"aurora-beam"],[44,"icicle-spear"],[49,"waterfall"],[53,"body-slam"],[57,"surf"],[65,"blizzard"],[69,"hydro-pump"]],"wild":true,"evolves":[]},
{"id":366,"name":"Clamperl","base":366,"legend":false,"mega":false,"types":["water"],"stats":{"hp":35,"atk":64,"def":85,"spa":74,"spd":55,"spe":32},"learn":[[1,"whirlpool"],[5,"water-gun"],[15,"water-pulse"],[20,"brine"],[30,"waterfall"],[34,"scald"],[45,"surf"]],"wild":true,"evolves":[367,368]},
{"id":367,"name":"Huntail","base":367,"legend":false,"mega":false,"types":["water"],"stats":{"hp":55,"atk":104,"def":105,"spa":94,"spd":75,"spe":52},"learn":[[1,"whirlpool"],[5,"water-gun"],[9,"bite"],[14,"water-pulse"],[19,"ice-fang"],[23,"brine"],[27,"sucker-punch"],[32,"dive"],[36,"crunch"],[40,"aqua-tail"],[59,"hydro-pump"]],"wild":true,"evolves":[]},
{"id":368,"name":"Gorebyss","base":368,"legend":false,"mega":false,"types":["water"],"stats":{"hp":55,"atk":84,"def":105,"spa":114,"spd":75,"spe":52},"learn":[[1,"whirlpool"],[6,"water-gun"],[10,"confusion"],[14,"draining-kiss"],[19,"water-pulse"],[23,"brine"],[30,"scald"],[35,"psychic"],[45,"surf"],[65,"hydro-pump"]],"wild":true,"evolves":[]},
{"id":369,"name":"Relicanth","base":369,"legend":false,"mega":false,"types":["water","rock"],"stats":{"hp":100,"atk":90,"def":130,"spa":45,"spd":65,"spe":55},"learn":[[1,"tackle"],[6,"water-gun"],[10,"ancient-power"],[15,"water-pulse"],[20,"brine"],[25,"rock-tomb"],[29,"dive"],[33,"take-down"],[38,"rock-slide"],[43,"rock-blast"],[47,"aqua-tail"],[51,"flail"],[60,"double-edge"],[80,"head-smash"]],"wild":true,"evolves":[]},
{"id":370,"name":"Luvdisc","base":370,"legend":false,"mega":false,"types":["water"],"stats":{"hp":43,"atk":30,"def":55,"spa":40,"spd":65,"spe":97},"learn":[[1,"tackle"],[6,"water-gun"],[15,"flip-turn"],[19,"water-pulse"],[23,"heart-stamp"],[28,"draining-kiss"],[33,"brine"],[37,"flail"],[41,"scald"],[46,"sweet-kiss"],[51,"take-down"],[55,"surf"],[65,"hydro-pump"]],"wild":true,"evolves":[]},
{"id":371,"name":"Bagon","base":371,"legend":false,"mega":false,"types":["dragon"],"stats":{"hp":45,"atk":75,"def":60,"spa":40,"spd":30,"spe":50},"learn":[[1,"rage"],[5,"ember"],[10,"bite"],[15,"dragon-breath"],[19,"dragon-tail"],[23,"headbutt"],[28,"crunch"],[33,"dragon-claw"],[37,"zen-headbutt"],[45,"flamethrower"],[65,"outrage"],[85,"double-edge"]],"wild":true,"evolves":[372]},
{"id":372,"name":"Shelgon","base":372,"legend":false,"mega":false,"types":["dragon"],"stats":{"hp":65,"atk":95,"def":100,"spa":60,"spd":50,"spe":50},"learn":[[1,"rage"],[5,"ember"],[9,"bite"],[14,"dragon-breath"],[19,"dragon-tail"],[23,"headbutt"],[27,"crunch"],[33,"dragon-claw"],[39,"zen-headbutt"],[53,"flamethrower"],[73,"outrage"],[85,"double-edge"]],"wild":true,"evolves":[373]},
{"id":373,"name":"Salamence","base":373,"legend":false,"mega":false,"types":["dragon","flying"],"stats":{"hp":95,"atk":135,"def":80,"spa":110,"spd":80,"spe":100},"learn":[[1,"rage"],[6,"ember"],[10,"bite"],[14,"dragon-breath"],[19,"dragon-tail"],[24,"headbutt"],[28,"crunch"],[33,"dragon-claw"],[39,"zen-headbutt"],[50,"fly"],[55,"flamethrower"],[75,"outrage"],[85,"double-edge"]],"wild":true,"evolves":[]},
{"id":374,"name":"Beldum","base":374,"legend":false,"mega":false,"types":["steel","psychic"],"stats":{"hp":40,"atk":55,"def":80,"spa":35,"spd":60,"spe":30},"learn":[[1,"tackle"],[6,"take-down"],[21,"zen-headbutt"],[30,"iron-head"]],"wild":true,"evolves":[375]},
{"id":375,"name":"Metang","base":375,"legend":false,"mega":false,"types":["steel","psychic"],"stats":{"hp":60,"atk":75,"def":100,"spa":55,"spd":80,"spe":50},"learn":[[1,"confusion"],[5,"tackle"],[10,"zen-headbutt"],[14,"metal-claw"],[18,"gyro-ball"],[23,"flash-cannon"],[28,"pursuit"],[32,"take-down"],[36,"iron-head"],[50,"meteor-mash"],[70,"hyper-beam"],[85,"future-sight"]],"wild":true,"evolves":[376]},
{"id":376,"name":"Metagross","base":376,"legend":false,"mega":false,"types":["steel","psychic"],"stats":{"hp":80,"atk":135,"def":130,"spa":95,"spd":90,"spe":70},"learn":[[1,"confusion"],[5,"tackle"],[10,"zen-headbutt"],[15,"metal-claw"],[19,"gyro-ball"],[23,"flash-cannon"],[28,"pursuit"],[33,"take-down"],[37,"iron-head"],[45,"psychic-fangs"],[52,"meteor-mash"],[65,"hammer-arm"],[82,"hyper-beam"]],"wild":true,"evolves":[]},
{"id":377,"name":"Regirock","base":377,"legend":true,"mega":false,"types":["rock"],"stats":{"hp":80,"atk":100,"def":200,"spa":50,"spd":100,"spe":50},"learn":[[1,"charge-beam"],[5,"rock-throw"],[9,"bulldoze"],[15,"rock-tomb"],[20,"stomp"],[24,"rock-slide"],[30,"rock-blast"],[50,"hammer-arm"],[65,"stone-edge"],[72,"hyper-beam"],[85,"zap-cannon"],[85,"explosion"],[90,"superpower"]],"wild":false,"evolves":[]},
{"id":378,"name":"Regice","base":378,"legend":true,"mega":false,"types":["ice"],"stats":{"hp":80,"atk":50,"def":100,"spa":100,"spd":200,"spe":50},"learn":[[1,"charge-beam"],[6,"icy-wind"],[10,"bulldoze"],[14,"ancient-power"],[19,"frost-breath"],[24,"stomp"],[28,"ice-beam"],[44,"hammer-arm"],[64,"blizzard"],[72,"hyper-beam"],[85,"superpower"],[85,"explosion"],[89,"zap-cannon"]],"wild":false,"evolves":[]},
{"id":379,"name":"Registeel","base":379,"legend":true,"mega":false,"types":["steel"],"stats":{"hp":80,"atk":75,"def":150,"spa":75,"spd":150,"spe":50},"learn":[[1,"metal-claw"],[6,"charge-beam"],[11,"bulldoze"],[15,"ancient-power"],[19,"stomp"],[24,"flash-cannon"],[29,"iron-head"],[44,"heavy-slam"],[64,"hammer-arm"],[72,"hyper-beam"],[85,"superpower"],[85,"explosion"],[89,"zap-cannon"]],"wild":false,"evolves":[]},
{"id":380,"name":"Latias","base":380,"legend":true,"mega":false,"types":["dragon","psychic"],"stats":{"hp":80,"atk":80,"def":90,"spa":110,"spd":130,"spe":110},"learn":[[1,"stored-power"],[5,"psywave"],[15,"breaking-swipe"],[20,"confusion"],[25,"dragon-breath"],[30,"psycho-cut"],[35,"psyshock"],[40,"mist-ball"],[45,"dragon-pulse"],[65,"outrage"],[85,"future-sight"],[89,"draco-meteor"]],"wild":false,"evolves":[]},
{"id":381,"name":"Latios","base":381,"legend":true,"mega":false,"types":["dragon","psychic"],"stats":{"hp":80,"atk":90,"def":80,"spa":130,"spd":110,"spe":110},"learn":[[1,"stored-power"],[5,"psywave"],[15,"breaking-swipe"],[20,"confusion"],[25,"dragon-breath"],[30,"psychic-noise"],[35,"psyshock"],[40,"luster-purge"],[45,"dragon-pulse"],[65,"future-sight"],[85,"draco-meteor"]],"wild":false,"evolves":[]},
{"id":382,"name":"Kyogre","base":382,"legend":true,"mega":false,"types":["water"],"stats":{"hp":100,"atk":100,"def":90,"spa":150,"spd":140,"spe":90},"learn":[[1,"body-slam"],[6,"ancient-power"],[10,"water-pulse"],[21,"muddy-water"],[36,"ice-beam"],[56,"origin-pulse"],[76,"double-edge"],[90,"water-spout"]],"wild":false,"evolves":[]},
{"id":383,"name":"Groudon","base":383,"legend":true,"mega":false,"types":["ground"],"stats":{"hp":100,"atk":150,"def":140,"spa":100,"spd":90,"spe":90},"learn":[[1,"mud-shot"],[6,"ancient-power"],[10,"lava-plume"],[14,"earth-power"],[20,"slash"],[40,"earthquake"],[60,"hammer-arm"],[72,"fire-blast"],[85,"solar-beam"],[90,"precipice-blades"],[94,"eruption"]],"wild":false,"evolves":[]},
{"id":384,"name":"Rayquaza","base":384,"legend":true,"mega":false,"types":["dragon","flying"],"stats":{"hp":105,"atk":150,"def":90,"spa":150,"spd":90,"spe":95},"learn":[[1,"twister"],[6,"ancient-power"],[11,"air-slash"],[15,"crunch"],[19,"dragon-tail"],[24,"dragon-claw"],[29,"extreme-speed"],[36,"dragon-pulse"],[45,"hyper-voice"],[63,"fly"],[72,"hurricane"],[85,"dragon-ascent"],[89,"outrage"],[94,"draco-meteor"],[99,"hyper-beam"]],"wild":false,"evolves":[]},
{"id":385,"name":"Jirachi","base":385,"legend":true,"mega":false,"types":["steel","psychic"],"stats":{"hp":100,"atk":100,"def":100,"spa":100,"spd":100,"spe":100},"learn":[[1,"confusion"],[7,"swift"],[15,"psybeam"],[28,"zen-headbutt"],[32,"flash-cannon"],[42,"psychic"],[49,"meteor-mash"],[69,"future-sight"],[85,"double-edge"],[91,"last-resort"],[98,"doom-desire"]],"wild":false,"evolves":[]},
{"id":386,"name":"Deoxys","base":386,"legend":true,"mega":false,"types":["psychic"],"stats":{"hp":50,"atk":150,"def":50,"spa":150,"spd":50,"spe":150},"learn":[[1,"wrap"],[7,"night-shade"],[15,"stored-power"],[20,"psybeam"],[25,"knock-off"],[29,"psyshock"],[33,"psychic"],[51,"hyper-beam"],[71,"psycho-boost"]],"wild":false,"evolves":[]},
{"id":387,"name":"Turtwig","base":387,"legend":false,"mega":false,"types":["grass"],"stats":{"hp":55,"atk":68,"def":64,"spa":45,"spd":55,"spe":31},"learn":[[1,"tackle"],[6,"leafage"],[13,"razor-leaf"],[21,"bite"],[30,"bullet-seed"],[35,"seed-bomb"],[39,"crunch"],[57,"leaf-storm"]],"wild":true,"evolves":[388]},
{"id":388,"name":"Grotle","base":388,"legend":false,"mega":false,"types":["grass"],"stats":{"hp":75,"atk":89,"def":85,"spa":55,"spd":65,"spe":36},"learn":[[1,"tackle"],[6,"leafage"],[13,"razor-leaf"],[22,"bite"],[30,"bullet-seed"],[35,"seed-bomb"],[42,"crunch"],[62,"leaf-storm"]],"wild":true,"evolves":[389]},
{"id":389,"name":"Torterra","base":389,"legend":false,"mega":false,"types":["grass","ground"],"stats":{"hp":95,"atk":109,"def":105,"spa":75,"spd":85,"spe":56},"learn":[[1,"tackle"],[6,"leafage"],[13,"razor-leaf"],[22,"bite"],[30,"bullet-seed"],[35,"seed-bomb"],[45,"crunch"],[65,"earthquake"],[70,"leaf-storm"],[75,"wood-hammer"],[90,"headlong-rush"]],"wild":true,"evolves":[]},
{"id":390,"name":"Chimchar","base":390,"legend":false,"mega":false,"types":["fire"],"stats":{"hp":44,"atk":58,"def":44,"spa":58,"spd":44,"spe":61},"learn":[[1,"scratch"],[7,"ember"],[12,"power-up-punch"],[17,"flame-charge"],[21,"fury-swipes"],[25,"incinerate"],[30,"burning-jealousy"],[35,"fire-punch"],[39,"fire-pledge"],[43,"facade"],[48,"acrobatics"],[53,"heat-wave"],[65,"fire-blast"],[85,"flare-blitz"],[90,"overheat"]],"wild":true,"evolves":[391]},
{"id":391,"name":"Monferno","base":391,"legend":false,"mega":false,"types":["fire","fighting"],"stats":{"hp":64,"atk":78,"def":52,"spa":78,"spd":52,"spe":81},"learn":[[1,"scratch"],[7,"ember"],[12,"power-up-punch"],[17,"mach-punch"],[22,"flame-charge"],[26,"low-kick"],[30,"incinerate"],[35,"low-sweep"],[40,"fury-swipes"],[44,"burning-jealousy"],[48,"brick-break"],[53,"fire-punch"],[58,"fire-pledge"],[62,"facade"],[67,"heat-wave"],[72,"acrobatics"],[76,"fire-blast"],[85,"close-combat"],[90,"flare-blitz"],[95,"overheat"]],"wild":true,"evolves":[392]},
{"id":392,"name":"Infernape","base":392,"legend":false,"mega":false,"types":["fire","fighting"],"stats":{"hp":76,"atk":104,"def":71,"spa":104,"spd":71,"spe":108},"learn":[[1,"scratch"],[7,"ember"],[12,"power-up-punch"],[16,"mach-punch"],[21,"flame-charge"],[26,"low-kick"],[30,"incinerate"],[34,"low-sweep"],[39,"fury-swipes"],[44,"u-turn"],[48,"burning-jealousy"],[53,"brick-break"],[58,"fire-punch"],[62,"fire-pledge"],[66,"facade"],[71,"heat-wave"],[76,"acrobatics"],[80,"fire-blast"],[85,"close-combat"],[90,"flare-blitz"],[95,"raging-fury"],[99,"overheat"]],"wild":true,"evolves":[]},
{"id":393,"name":"Piplup","base":393,"legend":false,"mega":false,"types":["water"],"stats":{"hp":53,"atk":51,"def":53,"spa":61,"spd":56,"spe":40},"learn":[[1,"pound"],[8,"water-gun"],[15,"peck"],[19,"chilling-water"],[23,"water-pulse"],[28,"bubble-beam"],[33,"fury-attack"],[37,"waterfall"],[42,"scald"],[47,"drill-peck"],[59,"hydro-pump"]],"wild":true,"evolves":[394]},
{"id":394,"name":"Prinplup","base":394,"legend":false,"mega":false,"types":["water"],"stats":{"hp":64,"atk":66,"def":68,"spa":81,"spd":76,"spe":50},"learn":[[1,"pound"],[8,"water-gun"],[15,"peck"],[20,"chilling-water"],[24,"water-pulse"],[29,"metal-claw"],[34,"bubble-beam"],[38,"fury-attack"],[42,"waterfall"],[47,"scald"],[52,"drill-peck"],[65,"hydro-pump"]],"wild":true,"evolves":[395]},
{"id":395,"name":"Empoleon","base":395,"legend":false,"mega":false,"types":["water","steel"],"stats":{"hp":84,"atk":86,"def":88,"spa":111,"spd":101,"spe":60},"learn":[[1,"pound"],[5,"aqua-jet"],[10,"water-gun"],[15,"peck"],[19,"chilling-water"],[23,"water-pulse"],[28,"bubble-beam"],[33,"metal-claw"],[37,"fury-attack"],[41,"steel-wing"],[46,"flash-cannon"],[51,"scald"],[55,"drill-peck"],[65,"hydro-pump"]],"wild":true,"evolves":[]},
{"id":396,"name":"Starly","base":396,"legend":false,"mega":false,"types":["normal","flying"],"stats":{"hp":40,"atk":55,"def":30,"spa":30,"spd":30,"spe":60},"learn":[[1,"tackle"],[9,"wing-attack"],[29,"take-down"],[34,"dual-wingbeat"],[50,"brave-bird"],[70,"double-edge"]],"wild":true,"evolves":[397]},
{"id":397,"name":"Staravia","base":397,"legend":false,"mega":false,"types":["normal","flying"],"stats":{"hp":55,"atk":75,"def":50,"spa":40,"spd":40,"spe":80},"learn":[[1,"tackle"],[9,"wing-attack"],[29,"dual-wingbeat"],[33,"take-down"],[53,"brave-bird"],[73,"double-edge"]],"wild":true,"evolves":[398]},
{"id":398,"name":"Staraptor","base":398,"legend":false,"mega":false,"types":["normal","flying"],"stats":{"hp":85,"atk":120,"def":70,"spa":50,"spd":60,"spe":100},"learn":[[1,"tackle"],[9,"wing-attack"],[29,"dual-wingbeat"],[33,"take-down"],[53,"close-combat"],[73,"brave-bird"],[85,"double-edge"]],"wild":true,"evolves":[]},
{"id":399,"name":"Bidoof","base":399,"legend":false,"mega":false,"types":["normal"],"stats":{"hp":59,"atk":45,"def":40,"spa":35,"spd":40,"spe":31},"learn":[[1,"tackle"],[9,"rollout"],[14,"headbutt"],[19,"hyper-fang"],[25,"crunch"],[29,"take-down"],[34,"super-fang"],[53,"superpower"]],"wild":true,"evolves":[400]},
{"id":400,"name":"Bibarel","base":400,"legend":false,"mega":false,"types":["normal","water"],"stats":{"hp":79,"atk":85,"def":60,"spa":55,"spd":60,"spe":71},"learn":[[1,"tackle"],[9,"rollout"],[13,"water-gun"],[18,"headbutt"],[23,"water-pulse"],[27,"hyper-fang"],[32,"crunch"],[37,"waterfall"],[41,"take-down"],[45,"super-fang"],[58,"superpower"]],"wild":true,"evolves":[]},
{"id":401,"name":"Kricketot","base":401,"legend":false,"mega":false,"types":["bug"],"stats":{"hp":37,"atk":25,"def":41,"spa":25,"spd":41,"spe":25},"learn":[[1,"tackle"],[6,"struggle-bug"],[16,"bug-bite"],[30,"skitter-smack"],[35,"lunge"]],"wild":true,"evolves":[402]},
{"id":402,"name":"Kricketune","base":402,"legend":false,"mega":false,"types":["bug"],"stats":{"hp":77,"atk":85,"def":51,"spa":55,"spd":51,"spe":65},"learn":[[1,"tackle"],[6,"struggle-bug"],[10,"fury-cutter"],[14,"absorb"],[19,"leech-life"],[24,"sing"],[28,"slash"],[42,"night-slash"]],"wild":true,"evolves":[]},
{"id":403,"name":"Shinx","base":403,"legend":false,"mega":false,"types":["electric"],"stats":{"hp":45,"atk":65,"def":34,"spa":40,"spd":34,"spe":45},"learn":[[1,"tackle"],[6,"thunder-shock"],[12,"bite"],[16,"charge-beam"],[20,"electroweb"],[25,"shock-wave"],[30,"thunder-fang"],[34,"thunder-wave"],[38,"crunch"],[48,"wild-charge"]],"wild":true,"evolves":[404]},
{"id":404,"name":"Luxio","base":404,"legend":false,"mega":false,"types":["electric"],"stats":{"hp":60,"atk":85,"def":49,"spa":60,"spd":49,"spe":60},"learn":[[1,"tackle"],[5,"thunder-shock"],[12,"bite"],[17,"charge-beam"],[21,"electroweb"],[25,"shock-wave"],[30,"thunder-fang"],[35,"crunch"],[42,"thunder-wave"],[55,"wild-charge"]],"wild":true,"evolves":[405]},
{"id":405,"name":"Luxray","base":405,"legend":false,"mega":false,"types":["electric"],"stats":{"hp":80,"atk":120,"def":79,"spa":95,"spd":79,"spe":70},"learn":[[1,"tackle"],[5,"thunder-shock"],[12,"bite"],[17,"charge-beam"],[22,"electroweb"],[26,"shock-wave"],[30,"thunder-fang"],[35,"thunderbolt"],[48,"thunder-wave"],[55,"crunch"],[65,"supercell-slam"]],"wild":true,"evolves":[]},
{"id":406,"name":"Budew","base":406,"legend":false,"mega":false,"types":["grass","poison"],"stats":{"hp":40,"atk":30,"def":35,"spa":50,"spd":70,"spe":55},"learn":[[1,"absorb"],[6,"stun-spore"],[13,"mega-drain"],[17,"grass-knot"],[22,"venoshock"],[30,"giga-drain"],[45,"sludge-bomb"],[49,"energy-ball"],[65,"solar-beam"],[85,"leaf-storm"]],"wild":false,"evolves":[315]},
{"id":407,"name":"Roserade","base":407,"legend":false,"mega":false,"types":["grass","poison"],"stats":{"hp":60,"atk":70,"def":65,"spa":125,"spd":105,"spe":90},"learn":[[1,"absorb"],[6,"stun-spore"],[11,"mega-drain"],[15,"poison-sting"],[19,"magical-leaf"],[24,"grass-knot"],[28,"venoshock"],[32,"giga-drain"],[40,"toxic"],[45,"sludge-bomb"],[49,"energy-ball"],[65,"petal-dance"],[85,"leaf-storm"]],"wild":true,"evolves":[]},
{"id":408,"name":"Cranidos","base":408,"legend":false,"mega":false,"types":["rock"],"stats":{"hp":67,"atk":125,"def":40,"spa":30,"spd":30,"spe":58},"learn":[[1,"headbutt"],[10,"rock-smash"],[15,"pursuit"],[19,"smack-down"],[23,"rock-tomb"],[28,"take-down"],[33,"assurance"],[37,"rock-slide"],[41,"rock-blast"],[46,"zen-headbutt"],[57,"head-smash"]],"wild":true,"evolves":[409]},
{"id":409,"name":"Rampardos","base":409,"legend":false,"mega":false,"types":["rock"],"stats":{"hp":97,"atk":165,"def":60,"spa":65,"spd":50,"spe":58},"learn":[[1,"headbutt"],[10,"rock-smash"],[15,"pursuit"],[20,"smack-down"],[24,"rock-tomb"],[28,"take-down"],[33,"assurance"],[38,"rock-slide"],[42,"rock-blast"],[46,"zen-headbutt"],[63,"head-smash"]],"wild":true,"evolves":[]},
{"id":410,"name":"Shieldon","base":410,"legend":false,"mega":false,"types":["rock","steel"],"stats":{"hp":30,"atk":42,"def":118,"spa":42,"spd":88,"spe":30},"learn":[[1,"tackle"],[15,"smack-down"],[19,"rock-tomb"],[24,"take-down"],[30,"rock-slide"],[34,"rock-blast"],[38,"power-gem"],[43,"flash-cannon"],[48,"heavy-slam"],[65,"iron-tail"],[69,"stone-edge"]],"wild":true,"evolves":[411]},
{"id":411,"name":"Bastiodon","base":411,"legend":false,"mega":false,"types":["rock","steel"],"stats":{"hp":60,"atk":52,"def":168,"spa":47,"spd":138,"spe":30},"learn":[[1,"tackle"],[15,"smack-down"],[19,"rock-tomb"],[23,"take-down"],[30,"power-gem"],[35,"flash-cannon"],[39,"rock-slide"],[43,"rock-blast"],[50,"iron-head"],[58,"heavy-slam"],[65,"iron-tail"],[69,"stone-edge"],[85,"meteor-beam"]],"wild":true,"evolves":[]},
{"id":412,"name":"Burmy","base":412,"legend":false,"mega":false,"types":["bug"],"stats":{"hp":40,"atk":29,"def":45,"spa":29,"spd":45,"spe":36},"learn":[[10,"tackle"],[15,"bug-bite"],[20,"hidden-power"]],"wild":true,"evolves":[413,414]},
{"id":413,"name":"Wormadam","base":413,"legend":false,"mega":false,"types":["bug","grass"],"stats":{"hp":60,"atk":59,"def":85,"spa":79,"spd":105,"spe":36},"learn":[[10,"tackle"],[15,"bug-bite"],[20,"struggle-bug"],[25,"grass-knot"],[29,"hidden-power"],[33,"confusion"],[38,"razor-leaf"],[42,"giga-drain"],[46,"psybeam"],[51,"flail"],[56,"psychic"],[60,"energy-ball"],[64,"bug-buzz"],[70,"leaf-storm"]],"wild":true,"evolves":[]},
{"id":414,"name":"Mothim","base":414,"legend":false,"mega":false,"types":["bug","flying"],"stats":{"hp":70,"atk":94,"def":50,"spa":94,"spd":50,"spe":66},"learn":[[10,"tackle"],[15,"acrobatics"],[19,"aerial-ace"],[24,"bug-bite"],[28,"hidden-power"],[32,"confusion"],[37,"poison-powder"],[42,"u-turn"],[46,"psybeam"],[50,"air-slash"],[55,"psychic"],[60,"lunge"],[64,"bug-buzz"]],"wild":true,"evolves":[]},
{"id":415,"name":"Combee","base":415,"legend":false,"mega":false,"types":["bug","flying"],"stats":{"hp":30,"atk":30,"def":42,"spa":30,"spd":42,"spe":70},"learn":[[1,"gust"],[5,"struggle-bug"],[9,"bug-bite"],[21,"bug-buzz"]],"wild":true,"evolves":[416]},
{"id":416,"name":"Vespiquen","base":416,"legend":false,"mega":false,"types":["bug","flying"],"stats":{"hp":70,"atk":80,"def":102,"spa":80,"spd":102,"spe":40},"learn":[[1,"gust"],[6,"struggle-bug"],[10,"bug-bite"],[14,"poison-sting"],[19,"confuse-ray"],[24,"pursuit"],[28,"acrobatics"],[32,"aerial-ace"],[37,"fury-swipes"],[42,"slash"],[46,"air-slash"],[50,"bug-buzz"],[55,"dual-wingbeat"],[60,"power-gem"],[64,"toxic"],[68,"attack-order"],[73,"hurricane"]],"wild":true,"evolves":[]},
{"id":417,"name":"Pachirisu","base":417,"legend":false,"mega":false,"types":["electric"],"stats":{"hp":60,"atk":45,"def":70,"spa":45,"spd":90,"spe":95},"learn":[[1,"thunder-shock"],[6,"quick-attack"],[13,"spark"],[21,"swift"],[25,"electro-ball"],[30,"sweet-kiss"],[35,"volt-switch"],[39,"thunder-punch"],[43,"thunder-wave"],[48,"super-fang"],[53,"discharge"],[57,"thunderbolt"],[61,"hyper-fang"],[66,"thunder"],[85,"last-resort"]],"wild":true,"evolves":[]},
{"id":418,"name":"Buizel","base":418,"legend":false,"mega":false,"types":["water"],"stats":{"hp":55,"atk":65,"def":35,"spa":60,"spd":30,"spe":85},"learn":[[1,"tackle"],[15,"water-gun"],[20,"chilling-water"],[25,"water-pulse"],[29,"flip-turn"],[33,"bite"],[38,"swift"],[43,"double-hit"],[47,"waterfall"],[51,"razor-wind"],[56,"liquidation"],[60,"aqua-tail"],[64,"hydro-pump"],[78,"wave-crash"]],"wild":true,"evolves":[419]},
{"id":419,"name":"Floatzel","base":419,"legend":false,"mega":false,"types":["water"],"stats":{"hp":85,"atk":105,"def":55,"spa":85,"spd":50,"spe":115},"learn":[[1,"tackle"],[15,"water-gun"],[19,"chilling-water"],[24,"water-pulse"],[29,"flip-turn"],[33,"bite"],[37,"swift"],[42,"crunch"],[46,"double-hit"],[50,"waterfall"],[55,"liquidation"],[60,"aqua-tail"],[66,"wave-crash"]],"wild":true,"evolves":[]},
{"id":420,"name":"Cherubi","base":420,"legend":false,"mega":false,"types":["grass"],"stats":{"hp":45,"atk":35,"def":45,"spa":62,"spd":53,"spe":35},"learn":[[1,"tackle"],[6,"leafage"],[15,"grass-knot"],[20,"magical-leaf"],[30,"take-down"],[34,"giga-drain"],[50,"solar-beam"]],"wild":true,"evolves":[421]},
{"id":421,"name":"Cherrim","base":421,"legend":false,"mega":false,"types":["grass"],"stats":{"hp":70,"atk":60,"def":70,"spa":87,"spd":78,"spe":85},"learn":[[1,"tackle"],[6,"leafage"],[15,"grass-knot"],[20,"magical-leaf"],[30,"giga-drain"],[35,"take-down"],[54,"solar-beam"]],"wild":true,"evolves":[]},
{"id":422,"name":"Shellos","base":422,"legend":false,"mega":false,"types":["water"],"stats":{"hp":76,"atk":48,"def":48,"spa":57,"spd":62,"spe":34},"learn":[[1,"mud-slap"],[6,"water-gun"],[11,"mud-bomb"],[15,"water-pulse"],[19,"brine"],[24,"hidden-power"],[29,"ancient-power"],[33,"body-slam"],[37,"waterfall"],[42,"scald"],[47,"muddy-water"],[51,"earth-power"],[55,"hydro-pump"]],"wild":true,"evolves":[423]},
{"id":423,"name":"Gastrodon","base":423,"legend":false,"mega":false,"types":["water","ground"],"stats":{"hp":111,"atk":83,"def":68,"spa":92,"spd":82,"spe":39},"learn":[[1,"mud-slap"],[5,"water-gun"],[11,"mud-bomb"],[16,"water-pulse"],[20,"brine"],[24,"hidden-power"],[29,"ancient-power"],[34,"body-slam"],[38,"stomping-tantrum"],[42,"dig"],[47,"waterfall"],[52,"scald"],[56,"muddy-water"],[60,"earth-power"],[65,"earthquake"],[69,"hydro-pump"]],"wild":true,"evolves":[]},
{"id":424,"name":"Ambipom","base":424,"legend":false,"mega":false,"types":["normal"],"stats":{"hp":75,"atk":100,"def":66,"spa":60,"spd":66,"spe":115},"learn":[[1,"scratch"],[8,"astonish"],[15,"cut"],[20,"fury-swipes"],[30,"headbutt"],[34,"strength"],[38,"fling"],[45,"take-down"],[65,"double-edge"],[85,"last-resort"]],"wild":true,"evolves":[]},
{"id":425,"name":"Drifloon","base":425,"legend":false,"mega":false,"types":["ghost","flying"],"stats":{"hp":90,"atk":50,"def":34,"spa":60,"spd":44,"spe":70},"learn":[[1,"constrict"],[6,"astonish"],[10,"gust"],[14,"payback"],[19,"acrobatics"],[24,"night-shade"],[28,"air-cutter"],[32,"hex"],[37,"shadow-ball"],[41,"fly"],[85,"self-destruct"],[85,"explosion"]],"wild":true,"evolves":[426]},
{"id":426,"name":"Drifblim","base":426,"legend":false,"mega":false,"types":["ghost","flying"],"stats":{"hp":150,"atk":80,"def":44,"spa":90,"spd":54,"spe":80},"learn":[[1,"constrict"],[6,"astonish"],[11,"gust"],[15,"payback"],[19,"acrobatics"],[24,"night-shade"],[28,"air-cutter"],[32,"hex"],[37,"shadow-ball"],[42,"phantom-force"],[46,"air-slash"],[50,"fly"],[85,"self-destruct"],[85,"explosion"]],"wild":true,"evolves":[]},
{"id":427,"name":"Buneary","base":427,"legend":false,"mega":false,"types":["normal"],"stats":{"hp":55,"atk":66,"def":44,"spa":44,"spd":56,"spe":85},"learn":[[1,"pound"],[15,"cut"],[20,"double-kick"],[30,"facade"],[34,"mega-punch"],[48,"bounce"],[65,"jump-kick"],[85,"mega-kick"]],"wild":true,"evolves":[428]},
{"id":428,"name":"Lopunny","base":428,"legend":false,"mega":false,"types":["normal"],"stats":{"hp":65,"atk":76,"def":84,"spa":54,"spd":96,"spe":105},"learn":[[1,"pound"],[15,"cut"],[20,"double-kick"],[30,"facade"],[34,"mega-punch"],[48,"bounce"],[65,"jump-kick"],[85,"mega-kick"],[89,"high-jump-kick"]],"wild":true,"evolves":[]},
{"id":429,"name":"Mismagius","base":429,"legend":false,"mega":false,"types":["ghost"],"stats":{"hp":60,"atk":60,"def":60,"spa":105,"spd":105,"spe":105},"learn":[[1,"confusion"],[10,"astonish"],[14,"confuse-ray"],[19,"night-shade"],[24,"hex"],[28,"psybeam"],[32,"shadow-ball"],[37,"payback"],[50,"power-gem"]],"wild":true,"evolves":[]},
{"id":430,"name":"Honchkrow","base":430,"legend":false,"mega":false,"types":["dark","flying"],"stats":{"hp":100,"atk":125,"def":52,"spa":105,"spd":52,"spe":71},"learn":[[1,"astonish"],[6,"peck"],[10,"pursuit"],[15,"snarl"],[20,"payback"],[25,"wing-attack"],[29,"thief"],[33,"night-shade"],[38,"air-slash"],[43,"lash-out"],[47,"dual-wingbeat"],[51,"fly"],[56,"foul-play"],[65,"hurricane"],[85,"brave-bird"]],"wild":true,"evolves":[]},
{"id":431,"name":"Glameow","base":431,"legend":false,"mega":false,"types":["normal"],"stats":{"hp":49,"atk":55,"def":42,"spa":42,"spd":37,"spe":85},"learn":[[1,"fake-out"],[5,"scratch"],[13,"hypnosis"],[18,"cut"],[22,"aerial-ace"],[26,"feint-attack"],[31,"fury-swipes"],[36,"facade"],[41,"sucker-punch"],[50,"play-rough"]],"wild":true,"evolves":[432]},
{"id":432,"name":"Purugly","base":432,"legend":false,"mega":false,"types":["normal"],"stats":{"hp":71,"atk":82,"def":64,"spa":64,"spd":59,"spe":112},"learn":[[1,"fake-out"],[5,"scratch"],[13,"hypnosis"],[18,"cut"],[23,"aerial-ace"],[27,"feint-attack"],[31,"fury-swipes"],[36,"facade"],[41,"sucker-punch"],[45,"body-slam"],[50,"play-rough"]],"wild":true,"evolves":[]},
{"id":433,"name":"Chingling","base":433,"legend":false,"mega":false,"types":["psychic"],"stats":{"hp":45,"atk":30,"def":50,"spa":65,"spd":50,"spe":45},"learn":[[1,"wrap"],[7,"astonish"],[11,"confusion"],[30,"psychic-noise"],[34,"psyshock"],[38,"uproar"],[45,"psychic"],[65,"future-sight"],[85,"last-resort"]],"wild":false,"evolves":[358]},
{"id":434,"name":"Stunky","base":434,"legend":false,"mega":false,"types":["poison","dark"],"stats":{"hp":63,"atk":63,"def":47,"spa":41,"spd":41,"spe":74},"learn":[[1,"scratch"],[5,"poison-gas"],[9,"acid-spray"],[14,"fury-swipes"],[19,"poison-tail"],[23,"payback"],[27,"thief"],[32,"knock-off"],[37,"slash"],[41,"toxic"],[45,"sucker-punch"],[50,"lash-out"],[55,"crunch"],[59,"poison-jab"],[63,"foul-play"],[68,"gunk-shot"],[85,"belch"],[85,"explosion"]],"wild":true,"evolves":[435]},
{"id":435,"name":"Skuntank","base":435,"legend":false,"mega":false,"types":["poison","dark"],"stats":{"hp":103,"atk":93,"def":67,"spa":71,"spd":61,"spe":84},"learn":[[1,"scratch"],[6,"poison-gas"],[10,"acid-spray"],[14,"fury-swipes"],[19,"poison-tail"],[24,"payback"],[28,"thief"],[32,"knock-off"],[37,"slash"],[42,"toxic"],[46,"sucker-punch"],[50,"lash-out"],[55,"crunch"],[60,"poison-jab"],[64,"flamethrower"],[68,"foul-play"],[73,"gunk-shot"],[85,"belch"],[85,"explosion"]],"wild":true,"evolves":[]},
{"id":436,"name":"Bronzor","base":436,"legend":false,"mega":false,"types":["steel","psychic"],"stats":{"hp":57,"atk":24,"def":86,"spa":24,"spd":86,"spe":23},"learn":[[1,"tackle"],[6,"confusion"],[11,"confuse-ray"],[15,"payback"],[19,"gyro-ball"],[24,"hypnosis"],[29,"feint-attack"],[33,"extrasensory"],[37,"flash-cannon"],[42,"heavy-slam"],[52,"future-sight"]],"wild":true,"evolves":[437]},
{"id":437,"name":"Bronzong","base":437,"legend":false,"mega":false,"types":["steel","psychic"],"stats":{"hp":67,"atk":89,"def":116,"spa":79,"spd":116,"spe":33},"learn":[[1,"tackle"],[5,"confusion"],[10,"confuse-ray"],[15,"payback"],[19,"psybeam"],[23,"gyro-ball"],[28,"hypnosis"],[33,"feint-attack"],[37,"extrasensory"],[41,"flash-cannon"],[46,"zen-headbutt"],[51,"iron-head"],[55,"heavy-slam"],[60,"future-sight"]],"wild":true,"evolves":[]},
{"id":438,"name":"Bonsly","base":438,"legend":false,"mega":false,"types":["rock"],"stats":{"hp":50,"atk":80,"def":95,"spa":10,"spd":45,"spe":10},"learn":[[4,"flail"],[8,"rock-throw"],[15,"slam"],[20,"feint-attack"],[25,"rock-tomb"],[29,"sucker-punch"],[33,"rock-blast"],[38,"low-kick"],[56,"stone-edge"],[76,"double-edge"]],"wild":false,"evolves":[185]},
{"id":439,"name":"Mime Jr.","base":439,"legend":false,"mega":false,"types":["psychic","fairy"],"stats":{"hp":20,"atk":25,"def":45,"spa":70,"spd":90,"spe":60},"learn":[[1,"pound"],[11,"double-slap"],[15,"confusion"],[28,"psybeam"],[33,"psyshock"],[40,"sucker-punch"],[44,"dazzling-gleam"],[49,"psychic"],[68,"future-sight"]],"wild":false,"evolves":[122]},
{"id":440,"name":"Happiny","base":440,"legend":false,"mega":false,"types":["normal"],"stats":{"hp":100,"atk":5,"def":5,"spa":15,"spd":65,"spe":30},"learn":[[1,"pound"],[8,"sweet-kiss"],[13,"disarming-voice"],[17,"echoed-voice"],[22,"hidden-power"],[30,"tera-blast"],[45,"uproar"]],"wild":false,"evolves":[113]},
{"id":441,"name":"Chatot","base":441,"legend":false,"mega":false,"types":["normal","flying"],"stats":{"hp":76,"atk":65,"def":45,"spa":92,"spd":42,"spe":91},"learn":[[1,"chatter"],[6,"hyper-voice"],[13,"sing"],[85,"synchronoise"]],"wild":true,"evolves":[]},
{"id":442,"name":"Spiritomb","base":442,"legend":false,"mega":false,"types":["ghost","dark"],"stats":{"hp":50,"atk":92,"def":108,"spa":92,"spd":108,"spe":35},"learn":[[1,"pursuit"],[5,"night-shade"],[10,"confuse-ray"],[15,"shadow-sneak"],[19,"feint-attack"],[25,"hex"],[30,"lash-out"],[45,"shadow-ball"],[49,"phantom-force"],[53,"foul-play"],[58,"hypnosis"],[65,"dream-eater"],[65,"poltergeist"]],"wild":true,"evolves":[]},
{"id":443,"name":"Gible","base":443,"legend":false,"mega":false,"types":["dragon","ground"],"stats":{"hp":58,"atk":70,"def":45,"spa":40,"spd":45,"spe":42},"learn":[[1,"sand-tomb"],[5,"tackle"],[9,"dragon-rage"],[14,"dragon-breath"],[19,"dragon-tail"],[23,"bulldoze"],[27,"bite"],[32,"slash"],[37,"scale-shot"],[41,"dragon-claw"],[45,"dig"],[54,"take-down"],[65,"dragon-rush"],[69,"earthquake"],[85,"outrage"]],"wild":true,"evolves":[444]},
{"id":444,"name":"Gabite","base":444,"legend":false,"mega":false,"types":["dragon","ground"],"stats":{"hp":68,"atk":90,"def":65,"spa":50,"spd":55,"spe":82},"learn":[[1,"sand-tomb"],[6,"tackle"],[10,"dragon-rage"],[14,"dragon-breath"],[19,"dragon-tail"],[24,"bulldoze"],[28,"bite"],[32,"scale-shot"],[37,"slash"],[42,"dragon-claw"],[50,"dig"],[58,"dual-chop"],[65,"earthquake"],[69,"take-down"],[74,"dragon-rush"],[85,"outrage"]],"wild":true,"evolves":[445]},
{"id":445,"name":"Garchomp","base":445,"legend":false,"mega":false,"types":["dragon","ground"],"stats":{"hp":108,"atk":130,"def":95,"spa":80,"spd":85,"spe":102},"learn":[[1,"sand-tomb"],[6,"tackle"],[11,"dragon-rage"],[15,"dragon-breath"],[19,"dragon-tail"],[24,"bulldoze"],[29,"bite"],[33,"stomping-tantrum"],[38,"scale-shot"],[43,"crunch"],[47,"slash"],[51,"dragon-claw"],[56,"dig"],[62,"dual-chop"],[66,"earthquake"],[72,"take-down"],[82,"dragon-rush"],[87,"outrage"]],"wild":true,"evolves":[]},
{"id":446,"name":"Munchlax","base":446,"legend":false,"mega":false,"types":["normal"],"stats":{"hp":135,"atk":85,"def":40,"spa":40,"spd":85,"spe":5},"learn":[[1,"lick"],[5,"tackle"],[12,"covet"],[17,"bite"],[21,"chip-away"],[28,"body-slam"],[33,"fling"],[37,"rollout"],[44,"flail"],[49,"take-down"],[65,"mega-kick"],[85,"last-resort"]],"wild":false,"evolves":[143]},
{"id":447,"name":"Riolu","base":447,"legend":false,"mega":false,"types":["fighting"],"stats":{"hp":40,"atk":70,"def":40,"spa":35,"spd":40,"spe":60},"learn":[[1,"quick-attack"],[8,"metal-claw"],[15,"power-up-punch"],[20,"low-kick"],[24,"low-sweep"],[30,"brick-break"],[50,"reversal"],[70,"close-combat"]],"wild":false,"evolves":[448]},
{"id":448,"name":"Lucario","base":448,"legend":false,"mega":false,"types":["fighting","steel"],"stats":{"hp":70,"atk":110,"def":70,"spa":115,"spd":70,"spe":90},"learn":[[1,"quick-attack"],[8,"metal-claw"],[15,"power-up-punch"],[20,"low-kick"],[25,"low-sweep"],[30,"brick-break"],[34,"flash-cannon"],[39,"bone-rush"],[48,"meteor-mash"],[52,"dragon-pulse"],[56,"reversal"],[61,"extreme-speed"],[66,"aura-sphere"],[70,"iron-tail"],[85,"close-combat"],[90,"focus-blast"]],"wild":true,"evolves":[]},
{"id":449,"name":"Hippopotas","base":449,"legend":false,"mega":false,"types":["ground"],"stats":{"hp":68,"atk":72,"def":78,"spa":38,"spd":42,"spe":32},"learn":[[1,"tackle"],[6,"bite"],[12,"sand-tomb"],[16,"bulldoze"],[21,"dig"],[26,"crunch"],[30,"take-down"],[48,"earthquake"],[68,"double-edge"]],"wild":true,"evolves":[450]},
{"id":450,"name":"Hippowdon","base":450,"legend":false,"mega":false,"types":["ground"],"stats":{"hp":108,"atk":112,"def":118,"spa":68,"spd":72,"spe":47},"learn":[[1,"tackle"],[6,"bite"],[12,"sand-tomb"],[16,"bulldoze"],[20,"dig"],[25,"crunch"],[30,"take-down"],[48,"earthquake"],[68,"double-edge"]],"wild":true,"evolves":[]},
{"id":451,"name":"Skorupi","base":451,"legend":false,"mega":false,"types":["poison","bug"],"stats":{"hp":40,"atk":50,"def":90,"spa":30,"spd":55,"spe":65},"learn":[[1,"poison-sting"],[6,"fell-stinger"],[11,"poison-fang"],[16,"bite"],[20,"bug-bite"],[24,"knock-off"],[30,"pin-missile"],[35,"poison-jab"],[39,"toxic"],[44,"night-slash"],[49,"x-scissor"],[53,"crunch"]],"wild":true,"evolves":[452]},
{"id":452,"name":"Drapion","base":452,"legend":false,"mega":false,"types":["poison","dark"],"stats":{"hp":70,"atk":90,"def":110,"spa":60,"spd":75,"spe":95},"learn":[[1,"poison-sting"],[6,"fell-stinger"],[10,"poison-fang"],[15,"bite"],[20,"bug-bite"],[24,"knock-off"],[30,"pin-missile"],[35,"throat-chop"],[39,"poison-jab"],[43,"toxic"],[48,"x-scissor"]],"wild":true,"evolves":[]},
{"id":453,"name":"Croagunk","base":453,"legend":false,"mega":false,"types":["poison","fighting"],"stats":{"hp":48,"atk":61,"def":40,"spa":61,"spd":40,"spe":50},"learn":[[1,"poison-sting"],[6,"mud-slap"],[10,"astonish"],[15,"pursuit"],[20,"reversal"],[24,"acid-spray"],[28,"revenge"],[33,"low-sweep"],[38,"low-kick"],[42,"feint-attack"],[46,"venoshock"],[51,"sucker-punch"],[56,"mud-bomb"],[60,"brick-break"],[64,"poison-jab"],[69,"toxic"],[74,"sludge-bomb"],[78,"sludge-wave"],[82,"focus-blast"],[85,"belch"],[87,"gunk-shot"]],"wild":true,"evolves":[454]},
{"id":454,"name":"Toxicroak","base":454,"legend":false,"mega":false,"types":["poison","fighting"],"stats":{"hp":83,"atk":106,"def":65,"spa":86,"spd":65,"spe":85},"learn":[[1,"poison-sting"],[6,"mud-slap"],[10,"astonish"],[15,"acid-spray"],[20,"pursuit"],[25,"reversal"],[29,"revenge"],[33,"low-sweep"],[38,"low-kick"],[43,"feint-attack"],[47,"venoshock"],[51,"sucker-punch"],[56,"mud-bomb"],[61,"cross-poison"],[65,"brick-break"],[69,"poison-jab"],[74,"toxic"],[79,"focus-blast"],[83,"close-combat"],[85,"belch"],[87,"gunk-shot"]],"wild":true,"evolves":[]},
{"id":455,"name":"Carnivine","base":455,"legend":false,"mega":false,"types":["grass"],"stats":{"hp":74,"atk":100,"def":72,"spa":90,"spd":72,"spe":46},"learn":[[1,"bind"],[7,"bite"],[12,"vine-whip"],[27,"grass-knot"],[31,"giga-drain"],[36,"bullet-seed"],[41,"crunch"],[45,"energy-ball"],[65,"power-whip"]],"wild":true,"evolves":[]},
{"id":456,"name":"Finneon","base":456,"legend":false,"mega":false,"types":["water"],"stats":{"hp":49,"atk":49,"def":56,"spa":49,"spd":61,"spe":66},"learn":[[1,"pound"],[6,"water-gun"],[15,"chilling-water"],[20,"flip-turn"],[24,"brine"],[28,"gust"],[33,"waterfall"],[42,"u-turn"],[46,"bounce"],[50,"surf"],[65,"hydro-pump"]],"wild":true,"evolves":[457]},
{"id":457,"name":"Lumineon","base":457,"legend":false,"mega":false,"types":["water"],"stats":{"hp":69,"atk":69,"def":76,"spa":69,"spd":86,"spe":91},"learn":[[1,"pound"],[6,"water-gun"],[15,"chilling-water"],[20,"flip-turn"],[25,"brine"],[29,"gust"],[33,"waterfall"],[45,"surf"],[50,"u-turn"],[54,"bounce"],[65,"hydro-pump"]],"wild":true,"evolves":[]},
{"id":458,"name":"Mantyke","base":458,"legend":false,"mega":false,"types":["water","flying"],"stats":{"hp":45,"atk":20,"def":50,"spa":60,"spd":120,"spe":50},"learn":[[1,"tackle"],[6,"water-gun"],[10,"supersonic"],[14,"wing-attack"],[19,"confuse-ray"],[24,"water-pulse"],[28,"bubble-beam"],[33,"headbutt"],[38,"scald"],[42,"air-slash"],[46,"take-down"],[51,"surf"],[65,"hydro-pump"]],"wild":false,"evolves":[226]},
{"id":459,"name":"Snover","base":459,"legend":false,"mega":false,"types":["grass","ice"],"stats":{"hp":60,"atk":62,"def":50,"spa":62,"spd":60,"spe":40},"learn":[[1,"powder-snow"],[6,"leafage"],[15,"trailblaze"],[19,"grassy-glide"],[24,"magical-leaf"],[29,"avalanche"],[33,"ice-punch"],[37,"giga-drain"],[42,"bullet-seed"],[47,"icicle-spear"],[51,"seed-bomb"],[55,"ice-spinner"],[60,"blizzard"],[70,"wood-hammer"],[85,"leaf-storm"]],"wild":true,"evolves":[460]},
{"id":460,"name":"Abomasnow","base":460,"legend":false,"mega":false,"types":["grass","ice"],"stats":{"hp":90,"atk":92,"def":75,"spa":92,"spd":85,"spe":60},"learn":[[1,"powder-snow"],[6,"leafage"],[15,"trailblaze"],[19,"grassy-glide"],[23,"magical-leaf"],[28,"avalanche"],[33,"ice-punch"],[37,"giga-drain"],[41,"bullet-seed"],[46,"icicle-spear"],[51,"seed-bomb"],[55,"ice-spinner"],[59,"blizzard"],[70,"wood-hammer"],[85,"leaf-storm"]],"wild":true,"evolves":[]},
{"id":461,"name":"Weavile","base":461,"legend":false,"mega":false,"types":["dark","ice"],"stats":{"hp":70,"atk":120,"def":65,"spa":45,"spd":85,"spe":125},"learn":[[1,"scratch"],[10,"feint-attack"],[15,"avalanche"],[20,"knock-off"],[24,"metal-claw"],[30,"fury-swipes"],[35,"ice-punch"],[40,"lash-out"],[44,"icicle-spear"],[48,"ice-spinner"],[53,"throat-chop"],[58,"beat-up"],[62,"fling"],[66,"foul-play"],[71,"slash"],[80,"triple-axel"]],"wild":true,"evolves":[]},
{"id":462,"name":"Magnezone","base":462,"legend":false,"mega":false,"types":["electric","steel"],"stats":{"hp":70,"atk":70,"def":115,"spa":130,"spd":90,"spe":60},"learn":[[1,"tackle"],[5,"thunder-shock"],[9,"supersonic"],[14,"thunder-wave"],[19,"magnet-bomb"],[23,"electro-ball"],[27,"sonic-boom"],[32,"gyro-ball"],[37,"mirror-shot"],[41,"thunderbolt"],[45,"flash-cannon"],[50,"swift"],[55,"tri-attack"],[63,"thunder"],[83,"zap-cannon"]],"wild":true,"evolves":[]},
{"id":463,"name":"Lickilicky","base":463,"legend":false,"mega":false,"types":["normal"],"stats":{"hp":110,"atk":85,"def":95,"spa":80,"spd":95,"spe":50},"learn":[[1,"lick"],[6,"rollout"],[10,"acid"],[14,"supersonic"],[19,"rage"],[24,"cut"],[28,"hidden-power"],[32,"stomp"],[37,"headbutt"],[42,"mega-punch"],[46,"knock-off"],[56,"gyro-ball"],[76,"thrash"],[85,"power-whip"],[89,"skull-bash"]],"wild":true,"evolves":[]},
{"id":464,"name":"Rhyperior","base":464,"legend":false,"mega":false,"types":["ground","rock"],"stats":{"hp":115,"atk":140,"def":130,"spa":55,"spd":55,"spe":40},"learn":[[1,"tackle"],[6,"smack-down"],[11,"fury-attack"],[15,"bulldoze"],[19,"rock-tomb"],[24,"horn-attack"],[29,"chip-away"],[33,"stomping-tantrum"],[37,"rock-blast"],[42,"dig"],[46,"take-down"],[60,"hammer-arm"],[65,"earthquake"],[70,"stone-edge"],[75,"rock-wrecker"],[85,"megahorn"]],"wild":true,"evolves":[]},
{"id":465,"name":"Tangrowth","base":465,"legend":false,"mega":false,"types":["grass"],"stats":{"hp":100,"atk":100,"def":125,"spa":110,"spd":50,"spe":50},"learn":[[1,"bind"],[5,"absorb"],[10,"stun-spore"],[15,"confusion"],[19,"mega-drain"],[23,"grass-knot"],[28,"vine-whip"],[32,"poison-powder"],[36,"ancient-power"],[41,"knock-off"],[46,"bullet-seed"],[50,"seed-bomb"],[54,"giga-drain"],[59,"sleep-powder"],[64,"slam"],[68,"energy-ball"],[72,"power-whip"],[85,"solar-beam"],[90,"leaf-storm"]],"wild":true,"evolves":[]},
{"id":466,"name":"Electivire","base":466,"legend":false,"mega":false,"types":["electric"],"stats":{"hp":75,"atk":123,"def":67,"spa":95,"spd":85,"spe":95},"learn":[[1,"quick-attack"],[5,"thunder-shock"],[12,"swift"],[17,"charge-beam"],[21,"electroweb"],[25,"electro-ball"],[30,"shock-wave"],[35,"thunder-wave"],[39,"thunder-punch"],[43,"low-kick"],[48,"wild-charge"],[64,"giga-impact"],[68,"supercell-slam"]],"wild":true,"evolves":[]},
{"id":467,"name":"Magmortar","base":467,"legend":false,"mega":false,"types":["fire"],"stats":{"hp":75,"atk":95,"def":67,"spa":125,"spd":95,"spe":83},"learn":[[1,"smog"],[5,"ember"],[12,"feint-attack"],[17,"clear-smog"],[22,"incinerate"],[26,"confuse-ray"],[30,"flame-burst"],[35,"mystical-fire"],[40,"lava-plume"],[44,"low-kick"],[48,"heat-wave"],[64,"hyper-beam"],[69,"fire-blast"],[85,"overheat"]],"wild":true,"evolves":[]},
{"id":468,"name":"Togekiss","base":468,"legend":false,"mega":false,"types":["fairy","flying"],"stats":{"hp":85,"atk":50,"def":95,"spa":120,"spd":115,"spe":80},"learn":[[1,"pound"],[6,"sweet-kiss"],[10,"fairy-wind"],[15,"aerial-ace"],[20,"draining-kiss"],[25,"ancient-power"],[30,"dazzling-gleam"],[40,"aura-sphere"],[45,"fly"],[50,"air-slash"],[70,"double-edge"],[85,"last-resort"]],"wild":true,"evolves":[]},
{"id":469,"name":"Yanmega","base":469,"legend":false,"mega":false,"types":["bug","flying"],"stats":{"hp":86,"atk":76,"def":86,"spa":116,"spd":56,"spe":95},"learn":[[1,"tackle"],[6,"gust"],[14,"sonic-boom"],[18,"air-cutter"],[22,"struggle-bug"],[27,"silver-wind"],[32,"supersonic"],[36,"uproar"],[40,"pursuit"],[45,"air-slash"],[50,"ancient-power"],[54,"hypnosis"],[58,"bug-buzz"]],"wild":true,"evolves":[]},
{"id":470,"name":"Leafeon","base":470,"legend":false,"mega":false,"types":["grass"],"stats":{"hp":65,"atk":110,"def":130,"spa":60,"spd":65,"spe":95},"learn":[[1,"tackle"],[5,"covet"],[10,"double-kick"],[25,"magical-leaf"],[29,"bite"],[33,"razor-leaf"],[38,"headbutt"],[43,"bullet-seed"],[47,"seed-bomb"],[51,"take-down"],[56,"leaf-blade"],[70,"double-edge"],[85,"last-resort"],[85,"solar-blade"],[90,"skull-bash"]],"wild":true,"evolves":[]},
{"id":471,"name":"Glaceon","base":471,"legend":false,"mega":false,"types":["ice"],"stats":{"hp":65,"atk":60,"def":110,"spa":130,"spd":95,"spe":65},"learn":[[1,"tackle"],[5,"covet"],[10,"double-kick"],[15,"icy-wind"],[20,"frost-breath"],[24,"swift"],[28,"bite"],[40,"freeze-dry"],[45,"ice-beam"],[65,"blizzard"],[85,"last-resort"]],"wild":true,"evolves":[]},
{"id":472,"name":"Gliscor","base":472,"legend":false,"mega":false,"types":["ground","flying"],"stats":{"hp":75,"atk":95,"def":125,"spa":45,"spd":75,"spe":95},"learn":[[1,"poison-sting"],[13,"quick-attack"],[17,"sand-tomb"],[21,"aerial-ace"],[26,"bulldoze"],[30,"fury-cutter"],[34,"poison-tail"],[39,"knock-off"],[44,"night-slash"],[48,"slash"],[52,"u-turn"],[57,"dig"],[62,"dual-wingbeat"],[66,"x-scissor"],[70,"sky-uppercut"],[75,"crabhammer"],[80,"earthquake"]],"wild":true,"evolves":[]},
{"id":473,"name":"Mamoswine","base":473,"legend":false,"mega":false,"types":["ice","ground"],"stats":{"hp":110,"atk":130,"def":80,"spa":70,"spd":60,"spe":80},"learn":[[1,"mud-slap"],[6,"tackle"],[10,"powder-snow"],[14,"flail"],[19,"sand-tomb"],[24,"ice-shard"],[28,"avalanche"],[32,"bulldoze"],[37,"fury-attack"],[42,"ice-fang"],[46,"stomping-tantrum"],[50,"icicle-spear"],[55,"dig"],[60,"double-hit"],[64,"take-down"],[68,"earthquake"],[84,"thrash"]],"wild":true,"evolves":[]},
{"id":474,"name":"Porygon-Z","base":474,"legend":false,"mega":false,"types":["normal"],"stats":{"hp":85,"atk":80,"def":70,"spa":135,"spd":75,"spe":90},"learn":[[1,"tackle"],[15,"thunder-shock"],[20,"swift"],[24,"psybeam"],[28,"thunder-wave"],[33,"signal-beam"],[38,"tera-blast"],[42,"discharge"],[46,"uproar"],[65,"hyper-beam"],[85,"zap-cannon"]],"wild":true,"evolves":[]},
{"id":475,"name":"Gallade","base":475,"legend":false,"mega":false,"types":["psychic","fighting"],"stats":{"hp":68,"atk":125,"def":65,"spa":65,"spd":115,"spe":80},"learn":[[1,"disarming-voice"],[6,"confusion"],[11,"hypnosis"],[15,"psybeam"],[16,"draining-kiss"],[19,"reversal"],[20,"magical-leaf"],[24,"low-kick"],[29,"low-sweep"],[30,"dazzling-gleam"],[33,"aerial-ace"],[37,"slash"],[38,"psychic"],[42,"psycho-cut"],[46,"brick-break"],[50,"leaf-blade"],[54,"zen-headbutt"],[58,"future-sight"],[62,"close-combat"],[65,"dream-eater"]],"wild":true,"evolves":[]},
{"id":476,"name":"Probopass","base":476,"legend":false,"mega":false,"types":["rock","steel"],"stats":{"hp":60,"atk":55,"def":145,"spa":75,"spd":150,"spe":40},"learn":[[1,"tackle"],[6,"tri-attack"],[10,"rock-throw"],[15,"magnet-bomb"],[20,"thunder-wave"],[24,"rock-tomb"],[28,"spark"],[33,"rock-slide"],[38,"power-gem"],[42,"flash-cannon"],[46,"discharge"],[51,"earth-power"],[55,"body-press"],[70,"zap-cannon"],[85,"meteor-beam"]],"wild":true,"evolves":[]},
{"id":477,"name":"Dusknoir","base":477,"legend":false,"mega":false,"types":["ghost"],"stats":{"hp":45,"atk":100,"def":135,"spa":65,"spd":135,"spe":45},"learn":[[1,"astonish"],[8,"shadow-sneak"],[12,"confuse-ray"],[16,"night-shade"],[21,"payback"],[26,"will-o-wisp"],[32,"hex"],[42,"shadow-ball"],[47,"shadow-punch"],[51,"phantom-force"],[65,"poltergeist"],[85,"future-sight"]],"wild":true,"evolves":[]},
{"id":478,"name":"Froslass","base":478,"legend":false,"mega":false,"types":["ice","ghost"],"stats":{"hp":70,"atk":80,"def":70,"spa":80,"spd":70,"spe":110},"learn":[[1,"astonish"],[6,"powder-snow"],[11,"headbutt"],[15,"avalanche"],[19,"ice-fang"],[24,"draining-kiss"],[30,"icicle-spear"],[34,"ice-spinner"],[39,"hex"],[44,"ice-beam"],[48,"bite"],[52,"confuse-ray"],[57,"wake-up-slap"],[62,"will-o-wisp"],[66,"crunch"],[70,"shadow-ball"],[75,"poltergeist"],[80,"blizzard"],[85,"triple-axel"]],"wild":true,"evolves":[]},
{"id":479,"name":"Rotom","base":479,"legend":false,"mega":false,"types":["electric","ghost"],"stats":{"hp":50,"atk":50,"def":77,"spa":95,"spd":77,"spe":91},"learn":[[1,"astonish"],[5,"thunder-shock"],[10,"confuse-ray"],[15,"charge-beam"],[19,"electroweb"],[24,"night-shade"],[29,"electro-ball"],[33,"thunder-wave"],[37,"ominous-wind"],[42,"shock-wave"],[47,"volt-switch"],[51,"shadow-ball"],[55,"thunderbolt"],[60,"uproar"],[65,"thunder"]],"wild":true,"evolves":[]},
{"id":480,"name":"Uxie","base":480,"legend":true,"mega":false,"types":["psychic"],"stats":{"hp":75,"atk":75,"def":130,"spa":75,"spd":130,"spe":95},"learn":[[1,"confusion"],[7,"swift"],[21,"psybeam"],[30,"psycho-cut"],[34,"mystical-power"],[38,"psychic-noise"],[49,"zen-headbutt"],[69,"flail"],[84,"psychic"],[88,"future-sight"]],"wild":false,"evolves":[]},
{"id":481,"name":"Mesprit","base":481,"legend":true,"mega":false,"types":["psychic"],"stats":{"hp":80,"atk":105,"def":105,"spa":105,"spd":105,"spe":80},"learn":[[1,"confusion"],[7,"swift"],[21,"psybeam"],[30,"psycho-cut"],[35,"mystical-power"],[39,"psychic-noise"],[49,"zen-headbutt"],[69,"psychic"],[85,"future-sight"]],"wild":false,"evolves":[]},
{"id":482,"name":"Azelf","base":482,"legend":true,"mega":false,"types":["psychic"],"stats":{"hp":75,"atk":125,"def":70,"spa":125,"spd":70,"spe":115},"learn":[[1,"confusion"],[7,"swift"],[21,"psybeam"],[30,"psycho-cut"],[35,"mystical-power"],[49,"zen-headbutt"],[56,"uproar"],[76,"psychic"],[85,"future-sight"],[85,"last-resort"],[85,"explosion"]],"wild":false,"evolves":[]},
{"id":483,"name":"Dialga","base":483,"legend":true,"mega":false,"types":["steel","dragon"],"stats":{"hp":100,"atk":120,"def":120,"spa":150,"spd":100,"spe":90},"learn":[[1,"metal-claw"],[8,"dragon-breath"],[16,"ancient-power"],[24,"slash"],[30,"scale-shot"],[35,"iron-head"],[40,"flash-cannon"],[44,"dragon-claw"],[48,"dragon-pulse"],[53,"aura-sphere"],[57,"power-gem"],[72,"earth-power"],[85,"outrage"],[90,"draco-meteor"],[94,"roar-of-time"]],"wild":false,"evolves":[]},
{"id":484,"name":"Palkia","base":484,"legend":true,"mega":false,"types":["water","dragon"],"stats":{"hp":90,"atk":120,"def":100,"spa":150,"spd":120,"spe":100},"learn":[[1,"water-pulse"],[8,"dragon-breath"],[15,"brine"],[20,"ancient-power"],[24,"slash"],[30,"scale-shot"],[45,"liquidation"],[49,"dragon-pulse"],[53,"surf"],[58,"aura-sphere"],[63,"power-gem"],[72,"earth-power"],[80,"spacial-rend"],[85,"draco-meteor"],[90,"hydro-pump"]],"wild":false,"evolves":[]},
{"id":485,"name":"Heatran","base":485,"legend":true,"mega":false,"types":["fire","steel"],"stats":{"hp":91,"atk":90,"def":106,"spa":130,"spd":106,"spe":77},"learn":[[1,"fire-spin"],[6,"metal-claw"],[12,"ancient-power"],[17,"incinerate"],[30,"iron-head"],[34,"burning-jealousy"],[39,"flash-cannon"],[44,"crunch"],[48,"lava-plume"],[52,"flamethrower"],[57,"earth-power"],[62,"heat-wave"],[66,"magma-storm"],[70,"stone-edge"],[75,"fire-blast"],[85,"overheat"]],"wild":false,"evolves":[]},
{"id":486,"name":"Regigigas","base":486,"legend":true,"mega":false,"types":["normal"],"stats":{"hp":110,"atk":160,"def":110,"spa":80,"spd":110,"spe":100},"learn":[[1,"pound"],[5,"dizzy-punch"],[9,"fire-punch"],[14,"ice-punch"],[19,"thunder-punch"],[23,"confuse-ray"],[27,"payback"],[32,"revenge"],[37,"knock-off"],[41,"strength"],[45,"body-press"],[50,"body-slam"],[55,"rock-climb"],[59,"zen-headbutt"],[63,"heavy-slam"],[68,"hammer-arm"],[73,"giga-impact"],[78,"crush-grip"],[85,"superpower"]],"wild":false,"evolves":[]},
{"id":487,"name":"Giratina","base":487,"legend":true,"mega":false,"types":["ghost","dragon"],"stats":{"hp":150,"atk":100,"def":120,"spa":100,"spd":120,"spe":90},"learn":[[1,"shadow-sneak"],[6,"ominous-wind"],[10,"dragon-breath"],[14,"ancient-power"],[21,"hex"],[28,"slash"],[32,"shadow-ball"],[45,"dragon-pulse"],[50,"phantom-force"],[56,"aura-sphere"],[65,"poltergeist"],[70,"earth-power"],[85,"shadow-force"],[90,"outrage"],[94,"draco-meteor"]],"wild":false,"evolves":[]},
{"id":488,"name":"Cresselia","base":488,"legend":true,"mega":false,"types":["psychic"],"stats":{"hp":120,"atk":70,"def":110,"spa":75,"spd":120,"spe":85},"learn":[[1,"confusion"],[12,"aurora-beam"],[18,"psybeam"],[30,"slash"],[34,"zen-headbutt"],[39,"psyshock"],[50,"psychic"],[60,"moonblast"],[80,"future-sight"]],"wild":false,"evolves":[]},
{"id":489,"name":"Phione","base":489,"legend":true,"mega":false,"types":["water"],"stats":{"hp":80,"atk":80,"def":80,"spa":80,"spd":80,"spe":80},"learn":[[1,"water-gun"],[15,"chilling-water"],[20,"flip-turn"],[25,"brine"],[29,"supersonic"],[33,"waterfall"],[45,"liquidation"],[50,"surf"],[65,"hydro-pump"]],"wild":false,"evolves":[]},
{"id":490,"name":"Manaphy","base":490,"legend":true,"mega":false,"types":["water"],"stats":{"hp":100,"atk":100,"def":100,"spa":100,"spd":100,"spe":100},"learn":[[1,"water-gun"],[15,"chilling-water"],[19,"flip-turn"],[24,"brine"],[29,"supersonic"],[33,"waterfall"],[45,"liquidation"],[50,"surf"],[65,"hydro-pump"]],"wild":false,"evolves":[]},
{"id":491,"name":"Darkrai","base":491,"legend":true,"mega":false,"types":["dark"],"stats":{"hp":70,"atk":90,"def":90,"spa":135,"spd":90,"spe":125},"learn":[[1,"ominous-wind"],[11,"quick-attack"],[15,"fling"],[19,"payback"],[24,"snarl"],[28,"dark-void"],[35,"night-shade"],[45,"foul-play"],[65,"dark-pulse"],[84,"dream-eater"]],"wild":false,"evolves":[]},
{"id":492,"name":"Shaymin","base":492,"legend":true,"mega":false,"types":["grass"],"stats":{"hp":100,"atk":100,"def":100,"spa":100,"spd":100,"spe":100},"learn":[[10,"magical-leaf"],[30,"giga-drain"],[34,"bullet-seed"],[38,"seed-bomb"],[45,"petal-blizzard"],[50,"play-rough"],[66,"solar-beam"],[82,"sweet-kiss"],[86,"seed-flare"],[100,"leaf-storm"]],"wild":false,"evolves":[]},
{"id":493,"name":"Arceus","base":493,"legend":true,"mega":false,"types":["normal"],"stats":{"hp":120,"atk":120,"def":120,"spa":120,"spd":120,"spe":120},"learn":[[1,"seismic-toss"],[15,"echoed-voice"],[20,"cut"],[24,"swift"],[28,"earth-power"],[33,"hyper-voice"],[50,"hyper-beam"],[70,"future-sight"],[90,"judgment"]],"wild":false,"evolves":[]},
{"id":494,"name":"Victini","base":494,"legend":true,"mega":false,"types":["psychic","fire"],"stats":{"hp":100,"atk":100,"def":100,"spa":100,"spd":100,"spe":100},"learn":[[1,"quick-attack"],[4,"confusion"],[7,"flame-charge"],[14,"incinerate"],[28,"headbutt"],[31,"psyshock"],[45,"psychic"],[56,"reversal"],[65,"inferno"],[68,"searing-shot"],[85,"double-edge"],[88,"flare-blitz"],[91,"future-sight"],[94,"overheat"],[97,"v-create"]],"wild":false,"evolves":[]},
{"id":495,"name":"Snivy","base":495,"legend":false,"mega":false,"types":["grass"],"stats":{"hp":45,"atk":45,"def":55,"spa":45,"spd":55,"spe":63},"learn":[[1,"tackle"],[7,"vine-whip"],[15,"trailblaze"],[20,"grassy-glide"],[25,"grass-knot"],[29,"magical-leaf"],[33,"leaf-tornado"],[38,"slam"],[43,"leaf-blade"],[48,"leaf-storm"]],"wild":true,"evolves":[496]},
{"id":496,"name":"Servine","base":496,"legend":false,"mega":false,"types":["grass"],"stats":{"hp":60,"atk":60,"def":75,"spa":60,"spd":75,"spe":83},"learn":[[1,"tackle"],[7,"vine-whip"],[15,"trailblaze"],[19,"grassy-glide"],[24,"grass-knot"],[29,"magical-leaf"],[33,"leaf-tornado"],[37,"slam"],[42,"leaf-blade"],[52,"leaf-storm"]],"wild":true,"evolves":[497]},
{"id":497,"name":"Serperior","base":497,"legend":false,"mega":false,"types":["grass"],"stats":{"hp":75,"atk":75,"def":95,"spa":75,"spd":95,"spe":113},"learn":[[1,"tackle"],[7,"vine-whip"],[15,"trailblaze"],[19,"grassy-glide"],[23,"grass-knot"],[28,"magical-leaf"],[33,"leaf-tornado"],[37,"slam"],[42,"leaf-blade"],[52,"leaf-storm"]],"wild":true,"evolves":[]},
{"id":498,"name":"Tepig","base":498,"legend":false,"mega":false,"types":["fire"],"stats":{"hp":65,"atk":63,"def":45,"spa":45,"spd":45,"spe":45},"learn":[[1,"tackle"],[7,"ember"],[15,"flame-charge"],[20,"smog"],[24,"rollout"],[29,"take-down"],[34,"heat-crash"],[38,"fire-punch"],[42,"assurance"],[51,"head-smash"],[71,"flare-blitz"]],"wild":true,"evolves":[499]},
{"id":499,"name":"Pignite","base":499,"legend":false,"mega":false,"types":["fire","fighting"],"stats":{"hp":90,"atk":93,"def":55,"spa":70,"spd":55,"spe":55},"learn":[[1,"tackle"],[7,"ember"],[12,"arm-thrust"],[17,"flame-charge"],[21,"low-kick"],[25,"low-sweep"],[30,"smog"],[35,"rollout"],[39,"take-down"],[43,"brick-break"],[48,"fire-punch"],[53,"heat-crash"],[57,"assurance"],[61,"head-smash"],[76,"flare-blitz"],[85,"close-combat"]],"wild":true,"evolves":[500]},
{"id":500,"name":"Emboar","base":500,"legend":false,"mega":false,"types":["fire","fighting"],"stats":{"hp":110,"atk":123,"def":65,"spa":100,"spd":65,"spe":65},"learn":[[1,"tackle"],[7,"ember"],[11,"arm-thrust"],[16,"flame-charge"],[21,"low-kick"],[25,"low-sweep"],[29,"smog"],[34,"rollout"],[39,"take-down"],[43,"brick-break"],[47,"fire-punch"],[52,"body-press"],[57,"heat-crash"],[61,"assurance"],[65,"head-smash"],[78,"flare-blitz"],[85,"close-combat"]],"wild":true,"evolves":[]},
{"id":501,"name":"Oshawott","base":501,"legend":false,"mega":false,"types":["water"],"stats":{"hp":55,"atk":55,"def":45,"spa":63,"spd":45,"spe":45},"learn":[[1,"tackle"],[7,"water-gun"],[15,"chilling-water"],[19,"flip-turn"],[24,"razor-shell"],[29,"fury-cutter"],[33,"aerial-ace"],[37,"revenge"],[42,"waterfall"],[47,"scald"],[51,"retaliate"],[57,"hydro-pump"]],"wild":true,"evolves":[502]},
{"id":502,"name":"Dewott","base":502,"legend":false,"mega":false,"types":["water"],"stats":{"hp":75,"atk":75,"def":60,"spa":83,"spd":60,"spe":60},"learn":[[1,"tackle"],[7,"water-gun"],[15,"chilling-water"],[19,"flip-turn"],[23,"razor-shell"],[28,"fury-cutter"],[33,"revenge"],[37,"aerial-ace"],[41,"waterfall"],[46,"scald"],[51,"aqua-tail"],[55,"retaliate"],[65,"hydro-pump"]],"wild":true,"evolves":[503]},
{"id":503,"name":"Samurott","base":503,"legend":false,"mega":false,"types":["water"],"stats":{"hp":95,"atk":100,"def":85,"spa":108,"spd":70,"spe":70},"learn":[[1,"tackle"],[7,"water-gun"],[15,"chilling-water"],[20,"flip-turn"],[24,"razor-shell"],[28,"fury-cutter"],[33,"revenge"],[38,"aerial-ace"],[42,"waterfall"],[47,"scald"],[52,"aqua-tail"],[56,"retaliate"],[60,"slash"],[65,"hydro-pump"],[75,"megahorn"]],"wild":true,"evolves":[]},
{"id":504,"name":"Patrat","base":504,"legend":false,"mega":false,"types":["normal"],"stats":{"hp":45,"atk":55,"def":39,"spa":35,"spd":39,"spe":42},"learn":[[1,"tackle"],[6,"bite"],[15,"cut"],[20,"crunch"],[25,"hypnosis"],[29,"super-fang"],[34,"facade"],[39,"hyper-fang"]],"wild":true,"evolves":[505]},
{"id":505,"name":"Watchog","base":505,"legend":false,"mega":false,"types":["normal"],"stats":{"hp":60,"atk":85,"def":69,"spa":60,"spd":69,"spe":77},"learn":[[1,"tackle"],[6,"bite"],[15,"cut"],[20,"crunch"],[25,"hypnosis"],[29,"confuse-ray"],[33,"super-fang"],[38,"facade"],[43,"strength"]],"wild":true,"evolves":[]},
{"id":506,"name":"Lillipup","base":506,"legend":false,"mega":false,"types":["normal"],"stats":{"hp":45,"atk":60,"def":45,"spa":25,"spd":45,"spe":55},"learn":[[1,"tackle"],[8,"bite"],[12,"retaliate"],[20,"play-rough"],[25,"crunch"],[30,"take-down"],[36,"reversal"],[48,"giga-impact"],[85,"last-resort"]],"wild":true,"evolves":[507]},
{"id":507,"name":"Herdier","base":507,"legend":false,"mega":false,"types":["normal"],"stats":{"hp":65,"atk":80,"def":65,"spa":35,"spd":65,"spe":60},"learn":[[1,"tackle"],[8,"bite"],[13,"retaliate"],[24,"play-rough"],[30,"crunch"],[36,"take-down"],[48,"reversal"],[66,"giga-impact"],[85,"last-resort"]],"wild":true,"evolves":[508]},
{"id":508,"name":"Stoutland","base":508,"legend":false,"mega":false,"types":["normal"],"stats":{"hp":85,"atk":110,"def":90,"spa":45,"spd":90,"spe":80},"learn":[[1,"tackle"],[8,"bite"],[13,"retaliate"],[24,"play-rough"],[30,"crunch"],[38,"take-down"],[54,"reversal"],[74,"giga-impact"],[85,"last-resort"]],"wild":true,"evolves":[]},
{"id":509,"name":"Purrloin","base":509,"legend":false,"mega":false,"types":["dark"],"stats":{"hp":41,"atk":50,"def":37,"spa":50,"spd":37,"spe":66},"learn":[[1,"scratch"],[5,"fake-out"],[12,"fury-swipes"],[16,"pursuit"],[21,"payback"],[26,"snarl"],[30,"thief"],[34,"sucker-punch"],[39,"slash"],[44,"dark-pulse"],[48,"play-rough"],[53,"foul-play"]],"wild":true,"evolves":[510]},
{"id":510,"name":"Liepard","base":510,"legend":false,"mega":false,"types":["dark"],"stats":{"hp":64,"atk":88,"def":50,"spa":88,"spd":50,"spe":106},"learn":[[1,"scratch"],[5,"fake-out"],[12,"fury-swipes"],[16,"pursuit"],[20,"payback"],[25,"snarl"],[30,"thief"],[34,"slash"],[39,"dark-pulse"],[45,"foul-play"],[52,"play-rough"]],"wild":true,"evolves":[]},
{"id":511,"name":"Pansage","base":511,"legend":false,"mega":false,"types":["grass"],"stats":{"hp":50,"atk":53,"def":48,"spa":53,"spd":48,"spe":64},"learn":[[1,"scratch"],[7,"lick"],[12,"vine-whip"],[16,"fury-swipes"],[21,"bite"],[26,"seed-bomb"],[30,"fling"],[34,"acrobatics"],[39,"grass-knot"],[44,"crunch"],[48,"energy-ball"],[65,"solar-beam"]],"wild":true,"evolves":[512]},
{"id":512,"name":"Simisage","base":512,"legend":false,"mega":false,"types":["grass"],"stats":{"hp":75,"atk":98,"def":63,"spa":98,"spd":63,"spe":101},"learn":[[1,"scratch"],[7,"lick"],[12,"vine-whip"],[16,"fury-swipes"],[20,"grass-knot"],[25,"bite"],[30,"seed-bomb"],[34,"fling"],[38,"acrobatics"],[43,"crunch"],[48,"energy-ball"],[65,"solar-beam"]],"wild":true,"evolves":[]},
{"id":513,"name":"Pansear","base":513,"legend":false,"mega":false,"types":["fire"],"stats":{"hp":50,"atk":53,"def":48,"spa":53,"spd":48,"spe":64},"learn":[[1,"scratch"],[7,"lick"],[12,"incinerate"],[17,"fury-swipes"],[21,"bite"],[25,"flame-burst"],[30,"fling"],[35,"acrobatics"],[43,"crunch"],[63,"fire-blast"],[83,"overheat"]],"wild":true,"evolves":[514]},
{"id":514,"name":"Simisear","base":514,"legend":false,"mega":false,"types":["fire"],"stats":{"hp":75,"atk":98,"def":63,"spa":98,"spd":63,"spe":101},"learn":[[1,"scratch"],[7,"lick"],[11,"incinerate"],[16,"fury-swipes"],[21,"bite"],[25,"flame-burst"],[29,"fling"],[34,"acrobatics"],[43,"crunch"],[63,"fire-blast"],[83,"overheat"]],"wild":true,"evolves":[]},
{"id":515,"name":"Panpour","base":515,"legend":false,"mega":false,"types":["water"],"stats":{"hp":50,"atk":53,"def":48,"spa":53,"spd":48,"spe":64},"learn":[[1,"scratch"],[7,"lick"],[11,"water-gun"],[15,"fury-swipes"],[20,"bite"],[25,"scald"],[29,"fling"],[33,"acrobatics"],[43,"crunch"],[48,"surf"]],"wild":true,"evolves":[516]},
{"id":516,"name":"Simipour","base":516,"legend":false,"mega":false,"types":["water"],"stats":{"hp":75,"atk":98,"def":63,"spa":98,"spd":63,"spe":101},"learn":[[1,"scratch"],[7,"lick"],[12,"water-gun"],[16,"fury-swipes"],[20,"bite"],[25,"scald"],[30,"fling"],[34,"acrobatics"],[43,"crunch"],[48,"surf"]],"wild":true,"evolves":[]},
{"id":517,"name":"Munna","base":517,"legend":false,"mega":false,"types":["psychic"],"stats":{"hp":76,"atk":25,"def":45,"spa":67,"spd":55,"spe":24},"learn":[[1,"stored-power"],[5,"psywave"],[10,"hypnosis"],[15,"psybeam"],[28,"psyshock"],[36,"psychic"],[41,"moonblast"],[60,"future-sight"],[65,"dream-eater"],[85,"synchronoise"]],"wild":true,"evolves":[518]},
{"id":518,"name":"Musharna","base":518,"legend":false,"mega":false,"types":["psychic"],"stats":{"hp":116,"atk":55,"def":85,"spa":107,"spd":95,"spe":29},"learn":[[1,"stored-power"],[5,"psywave"],[10,"hypnosis"],[15,"psybeam"],[28,"psyshock"],[36,"psychic"],[41,"moonblast"],[60,"future-sight"],[65,"dream-eater"],[85,"synchronoise"]],"wild":true,"evolves":[]},
{"id":519,"name":"Pidove","base":519,"legend":false,"mega":false,"types":["normal","flying"],"stats":{"hp":50,"atk":55,"def":50,"spa":36,"spd":30,"spe":43},"learn":[[1,"gust"],[8,"quick-attack"],[15,"aerial-ace"],[30,"secret-power"],[50,"sky-attack"]],"wild":true,"evolves":[520]},
{"id":520,"name":"Tranquill","base":520,"legend":false,"mega":false,"types":["normal","flying"],"stats":{"hp":62,"atk":77,"def":62,"spa":50,"spd":42,"spe":65},"learn":[[1,"gust"],[8,"quick-attack"],[15,"aerial-ace"],[30,"secret-power"],[50,"sky-attack"]],"wild":true,"evolves":[521]},
{"id":521,"name":"Unfezant","base":521,"legend":false,"mega":false,"types":["normal","flying"],"stats":{"hp":80,"atk":115,"def":80,"spa":65,"spd":55,"spe":93},"learn":[[1,"gust"],[8,"quick-attack"],[15,"aerial-ace"],[30,"secret-power"],[50,"sky-attack"]],"wild":true,"evolves":[]},
{"id":522,"name":"Blitzle","base":522,"legend":false,"mega":false,"types":["electric"],"stats":{"hp":45,"atk":60,"def":32,"spa":50,"spd":32,"spe":76},"learn":[[1,"quick-attack"],[11,"shock-wave"],[16,"thunder-wave"],[21,"flame-charge"],[25,"pursuit"],[29,"spark"],[34,"stomp"],[39,"discharge"],[43,"wild-charge"],[55,"supercell-slam"],[75,"thrash"]],"wild":true,"evolves":[523]},
{"id":523,"name":"Zebstrika","base":523,"legend":false,"mega":false,"types":["electric"],"stats":{"hp":75,"atk":100,"def":63,"spa":80,"spd":63,"spe":116},"learn":[[1,"quick-attack"],[11,"shock-wave"],[15,"thunder-wave"],[20,"flame-charge"],[25,"pursuit"],[29,"spark"],[33,"stomp"],[47,"wild-charge"],[65,"supercell-slam"],[85,"thrash"]],"wild":true,"evolves":[]},
{"id":524,"name":"Roggenrola","base":524,"legend":false,"mega":false,"types":["rock"],"stats":{"hp":55,"atk":75,"def":85,"spa":25,"spd":25,"spe":15},"learn":[[1,"tackle"],[12,"mud-slap"],[16,"rock-tomb"],[24,"headbutt"],[29,"rock-slide"],[33,"rock-blast"],[52,"stone-edge"],[85,"explosion"]],"wild":true,"evolves":[525]},
{"id":525,"name":"Boldore","base":525,"legend":false,"mega":false,"types":["rock"],"stats":{"hp":70,"atk":105,"def":105,"spa":50,"spd":40,"spe":20},"learn":[[1,"tackle"],[10,"power-gem"],[14,"mud-slap"],[18,"rock-tomb"],[24,"headbutt"],[30,"rock-slide"],[36,"rock-blast"],[56,"stone-edge"],[85,"explosion"]],"wild":true,"evolves":[526]},
{"id":526,"name":"Gigalith","base":526,"legend":false,"mega":false,"types":["rock"],"stats":{"hp":85,"atk":135,"def":130,"spa":60,"spd":80,"spe":25},"learn":[[1,"tackle"],[10,"power-gem"],[15,"mud-slap"],[19,"rock-tomb"],[24,"headbutt"],[30,"rock-slide"],[36,"rock-blast"],[56,"stone-edge"],[85,"explosion"]],"wild":true,"evolves":[]},
{"id":527,"name":"Woobat","base":527,"legend":false,"mega":false,"types":["psychic","flying"],"stats":{"hp":65,"atk":45,"def":43,"spa":55,"spd":43,"spe":72},"learn":[[1,"gust"],[5,"confusion"],[15,"air-cutter"],[25,"assurance"],[30,"psycho-cut"],[34,"zen-headbutt"],[39,"psyshock"],[44,"air-slash"],[48,"psychic"],[60,"future-sight"]],"wild":true,"evolves":[528]},
{"id":528,"name":"Swoobat","base":528,"legend":false,"mega":false,"types":["psychic","flying"],"stats":{"hp":67,"atk":57,"def":55,"spa":77,"spd":55,"spe":114},"learn":[[1,"gust"],[5,"confusion"],[15,"air-cutter"],[25,"assurance"],[30,"psycho-cut"],[34,"zen-headbutt"],[38,"psyshock"],[43,"air-slash"],[48,"psychic"],[60,"future-sight"]],"wild":true,"evolves":[]},
{"id":529,"name":"Drilbur","base":529,"legend":false,"mega":false,"types":["ground"],"stats":{"hp":60,"atk":85,"def":40,"spa":30,"spd":45,"spe":68},"learn":[[1,"mud-slap"],[6,"rapid-spin"],[12,"fury-swipes"],[16,"sand-tomb"],[21,"bulldoze"],[26,"metal-claw"],[30,"crush-claw"],[34,"rock-slide"],[39,"stomping-tantrum"],[43,"dig"],[52,"earthquake"]],"wild":true,"evolves":[530]},
{"id":530,"name":"Excadrill","base":530,"legend":false,"mega":false,"types":["ground","steel"],"stats":{"hp":110,"atk":135,"def":60,"spa":50,"spd":65,"spe":88},"learn":[[1,"mud-slap"],[6,"rapid-spin"],[12,"fury-swipes"],[16,"sand-tomb"],[20,"bulldoze"],[25,"metal-claw"],[29,"crush-claw"],[33,"rock-slide"],[38,"smart-strike"],[43,"stomping-tantrum"],[47,"iron-head"],[51,"dig"],[56,"earthquake"]],"wild":true,"evolves":[]},
{"id":531,"name":"Audino","base":531,"legend":false,"mega":false,"types":["normal"],"stats":{"hp":103,"atk":60,"def":86,"spa":60,"spd":86,"spe":50},"learn":[[1,"pound"],[5,"disarming-voice"],[15,"hidden-power"],[19,"double-slap"],[23,"zen-headbutt"],[28,"secret-power"],[33,"mega-punch"],[37,"take-down"],[52,"double-edge"],[85,"last-resort"]],"wild":true,"evolves":[]},
{"id":532,"name":"Timburr","base":532,"legend":false,"mega":false,"types":["fighting"],"stats":{"hp":75,"atk":80,"def":55,"spa":25,"spd":35,"spe":35},"learn":[[1,"pound"],[5,"low-kick"],[10,"rock-throw"],[15,"low-sweep"],[20,"wake-up-slap"],[24,"rock-slide"],[29,"slam"],[34,"brick-break"],[50,"dynamic-punch"],[65,"stone-edge"],[85,"superpower"],[85,"focus-punch"]],"wild":true,"evolves":[533]},
{"id":533,"name":"Gurdurr","base":533,"legend":false,"mega":false,"types":["fighting"],"stats":{"hp":85,"atk":105,"def":85,"spa":40,"spd":50,"spe":40},"learn":[[1,"pound"],[5,"low-kick"],[9,"rock-throw"],[15,"low-sweep"],[20,"wake-up-slap"],[24,"rock-slide"],[28,"slam"],[33,"brick-break"],[50,"dynamic-punch"],[65,"stone-edge"],[85,"superpower"],[85,"focus-punch"]],"wild":true,"evolves":[534]},
{"id":534,"name":"Conkeldurr","base":534,"legend":false,"mega":false,"types":["fighting"],"stats":{"hp":105,"atk":140,"def":95,"spa":55,"spd":65,"spe":45},"learn":[[1,"pound"],[6,"low-kick"],[10,"rock-throw"],[15,"low-sweep"],[20,"wake-up-slap"],[25,"rock-slide"],[29,"slam"],[33,"brick-break"],[50,"dynamic-punch"],[65,"stone-edge"],[85,"superpower"],[85,"focus-punch"]],"wild":true,"evolves":[]},
{"id":535,"name":"Tympole","base":535,"legend":false,"mega":false,"types":["water"],"stats":{"hp":50,"atk":50,"def":40,"spa":50,"spd":40,"spe":64},"learn":[[1,"echoed-voice"],[6,"bubble"],[11,"acid"],[15,"supersonic"],[19,"mud-shot"],[24,"round"],[29,"bubble-beam"],[33,"flail"],[37,"uproar"],[42,"scald"],[46,"muddy-water"],[60,"hydro-pump"]],"wild":true,"evolves":[536]},
{"id":536,"name":"Palpitoad","base":536,"legend":false,"mega":false,"types":["water","ground"],"stats":{"hp":75,"atk":65,"def":55,"spa":65,"spd":55,"spe":69},"learn":[[1,"echoed-voice"],[5,"bubble"],[10,"acid"],[15,"supersonic"],[19,"mud-shot"],[23,"bulldoze"],[28,"round"],[32,"bubble-beam"],[36,"flail"],[41,"scald"],[46,"uproar"],[50,"earth-power"],[54,"muddy-water"],[65,"hydro-pump"]],"wild":true,"evolves":[537]},
{"id":537,"name":"Seismitoad","base":537,"legend":false,"mega":false,"types":["water","ground"],"stats":{"hp":105,"atk":95,"def":75,"spa":85,"spd":75,"spe":74},"learn":[[1,"echoed-voice"],[5,"bubble"],[9,"acid"],[14,"supersonic"],[18,"mud-shot"],[22,"bulldoze"],[27,"round"],[32,"bubble-beam"],[36,"flail"],[40,"scald"],[45,"stomping-tantrum"],[50,"dig"],[54,"dive"],[58,"uproar"],[63,"drain-punch"],[68,"earth-power"],[72,"liquidation"],[76,"earthquake"],[81,"hydro-pump"]],"wild":true,"evolves":[]},
{"id":538,"name":"Throh","base":538,"legend":false,"mega":false,"types":["fighting"],"stats":{"hp":120,"atk":100,"def":85,"spa":30,"spd":85,"spe":45},"learn":[[1,"bind"],[10,"circle-throw"],[15,"low-sweep"],[21,"body-slam"],[30,"brick-break"],[40,"seismic-toss"],[50,"reversal"],[70,"superpower"]],"wild":true,"evolves":[]},
{"id":539,"name":"Sawk","base":539,"legend":false,"mega":false,"types":["fighting"],"stats":{"hp":75,"atk":125,"def":75,"spa":30,"spd":75,"spe":85},"learn":[[1,"rock-smash"],[10,"double-kick"],[20,"low-sweep"],[30,"retaliate"],[35,"brick-break"],[50,"reversal"],[70,"close-combat"]],"wild":true,"evolves":[]},
{"id":540,"name":"Sewaddle","base":540,"legend":false,"mega":false,"types":["bug","grass"],"stats":{"hp":45,"atk":53,"def":70,"spa":40,"spd":60,"spe":42},"learn":[[1,"tackle"],[8,"bug-bite"],[15,"razor-leaf"],[30,"giga-drain"],[34,"skitter-smack"],[39,"seed-bomb"],[44,"lunge"],[48,"flail"],[63,"solar-beam"]],"wild":true,"evolves":[541]},
{"id":541,"name":"Swadloon","base":541,"legend":false,"mega":false,"types":["bug","grass"],"stats":{"hp":55,"atk":63,"def":90,"spa":50,"spd":80,"spe":42},"learn":[[1,"tackle"],[8,"bug-bite"],[15,"razor-leaf"],[30,"giga-drain"],[34,"skitter-smack"],[38,"seed-bomb"],[43,"lunge"],[48,"flail"],[63,"solar-beam"]],"wild":true,"evolves":[542]},
{"id":542,"name":"Leavanny","base":542,"legend":false,"mega":false,"types":["bug","grass"],"stats":{"hp":75,"atk":103,"def":80,"spa":70,"spd":80,"spe":92},"learn":[[1,"tackle"],[6,"slash"],[10,"bug-bite"],[15,"razor-leaf"],[30,"skitter-smack"],[34,"seed-bomb"],[38,"lunge"],[43,"leaf-blade"],[47,"flail"]],"wild":true,"evolves":[]},
{"id":543,"name":"Venipede","base":543,"legend":false,"mega":false,"types":["bug","poison"],"stats":{"hp":30,"atk":45,"def":59,"spa":30,"spd":39,"spe":57},"learn":[[1,"poison-sting"],[6,"rollout"],[12,"pursuit"],[16,"poison-tail"],[21,"infestation"],[25,"struggle-bug"],[29,"bug-bite"],[34,"take-down"],[39,"pin-missile"],[43,"poison-jab"],[47,"toxic"],[52,"double-edge"]],"wild":true,"evolves":[544]},
{"id":544,"name":"Whirlipede","base":544,"legend":false,"mega":false,"types":["bug","poison"],"stats":{"hp":40,"atk":55,"def":99,"spa":40,"spd":79,"spe":47},"learn":[[1,"poison-sting"],[6,"rollout"],[12,"pursuit"],[16,"poison-tail"],[21,"infestation"],[26,"struggle-bug"],[30,"bug-bite"],[34,"pin-missile"],[39,"poison-jab"],[44,"take-down"],[48,"toxic"],[52,"double-edge"]],"wild":true,"evolves":[545]},
{"id":545,"name":"Scolipede","base":545,"legend":false,"mega":false,"types":["bug","poison"],"stats":{"hp":60,"atk":100,"def":89,"spa":55,"spd":69,"spe":112},"learn":[[1,"poison-sting"],[6,"rollout"],[12,"pursuit"],[16,"poison-tail"],[20,"infestation"],[25,"struggle-bug"],[30,"bug-bite"],[34,"pin-missile"],[38,"x-scissor"],[43,"poison-jab"],[48,"take-down"],[52,"toxic"],[56,"double-edge"],[74,"megahorn"]],"wild":true,"evolves":[]},
{"id":546,"name":"Cottonee","base":546,"legend":false,"mega":false,"types":["grass","fairy"],"stats":{"hp":40,"atk":27,"def":60,"spa":37,"spd":50,"spe":66},"learn":[[1,"absorb"],[5,"fairy-wind"],[10,"stun-spore"],[15,"mega-drain"],[19,"razor-leaf"],[23,"grass-knot"],[28,"poison-powder"],[33,"giga-drain"],[37,"dazzling-gleam"],[41,"energy-ball"],[56,"solar-beam"]],"wild":true,"evolves":[547]},
{"id":547,"name":"Whimsicott","base":547,"legend":false,"mega":false,"types":["grass","fairy"],"stats":{"hp":60,"atk":67,"def":85,"spa":77,"spd":75,"spe":116},"learn":[[1,"absorb"],[5,"fairy-wind"],[9,"stun-spore"],[14,"gust"],[19,"mega-drain"],[23,"razor-leaf"],[27,"grass-knot"],[32,"poison-powder"],[37,"giga-drain"],[41,"dazzling-gleam"],[45,"energy-ball"],[50,"moonblast"],[65,"hurricane"],[85,"solar-beam"]],"wild":true,"evolves":[]},
{"id":548,"name":"Petilil","base":548,"legend":false,"mega":false,"types":["grass"],"stats":{"hp":45,"atk":35,"def":50,"spa":70,"spd":50,"spe":30},"learn":[[1,"absorb"],[6,"stun-spore"],[10,"mega-drain"],[15,"magical-leaf"],[20,"sleep-powder"],[25,"giga-drain"],[30,"energy-ball"],[50,"leaf-storm"]],"wild":true,"evolves":[549]},
{"id":549,"name":"Lilligant","base":549,"legend":false,"mega":false,"types":["grass"],"stats":{"hp":70,"atk":60,"def":75,"spa":110,"spd":75,"spe":90},"learn":[[1,"absorb"],[6,"magical-leaf"],[11,"stun-spore"],[18,"sleep-powder"],[22,"giga-drain"],[30,"energy-ball"],[50,"petal-dance"],[70,"leaf-storm"]],"wild":true,"evolves":[]},
{"id":550,"name":"Basculin","base":550,"legend":false,"mega":false,"types":["water"],"stats":{"hp":70,"atk":92,"def":65,"spa":80,"spd":55,"spe":98},"learn":[[1,"water-gun"],[5,"uproar"],[10,"flail"],[14,"aqua-jet"],[18,"chilling-water"],[23,"water-pulse"],[28,"flip-turn"],[32,"bite"],[36,"waterfall"],[41,"crunch"],[46,"take-down"],[56,"wave-crash"],[76,"thrash"],[85,"head-smash"]],"wild":true,"evolves":[]},
{"id":551,"name":"Sandile","base":551,"legend":false,"mega":false,"types":["ground","dark"],"stats":{"hp":50,"atk":72,"def":35,"spa":35,"spd":35,"spe":65},"learn":[[1,"power-trip"],[5,"rage"],[10,"sand-tomb"],[15,"bite"],[19,"bulldoze"],[23,"dig"],[28,"crunch"],[33,"foul-play"],[53,"earthquake"],[73,"thrash"]],"wild":true,"evolves":[552]},
{"id":552,"name":"Krokorok","base":552,"legend":false,"mega":false,"types":["ground","dark"],"stats":{"hp":60,"atk":82,"def":45,"spa":45,"spd":45,"spe":74},"learn":[[1,"power-trip"],[5,"rage"],[9,"sand-tomb"],[15,"bite"],[20,"bulldoze"],[24,"knock-off"],[28,"dig"],[33,"crunch"],[38,"foul-play"],[55,"earthquake"],[75,"thrash"]],"wild":true,"evolves":[553]},
{"id":553,"name":"Krookodile","base":553,"legend":false,"mega":false,"types":["ground","dark"],"stats":{"hp":95,"atk":117,"def":80,"spa":65,"spd":70,"spe":92},"learn":[[1,"power-trip"],[6,"rage"],[10,"sand-tomb"],[15,"bite"],[20,"bulldoze"],[25,"knock-off"],[29,"dig"],[33,"crunch"],[38,"foul-play"],[55,"earthquake"],[75,"thrash"],[85,"outrage"]],"wild":true,"evolves":[]},
{"id":554,"name":"Darumaka","base":554,"legend":false,"mega":false,"types":["fire"],"stats":{"hp":70,"atk":90,"def":45,"spa":15,"spd":45,"spe":50},"learn":[[1,"ember"],[6,"tackle"],[11,"rollout"],[15,"bite"],[19,"incinerate"],[24,"flame-charge"],[29,"facade"],[33,"fire-fang"],[37,"fire-punch"],[48,"flare-blitz"],[68,"thrash"],[85,"superpower"]],"wild":true,"evolves":[555]},
{"id":555,"name":"Darmanitan","base":555,"legend":false,"mega":false,"types":["fire"],"stats":{"hp":105,"atk":140,"def":55,"spa":30,"spd":55,"spe":95},"learn":[[1,"ember"],[5,"tackle"],[10,"rollout"],[15,"bite"],[19,"incinerate"],[23,"flame-charge"],[28,"facade"],[33,"fire-fang"],[37,"fire-punch"],[48,"hammer-arm"],[68,"flare-blitz"],[85,"thrash"],[89,"superpower"]],"wild":true,"evolves":[]},
{"id":556,"name":"Maractus","base":556,"legend":false,"mega":false,"types":["grass"],"stats":{"hp":75,"atk":86,"def":67,"spa":106,"spd":67,"spe":60},"learn":[[1,"absorb"],[5,"peck"],[9,"mega-drain"],[15,"grass-knot"],[20,"sucker-punch"],[24,"pin-missile"],[29,"needle-arm"],[34,"giga-drain"],[44,"energy-ball"],[64,"solar-beam"],[84,"leaf-storm"]],"wild":true,"evolves":[]},
{"id":557,"name":"Dwebble","base":557,"legend":false,"mega":false,"types":["bug","rock"],"stats":{"hp":50,"atk":65,"def":85,"spa":35,"spd":35,"spe":55},"learn":[[1,"fury-cutter"],[8,"smack-down"],[12,"bug-bite"],[17,"feint-attack"],[22,"rock-tomb"],[26,"flail"],[30,"slash"],[35,"rock-slide"],[40,"rock-blast"],[44,"x-scissor"],[56,"rock-wrecker"]],"wild":true,"evolves":[558]},
{"id":558,"name":"Crustle","base":558,"legend":false,"mega":false,"types":["bug","rock"],"stats":{"hp":70,"atk":105,"def":125,"spa":65,"spd":75,"spe":45},"learn":[[1,"fury-cutter"],[8,"smack-down"],[12,"bug-bite"],[16,"feint-attack"],[21,"rock-tomb"],[26,"flail"],[30,"slash"],[34,"rock-slide"],[39,"rock-blast"],[44,"x-scissor"],[58,"rock-wrecker"]],"wild":true,"evolves":[]},
{"id":559,"name":"Scraggy","base":559,"legend":false,"mega":false,"types":["dark","fighting"],"stats":{"hp":50,"atk":75,"def":70,"spa":35,"spd":70,"spe":48},"learn":[[1,"low-kick"],[6,"payback"],[11,"headbutt"],[15,"feint-attack"],[19,"knock-off"],[24,"low-sweep"],[29,"beat-up"],[33,"drain-punch"],[37,"lash-out"],[42,"throat-chop"],[47,"rock-climb"],[51,"foul-play"],[65,"high-jump-kick"],[85,"focus-punch"],[85,"head-smash"]],"wild":true,"evolves":[560]},
{"id":560,"name":"Scrafty","base":560,"legend":false,"mega":false,"types":["dark","fighting"],"stats":{"hp":65,"atk":90,"def":115,"spa":45,"spd":115,"spe":58},"learn":[[1,"low-kick"],[5,"payback"],[10,"headbutt"],[15,"feint-attack"],[19,"knock-off"],[23,"low-sweep"],[28,"beat-up"],[33,"drain-punch"],[37,"lash-out"],[41,"throat-chop"],[46,"rock-climb"],[51,"foul-play"],[65,"high-jump-kick"],[85,"focus-punch"],[85,"head-smash"]],"wild":true,"evolves":[]},
{"id":561,"name":"Sigilyph","base":561,"legend":false,"mega":false,"types":["psychic","flying"],"stats":{"hp":72,"atk":58,"def":80,"spa":103,"spd":80,"spe":97},"learn":[[1,"gust"],[5,"confusion"],[10,"hypnosis"],[15,"air-cutter"],[20,"psybeam"],[30,"psyshock"],[35,"air-slash"],[40,"psychic"],[60,"sky-attack"],[80,"future-sight"],[85,"synchronoise"]],"wild":true,"evolves":[]},
{"id":562,"name":"Yamask","base":562,"legend":false,"mega":false,"types":["ghost"],"stats":{"hp":38,"atk":30,"def":85,"spa":55,"spd":65,"spe":30},"learn":[[1,"astonish"],[8,"night-shade"],[16,"will-o-wisp"],[24,"hex"],[40,"shadow-ball"],[45,"dark-pulse"]],"wild":true,"evolves":[563]},
{"id":563,"name":"Cofagrigus","base":563,"legend":false,"mega":false,"types":["ghost"],"stats":{"hp":58,"atk":50,"def":145,"spa":95,"spd":105,"spe":30},"learn":[[1,"astonish"],[8,"night-shade"],[13,"shadow-claw"],[17,"will-o-wisp"],[24,"hex"],[44,"shadow-ball"],[50,"dark-pulse"]],"wild":true,"evolves":[]},
{"id":564,"name":"Tirtouga","base":564,"legend":false,"mega":false,"types":["water","rock"],"stats":{"hp":54,"atk":78,"def":103,"spa":53,"spd":45,"spe":22},"learn":[[1,"water-gun"],[6,"rollout"],[11,"aqua-jet"],[15,"smack-down"],[19,"bite"],[24,"rock-tomb"],[29,"brine"],[33,"rock-slide"],[37,"crunch"],[42,"rock-blast"],[47,"waterfall"],[51,"aqua-tail"],[56,"stone-edge"]],"wild":true,"evolves":[565]},
{"id":565,"name":"Carracosta","base":565,"legend":false,"mega":false,"types":["water","rock"],"stats":{"hp":74,"atk":108,"def":133,"spa":83,"spd":65,"spe":32},"learn":[[1,"water-gun"],[5,"rollout"],[10,"aqua-jet"],[15,"smack-down"],[19,"bite"],[23,"rock-tomb"],[28,"brine"],[33,"rock-slide"],[37,"crunch"],[41,"rock-blast"],[46,"waterfall"],[51,"aqua-tail"],[56,"stone-edge"]],"wild":true,"evolves":[]},
{"id":566,"name":"Archen","base":566,"legend":false,"mega":false,"types":["rock","flying"],"stats":{"hp":55,"atk":112,"def":45,"spa":74,"spd":45,"spe":70},"learn":[[1,"quick-attack"],[5,"rock-throw"],[9,"wing-attack"],[14,"dragon-breath"],[19,"rock-tomb"],[23,"u-turn"],[27,"rock-slide"],[32,"rock-blast"],[37,"crunch"],[41,"dragon-claw"],[45,"bounce"],[65,"stone-edge"],[85,"thrash"]],"wild":true,"evolves":[567]},
{"id":567,"name":"Archeops","base":567,"legend":false,"mega":false,"types":["rock","flying"],"stats":{"hp":75,"atk":140,"def":65,"spa":112,"spd":65,"spe":110},"learn":[[1,"quick-attack"],[6,"rock-throw"],[10,"wing-attack"],[14,"dragon-breath"],[19,"rock-tomb"],[24,"u-turn"],[28,"rock-slide"],[32,"rock-blast"],[37,"crunch"],[42,"dragon-claw"],[46,"bounce"],[51,"fly"],[65,"stone-edge"],[85,"thrash"]],"wild":true,"evolves":[]},
{"id":568,"name":"Trubbish","base":568,"legend":false,"mega":false,"types":["poison"],"stats":{"hp":50,"atk":50,"def":62,"spa":40,"spd":62,"spe":65},"learn":[[1,"pound"],[6,"poison-gas"],[11,"acid-spray"],[15,"clear-smog"],[19,"double-slap"],[24,"venoshock"],[29,"take-down"],[33,"sludge-bomb"],[38,"toxic"],[47,"gunk-shot"],[85,"belch"],[85,"explosion"]],"wild":true,"evolves":[569]},
{"id":569,"name":"Garbodor","base":569,"legend":false,"mega":false,"types":["poison"],"stats":{"hp":80,"atk":95,"def":82,"spa":60,"spd":82,"spe":75},"learn":[[1,"pound"],[5,"poison-gas"],[10,"acid-spray"],[15,"clear-smog"],[19,"double-slap"],[24,"venoshock"],[29,"body-slam"],[33,"take-down"],[37,"sludge-bomb"],[42,"cross-poison"],[47,"toxic"],[51,"gunk-shot"],[85,"belch"],[85,"explosion"]],"wild":true,"evolves":[]},
{"id":570,"name":"Zorua","base":570,"legend":false,"mega":false,"types":["dark"],"stats":{"hp":40,"atk":65,"def":40,"spa":80,"spd":40,"spe":65},"learn":[[1,"scratch"],[5,"pursuit"],[12,"fury-swipes"],[17,"payback"],[21,"snarl"],[30,"lash-out"],[35,"dark-pulse"],[40,"night-daze"]],"wild":true,"evolves":[571]},
{"id":571,"name":"Zoroark","base":571,"legend":false,"mega":false,"types":["dark"],"stats":{"hp":60,"atk":105,"def":60,"spa":120,"spd":60,"spe":105},"learn":[[1,"scratch"],[5,"pursuit"],[12,"fury-swipes"],[17,"payback"],[22,"snarl"],[26,"knock-off"],[30,"night-slash"],[35,"lash-out"],[40,"dark-pulse"],[46,"night-daze"]],"wild":true,"evolves":[]},
{"id":572,"name":"Minccino","base":572,"legend":false,"mega":false,"types":["normal"],"stats":{"hp":55,"atk":50,"def":40,"spa":40,"spd":40,"spe":75},"learn":[[1,"pound"],[12,"sing"],[16,"double-slap"],[20,"super-fang"],[25,"swift"],[30,"facade"],[34,"wake-up-slap"],[38,"tail-slap"],[43,"slam"],[48,"take-down"],[85,"last-resort"]],"wild":true,"evolves":[573]},
{"id":573,"name":"Cinccino","base":573,"legend":false,"mega":false,"types":["normal"],"stats":{"hp":75,"atk":95,"def":60,"spa":65,"spd":60,"spe":115},"learn":[[1,"pound"],[12,"sing"],[17,"double-slap"],[21,"super-fang"],[30,"facade"],[35,"wake-up-slap"],[40,"tail-slap"],[44,"slam"],[48,"take-down"],[65,"double-edge"],[85,"last-resort"]],"wild":true,"evolves":[]},
{"id":574,"name":"Gothita","base":574,"legend":false,"mega":false,"types":["psychic"],"stats":{"hp":45,"atk":30,"def":50,"spa":55,"spd":65,"spe":45},"learn":[[1,"pound"],[5,"confusion"],[12,"psybeam"],[17,"double-slap"],[21,"psyshock"],[25,"feint-attack"],[30,"hypnosis"],[36,"psychic"],[56,"future-sight"]],"wild":true,"evolves":[575]},
{"id":575,"name":"Gothorita","base":575,"legend":false,"mega":false,"types":["psychic"],"stats":{"hp":60,"atk":45,"def":70,"spa":75,"spd":85,"spe":55},"learn":[[1,"pound"],[5,"confusion"],[12,"psybeam"],[17,"double-slap"],[22,"psyshock"],[26,"feint-attack"],[31,"hypnosis"],[36,"psychic"],[56,"future-sight"]],"wild":true,"evolves":[576]},
{"id":576,"name":"Gothitelle","base":576,"legend":false,"mega":false,"types":["psychic"],"stats":{"hp":70,"atk":55,"def":95,"spa":95,"spd":110,"spe":65},"learn":[[1,"pound"],[6,"confusion"],[12,"psybeam"],[17,"double-slap"],[22,"psyshock"],[26,"feint-attack"],[30,"hypnosis"],[40,"psychic"],[60,"future-sight"]],"wild":true,"evolves":[]},
{"id":577,"name":"Solosis","base":577,"legend":false,"mega":false,"types":["psychic"],"stats":{"hp":45,"atk":30,"def":40,"spa":105,"spd":50,"spe":20},"learn":[[1,"confusion"],[7,"rollout"],[12,"psybeam"],[16,"hidden-power"],[21,"psyshock"],[36,"psychic"],[56,"future-sight"]],"wild":true,"evolves":[578]},
{"id":578,"name":"Duosion","base":578,"legend":false,"mega":false,"types":["psychic"],"stats":{"hp":65,"atk":40,"def":50,"spa":125,"spd":60,"spe":30},"learn":[[1,"confusion"],[7,"rollout"],[12,"psybeam"],[16,"hidden-power"],[20,"psyshock"],[40,"psychic"],[60,"future-sight"]],"wild":true,"evolves":[579]},
{"id":579,"name":"Reuniclus","base":579,"legend":false,"mega":false,"types":["psychic"],"stats":{"hp":110,"atk":65,"def":75,"spa":125,"spd":85,"spe":30},"learn":[[1,"confusion"],[7,"rollout"],[12,"psybeam"],[17,"hidden-power"],[21,"psyshock"],[40,"psychic"],[45,"dizzy-punch"],[60,"future-sight"],[68,"hammer-arm"]],"wild":true,"evolves":[]},
{"id":580,"name":"Ducklett","base":580,"legend":false,"mega":false,"types":["water","flying"],"stats":{"hp":62,"atk":44,"def":50,"spa":44,"spd":50,"spe":55},"learn":[[1,"water-gun"],[9,"wing-attack"],[13,"water-pulse"],[19,"bubble-beam"],[27,"air-slash"],[31,"dive"],[45,"liquidation"],[50,"surf"],[65,"hurricane"],[85,"brave-bird"]],"wild":true,"evolves":[581]},
{"id":581,"name":"Swanna","base":581,"legend":false,"mega":false,"types":["water","flying"],"stats":{"hp":75,"atk":87,"def":63,"spa":87,"spd":63,"spe":98},"learn":[[1,"water-gun"],[9,"wing-attack"],[13,"water-pulse"],[19,"bubble-beam"],[27,"air-slash"],[32,"dive"],[45,"liquidation"],[49,"surf"],[65,"hurricane"],[69,"hydro-pump"],[85,"brave-bird"]],"wild":true,"evolves":[]},
{"id":582,"name":"Vanillite","base":582,"legend":false,"mega":false,"types":["ice"],"stats":{"hp":36,"atk":50,"def":50,"spa":65,"spd":60,"spe":44},"learn":[[1,"astonish"],[12,"icy-wind"],[17,"frost-breath"],[26,"mirror-shot"],[30,"uproar"],[40,"ice-beam"],[60,"blizzard"]],"wild":true,"evolves":[583]},
{"id":583,"name":"Vanillish","base":583,"legend":false,"mega":false,"types":["ice"],"stats":{"hp":51,"atk":65,"def":65,"spa":80,"spd":75,"spe":59},"learn":[[1,"astonish"],[12,"icy-wind"],[17,"frost-breath"],[24,"icicle-spear"],[28,"mirror-shot"],[33,"uproar"],[44,"ice-beam"],[64,"blizzard"]],"wild":true,"evolves":[584]},
{"id":584,"name":"Vanilluxe","base":584,"legend":false,"mega":false,"types":["ice"],"stats":{"hp":71,"atk":95,"def":85,"spa":110,"spd":95,"spe":79},"learn":[[1,"astonish"],[12,"icy-wind"],[17,"frost-breath"],[24,"icicle-spear"],[28,"mirror-shot"],[32,"uproar"],[44,"ice-beam"],[64,"blizzard"]],"wild":true,"evolves":[]},
{"id":585,"name":"Deerling","base":585,"legend":false,"mega":false,"types":["normal","grass"],"stats":{"hp":60,"atk":60,"def":50,"spa":40,"spd":50,"spe":75},"learn":[[1,"tackle"],[10,"double-kick"],[15,"trailblaze"],[20,"grassy-glide"],[25,"feint-attack"],[29,"bullet-seed"],[33,"take-down"],[38,"zen-headbutt"],[43,"seed-bomb"],[50,"jump-kick"],[70,"double-edge"],[85,"leaf-storm"]],"wild":true,"evolves":[586]},
{"id":586,"name":"Sawsbuck","base":586,"legend":false,"mega":false,"types":["normal","grass"],"stats":{"hp":80,"atk":100,"def":70,"spa":60,"spd":70,"spe":95},"learn":[[1,"tackle"],[10,"double-kick"],[15,"cut"],[19,"trailblaze"],[24,"grassy-glide"],[29,"feint-attack"],[33,"horn-leech"],[37,"bullet-seed"],[42,"take-down"],[47,"zen-headbutt"],[51,"seed-bomb"],[55,"petal-blizzard"],[65,"jump-kick"],[85,"double-edge"]],"wild":true,"evolves":[]},
{"id":587,"name":"Emolga","base":587,"legend":false,"mega":false,"types":["electric","flying"],"stats":{"hp":55,"atk":75,"def":60,"spa":75,"spd":60,"spe":103},"learn":[[1,"nuzzle"],[10,"quick-attack"],[15,"thunder-shock"],[19,"charge-beam"],[23,"electroweb"],[28,"aerial-ace"],[33,"electro-ball"],[37,"pursuit"],[41,"shock-wave"],[46,"spark"],[50,"air-slash"],[54,"volt-switch"],[59,"thunderbolt"],[65,"thunder"]],"wild":true,"evolves":[]},
{"id":588,"name":"Karrablast","base":588,"legend":false,"mega":false,"types":["bug"],"stats":{"hp":50,"atk":75,"def":45,"spa":40,"spd":45,"spe":60},"learn":[[1,"peck"],[5,"fury-cutter"],[12,"false-swipe"],[17,"acid-spray"],[21,"fury-attack"],[25,"headbutt"],[30,"flail"],[34,"x-scissor"],[40,"take-down"],[60,"double-edge"],[80,"megahorn"]],"wild":true,"evolves":[589]},
{"id":589,"name":"Escavalier","base":589,"legend":false,"mega":false,"types":["bug","steel"],"stats":{"hp":70,"atk":135,"def":105,"spa":60,"spd":105,"spe":20},"learn":[[1,"peck"],[5,"fury-cutter"],[12,"false-swipe"],[17,"twineedle"],[21,"acid-spray"],[25,"fury-attack"],[30,"headbutt"],[35,"reversal"],[39,"flail"],[43,"smart-strike"],[48,"x-scissor"],[53,"iron-head"],[57,"take-down"],[61,"giga-impact"],[68,"double-edge"],[85,"megahorn"]],"wild":true,"evolves":[]},
{"id":590,"name":"Foongus","base":590,"legend":false,"mega":false,"types":["grass","poison"],"stats":{"hp":69,"atk":55,"def":45,"spa":55,"spd":55,"spe":15},"learn":[[1,"absorb"],[5,"astonish"],[9,"stun-spore"],[14,"mega-drain"],[19,"magical-leaf"],[23,"venoshock"],[27,"feint-attack"],[32,"giga-drain"],[37,"bullet-seed"],[41,"seed-bomb"],[45,"toxic"],[50,"sludge-bomb"],[55,"spore"],[65,"solar-beam"],[85,"leaf-storm"]],"wild":true,"evolves":[591]},
{"id":591,"name":"Amoonguss","base":591,"legend":false,"mega":false,"types":["grass","poison"],"stats":{"hp":114,"atk":85,"def":70,"spa":85,"spd":80,"spe":30},"learn":[[1,"absorb"],[6,"astonish"],[10,"stun-spore"],[14,"mega-drain"],[19,"magical-leaf"],[24,"venoshock"],[28,"feint-attack"],[32,"giga-drain"],[37,"bullet-seed"],[42,"seed-bomb"],[46,"toxic"],[50,"sludge-bomb"],[55,"spore"],[65,"solar-beam"],[85,"leaf-storm"]],"wild":true,"evolves":[]},
{"id":592,"name":"Frillish","base":592,"legend":false,"mega":false,"types":["water","ghost"],"stats":{"hp":55,"atk":40,"def":50,"spa":65,"spd":85,"spe":40},"learn":[[1,"absorb"],[6,"water-gun"],[11,"poison-sting"],[15,"night-shade"],[19,"water-pulse"],[24,"bubble-beam"],[29,"hex"],[33,"scald"],[37,"shadow-ball"],[52,"hydro-pump"],[72,"water-spout"]],"wild":true,"evolves":[593]},
{"id":593,"name":"Jellicent","base":593,"legend":false,"mega":false,"types":["water","ghost"],"stats":{"hp":100,"atk":60,"def":70,"spa":85,"spd":105,"spe":60},"learn":[[1,"absorb"],[5,"water-gun"],[10,"poison-sting"],[15,"night-shade"],[19,"water-pulse"],[23,"bubble-beam"],[28,"hex"],[33,"scald"],[37,"shadow-ball"],[52,"hydro-pump"],[72,"water-spout"]],"wild":true,"evolves":[]},
{"id":594,"name":"Alomomola","base":594,"legend":false,"mega":false,"types":["water"],"stats":{"hp":165,"atk":75,"def":80,"spa":40,"spd":45,"spe":65},"learn":[[1,"pound"],[9,"aqua-jet"],[13,"double-slap"],[18,"flip-turn"],[29,"wake-up-slap"],[33,"waterfall"],[45,"liquidation"]],"wild":true,"evolves":[]},
{"id":595,"name":"Joltik","base":595,"legend":false,"mega":false,"types":["bug","electric"],"stats":{"hp":50,"atk":47,"def":50,"spa":57,"spd":50,"spe":65},"learn":[[1,"absorb"],[6,"fury-cutter"],[10,"leech-life"],[14,"electroweb"],[19,"thunder-wave"],[23,"electro-ball"],[28,"sucker-punch"],[33,"volt-switch"],[38,"slash"],[42,"signal-beam"],[46,"discharge"],[51,"thunderbolt"],[56,"bug-buzz"],[65,"thunder"]],"wild":true,"evolves":[596]},
{"id":596,"name":"Galvantula","base":596,"legend":false,"mega":false,"types":["bug","electric"],"stats":{"hp":70,"atk":77,"def":60,"spa":97,"spd":60,"spe":108},"learn":[[1,"absorb"],[6,"fury-cutter"],[10,"leech-life"],[14,"electroweb"],[19,"thunder-wave"],[24,"electro-ball"],[28,"sucker-punch"],[32,"volt-switch"],[37,"slash"],[42,"signal-beam"],[46,"discharge"],[50,"thunderbolt"],[56,"bug-buzz"],[65,"thunder"]],"wild":true,"evolves":[]},
{"id":597,"name":"Ferroseed","base":597,"legend":false,"mega":false,"types":["grass","steel"],"stats":{"hp":44,"atk":50,"def":91,"spa":24,"spd":86,"spe":10},"learn":[[1,"tackle"],[6,"metal-claw"],[11,"rollout"],[15,"pin-missile"],[25,"iron-head"],[30,"giga-drain"],[35,"bullet-seed"],[39,"seed-bomb"],[45,"gyro-ball"],[50,"payback"],[85,"self-destruct"],[85,"explosion"]],"wild":true,"evolves":[598]},
{"id":598,"name":"Ferrothorn","base":598,"legend":false,"mega":false,"types":["grass","steel"],"stats":{"hp":74,"atk":94,"def":131,"spa":54,"spd":116,"spe":20},"learn":[[1,"tackle"],[5,"metal-claw"],[10,"rollout"],[15,"pin-missile"],[25,"iron-head"],[30,"giga-drain"],[35,"bullet-seed"],[40,"seed-bomb"],[47,"payback"],[51,"gyro-ball"],[69,"power-whip"],[85,"self-destruct"],[85,"explosion"]],"wild":true,"evolves":[]},
{"id":599,"name":"Klink","base":599,"legend":false,"mega":false,"types":["steel"],"stats":{"hp":40,"atk":55,"def":70,"spa":45,"spd":60,"spe":30},"learn":[[1,"thunder-shock"],[5,"vice-grip"],[12,"charge-beam"],[24,"discharge"],[30,"flash-cannon"],[48,"hyper-beam"],[65,"gear-grind"],[85,"zap-cannon"]],"wild":true,"evolves":[600]},
{"id":600,"name":"Klang","base":600,"legend":false,"mega":false,"types":["steel"],"stats":{"hp":60,"atk":80,"def":95,"spa":70,"spd":85,"spe":50},"learn":[[1,"thunder-shock"],[6,"vice-grip"],[12,"charge-beam"],[24,"discharge"],[30,"flash-cannon"],[50,"hyper-beam"],[65,"gear-grind"],[85,"zap-cannon"]],"wild":true,"evolves":[601]},
{"id":601,"name":"Klinklang","base":601,"legend":false,"mega":false,"types":["steel"],"stats":{"hp":60,"atk":100,"def":115,"spa":70,"spd":85,"spe":90},"learn":[[1,"thunder-shock"],[6,"vice-grip"],[12,"charge-beam"],[24,"discharge"],[30,"flash-cannon"],[50,"hyper-beam"],[65,"gear-grind"],[85,"zap-cannon"]],"wild":true,"evolves":[]},
{"id":602,"name":"Tynamo","base":602,"legend":false,"mega":false,"types":["electric"],"stats":{"hp":35,"atk":55,"def":40,"spa":45,"spd":40,"spe":60},"learn":[[1,"tackle"],[5,"charge-beam"],[10,"spark"],[14,"thunder-wave"]],"wild":true,"evolves":[603]},
{"id":603,"name":"Eelektrik","base":603,"legend":false,"mega":false,"types":["electric"],"stats":{"hp":65,"atk":85,"def":70,"spa":75,"spd":70,"spe":40},"learn":[[1,"tackle"],[5,"charge-beam"],[10,"spark"],[15,"thunder-wave"],[19,"acid"],[29,"discharge"],[39,"crunch"],[44,"thunderbolt"],[59,"wild-charge"],[65,"thunder"],[85,"zap-cannon"],[90,"thrash"]],"wild":true,"evolves":[604]},
{"id":604,"name":"Eelektross","base":604,"legend":false,"mega":false,"types":["electric"],"stats":{"hp":85,"atk":115,"def":80,"spa":105,"spd":80,"spe":50},"learn":[[1,"tackle"],[5,"charge-beam"],[9,"spark"],[14,"thunder-wave"],[19,"wild-charge"],[23,"acid"],[39,"crunch"],[59,"thunder"],[79,"zap-cannon"],[85,"thrash"]],"wild":true,"evolves":[]},
{"id":605,"name":"Elgyem","base":605,"legend":false,"mega":false,"types":["psychic"],"stats":{"hp":55,"atk":55,"def":55,"spa":85,"spd":55,"spe":30},"learn":[[1,"confusion"],[18,"psybeam"],[22,"hidden-power"],[30,"headbutt"],[35,"psyshock"],[50,"psychic"],[85,"synchronoise"]],"wild":true,"evolves":[606]},
{"id":606,"name":"Beheeyem","base":606,"legend":false,"mega":false,"types":["psychic"],"stats":{"hp":75,"atk":75,"def":75,"spa":125,"spd":95,"spe":40},"learn":[[1,"confusion"],[18,"psybeam"],[23,"hidden-power"],[30,"headbutt"],[34,"psyshock"],[50,"psychic"],[70,"future-sight"],[85,"synchronoise"]],"wild":true,"evolves":[]},
{"id":607,"name":"Litwick","base":607,"legend":false,"mega":false,"types":["ghost","fire"],"stats":{"hp":50,"atk":30,"def":55,"spa":65,"spd":55,"spe":20},"learn":[[1,"astonish"],[5,"smog"],[10,"ember"],[15,"confuse-ray"],[19,"incinerate"],[23,"hex"],[28,"flame-burst"],[32,"will-o-wisp"],[36,"night-shade"],[41,"mystical-fire"],[46,"shadow-ball"],[56,"inferno"],[76,"overheat"]],"wild":true,"evolves":[608]},
{"id":608,"name":"Lampent","base":608,"legend":false,"mega":false,"types":["ghost","fire"],"stats":{"hp":60,"atk":40,"def":60,"spa":95,"spd":60,"spe":55},"learn":[[1,"astonish"],[5,"smog"],[9,"ember"],[14,"confuse-ray"],[18,"incinerate"],[22,"hex"],[27,"flame-burst"],[32,"will-o-wisp"],[36,"night-shade"],[40,"mystical-fire"],[45,"shadow-ball"],[56,"inferno"],[76,"overheat"]],"wild":true,"evolves":[609]},
{"id":609,"name":"Chandelure","base":609,"legend":false,"mega":false,"types":["ghost","fire"],"stats":{"hp":60,"atk":55,"def":90,"spa":145,"spd":90,"spe":80},"learn":[[1,"astonish"],[5,"smog"],[9,"ember"],[14,"confuse-ray"],[19,"night-shade"],[23,"incinerate"],[27,"hex"],[32,"flame-burst"],[37,"will-o-wisp"],[41,"mystical-fire"],[45,"shadow-ball"],[50,"inferno"],[70,"overheat"]],"wild":true,"evolves":[]},
{"id":610,"name":"Axew","base":610,"legend":false,"mega":false,"types":["dragon"],"stats":{"hp":46,"atk":87,"def":60,"spa":30,"spd":40,"spe":57},"learn":[[1,"scratch"],[6,"bite"],[10,"dragon-rage"],[15,"dragon-tail"],[20,"slash"],[25,"dragon-claw"],[29,"crunch"],[44,"giga-impact"],[64,"outrage"]],"wild":true,"evolves":[611]},
{"id":611,"name":"Fraxure","base":611,"legend":false,"mega":false,"types":["dragon"],"stats":{"hp":66,"atk":117,"def":70,"spa":40,"spd":50,"spe":67},"learn":[[1,"scratch"],[6,"bite"],[11,"dragon-rage"],[15,"dragon-tail"],[19,"slash"],[24,"dragon-claw"],[29,"crunch"],[44,"giga-impact"],[64,"outrage"]],"wild":true,"evolves":[612]},
{"id":612,"name":"Haxorus","base":612,"legend":false,"mega":false,"types":["dragon"],"stats":{"hp":76,"atk":147,"def":90,"spa":60,"spd":70,"spe":97},"learn":[[1,"scratch"],[5,"bite"],[10,"dragon-rage"],[15,"dragon-tail"],[19,"slash"],[23,"dragon-claw"],[28,"crunch"],[44,"giga-impact"],[64,"outrage"]],"wild":true,"evolves":[]},
{"id":613,"name":"Cubchoo","base":613,"legend":false,"mega":false,"types":["ice"],"stats":{"hp":55,"atk":70,"def":40,"spa":60,"spd":40,"spe":40},"learn":[[1,"powder-snow"],[6,"fury-swipes"],[10,"icy-wind"],[15,"brine"],[20,"avalanche"],[24,"ice-fang"],[28,"slash"],[33,"flail"],[38,"ice-punch"],[42,"icicle-spear"],[50,"blizzard"],[70,"thrash"]],"wild":true,"evolves":[614]},
{"id":614,"name":"Beartic","base":614,"legend":false,"mega":false,"types":["ice"],"stats":{"hp":95,"atk":130,"def":80,"spa":70,"spd":80,"spe":50},"learn":[[1,"powder-snow"],[6,"fury-swipes"],[10,"icy-wind"],[15,"brine"],[20,"avalanche"],[25,"ice-fang"],[29,"slash"],[34,"flail"],[39,"ice-punch"],[43,"icicle-spear"],[47,"icicle-crash"],[55,"thrash"],[75,"superpower"]],"wild":true,"evolves":[]},
{"id":615,"name":"Cryogonal","base":615,"legend":false,"mega":false,"types":["ice"],"stats":{"hp":80,"atk":50,"def":50,"spa":95,"spd":135,"spe":105},"learn":[[1,"bind"],[6,"ice-shard"],[11,"confuse-ray"],[15,"rapid-spin"],[20,"icy-wind"],[25,"frost-breath"],[29,"ancient-power"],[33,"aurora-beam"],[38,"slash"],[43,"night-slash"],[47,"freeze-dry"],[51,"ice-beam"],[65,"blizzard"],[85,"solar-beam"]],"wild":true,"evolves":[]},
{"id":616,"name":"Shelmet","base":616,"legend":false,"mega":false,"types":["bug"],"stats":{"hp":50,"atk":40,"def":85,"spa":40,"spd":65,"spe":25},"learn":[[1,"absorb"],[6,"leech-life"],[11,"acid"],[15,"mega-drain"],[28,"giga-drain"],[36,"body-slam"],[44,"bug-buzz"]],"wild":true,"evolves":[617]},
{"id":617,"name":"Accelgor","base":617,"legend":false,"mega":false,"types":["bug"],"stats":{"hp":80,"atk":70,"def":40,"spa":100,"spd":60,"spe":145},"learn":[[1,"absorb"],[5,"leech-life"],[10,"acid"],[15,"mega-drain"],[19,"quick-attack"],[23,"swift"],[28,"giga-drain"],[44,"bug-buzz"],[52,"toxic"]],"wild":true,"evolves":[]},
{"id":618,"name":"Stunfisk","base":618,"legend":false,"mega":false,"types":["ground","electric"],"stats":{"hp":109,"atk":66,"def":84,"spa":81,"spd":99,"spe":32},"learn":[[1,"mud-slap"],[5,"tackle"],[9,"water-gun"],[14,"thunder-shock"],[19,"mud-shot"],[23,"revenge"],[27,"electroweb"],[32,"mud-bomb"],[37,"sucker-punch"],[41,"dig"],[45,"bounce"],[50,"muddy-water"],[55,"discharge"],[59,"thunderbolt"],[64,"earth-power"],[69,"flail"],[73,"thunder"]],"wild":true,"evolves":[]},
{"id":619,"name":"Mienfoo","base":619,"legend":false,"mega":false,"types":["fighting"],"stats":{"hp":45,"atk":85,"def":50,"spa":55,"spd":50,"spe":65},"learn":[[1,"pound"],[5,"fake-out"],[10,"reversal"],[15,"fury-swipes"],[19,"low-kick"],[24,"low-sweep"],[30,"u-turn"],[34,"brick-break"],[50,"bounce"],[65,"jump-kick"],[85,"high-jump-kick"]],"wild":true,"evolves":[620]},
{"id":620,"name":"Mienshao","base":620,"legend":false,"mega":false,"types":["fighting"],"stats":{"hp":65,"atk":125,"def":60,"spa":95,"spd":60,"spe":105},"learn":[[1,"pound"],[5,"fake-out"],[10,"reversal"],[15,"fury-swipes"],[19,"low-kick"],[23,"low-sweep"],[30,"u-turn"],[35,"brick-break"],[50,"bounce"],[65,"jump-kick"],[85,"high-jump-kick"]],"wild":true,"evolves":[]},
{"id":621,"name":"Druddigon","base":621,"legend":false,"mega":false,"types":["dragon"],"stats":{"hp":77,"atk":120,"def":90,"spa":60,"spd":90,"spe":48},"learn":[[1,"scratch"],[5,"bite"],[10,"dragon-tail"],[15,"metal-claw"],[25,"slash"],[30,"dragon-claw"],[35,"revenge"],[40,"crunch"],[45,"iron-head"],[50,"rock-climb"],[69,"outrage"],[85,"superpower"]],"wild":true,"evolves":[]},
{"id":622,"name":"Golett","base":622,"legend":false,"mega":false,"types":["ground","ghost"],"stats":{"hp":59,"atk":74,"def":50,"spa":35,"spd":50,"spe":35},"learn":[[1,"mud-slap"],[5,"astonish"],[10,"pound"],[15,"rollout"],[19,"shadow-punch"],[23,"bulldoze"],[28,"night-shade"],[33,"stomping-tantrum"],[37,"dig"],[41,"mega-punch"],[46,"heavy-slam"],[51,"phantom-force"],[64,"hammer-arm"],[68,"earthquake"],[73,"poltergeist"],[85,"focus-punch"]],"wild":true,"evolves":[623]},
{"id":623,"name":"Golurk","base":623,"legend":false,"mega":false,"types":["ground","ghost"],"stats":{"hp":89,"atk":124,"def":80,"spa":55,"spd":80,"spe":55},"learn":[[1,"mud-slap"],[5,"astonish"],[9,"pound"],[14,"rollout"],[19,"shadow-punch"],[23,"bulldoze"],[27,"night-shade"],[32,"stomping-tantrum"],[37,"dig"],[41,"mega-punch"],[45,"heavy-slam"],[50,"high-horsepower"],[55,"phantom-force"],[65,"hammer-arm"],[69,"earthquake"],[74,"poltergeist"],[85,"focus-punch"]],"wild":true,"evolves":[]},
{"id":624,"name":"Pawniard","base":624,"legend":false,"mega":false,"types":["dark","steel"],"stats":{"hp":45,"atk":85,"def":70,"spa":40,"spd":40,"spe":60},"learn":[[1,"scratch"],[6,"fury-cutter"],[10,"metal-claw"],[15,"beat-up"],[20,"fling"],[25,"payback"],[29,"thief"],[33,"lash-out"],[38,"slash"],[45,"foul-play"],[55,"iron-head"]],"wild":true,"evolves":[625]},
{"id":625,"name":"Bisharp","base":625,"legend":false,"mega":false,"types":["dark","steel"],"stats":{"hp":65,"atk":125,"def":100,"spa":60,"spd":70,"spe":70},"learn":[[1,"scratch"],[6,"fury-cutter"],[11,"metal-claw"],[15,"beat-up"],[19,"fling"],[24,"payback"],[29,"thief"],[33,"lash-out"],[37,"throat-chop"],[42,"slash"],[47,"foul-play"],[57,"iron-head"]],"wild":true,"evolves":[]},
{"id":626,"name":"Bouffalant","base":626,"legend":false,"mega":false,"types":["normal"],"stats":{"hp":95,"atk":110,"def":95,"spa":40,"spd":95,"spe":55},"learn":[[1,"tackle"],[5,"pursuit"],[10,"fury-attack"],[15,"cut"],[19,"revenge"],[25,"horn-attack"],[30,"reversal"],[35,"facade"],[39,"strength"],[44,"throat-chop"],[55,"giga-impact"],[75,"head-charge"],[85,"megahorn"]],"wild":true,"evolves":[]},
{"id":627,"name":"Rufflet","base":627,"legend":false,"mega":false,"types":["normal","flying"],"stats":{"hp":70,"atk":83,"def":50,"spa":37,"spd":50,"spe":60},"learn":[[1,"peck"],[5,"fury-attack"],[12,"wing-attack"],[17,"cut"],[30,"facade"],[34,"strength"],[39,"dual-wingbeat"],[45,"body-slam"],[49,"fly"],[53,"take-down"],[65,"thrash"],[85,"brave-bird"]],"wild":true,"evolves":[628]},
{"id":628,"name":"Braviary","base":628,"legend":false,"mega":false,"types":["normal","flying"],"stats":{"hp":100,"atk":123,"def":75,"spa":57,"spd":75,"spe":80},"learn":[[1,"peck"],[6,"fury-attack"],[12,"wing-attack"],[17,"cut"],[30,"facade"],[34,"strength"],[38,"dual-wingbeat"],[45,"body-slam"],[50,"fly"],[54,"take-down"],[65,"superpower"],[85,"thrash"],[90,"brave-bird"]],"wild":true,"evolves":[]},
{"id":629,"name":"Vullaby","base":629,"legend":false,"mega":false,"types":["dark","flying"],"stats":{"hp":70,"atk":55,"def":75,"spa":45,"spd":65,"spe":60},"learn":[[1,"gust"],[6,"fury-attack"],[12,"pluck"],[16,"payback"],[21,"thief"],[26,"knock-off"],[30,"lash-out"],[34,"throat-chop"],[39,"dual-wingbeat"],[45,"fly"],[49,"foul-play"],[65,"brave-bird"]],"wild":true,"evolves":[630]},
{"id":630,"name":"Mandibuzz","base":630,"legend":false,"mega":false,"types":["dark","flying"],"stats":{"hp":110,"atk":65,"def":105,"spa":55,"spd":95,"spe":80},"learn":[[1,"gust"],[6,"fury-attack"],[12,"pluck"],[16,"payback"],[20,"thief"],[25,"knock-off"],[30,"lash-out"],[34,"throat-chop"],[38,"dual-wingbeat"],[45,"fly"],[50,"foul-play"],[54,"bone-rush"],[65,"hurricane"],[85,"brave-bird"]],"wild":true,"evolves":[]},
{"id":631,"name":"Heatmor","base":631,"legend":false,"mega":false,"types":["fire"],"stats":{"hp":85,"atk":97,"def":66,"spa":105,"spd":66,"spe":65},"learn":[[1,"lick"],[5,"tackle"],[10,"fury-swipes"],[15,"incinerate"],[19,"bug-bite"],[25,"slash"],[30,"fire-punch"],[35,"flame-burst"],[39,"fire-lash"],[45,"heat-wave"],[65,"inferno"],[85,"flare-blitz"],[89,"overheat"]],"wild":true,"evolves":[]},
{"id":632,"name":"Durant","base":632,"legend":false,"mega":false,"types":["bug","steel"],"stats":{"hp":58,"atk":109,"def":112,"spa":48,"spd":48,"spe":109},"learn":[[1,"fury-cutter"],[5,"vice-grip"],[9,"metal-claw"],[14,"beat-up"],[19,"bug-bite"],[23,"bite"],[28,"dig"],[33,"x-scissor"],[38,"crunch"],[44,"iron-head"]],"wild":true,"evolves":[]},
{"id":633,"name":"Deino","base":633,"legend":false,"mega":false,"types":["dark","dragon"],"stats":{"hp":52,"atk":65,"def":50,"spa":45,"spd":50,"spe":38},"learn":[[1,"tackle"],[6,"dragon-rage"],[10,"dragon-breath"],[14,"bite"],[19,"dragon-tail"],[24,"headbutt"],[28,"slam"],[33,"crunch"],[44,"body-slam"],[64,"dragon-rush"],[84,"outrage"]],"wild":true,"evolves":[634]},
{"id":634,"name":"Zweilous","base":634,"legend":false,"mega":false,"types":["dark","dragon"],"stats":{"hp":72,"atk":85,"def":70,"spa":65,"spd":70,"spe":58},"learn":[[1,"tackle"],[6,"dragon-rage"],[11,"dragon-breath"],[15,"bite"],[20,"dragon-tail"],[25,"headbutt"],[29,"slam"],[33,"lash-out"],[38,"crunch"],[43,"dragon-pulse"],[47,"body-slam"],[64,"dragon-rush"],[84,"outrage"]],"wild":true,"evolves":[635]},
{"id":635,"name":"Hydreigon","base":635,"legend":false,"mega":false,"types":["dark","dragon"],"stats":{"hp":92,"atk":105,"def":90,"spa":125,"spd":90,"spe":98},"learn":[[1,"tackle"],[6,"dragon-rage"],[11,"dragon-breath"],[15,"bite"],[19,"snarl"],[24,"headbutt"],[29,"slam"],[33,"lash-out"],[37,"scale-shot"],[42,"dark-pulse"],[47,"dragon-pulse"],[51,"body-slam"],[55,"hyper-voice"],[68,"hyper-beam"],[85,"outrage"],[89,"draco-meteor"]],"wild":true,"evolves":[]},
{"id":636,"name":"Larvesta","base":636,"legend":false,"mega":false,"types":["bug","fire"],"stats":{"hp":55,"atk":85,"def":55,"spa":50,"spd":55,"spe":60},"learn":[[1,"ember"],[6,"flame-charge"],[11,"absorb"],[16,"struggle-bug"],[20,"pounce"],[24,"flame-wheel"],[29,"bug-bite"],[34,"u-turn"],[38,"lunge"],[48,"take-down"],[65,"fire-blast"],[85,"double-edge"],[89,"flare-blitz"]],"wild":true,"evolves":[637]},
{"id":637,"name":"Volcarona","base":637,"legend":false,"mega":false,"types":["bug","fire"],"stats":{"hp":85,"atk":60,"def":65,"spa":135,"spd":105,"spe":100},"learn":[[1,"ember"],[10,"absorb"],[14,"struggle-bug"],[19,"incinerate"],[24,"gust"],[30,"mystical-fire"],[42,"bug-buzz"],[47,"flamethrower"],[52,"take-down"],[56,"heat-wave"],[65,"hurricane"],[70,"fire-blast"],[85,"double-edge"],[89,"overheat"]],"wild":true,"evolves":[]},
{"id":638,"name":"Cobalion","base":638,"legend":true,"mega":false,"types":["steel","fighting"],"stats":{"hp":91,"atk":90,"def":129,"spa":90,"spd":72,"spe":108},"learn":[[1,"quick-attack"],[7,"metal-claw"],[15,"reversal"],[19,"revenge"],[28,"retaliate"],[33,"smart-strike"],[37,"brick-break"],[41,"aura-sphere"],[46,"flash-cannon"],[51,"take-down"],[55,"sacred-sword"],[69,"close-combat"]],"wild":false,"evolves":[]},
{"id":639,"name":"Terrakion","base":639,"legend":true,"mega":false,"types":["rock","fighting"],"stats":{"hp":91,"atk":129,"def":90,"spa":72,"spd":90,"spe":108},"learn":[[1,"quick-attack"],[7,"smack-down"],[15,"reversal"],[19,"revenge"],[23,"rock-tomb"],[28,"retaliate"],[33,"brick-break"],[37,"rock-blast"],[42,"take-down"],[49,"sacred-sword"],[65,"stone-edge"],[85,"close-combat"]],"wild":false,"evolves":[]},
{"id":640,"name":"Virizion","base":640,"legend":true,"mega":false,"types":["grass","fighting"],"stats":{"hp":91,"atk":90,"def":72,"spa":90,"spd":129,"spe":108},"learn":[[1,"quick-attack"],[7,"magical-leaf"],[15,"reversal"],[20,"revenge"],[28,"retaliate"],[32,"brick-break"],[37,"bullet-seed"],[41,"aura-sphere"],[45,"seed-bomb"],[50,"take-down"],[55,"energy-ball"],[59,"sacred-sword"],[69,"close-combat"],[85,"solar-beam"],[90,"solar-blade"],[94,"leaf-storm"]],"wild":false,"evolves":[]},
{"id":641,"name":"Tornadus","base":641,"legend":true,"mega":false,"types":["flying"],"stats":{"hp":79,"atk":115,"def":70,"spa":125,"spd":80,"spe":111},"learn":[[1,"astonish"],[5,"gust"],[13,"revenge"],[18,"acrobatics"],[22,"bite"],[26,"aerial-ace"],[31,"air-cutter"],[36,"air-slash"],[40,"crunch"],[45,"extrasensory"],[50,"fly"],[55,"uproar"],[65,"hammer-arm"],[69,"bleakwind-storm"],[74,"dark-pulse"],[79,"hurricane"],[85,"thrash"]],"wild":false,"evolves":[]},
{"id":642,"name":"Thundurus","base":642,"legend":true,"mega":false,"types":["electric","flying"],"stats":{"hp":79,"atk":115,"def":70,"spa":125,"spd":80,"spe":111},"learn":[[1,"astonish"],[5,"thunder-shock"],[13,"revenge"],[18,"charge-beam"],[23,"acrobatics"],[27,"electroweb"],[31,"bite"],[36,"sky-drop"],[41,"electro-ball"],[45,"shock-wave"],[49,"thunder-punch"],[54,"volt-switch"],[59,"crunch"],[63,"discharge"],[67,"fly"],[72,"thunderbolt"],[77,"uproar"],[81,"hammer-arm"],[85,"wildbolt-storm"],[90,"dark-pulse"],[94,"thunder"],[98,"thrash"]],"wild":false,"evolves":[]},
{"id":643,"name":"Reshiram","base":643,"legend":true,"mega":false,"types":["dragon","fire"],"stats":{"hp":100,"atk":120,"def":100,"spa":150,"spd":120,"spe":90},"learn":[[1,"fire-fang"],[6,"dragon-breath"],[10,"ancient-power"],[14,"slash"],[19,"incinerate"],[24,"crunch"],[28,"extrasensory"],[32,"scale-shot"],[37,"dragon-claw"],[42,"mystical-fire"],[46,"dragon-pulse"],[50,"flamethrower"],[55,"heat-wave"],[60,"hyper-voice"],[65,"fusion-flare"],[69,"fire-blast"],[85,"outrage"],[89,"overheat"],[93,"draco-meteor"],[98,"blue-flare"]],"wild":false,"evolves":[]},
{"id":644,"name":"Zekrom","base":644,"legend":true,"mega":false,"types":["dragon","electric"],"stats":{"hp":100,"atk":150,"def":120,"spa":120,"spd":100,"spe":90},"learn":[[1,"dragon-breath"],[6,"ancient-power"],[11,"thunder-fang"],[15,"slash"],[19,"dragon-tail"],[24,"crunch"],[29,"zen-headbutt"],[33,"thunder-punch"],[37,"scale-shot"],[42,"dragon-claw"],[47,"wild-charge"],[56,"hyper-voice"],[65,"fusion-bolt"],[85,"outrage"],[89,"bolt-strike"]],"wild":false,"evolves":[]},
{"id":645,"name":"Landorus","base":645,"legend":true,"mega":false,"types":["ground","flying"],"stats":{"hp":89,"atk":125,"def":90,"spa":115,"spd":80,"spe":101},"learn":[[1,"sand-tomb"],[5,"smack-down"],[10,"mud-shot"],[15,"bulldoze"],[20,"rock-tomb"],[30,"scorching-sands"],[35,"stomping-tantrum"],[40,"dig"],[44,"rock-slide"],[48,"earth-power"],[53,"extrasensory"],[57,"fly"],[65,"sandsear-storm"],[70,"stone-edge"],[75,"hammer-arm"],[80,"earthquake"],[85,"outrage"]],"wild":false,"evolves":[]},
{"id":646,"name":"Kyurem","base":646,"legend":true,"mega":false,"types":["dragon","ice"],"stats":{"hp":125,"atk":130,"def":90,"spa":130,"spd":90,"spe":95},"learn":[[1,"dragon-breath"],[5,"ancient-power"],[9,"glaciate"],[14,"slash"],[24,"dragon-pulse"],[30,"freeze-dry"],[34,"icicle-spear"],[40,"hyper-voice"],[60,"ice-beam"],[80,"blizzard"],[85,"outrage"],[90,"draco-meteor"]],"wild":false,"evolves":[]},
{"id":647,"name":"Keldeo","base":647,"legend":true,"mega":false,"types":["water","fighting"],"stats":{"hp":91,"atk":72,"def":90,"spa":129,"spd":90,"spe":108},"learn":[[1,"aqua-jet"],[6,"secret-sword"],[10,"bubble-beam"],[27,"retaliate"],[32,"scald"],[42,"take-down"],[46,"surf"],[65,"hydro-pump"],[85,"focus-blast"]],"wild":false,"evolves":[]},
{"id":648,"name":"Meloetta","base":648,"legend":true,"mega":false,"types":["normal","psychic"],"stats":{"hp":100,"atk":77,"def":77,"spa":128,"spd":128,"spe":90},"learn":[[1,"quick-attack"],[6,"confusion"],[10,"round"],[14,"sing"],[21,"acrobatics"],[30,"relic-song"],[34,"psyshock"],[43,"u-turn"],[50,"wake-up-slap"],[55,"tera-blast"],[59,"psychic"],[64,"hyper-voice"],[84,"close-combat"]],"wild":false,"evolves":[]},
{"id":649,"name":"Genesect","base":649,"legend":true,"mega":false,"types":["bug","steel"],"stats":{"hp":71,"atk":120,"def":95,"spa":120,"spd":95,"spe":99},"learn":[[1,"quick-attack"],[6,"fury-cutter"],[14,"metal-claw"],[18,"struggle-bug"],[22,"magnet-bomb"],[28,"flame-charge"],[33,"slash"],[37,"u-turn"],[41,"leech-life"],[46,"flash-cannon"],[51,"tri-attack"],[56,"bug-buzz"],[73,"hyper-beam"],[85,"zap-cannon"],[90,"techno-blast"],[91,"self-destruct"]],"wild":false,"evolves":[]},
{"id":650,"name":"Chespin","base":650,"legend":false,"mega":false,"types":["grass"],"stats":{"hp":56,"atk":61,"def":65,"spa":48,"spd":45,"spe":38},"learn":[[1,"tackle"],[5,"vine-whip"],[10,"rollout"],[15,"bite"],[19,"trailblaze"],[23,"grassy-glide"],[28,"pin-missile"],[33,"take-down"],[37,"giga-drain"],[41,"bullet-seed"],[46,"seed-bomb"],[51,"mud-shot"],[55,"wood-hammer"]],"wild":true,"evolves":[651]},
{"id":651,"name":"Quilladin","base":651,"legend":false,"mega":false,"types":["grass"],"stats":{"hp":61,"atk":78,"def":95,"spa":56,"spd":58,"spe":57},"learn":[[1,"tackle"],[5,"vine-whip"],[9,"rollout"],[14,"bite"],[19,"trailblaze"],[23,"grassy-glide"],[27,"needle-arm"],[32,"seed-bomb"],[37,"pin-missile"],[41,"take-down"],[45,"mud-shot"],[54,"wood-hammer"]],"wild":true,"evolves":[652]},
{"id":652,"name":"Chesnaught","base":652,"legend":false,"mega":false,"types":["grass","fighting"],"stats":{"hp":88,"atk":107,"def":122,"spa":74,"spd":75,"spe":64},"learn":[[1,"tackle"],[6,"vine-whip"],[10,"rollout"],[14,"bite"],[19,"reversal"],[24,"trailblaze"],[28,"grassy-glide"],[32,"low-kick"],[37,"low-sweep"],[41,"pin-missile"],[45,"needle-arm"],[50,"take-down"],[55,"brick-break"],[59,"bullet-seed"],[63,"body-press"],[68,"seed-bomb"],[73,"mud-shot"],[77,"hammer-arm"],[81,"giga-impact"],[86,"wood-hammer"],[91,"close-combat"]],"wild":true,"evolves":[]},
{"id":653,"name":"Fennekin","base":653,"legend":false,"mega":false,"types":["fire"],"stats":{"hp":40,"atk":45,"def":40,"spa":62,"spd":60,"spe":60},"learn":[[1,"scratch"],[6,"ember"],[15,"incinerate"],[19,"psybeam"],[30,"burning-jealousy"],[35,"fire-pledge"],[39,"psyshock"],[43,"flamethrower"],[48,"will-o-wisp"],[53,"psychic"],[57,"heat-wave"],[65,"fire-blast"],[85,"overheat"]],"wild":true,"evolves":[654]},
{"id":654,"name":"Braixen","base":654,"legend":false,"mega":false,"types":["fire"],"stats":{"hp":59,"atk":59,"def":58,"spa":90,"spd":70,"spe":73},"learn":[[1,"scratch"],[5,"ember"],[15,"incinerate"],[19,"psybeam"],[30,"burning-jealousy"],[35,"fire-pledge"],[40,"psyshock"],[44,"flamethrower"],[48,"heat-wave"],[53,"will-o-wisp"],[58,"psychic"],[65,"fire-blast"],[85,"overheat"]],"wild":true,"evolves":[655]},
{"id":655,"name":"Delphox","base":655,"legend":false,"mega":false,"types":["fire","psychic"],"stats":{"hp":75,"atk":69,"def":72,"spa":114,"spd":100,"spe":104},"learn":[[1,"scratch"],[5,"ember"],[15,"stored-power"],[20,"incinerate"],[24,"psybeam"],[30,"burning-jealousy"],[35,"mystical-fire"],[40,"psychic-noise"],[44,"expanding-force"],[48,"fire-pledge"],[53,"flamethrower"],[58,"heat-wave"],[62,"will-o-wisp"],[66,"psychic"],[74,"fire-blast"],[85,"future-sight"],[89,"overheat"]],"wild":true,"evolves":[]},
{"id":656,"name":"Froakie","base":656,"legend":false,"mega":false,"types":["water"],"stats":{"hp":41,"atk":56,"def":40,"spa":62,"spd":44,"spe":71},"learn":[[1,"pound"],[5,"water-gun"],[10,"lick"],[15,"water-pulse"],[21,"round"],[25,"fling"],[29,"smack-down"],[34,"waterfall"],[39,"scald"],[43,"bounce"],[47,"surf"],[65,"hydro-pump"]],"wild":true,"evolves":[657]},
{"id":657,"name":"Frogadier","base":657,"legend":false,"mega":false,"types":["water"],"stats":{"hp":54,"atk":63,"def":52,"spa":83,"spd":56,"spe":97},"learn":[[1,"pound"],[6,"water-gun"],[10,"lick"],[14,"water-pulse"],[23,"round"],[28,"fling"],[32,"waterfall"],[36,"scald"],[41,"smack-down"],[46,"bounce"],[50,"surf"],[65,"hydro-pump"]],"wild":true,"evolves":[658]},
{"id":658,"name":"Greninja","base":658,"legend":false,"mega":false,"types":["water","dark"],"stats":{"hp":72,"atk":95,"def":67,"spa":103,"spd":71,"spe":122},"learn":[[1,"pound"],[6,"water-gun"],[11,"lick"],[15,"water-shuriken"],[19,"water-pulse"],[24,"fling"],[29,"thief"],[33,"shadow-sneak"],[37,"round"],[42,"waterfall"],[46,"dark-pulse"],[50,"scald"],[55,"smack-down"],[60,"aerial-ace"],[64,"bounce"],[68,"surf"],[73,"extrasensory"],[78,"hydro-pump"]],"wild":true,"evolves":[]},
{"id":659,"name":"Bunnelby","base":659,"legend":false,"mega":false,"types":["normal"],"stats":{"hp":38,"atk":36,"def":38,"spa":32,"spd":36,"spe":57},"learn":[[1,"mud-slap"],[5,"tackle"],[10,"double-slap"],[15,"mud-shot"],[19,"flail"],[23,"cut"],[28,"hidden-power"],[32,"double-kick"],[36,"bulldoze"],[41,"dig"],[46,"bounce"],[50,"take-down"],[54,"super-fang"],[59,"earthquake"]],"wild":true,"evolves":[660]},
{"id":660,"name":"Diggersby","base":660,"legend":false,"mega":false,"types":["normal","ground"],"stats":{"hp":85,"atk":95,"def":77,"spa":50,"spd":77,"spe":78},"learn":[[1,"mud-slap"],[5,"tackle"],[10,"double-slap"],[15,"mud-shot"],[19,"hidden-power"],[23,"flail"],[28,"cut"],[33,"double-kick"],[37,"bulldoze"],[41,"dig"],[46,"bounce"],[51,"take-down"],[55,"super-fang"],[65,"earthquake"],[70,"hammer-arm"],[85,"mega-kick"]],"wild":true,"evolves":[]},
{"id":661,"name":"Fletchling","base":661,"legend":false,"mega":false,"types":["normal","flying"],"stats":{"hp":45,"atk":50,"def":43,"spa":40,"spd":38,"spe":62},"learn":[[1,"peck"],[5,"tackle"],[10,"ember"],[15,"flail"],[20,"swift"],[24,"air-cutter"],[28,"acrobatics"],[33,"razor-wind"],[38,"aerial-ace"],[42,"facade"],[46,"dual-wingbeat"],[51,"flame-charge"],[56,"steel-wing"],[60,"take-down"],[64,"fly"],[70,"double-edge"],[85,"brave-bird"]],"wild":true,"evolves":[662]},
{"id":662,"name":"Fletchinder","base":662,"legend":false,"mega":false,"types":["fire","flying"],"stats":{"hp":62,"atk":73,"def":55,"spa":56,"spd":52,"spe":84},"learn":[[1,"peck"],[6,"tackle"],[10,"ember"],[15,"flail"],[20,"swift"],[25,"air-cutter"],[29,"flame-charge"],[33,"acrobatics"],[38,"razor-wind"],[43,"facade"],[47,"temper-flare"],[51,"dual-wingbeat"],[56,"take-down"],[61,"steel-wing"],[65,"fly"],[69,"fire-blast"],[85,"flare-blitz"],[90,"double-edge"],[94,"brave-bird"]],"wild":true,"evolves":[663]},
{"id":663,"name":"Talonflame","base":663,"legend":false,"mega":false,"types":["fire","flying"],"stats":{"hp":78,"atk":81,"def":71,"spa":74,"spd":69,"spe":126},"learn":[[1,"peck"],[6,"tackle"],[11,"ember"],[15,"flame-charge"],[19,"flail"],[24,"incinerate"],[29,"swift"],[33,"air-cutter"],[37,"acrobatics"],[42,"razor-wind"],[47,"temper-flare"],[51,"dual-wingbeat"],[55,"flamethrower"],[60,"heat-wave"],[65,"take-down"],[69,"steel-wing"],[74,"hurricane"],[79,"fire-blast"],[85,"brave-bird"],[89,"flare-blitz"],[94,"double-edge"]],"wild":true,"evolves":[]},
{"id":664,"name":"Scatterbug","base":664,"legend":false,"mega":false,"types":["bug"],"stats":{"hp":38,"atk":35,"def":40,"spa":27,"spd":25,"spe":35},"learn":[[1,"tackle"],[6,"stun-spore"],[15,"bug-bite"]],"wild":true,"evolves":[665]},
{"id":665,"name":"Spewpa","base":665,"legend":false,"mega":false,"types":["bug"],"stats":{"hp":45,"atk":22,"def":60,"spa":27,"spd":30,"spe":29},"learn":[[1,"tackle"],[6,"stun-spore"],[15,"bug-bite"],[20,"struggle-bug"]],"wild":true,"evolves":[666]},
{"id":666,"name":"Vivillon","base":666,"legend":false,"mega":false,"types":["bug","flying"],"stats":{"hp":80,"atk":52,"def":50,"spa":90,"spd":50,"spe":89},"learn":[[1,"tackle"],[6,"stun-spore"],[10,"gust"],[15,"bug-bite"],[20,"struggle-bug"],[24,"air-cutter"],[28,"psybeam"],[33,"supersonic"],[38,"draining-kiss"],[42,"air-slash"],[46,"bug-buzz"],[55,"hurricane"]],"wild":true,"evolves":[]},
{"id":667,"name":"Litleo","base":667,"legend":false,"mega":false,"types":["fire","normal"],"stats":{"hp":62,"atk":50,"def":58,"spa":73,"spd":54,"spe":72},"learn":[[1,"tackle"],[6,"ember"],[11,"headbutt"],[15,"swift"],[20,"take-down"],[25,"fire-fang"],[30,"tera-blast"],[36,"flamethrower"],[41,"crunch"],[46,"hyper-voice"],[50,"heat-wave"],[65,"overheat"]],"wild":true,"evolves":[668]},
{"id":668,"name":"Pyroar","base":668,"legend":false,"mega":false,"types":["fire","normal"],"stats":{"hp":86,"atk":68,"def":72,"spa":109,"spd":66,"spe":106},"learn":[[1,"tackle"],[6,"ember"],[11,"headbutt"],[15,"swift"],[23,"fire-fang"],[30,"burning-jealousy"],[35,"tera-blast"],[39,"flamethrower"],[43,"crunch"],[48,"heat-wave"],[53,"hyper-voice"],[68,"overheat"]],"wild":true,"evolves":[]},
{"id":669,"name":"Flabébé","base":669,"legend":false,"mega":false,"types":["fairy"],"stats":{"hp":44,"atk":38,"def":39,"spa":61,"spd":79,"spe":42},"learn":[[1,"tackle"],[5,"vine-whip"],[10,"fairy-wind"],[15,"razor-leaf"],[19,"draining-kiss"],[23,"magical-leaf"],[30,"dazzling-gleam"],[36,"giga-drain"],[41,"moonblast"],[54,"energy-ball"],[74,"petal-dance"]],"wild":true,"evolves":[670]},
{"id":670,"name":"Floette","base":670,"legend":false,"mega":false,"types":["fairy"],"stats":{"hp":54,"atk":45,"def":47,"spa":75,"spd":98,"spe":52},"learn":[[1,"tackle"],[5,"vine-whip"],[9,"fairy-wind"],[15,"razor-leaf"],[20,"draining-kiss"],[25,"magical-leaf"],[30,"dazzling-gleam"],[36,"giga-drain"],[46,"moonblast"],[54,"energy-ball"],[74,"petal-dance"]],"wild":true,"evolves":[671]},
{"id":671,"name":"Florges","base":671,"legend":false,"mega":false,"types":["fairy"],"stats":{"hp":78,"atk":65,"def":68,"spa":112,"spd":154,"spe":75},"learn":[[1,"tackle"],[6,"vine-whip"],[10,"fairy-wind"],[15,"razor-leaf"],[20,"draining-kiss"],[25,"magical-leaf"],[30,"dazzling-gleam"],[36,"giga-drain"],[46,"moonblast"],[54,"energy-ball"],[74,"petal-dance"]],"wild":true,"evolves":[]},
{"id":672,"name":"Skiddo","base":672,"legend":false,"mega":false,"types":["grass"],"stats":{"hp":66,"atk":65,"def":48,"spa":62,"spd":57,"spe":52},"learn":[[1,"tackle"],[7,"vine-whip"],[13,"razor-leaf"],[17,"magical-leaf"],[22,"take-down"],[27,"bulldoze"],[32,"seed-bomb"],[45,"leaf-blade"],[65,"double-edge"],[85,"solar-beam"],[89,"leaf-storm"]],"wild":true,"evolves":[673]},
{"id":673,"name":"Gogoat","base":673,"legend":false,"mega":false,"types":["grass"],"stats":{"hp":123,"atk":100,"def":62,"spa":97,"spd":81,"spe":68},"learn":[[1,"tackle"],[7,"vine-whip"],[13,"razor-leaf"],[18,"magical-leaf"],[22,"take-down"],[27,"bulldoze"],[32,"seed-bomb"],[36,"aerial-ace"],[52,"leaf-blade"],[65,"earthquake"],[85,"solar-beam"],[89,"double-edge"],[93,"leaf-storm"]],"wild":true,"evolves":[]},
{"id":674,"name":"Pancham","base":674,"legend":false,"mega":false,"types":["fighting"],"stats":{"hp":67,"atk":82,"def":62,"spa":46,"spd":48,"spe":43},"learn":[[1,"tackle"],[5,"arm-thrust"],[12,"circle-throw"],[17,"comet-punch"],[21,"low-sweep"],[25,"slash"],[30,"vital-throw"],[35,"brick-break"],[39,"crunch"],[43,"body-slam"],[48,"sky-uppercut"],[68,"superpower"]],"wild":true,"evolves":[675]},
{"id":675,"name":"Pangoro","base":675,"legend":false,"mega":false,"types":["fighting","dark"],"stats":{"hp":95,"atk":124,"def":78,"spa":69,"spd":71,"spe":58},"learn":[[1,"tackle"],[5,"arm-thrust"],[12,"circle-throw"],[17,"comet-punch"],[22,"low-sweep"],[26,"slash"],[30,"night-slash"],[35,"vital-throw"],[40,"brick-break"],[44,"throat-chop"],[48,"bullet-punch"],[53,"body-slam"],[58,"darkest-lariat"],[62,"foul-play"],[66,"sky-uppercut"],[71,"hammer-arm"],[85,"superpower"]],"wild":true,"evolves":[]},
{"id":676,"name":"Furfrou","base":676,"legend":false,"mega":false,"types":["normal"],"stats":{"hp":75,"atk":80,"def":60,"spa":65,"spd":90,"spe":102},"learn":[[1,"tackle"],[12,"headbutt"],[22,"bite"],[35,"take-down"],[42,"sucker-punch"]],"wild":true,"evolves":[]},
{"id":677,"name":"Espurr","base":677,"legend":false,"mega":false,"types":["psychic"],"stats":{"hp":62,"atk":48,"def":54,"spa":63,"spd":60,"spe":68},"learn":[[1,"scratch"],[3,"fake-out"],[6,"disarming-voice"],[11,"confusion"],[18,"covet"],[22,"psybeam"],[30,"psychic-noise"],[35,"expanding-force"],[45,"psychic"]],"wild":true,"evolves":[678]},
{"id":678,"name":"Meowstic","base":678,"legend":false,"mega":false,"types":["psychic"],"stats":{"hp":74,"atk":48,"def":76,"spa":83,"spd":81,"spe":104},"learn":[[1,"scratch"],[3,"fake-out"],[6,"disarming-voice"],[11,"confusion"],[18,"covet"],[22,"psybeam"],[26,"sucker-punch"],[31,"psychic-noise"],[36,"expanding-force"],[50,"psychic"]],"wild":true,"evolves":[]},
{"id":679,"name":"Honedge","base":679,"legend":false,"mega":false,"types":["steel","ghost"],"stats":{"hp":45,"atk":80,"def":100,"spa":35,"spd":37,"spe":28},"learn":[[1,"tackle"],[5,"fury-cutter"],[9,"shadow-sneak"],[14,"aerial-ace"],[19,"pursuit"],[23,"gyro-ball"],[28,"slash"],[33,"night-slash"],[37,"shadow-claw"],[41,"iron-head"],[48,"sacred-sword"]],"wild":true,"evolves":[680]},
{"id":680,"name":"Doublade","base":680,"legend":false,"mega":false,"types":["steel","ghost"],"stats":{"hp":59,"atk":110,"def":150,"spa":45,"spd":49,"spe":35},"learn":[[1,"tackle"],[6,"fury-cutter"],[10,"shadow-sneak"],[15,"aerial-ace"],[20,"pursuit"],[24,"gyro-ball"],[28,"slash"],[33,"night-slash"],[38,"shadow-claw"],[42,"iron-head"],[56,"sacred-sword"]],"wild":true,"evolves":[681]},
{"id":681,"name":"Aegislash","base":681,"legend":false,"mega":false,"types":["steel","ghost"],"stats":{"hp":60,"atk":50,"def":140,"spa":50,"spd":140,"spe":60},"learn":[[1,"tackle"],[6,"fury-cutter"],[10,"shadow-sneak"],[14,"aerial-ace"],[19,"pursuit"],[24,"gyro-ball"],[28,"slash"],[32,"night-slash"],[37,"shadow-claw"],[42,"shadow-ball"],[46,"flash-cannon"],[50,"sacred-sword"]],"wild":true,"evolves":[]},
{"id":682,"name":"Spritzee","base":682,"legend":false,"mega":false,"types":["fairy"],"stats":{"hp":78,"atk":52,"def":60,"spa":63,"spd":65,"spe":23},"learn":[[1,"fairy-wind"],[6,"sweet-kiss"],[11,"echoed-voice"],[15,"draining-kiss"],[21,"flail"],[27,"psychic"],[32,"dazzling-gleam"],[36,"moonblast"]],"wild":true,"evolves":[683]},
{"id":683,"name":"Aromatisse","base":683,"legend":false,"mega":false,"types":["fairy"],"stats":{"hp":101,"atk":72,"def":72,"spa":99,"spd":89,"spe":29},"learn":[[1,"fairy-wind"],[5,"sweet-kiss"],[10,"echoed-voice"],[15,"draining-kiss"],[21,"flail"],[27,"psychic"],[32,"dazzling-gleam"],[37,"moonblast"]],"wild":true,"evolves":[]},
{"id":684,"name":"Swirlix","base":684,"legend":false,"mega":false,"types":["fairy"],"stats":{"hp":62,"atk":48,"def":66,"spa":59,"spd":57,"spe":49},"learn":[[1,"tackle"],[6,"fairy-wind"],[12,"draining-kiss"],[18,"round"],[27,"energy-ball"],[31,"dazzling-gleam"]],"wild":true,"evolves":[685]},
{"id":685,"name":"Slurpuff","base":685,"legend":false,"mega":false,"types":["fairy"],"stats":{"hp":82,"atk":80,"def":86,"spa":85,"spd":75,"spe":72},"learn":[[1,"tackle"],[6,"fairy-wind"],[12,"draining-kiss"],[18,"round"],[27,"energy-ball"],[32,"dazzling-gleam"],[36,"play-rough"]],"wild":true,"evolves":[]},
{"id":686,"name":"Inkay","base":686,"legend":false,"mega":false,"types":["dark","psychic"],"stats":{"hp":53,"atk":54,"def":53,"spa":37,"spd":46,"spe":45},"learn":[[1,"peck"],[6,"tackle"],[11,"hypnosis"],[15,"payback"],[20,"pluck"],[25,"psywave"],[29,"psybeam"],[33,"thief"],[38,"knock-off"],[43,"slash"],[47,"night-slash"],[51,"psycho-cut"],[56,"lash-out"],[61,"foul-play"],[65,"superpower"],[73,"future-sight"]],"wild":true,"evolves":[687]},
{"id":687,"name":"Malamar","base":687,"legend":false,"mega":false,"types":["dark","psychic"],"stats":{"hp":86,"atk":92,"def":88,"spa":68,"spd":75,"spe":73},"learn":[[1,"peck"],[6,"tackle"],[11,"hypnosis"],[15,"payback"],[19,"pluck"],[24,"psywave"],[29,"psybeam"],[33,"thief"],[37,"knock-off"],[42,"slash"],[47,"night-slash"],[51,"psycho-cut"],[55,"lash-out"],[60,"throat-chop"],[65,"foul-play"],[69,"superpower"],[77,"future-sight"]],"wild":true,"evolves":[]},
{"id":688,"name":"Binacle","base":688,"legend":false,"mega":false,"types":["rock","water"],"stats":{"hp":42,"atk":52,"def":67,"spa":39,"spd":56,"spe":50},"learn":[[1,"mud-slap"],[5,"scratch"],[10,"water-gun"],[15,"fury-cutter"],[19,"smack-down"],[23,"rock-tomb"],[28,"fury-swipes"],[33,"clamp"],[37,"slash"],[41,"scald"],[46,"rock-slide"],[51,"rock-blast"],[55,"razor-shell"],[59,"night-slash"],[64,"liquidation"],[69,"cross-chop"],[73,"stone-edge"]],"wild":true,"evolves":[689]},
{"id":689,"name":"Barbaracle","base":689,"legend":false,"mega":false,"types":["rock","water"],"stats":{"hp":72,"atk":105,"def":115,"spa":54,"spd":86,"spe":68},"learn":[[1,"mud-slap"],[5,"scratch"],[9,"water-gun"],[14,"fury-cutter"],[19,"smack-down"],[23,"rock-tomb"],[27,"fury-swipes"],[32,"clamp"],[37,"slash"],[41,"scald"],[45,"rock-slide"],[50,"rock-blast"],[55,"dive"],[59,"night-slash"],[64,"liquidation"],[69,"cross-chop"],[73,"stone-edge"],[85,"skull-bash"]],"wild":true,"evolves":[]},
{"id":690,"name":"Skrelp","base":690,"legend":false,"mega":false,"types":["poison","water"],"stats":{"hp":50,"atk":60,"def":60,"spa":60,"spd":60,"spe":30},"learn":[[1,"tackle"],[6,"acid"],[10,"feint-attack"],[14,"water-gun"],[19,"chilling-water"],[24,"flip-turn"],[28,"venoshock"],[32,"waterfall"],[37,"toxic"],[42,"dragon-pulse"],[46,"aqua-tail"],[51,"sludge-wave"],[65,"hydro-pump"],[85,"gunk-shot"]],"wild":true,"evolves":[691]},
{"id":691,"name":"Dragalge","base":691,"legend":false,"mega":false,"types":["poison","dragon"],"stats":{"hp":65,"atk":75,"def":90,"spa":97,"spd":123,"spe":44},"learn":[[1,"tackle"],[6,"acid"],[11,"feint-attack"],[15,"twister"],[19,"water-gun"],[24,"dragon-tail"],[29,"flip-turn"],[33,"chilling-water"],[38,"venoshock"],[43,"scale-shot"],[47,"water-pulse"],[51,"waterfall"],[56,"toxic"],[61,"dragon-pulse"],[65,"aqua-tail"],[69,"sludge-wave"],[74,"hydro-pump"],[85,"outrage"],[89,"draco-meteor"]],"wild":true,"evolves":[]},
{"id":692,"name":"Clauncher","base":692,"legend":false,"mega":false,"types":["water"],"stats":{"hp":50,"atk":53,"def":62,"spa":58,"spd":63,"spe":44},"learn":[[1,"water-gun"],[5,"vice-grip"],[10,"flail"],[15,"chilling-water"],[19,"flip-turn"],[24,"smack-down"],[29,"bubble-beam"],[33,"waterfall"],[37,"scald"],[42,"aura-sphere"],[47,"bounce"],[51,"surf"],[65,"crabhammer"],[70,"hydro-pump"]],"wild":true,"evolves":[693]},
{"id":693,"name":"Clawitzer","base":693,"legend":false,"mega":false,"types":["water"],"stats":{"hp":71,"atk":73,"def":88,"spa":120,"spd":89,"spe":59},"learn":[[1,"water-gun"],[5,"vice-grip"],[10,"flail"],[15,"chilling-water"],[20,"smack-down"],[24,"bubble-beam"],[30,"scald"],[42,"aura-sphere"],[46,"surf"],[50,"bounce"],[57,"dark-pulse"],[63,"dragon-pulse"],[67,"hydro-pump"]],"wild":true,"evolves":[]},
{"id":694,"name":"Helioptile","base":694,"legend":false,"mega":false,"types":["electric","normal"],"stats":{"hp":44,"atk":38,"def":33,"spa":61,"spd":43,"spe":70},"learn":[[1,"mud-slap"],[5,"pound"],[9,"thunder-shock"],[15,"cut"],[20,"charge-beam"],[24,"electroweb"],[28,"swift"],[33,"electro-ball"],[38,"bulldoze"],[42,"razor-wind"],[46,"volt-switch"],[51,"thunder-wave"],[56,"thunderbolt"],[60,"thunder"]],"wild":true,"evolves":[695]},
{"id":695,"name":"Heliolisk","base":695,"legend":false,"mega":false,"types":["electric","normal"],"stats":{"hp":62,"atk":55,"def":52,"spa":109,"spd":94,"spe":109},"learn":[[1,"mud-slap"],[6,"pound"],[10,"thunder-shock"],[15,"cut"],[20,"charge-beam"],[25,"electroweb"],[29,"swift"],[33,"electro-ball"],[38,"bulldoze"],[43,"razor-wind"],[47,"volt-switch"],[51,"thunder-wave"],[56,"thunderbolt"],[61,"hyper-voice"],[65,"thunder"]],"wild":true,"evolves":[]},
{"id":696,"name":"Tyrunt","base":696,"legend":false,"mega":false,"types":["rock","dragon"],"stats":{"hp":58,"atk":89,"def":77,"spa":45,"spd":45,"spe":48},"learn":[[1,"tackle"],[8,"ancient-power"],[15,"rock-tomb"],[19,"bite"],[23,"dragon-tail"],[28,"stomp"],[33,"rock-slide"],[37,"rock-blast"],[41,"crunch"],[46,"dragon-claw"],[56,"earthquake"],[65,"stone-edge"],[85,"thrash"],[90,"outrage"]],"wild":true,"evolves":[697]},
{"id":697,"name":"Tyrantrum","base":697,"legend":false,"mega":false,"types":["rock","dragon"],"stats":{"hp":82,"atk":121,"def":119,"spa":69,"spd":59,"spe":71},"learn":[[1,"tackle"],[8,"ancient-power"],[15,"breaking-swipe"],[20,"rock-tomb"],[24,"bite"],[28,"stomp"],[33,"rock-slide"],[38,"rock-blast"],[42,"crunch"],[46,"dragon-claw"],[56,"giga-impact"],[65,"earthquake"],[69,"stone-edge"],[85,"thrash"],[90,"outrage"],[94,"head-smash"]],"wild":true,"evolves":[]},
{"id":698,"name":"Amaura","base":698,"legend":false,"mega":false,"types":["rock","ice"],"stats":{"hp":77,"atk":59,"def":50,"spa":67,"spd":63,"spe":46},"learn":[[1,"powder-snow"],[8,"ancient-power"],[12,"icy-wind"],[17,"frost-breath"],[22,"take-down"],[26,"aurora-beam"],[30,"thunder-wave"],[35,"rock-slide"],[39,"rock-blast"],[43,"freeze-dry"],[48,"ice-beam"],[56,"hyper-beam"],[65,"stone-edge"],[69,"blizzard"]],"wild":true,"evolves":[699]},
{"id":699,"name":"Aurorus","base":699,"legend":false,"mega":false,"types":["rock","ice"],"stats":{"hp":123,"atk":77,"def":72,"spa":99,"spd":92,"spe":58},"learn":[[1,"powder-snow"],[8,"ancient-power"],[12,"icy-wind"],[17,"frost-breath"],[22,"take-down"],[26,"aurora-beam"],[30,"thunder-wave"],[35,"rock-blast"],[40,"freeze-dry"],[44,"ice-beam"],[62,"blizzard"],[67,"stone-edge"],[72,"hyper-beam"]],"wild":true,"evolves":[]},
{"id":700,"name":"Sylveon","base":700,"legend":false,"mega":false,"types":["fairy"],"stats":{"hp":95,"atk":65,"def":65,"spa":110,"spd":130,"spe":60},"learn":[[1,"tackle"],[6,"covet"],[10,"double-kick"],[20,"swift"],[25,"bite"],[30,"disarming-voice"],[34,"draining-kiss"],[38,"dazzling-gleam"],[50,"moonblast"],[70,"double-edge"],[85,"last-resort"],[85,"skull-bash"]],"wild":true,"evolves":[]},
{"id":701,"name":"Hawlucha","base":701,"legend":false,"mega":false,"types":["fighting","flying"],"stats":{"hp":78,"atk":92,"def":75,"spa":74,"spd":63,"spe":118},"learn":[[1,"tackle"],[6,"karate-chop"],[11,"wing-attack"],[15,"low-kick"],[19,"low-sweep"],[24,"fling"],[29,"brick-break"],[33,"submission"],[37,"bounce"],[45,"fly"],[65,"flying-press"],[85,"high-jump-kick"],[89,"sky-attack"]],"wild":true,"evolves":[]},
{"id":702,"name":"Dedenne","base":702,"legend":false,"mega":false,"types":["electric","fairy"],"stats":{"hp":67,"atk":58,"def":57,"spa":81,"spd":67,"spe":101},"learn":[[1,"nuzzle"],[5,"tackle"],[15,"thunder-shock"],[20,"charge-beam"],[24,"draining-kiss"],[28,"electroweb"],[33,"electro-ball"],[35,"snore"],[38,"thunder-wave"],[42,"parabolic-charge"],[46,"volt-switch"],[51,"dazzling-gleam"],[56,"discharge"],[60,"thunderbolt"],[64,"super-fang"],[69,"thunder"]],"wild":true,"evolves":[]},
{"id":703,"name":"Carbink","base":703,"legend":false,"mega":false,"types":["rock","fairy"],"stats":{"hp":50,"atk":50,"def":150,"spa":50,"spd":150,"spe":50},"learn":[[1,"tackle"],[5,"rock-throw"],[15,"flail"],[20,"rock-tomb"],[30,"rock-blast"],[34,"dazzling-gleam"],[45,"power-gem"],[55,"moonblast"],[65,"stone-edge"],[85,"meteor-beam"]],"wild":true,"evolves":[]},
{"id":704,"name":"Goomy","base":704,"legend":false,"mega":false,"types":["dragon"],"stats":{"hp":45,"atk":50,"def":35,"spa":55,"spd":75,"spe":40},"learn":[[1,"absorb"],[6,"tackle"],[10,"bubble"],[14,"dragon-breath"],[20,"flail"],[25,"water-pulse"],[35,"dragon-pulse"],[45,"body-slam"],[50,"muddy-water"],[70,"outrage"],[85,"draco-meteor"]],"wild":true,"evolves":[705]},
{"id":705,"name":"Sliggoo","base":705,"legend":false,"mega":false,"types":["dragon"],"stats":{"hp":68,"atk":75,"def":53,"spa":83,"spd":113,"spe":60},"learn":[[1,"absorb"],[6,"tackle"],[11,"bubble"],[15,"dragon-breath"],[20,"flail"],[25,"water-pulse"],[35,"dragon-pulse"],[40,"acid-spray"],[49,"body-slam"],[56,"muddy-water"],[76,"outrage"],[85,"draco-meteor"]],"wild":true,"evolves":[706]},
{"id":706,"name":"Goodra","base":706,"legend":false,"mega":false,"types":["dragon"],"stats":{"hp":90,"atk":100,"def":70,"spa":110,"spd":150,"spe":80},"learn":[[1,"absorb"],[5,"tackle"],[10,"bubble"],[14,"dragon-breath"],[20,"flail"],[25,"water-pulse"],[30,"dragon-claw"],[35,"dragon-pulse"],[40,"acid-spray"],[45,"aqua-tail"],[50,"body-slam"],[58,"muddy-water"],[78,"power-whip"],[85,"outrage"],[90,"draco-meteor"]],"wild":true,"evolves":[]},
{"id":707,"name":"Klefki","base":707,"legend":false,"mega":false,"types":["steel","fairy"],"stats":{"hp":57,"atk":80,"def":91,"spa":80,"spd":87,"spe":75},"learn":[[1,"astonish"],[5,"tackle"],[10,"fairy-wind"],[24,"draining-kiss"],[30,"dazzling-gleam"],[34,"mirror-shot"],[39,"flash-cannon"],[44,"play-rough"],[48,"foul-play"],[85,"last-resort"]],"wild":true,"evolves":[]},
{"id":708,"name":"Phantump","base":708,"legend":false,"mega":false,"types":["ghost","grass"],"stats":{"hp":43,"atk":70,"def":48,"spa":50,"spd":60,"spe":38},"learn":[[1,"astonish"],[5,"tackle"],[9,"branch-poke"],[14,"confuse-ray"],[19,"night-shade"],[23,"trailblaze"],[27,"grassy-glide"],[32,"will-o-wisp"],[37,"feint-attack"],[41,"hex"],[45,"horn-leech"],[50,"shadow-claw"],[55,"seed-bomb"],[59,"phantom-force"],[63,"poltergeist"],[76,"wood-hammer"]],"wild":true,"evolves":[709]},
{"id":709,"name":"Trevenant","base":709,"legend":false,"mega":false,"types":["ghost","grass"],"stats":{"hp":85,"atk":110,"def":76,"spa":65,"spd":82,"spe":56},"learn":[[1,"astonish"],[6,"tackle"],[10,"branch-poke"],[14,"confuse-ray"],[19,"night-shade"],[24,"trailblaze"],[28,"grassy-glide"],[32,"will-o-wisp"],[37,"feint-attack"],[42,"hex"],[46,"shadow-claw"],[50,"horn-leech"],[55,"seed-bomb"],[59,"phantom-force"],[63,"poltergeist"],[76,"wood-hammer"]],"wild":true,"evolves":[]},
{"id":710,"name":"Pumpkaboo","base":710,"legend":false,"mega":false,"types":["ghost","grass"],"stats":{"hp":49,"atk":66,"def":70,"spa":44,"spd":55,"spe":51},"learn":[[1,"astonish"],[6,"shadow-sneak"],[11,"confuse-ray"],[15,"razor-leaf"],[19,"hex"],[24,"bullet-seed"],[32,"seed-bomb"],[36,"shadow-ball"]],"wild":true,"evolves":[711]},
{"id":711,"name":"Gourgeist","base":711,"legend":false,"mega":false,"types":["ghost","grass"],"stats":{"hp":65,"atk":90,"def":122,"spa":58,"spd":75,"spe":84},"learn":[[1,"astonish"],[5,"shadow-sneak"],[10,"confuse-ray"],[15,"razor-leaf"],[19,"hex"],[23,"bullet-seed"],[32,"seed-bomb"],[36,"shadow-ball"],[48,"phantom-force"],[68,"power-whip"],[85,"explosion"]],"wild":true,"evolves":[]},
{"id":712,"name":"Bergmite","base":712,"legend":false,"mega":false,"types":["ice"],"stats":{"hp":55,"atk":69,"def":85,"spa":32,"spd":35,"spe":28},"learn":[[1,"rapid-spin"],[6,"powder-snow"],[12,"icy-wind"],[17,"frost-breath"],[21,"avalanche"],[25,"bite"],[30,"ice-fang"],[35,"icicle-spear"],[39,"ice-spinner"],[43,"crunch"],[48,"take-down"],[56,"double-edge"]],"wild":true,"evolves":[713]},
{"id":713,"name":"Avalugg","base":713,"legend":false,"mega":false,"types":["ice"],"stats":{"hp":95,"atk":117,"def":184,"spa":44,"spd":46,"spe":28},"learn":[[1,"rapid-spin"],[6,"powder-snow"],[12,"icy-wind"],[17,"frost-breath"],[22,"avalanche"],[26,"body-slam"],[30,"bite"],[35,"ice-fang"],[40,"icicle-spear"],[44,"ice-spinner"],[48,"crunch"],[53,"take-down"],[58,"icicle-crash"],[71,"double-edge"],[85,"skull-bash"]],"wild":true,"evolves":[]},
{"id":714,"name":"Noibat","base":714,"legend":false,"mega":false,"types":["flying","dragon"],"stats":{"hp":40,"atk":30,"def":35,"spa":45,"spd":40,"spe":55},"learn":[[1,"absorb"],[6,"tackle"],[10,"gust"],[14,"leech-life"],[19,"supersonic"],[24,"bite"],[28,"air-cutter"],[32,"dragon-claw"],[37,"razor-wind"],[42,"super-fang"],[46,"air-slash"],[50,"dragon-pulse"],[65,"hurricane"],[85,"draco-meteor"]],"wild":true,"evolves":[715]},
{"id":715,"name":"Noivern","base":715,"legend":false,"mega":false,"types":["flying","dragon"],"stats":{"hp":85,"atk":70,"def":80,"spa":97,"spd":80,"spe":123},"learn":[[1,"absorb"],[6,"tackle"],[11,"gust"],[15,"leech-life"],[19,"supersonic"],[24,"aerial-ace"],[29,"bite"],[33,"air-cutter"],[37,"dragon-claw"],[42,"razor-wind"],[47,"super-fang"],[51,"air-slash"],[56,"dragon-pulse"],[65,"hurricane"],[85,"draco-meteor"],[89,"boomburst"]],"wild":true,"evolves":[]},
{"id":716,"name":"Xerneas","base":716,"legend":true,"mega":false,"types":["fairy"],"stats":{"hp":126,"atk":131,"def":95,"spa":131,"spd":98,"spe":99},"learn":[[1,"tackle"],[10,"aurora-beam"],[15,"draining-kiss"],[20,"night-slash"],[30,"dazzling-gleam"],[35,"horn-leech"],[45,"play-rough"],[50,"take-down"],[60,"moonblast"],[65,"geomancy"],[85,"giga-impact"],[89,"megahorn"],[93,"close-combat"],[98,"outrage"]],"wild":false,"evolves":[]},
{"id":717,"name":"Yveltal","base":717,"legend":true,"mega":false,"types":["dark","flying"],"stats":{"hp":126,"atk":131,"def":95,"spa":131,"spd":98,"spe":99},"learn":[[1,"gust"],[5,"razor-wind"],[10,"snarl"],[15,"acrobatics"],[20,"thief"],[24,"aerial-ace"],[28,"sucker-punch"],[35,"air-slash"],[40,"dark-pulse"],[45,"oblivion-wing"],[50,"psychic"],[55,"fly"],[59,"phantom-force"],[63,"foul-play"],[68,"dragon-rush"],[73,"hurricane"],[85,"hyper-beam"],[89,"focus-blast"],[94,"sky-attack"]],"wild":false,"evolves":[]},
{"id":718,"name":"Zygarde","base":718,"legend":true,"mega":false,"types":["dragon","ground"],"stats":{"hp":108,"atk":100,"def":121,"spa":81,"spd":95,"spe":95},"learn":[[1,"bind"],[6,"dragon-breath"],[10,"bite"],[14,"bulldoze"],[19,"thousand-arrows"],[23,"thousand-waves"],[27,"crunch"],[40,"dragon-pulse"],[45,"lands-wrath"],[49,"high-horsepower"],[56,"glare"],[65,"core-enforcer"],[80,"earthquake"],[88,"extreme-speed"],[92,"outrage"]],"wild":false,"evolves":[]},
{"id":719,"name":"Diancie","base":719,"legend":true,"mega":false,"types":["rock","fairy"],"stats":{"hp":50,"atk":100,"def":150,"spa":100,"spd":150,"spe":50},"learn":[[1,"tackle"],[14,"smack-down"],[18,"draining-kiss"],[22,"flail"],[28,"ancient-power"],[33,"dazzling-gleam"],[45,"play-rough"],[49,"rock-slide"],[63,"power-gem"],[68,"diamond-storm"],[77,"moonblast"],[85,"meteor-beam"]],"wild":false,"evolves":[]},
{"id":720,"name":"Hoopa","base":720,"legend":true,"mega":false,"types":["psychic","ghost"],"stats":{"hp":80,"atk":110,"def":60,"spa":150,"spd":130,"spe":70},"learn":[[1,"confusion"],[6,"astonish"],[19,"psybeam"],[30,"psychic-noise"],[34,"psyshock"],[39,"phantom-force"],[55,"shadow-ball"],[75,"hyperspace-hole"],[85,"psychic"],[90,"future-sight"]],"wild":false,"evolves":[]},
{"id":721,"name":"Volcanion","base":721,"legend":true,"mega":false,"types":["fire","water"],"stats":{"hp":80,"atk":110,"def":120,"spa":130,"spd":90,"spe":70},"learn":[[1,"fire-spin"],[5,"water-gun"],[12,"weather-ball"],[17,"fire-fang"],[24,"water-pulse"],[36,"incinerate"],[42,"stomp"],[47,"flamethrower"],[51,"heat-wave"],[55,"body-slam"],[60,"scald"],[65,"take-down"],[69,"steam-eruption"],[73,"fire-blast"],[85,"overheat"],[90,"explosion"]],"wild":false,"evolves":[]},
{"id":17201,"name":"Pichu (Spiky-eared)","base":172,"legend":false,"mega":false,"types":["electric"],"stats":{"hp":20,"atk":40,"def":15,"spa":35,"spd":35,"spe":60},"learn":[[1,"thunder-shock"],[8,"sweet-kiss"],[15,"charge-beam"],[20,"electroweb"],[25,"shock-wave"],[29,"thunder-wave"],[33,"volt-switch"],[38,"thunder-punch"],[45,"thunderbolt"],[49,"wild-charge"],[65,"thunder"],[85,"zap-cannon"]],"wild":false,"evolves":[]},
{"id":20101,"name":"Unown B","base":201,"legend":false,"mega":false,"types":["psychic"],"stats":{"hp":48,"atk":72,"def":48,"spa":72,"spd":48,"spe":48},"learn":[[1,"hidden-power"]],"wild":true,"evolves":[]},
{"id":20102,"name":"Unown C","base":201,"legend":false,"mega":false,"types":["psychic"],"stats":{"hp":48,"atk":72,"def":48,"spa":72,"spd":48,"spe":48},"learn":[[1,"hidden-power"]],"wild":true,"evolves":[]},
{"id":20103,"name":"Unown D","base":201,"legend":false,"mega":false,"types":["psychic"],"stats":{"hp":48,"atk":72,"def":48,"spa":72,"spd":48,"spe":48},"learn":[[1,"hidden-power"]],"wild":true,"evolves":[]},
{"id":20104,"name":"Unown E","base":201,"legend":false,"mega":false,"types":["psychic"],"stats":{"hp":48,"atk":72,"def":48,"spa":72,"spd":48,"spe":48},"learn":[[1,"hidden-power"]],"wild":true,"evolves":[]},
{"id":20105,"name":"Unown F","base":201,"legend":false,"mega":false,"types":["psychic"],"stats":{"hp":48,"atk":72,"def":48,"spa":72,"spd":48,"spe":48},"learn":[[1,"hidden-power"]],"wild":true,"evolves":[]},
{"id":20106,"name":"Unown G","base":201,"legend":false,"mega":false,"types":["psychic"],"stats":{"hp":48,"atk":72,"def":48,"spa":72,"spd":48,"spe":48},"learn":[[1,"hidden-power"]],"wild":true,"evolves":[]},
{"id":20107,"name":"Unown H","base":201,"legend":false,"mega":false,"types":["psychic"],"stats":{"hp":48,"atk":72,"def":48,"spa":72,"spd":48,"spe":48},"learn":[[1,"hidden-power"]],"wild":true,"evolves":[]},
{"id":20108,"name":"Unown I","base":201,"legend":false,"mega":false,"types":["psychic"],"stats":{"hp":48,"atk":72,"def":48,"spa":72,"spd":48,"spe":48},"learn":[[1,"hidden-power"]],"wild":true,"evolves":[]},
{"id":20109,"name":"Unown J","base":201,"legend":false,"mega":false,"types":["psychic"],"stats":{"hp":48,"atk":72,"def":48,"spa":72,"spd":48,"spe":48},"learn":[[1,"hidden-power"]],"wild":true,"evolves":[]},
{"id":20110,"name":"Unown K","base":201,"legend":false,"mega":false,"types":["psychic"],"stats":{"hp":48,"atk":72,"def":48,"spa":72,"spd":48,"spe":48},"learn":[[1,"hidden-power"]],"wild":true,"evolves":[]},
{"id":20111,"name":"Unown L","base":201,"legend":false,"mega":false,"types":["psychic"],"stats":{"hp":48,"atk":72,"def":48,"spa":72,"spd":48,"spe":48},"learn":[[1,"hidden-power"]],"wild":true,"evolves":[]},
{"id":20112,"name":"Unown M","base":201,"legend":false,"mega":false,"types":["psychic"],"stats":{"hp":48,"atk":72,"def":48,"spa":72,"spd":48,"spe":48},"learn":[[1,"hidden-power"]],"wild":true,"evolves":[]},
{"id":20113,"name":"Unown N","base":201,"legend":false,"mega":false,"types":["psychic"],"stats":{"hp":48,"atk":72,"def":48,"spa":72,"spd":48,"spe":48},"learn":[[1,"hidden-power"]],"wild":true,"evolves":[]},
{"id":20114,"name":"Unown O","base":201,"legend":false,"mega":false,"types":["psychic"],"stats":{"hp":48,"atk":72,"def":48,"spa":72,"spd":48,"spe":48},"learn":[[1,"hidden-power"]],"wild":true,"evolves":[]},
{"id":20115,"name":"Unown P","base":201,"legend":false,"mega":false,"types":["psychic"],"stats":{"hp":48,"atk":72,"def":48,"spa":72,"spd":48,"spe":48},"learn":[[1,"hidden-power"]],"wild":true,"evolves":[]},
{"id":20116,"name":"Unown Q","base":201,"legend":false,"mega":false,"types":["psychic"],"stats":{"hp":48,"atk":72,"def":48,"spa":72,"spd":48,"spe":48},"learn":[[1,"hidden-power"]],"wild":true,"evolves":[]},
{"id":20117,"name":"Unown R","base":201,"legend":false,"mega":false,"types":["psychic"],"stats":{"hp":48,"atk":72,"def":48,"spa":72,"spd":48,"spe":48},"learn":[[1,"hidden-power"]],"wild":true,"evolves":[]},
{"id":20118,"name":"Unown S","base":201,"legend":false,"mega":false,"types":["psychic"],"stats":{"hp":48,"atk":72,"def":48,"spa":72,"spd":48,"spe":48},"learn":[[1,"hidden-power"]],"wild":true,"evolves":[]},
{"id":20119,"name":"Unown T","base":201,"legend":false,"mega":false,"types":["psychic"],"stats":{"hp":48,"atk":72,"def":48,"spa":72,"spd":48,"spe":48},"learn":[[1,"hidden-power"]],"wild":true,"evolves":[]},
{"id":20120,"name":"Unown U","base":201,"legend":false,"mega":false,"types":["psychic"],"stats":{"hp":48,"atk":72,"def":48,"spa":72,"spd":48,"spe":48},"learn":[[1,"hidden-power"]],"wild":true,"evolves":[]},
{"id":20121,"name":"Unown V","base":201,"legend":false,"mega":false,"types":["psychic"],"stats":{"hp":48,"atk":72,"def":48,"spa":72,"spd":48,"spe":48},"learn":[[1,"hidden-power"]],"wild":true,"evolves":[]},
{"id":20122,"name":"Unown W","base":201,"legend":false,"mega":false,"types":["psychic"],"stats":{"hp":48,"atk":72,"def":48,"spa":72,"spd":48,"spe":48},"learn":[[1,"hidden-power"]],"wild":true,"evolves":[]},
{"id":20123,"name":"Unown X","base":201,"legend":false,"mega":false,"types":["psychic"],"stats":{"hp":48,"atk":72,"def":48,"spa":72,"spd":48,"spe":48},"learn":[[1,"hidden-power"]],"wild":true,"evolves":[]},
{"id":20124,"name":"Unown Y","base":201,"legend":false,"mega":false,"types":["psychic"],"stats":{"hp":48,"atk":72,"def":48,"spa":72,"spd":48,"spe":48},"learn":[[1,"hidden-power"]],"wild":true,"evolves":[]},
{"id":20125,"name":"Unown Z","base":201,"legend":false,"mega":false,"types":["psychic"],"stats":{"hp":48,"atk":72,"def":48,"spa":72,"spd":48,"spe":48},"learn":[[1,"hidden-power"]],"wild":true,"evolves":[]},
{"id":20126,"name":"Unown !","base":201,"legend":false,"mega":false,"types":["psychic"],"stats":{"hp":48,"atk":72,"def":48,"spa":72,"spd":48,"spe":48},"learn":[[1,"hidden-power"]],"wild":true,"evolves":[]},
{"id":20127,"name":"Unown ?","base":201,"legend":false,"mega":false,"types":["psychic"],"stats":{"hp":48,"atk":72,"def":48,"spa":72,"spd":48,"spe":48},"learn":[[1,"hidden-power"]],"wild":true,"evolves":[]},
{"id":35101,"name":"Castform (Sunny Form)","base":351,"legend":false,"mega":false,"types":["fire"],"stats":{"hp":70,"atk":70,"def":70,"spa":70,"spd":70,"spe":70},"learn":[[1,"tackle"],[10,"ember"],[15,"water-gun"],[19,"powder-snow"],[23,"headbutt"],[35,"hydro-pump"],[55,"blizzard"],[65,"fire-blast"],[69,"hurricane"]],"wild":true,"evolves":[]},
{"id":35102,"name":"Castform (Rainy Form)","base":351,"legend":false,"mega":false,"types":["water"],"stats":{"hp":70,"atk":70,"def":70,"spa":70,"spd":70,"spe":70},"learn":[[1,"tackle"],[10,"ember"],[15,"water-gun"],[20,"powder-snow"],[24,"headbutt"],[35,"hydro-pump"],[55,"blizzard"],[65,"fire-blast"],[69,"hurricane"]],"wild":true,"evolves":[]},
{"id":35103,"name":"Castform (Snowy Form)","base":351,"legend":false,"mega":false,"types":["ice"],"stats":{"hp":70,"atk":70,"def":70,"spa":70,"spd":70,"spe":70},"learn":[[1,"tackle"],[10,"ember"],[14,"water-gun"],[19,"powder-snow"],[24,"headbutt"],[35,"hydro-pump"],[55,"blizzard"],[65,"fire-blast"],[70,"hurricane"]],"wild":true,"evolves":[]},
{"id":38601,"name":"Deoxys (Attack Forme)","base":386,"legend":true,"mega":false,"types":["psychic"],"stats":{"hp":50,"atk":180,"def":20,"spa":180,"spd":20,"spe":150},"learn":[[1,"wrap"],[7,"night-shade"],[15,"stored-power"],[19,"psybeam"],[23,"knock-off"],[28,"psyshock"],[33,"psychic"],[51,"hyper-beam"],[71,"psycho-boost"]],"wild":false,"evolves":[]},
{"id":38602,"name":"Deoxys (Defense Forme)","base":386,"legend":true,"mega":false,"types":["psychic"],"stats":{"hp":50,"atk":70,"def":160,"spa":70,"spd":160,"spe":90},"learn":[[1,"wrap"],[7,"night-shade"],[15,"stored-power"],[20,"psybeam"],[24,"knock-off"],[28,"psyshock"],[33,"psychic"],[51,"hyper-beam"],[71,"psycho-boost"]],"wild":false,"evolves":[]},
{"id":38603,"name":"Deoxys (Speed Forme)","base":386,"legend":true,"mega":false,"types":["psychic"],"stats":{"hp":50,"atk":95,"def":90,"spa":95,"spd":90,"spe":180},"learn":[[1,"wrap"],[7,"night-shade"],[15,"stored-power"],[20,"psybeam"],[25,"knock-off"],[29,"psyshock"],[33,"psychic"],[51,"hyper-beam"],[71,"psycho-boost"]],"wild":false,"evolves":[]},
{"id":41201,"name":"Burmy (Sandy Cloak)","base":412,"legend":false,"mega":false,"types":["bug"],"stats":{"hp":40,"atk":29,"def":45,"spa":29,"spd":45,"spe":36},"learn":[[10,"tackle"],[15,"bug-bite"],[20,"hidden-power"]],"wild":true,"evolves":[41301,414]},
{"id":41202,"name":"Burmy (Trash Cloak)","base":412,"legend":false,"mega":false,"types":["bug"],"stats":{"hp":40,"atk":29,"def":45,"spa":29,"spd":45,"spe":36},"learn":[[10,"tackle"],[15,"bug-bite"],[20,"hidden-power"]],"wild":true,"evolves":[41302,414]},
{"id":41301,"name":"Wormadam (Sandy Cloak)","base":413,"legend":false,"mega":false,"types":["bug","ground"],"stats":{"hp":60,"atk":79,"def":105,"spa":59,"spd":85,"spe":36},"learn":[[10,"tackle"],[15,"struggle-bug"],[20,"grass-knot"],[24,"bug-bite"],[28,"hidden-power"],[33,"confusion"],[38,"razor-leaf"],[42,"giga-drain"],[47,"psybeam"],[52,"flail"],[56,"psychic"],[60,"energy-ball"],[65,"bug-buzz"],[70,"leaf-storm"]],"wild":true,"evolves":[]},
{"id":41302,"name":"Wormadam (Trash Cloak)","base":413,"legend":false,"mega":false,"types":["bug","steel"],"stats":{"hp":60,"atk":69,"def":95,"spa":69,"spd":95,"spe":36},"learn":[[10,"tackle"],[15,"struggle-bug"],[20,"grass-knot"],[25,"bug-bite"],[29,"hidden-power"],[34,"confusion"],[39,"razor-leaf"],[43,"giga-drain"],[47,"psybeam"],[52,"flail"],[57,"psychic"],[61,"energy-ball"],[65,"bug-buzz"],[70,"leaf-storm"]],"wild":true,"evolves":[]},
{"id":42101,"name":"Cherrim (Sunshine Form)","base":421,"legend":false,"mega":false,"types":["grass"],"stats":{"hp":70,"atk":60,"def":70,"spa":87,"spd":78,"spe":85},"learn":[[1,"tackle"],[6,"leafage"],[15,"grass-knot"],[20,"magical-leaf"],[30,"giga-drain"],[35,"take-down"],[54,"solar-beam"]],"wild":true,"evolves":[]},
{"id":42201,"name":"Shellos (East Sea)","base":422,"legend":false,"mega":false,"types":["water"],"stats":{"hp":76,"atk":48,"def":48,"spa":57,"spd":62,"spe":34},"learn":[[1,"mud-slap"],[5,"water-gun"],[11,"mud-bomb"],[16,"water-pulse"],[20,"brine"],[24,"hidden-power"],[29,"ancient-power"],[34,"body-slam"],[38,"waterfall"],[42,"scald"],[47,"muddy-water"],[51,"earth-power"],[55,"hydro-pump"]],"wild":true,"evolves":[42301]},
{"id":42301,"name":"Gastrodon (East Sea)","base":423,"legend":false,"mega":false,"types":["water","ground"],"stats":{"hp":111,"atk":83,"def":68,"spa":92,"spd":82,"spe":39},"learn":[[1,"mud-slap"],[5,"water-gun"],[11,"mud-bomb"],[16,"water-pulse"],[20,"brine"],[24,"hidden-power"],[29,"ancient-power"],[34,"body-slam"],[38,"stomping-tantrum"],[42,"dig"],[47,"waterfall"],[52,"scald"],[56,"muddy-water"],[60,"earth-power"],[65,"earthquake"],[70,"hydro-pump"]],"wild":true,"evolves":[]},
{"id":47901,"name":"Rotom (Heat Form)","base":479,"legend":false,"mega":false,"types":["electric","fire"],"stats":{"hp":50,"atk":65,"def":107,"spa":105,"spd":107,"spe":86},"learn":[[1,"astonish"],[5,"thunder-shock"],[10,"confuse-ray"],[15,"charge-beam"],[19,"electroweb"],[23,"night-shade"],[28,"electro-ball"],[33,"thunder-wave"],[37,"ominous-wind"],[41,"shock-wave"],[46,"volt-switch"],[51,"shadow-ball"],[55,"thunderbolt"],[59,"uproar"],[65,"thunder"],[85,"overheat"]],"wild":true,"evolves":[]},
{"id":47902,"name":"Rotom (Wash Form)","base":479,"legend":false,"mega":false,"types":["electric","water"],"stats":{"hp":50,"atk":65,"def":107,"spa":105,"spd":107,"spe":86},"learn":[[1,"astonish"],[5,"thunder-shock"],[10,"confuse-ray"],[15,"charge-beam"],[20,"electroweb"],[24,"night-shade"],[28,"electro-ball"],[33,"thunder-wave"],[38,"ominous-wind"],[42,"shock-wave"],[46,"volt-switch"],[51,"shadow-ball"],[56,"thunderbolt"],[60,"uproar"],[65,"thunder"],[70,"hydro-pump"]],"wild":true,"evolves":[]},
{"id":47903,"name":"Rotom (Frost Form)","base":479,"legend":false,"mega":false,"types":["electric","ice"],"stats":{"hp":50,"atk":65,"def":107,"spa":105,"spd":107,"spe":86},"learn":[[1,"astonish"],[6,"thunder-shock"],[10,"confuse-ray"],[15,"charge-beam"],[20,"electroweb"],[25,"night-shade"],[29,"electro-ball"],[33,"thunder-wave"],[38,"ominous-wind"],[43,"shock-wave"],[47,"volt-switch"],[51,"shadow-ball"],[56,"thunderbolt"],[61,"uproar"],[65,"thunder"],[70,"blizzard"]],"wild":true,"evolves":[]},
{"id":47904,"name":"Rotom (Fan Form)","base":479,"legend":false,"mega":false,"types":["electric","flying"],"stats":{"hp":50,"atk":65,"def":107,"spa":105,"spd":107,"spe":86},"learn":[[1,"astonish"],[6,"thunder-shock"],[11,"confuse-ray"],[15,"charge-beam"],[19,"electroweb"],[24,"night-shade"],[29,"electro-ball"],[33,"thunder-wave"],[37,"ominous-wind"],[42,"shock-wave"],[47,"volt-switch"],[51,"shadow-ball"],[56,"thunderbolt"],[61,"air-slash"],[65,"uproar"],[69,"thunder"]],"wild":true,"evolves":[]},
{"id":47905,"name":"Rotom (Mow Form)","base":479,"legend":false,"mega":false,"types":["electric","grass"],"stats":{"hp":50,"atk":65,"def":107,"spa":105,"spd":107,"spe":86},"learn":[[1,"astonish"],[5,"thunder-shock"],[10,"confuse-ray"],[15,"charge-beam"],[19,"electroweb"],[23,"night-shade"],[28,"electro-ball"],[33,"thunder-wave"],[37,"ominous-wind"],[42,"shock-wave"],[47,"volt-switch"],[51,"shadow-ball"],[55,"thunderbolt"],[60,"uproar"],[65,"thunder"],[85,"leaf-storm"]],"wild":true,"evolves":[]},
{"id":48701,"name":"Giratina (Origin Forme)","base":487,"legend":true,"mega":false,"types":["ghost","dragon"],"stats":{"hp":150,"atk":120,"def":100,"spa":120,"spd":100,"spe":90},"learn":[[1,"shadow-sneak"],[6,"ominous-wind"],[10,"dragon-breath"],[15,"ancient-power"],[21,"hex"],[28,"slash"],[32,"shadow-ball"],[45,"dragon-pulse"],[50,"phantom-force"],[56,"aura-sphere"],[65,"poltergeist"],[70,"earth-power"],[85,"shadow-force"],[89,"outrage"],[94,"draco-meteor"]],"wild":false,"evolves":[]},
{"id":49201,"name":"Shaymin (Sky Forme)","base":492,"legend":true,"mega":false,"types":["grass","flying"],"stats":{"hp":100,"atk":103,"def":75,"spa":120,"spd":75,"spe":127},"learn":[[10,"magical-leaf"],[30,"bullet-seed"],[35,"seed-bomb"],[40,"giga-drain"],[45,"petal-blizzard"],[49,"play-rough"],[54,"air-slash"],[70,"energy-ball"],[82,"sweet-kiss"],[87,"solar-beam"],[92,"seed-flare"],[100,"leaf-storm"]],"wild":false,"evolves":[]},
{"id":49301,"name":"Arceus (Fire)","base":493,"legend":true,"mega":false,"types":["fire"],"stats":{"hp":120,"atk":120,"def":120,"spa":120,"spd":120,"spe":120},"learn":[[1,"seismic-toss"],[15,"echoed-voice"],[20,"cut"],[25,"swift"],[29,"earth-power"],[33,"hyper-voice"],[50,"hyper-beam"],[70,"future-sight"],[90,"judgment-fire"]],"wild":false,"evolves":[]},
{"id":49302,"name":"Arceus (Water)","base":493,"legend":true,"mega":false,"types":["water"],"stats":{"hp":120,"atk":120,"def":120,"spa":120,"spd":120,"spe":120},"learn":[[1,"seismic-toss"],[15,"echoed-voice"],[19,"cut"],[24,"swift"],[29,"earth-power"],[33,"hyper-voice"],[50,"hyper-beam"],[70,"future-sight"],[90,"judgment-water"]],"wild":false,"evolves":[]},
{"id":49303,"name":"Arceus (Grass)","base":493,"legend":true,"mega":false,"types":["grass"],"stats":{"hp":120,"atk":120,"def":120,"spa":120,"spd":120,"spe":120},"learn":[[1,"seismic-toss"],[15,"echoed-voice"],[19,"cut"],[23,"swift"],[28,"earth-power"],[33,"hyper-voice"],[50,"hyper-beam"],[70,"future-sight"],[90,"judgment-grass"]],"wild":false,"evolves":[]},
{"id":49304,"name":"Arceus (Electric)","base":493,"legend":true,"mega":false,"types":["electric"],"stats":{"hp":120,"atk":120,"def":120,"spa":120,"spd":120,"spe":120},"learn":[[1,"seismic-toss"],[15,"echoed-voice"],[20,"cut"],[24,"swift"],[28,"earth-power"],[33,"hyper-voice"],[50,"hyper-beam"],[70,"future-sight"],[90,"judgment-electric"]],"wild":false,"evolves":[]},
{"id":49305,"name":"Arceus (Ice)","base":493,"legend":true,"mega":false,"types":["ice"],"stats":{"hp":120,"atk":120,"def":120,"spa":120,"spd":120,"spe":120},"learn":[[1,"seismic-toss"],[15,"echoed-voice"],[20,"cut"],[25,"swift"],[29,"earth-power"],[33,"hyper-voice"],[50,"hyper-beam"],[70,"future-sight"],[90,"judgment-ice"]],"wild":false,"evolves":[]},
{"id":49306,"name":"Arceus (Fighting)","base":493,"legend":true,"mega":false,"types":["fighting"],"stats":{"hp":120,"atk":120,"def":120,"spa":120,"spd":120,"spe":120},"learn":[[1,"seismic-toss"],[15,"echoed-voice"],[19,"cut"],[24,"swift"],[29,"earth-power"],[33,"hyper-voice"],[50,"hyper-beam"],[70,"future-sight"],[90,"judgment-fighting"]],"wild":false,"evolves":[]},
{"id":49307,"name":"Arceus (Poison)","base":493,"legend":true,"mega":false,"types":["poison"],"stats":{"hp":120,"atk":120,"def":120,"spa":120,"spd":120,"spe":120},"learn":[[1,"seismic-toss"],[15,"echoed-voice"],[19,"cut"],[24,"swift"],[29,"earth-power"],[33,"hyper-voice"],[50,"hyper-beam"],[70,"future-sight"],[90,"judgment-poison"]],"wild":false,"evolves":[]},
{"id":49308,"name":"Arceus (Ground)","base":493,"legend":true,"mega":false,"types":["ground"],"stats":{"hp":120,"atk":120,"def":120,"spa":120,"spd":120,"spe":120},"learn":[[1,"seismic-toss"],[15,"echoed-voice"],[19,"cut"],[23,"swift"],[28,"earth-power"],[33,"hyper-voice"],[50,"hyper-beam"],[70,"future-sight"],[90,"judgment-ground"]],"wild":false,"evolves":[]},
{"id":49309,"name":"Arceus (Flying)","base":493,"legend":true,"mega":false,"types":["flying"],"stats":{"hp":120,"atk":120,"def":120,"spa":120,"spd":120,"spe":120},"learn":[[1,"seismic-toss"],[15,"echoed-voice"],[20,"cut"],[24,"swift"],[28,"earth-power"],[33,"hyper-voice"],[50,"hyper-beam"],[70,"future-sight"],[90,"judgment-flying"]],"wild":false,"evolves":[]},
{"id":49310,"name":"Arceus (Psychic)","base":493,"legend":true,"mega":false,"types":["psychic"],"stats":{"hp":120,"atk":120,"def":120,"spa":120,"spd":120,"spe":120},"learn":[[1,"seismic-toss"],[15,"echoed-voice"],[20,"cut"],[25,"swift"],[29,"earth-power"],[33,"hyper-voice"],[50,"hyper-beam"],[70,"judgment-psychic"],[90,"future-sight"]],"wild":false,"evolves":[]},
{"id":49311,"name":"Arceus (Bug)","base":493,"legend":true,"mega":false,"types":["bug"],"stats":{"hp":120,"atk":120,"def":120,"spa":120,"spd":120,"spe":120},"learn":[[1,"seismic-toss"],[15,"echoed-voice"],[19,"cut"],[24,"swift"],[29,"earth-power"],[33,"hyper-voice"],[50,"hyper-beam"],[70,"future-sight"],[90,"judgment-bug"]],"wild":false,"evolves":[]},
{"id":49312,"name":"Arceus (Rock)","base":493,"legend":true,"mega":false,"types":["rock"],"stats":{"hp":120,"atk":120,"def":120,"spa":120,"spd":120,"spe":120},"learn":[[1,"seismic-toss"],[15,"echoed-voice"],[19,"cut"],[23,"swift"],[28,"earth-power"],[33,"hyper-voice"],[50,"hyper-beam"],[70,"future-sight"],[90,"judgment-rock"]],"wild":false,"evolves":[]},
{"id":49313,"name":"Arceus (Ghost)","base":493,"legend":true,"mega":false,"types":["ghost"],"stats":{"hp":120,"atk":120,"def":120,"spa":120,"spd":120,"spe":120},"learn":[[1,"seismic-toss"],[15,"echoed-voice"],[20,"cut"],[24,"swift"],[29,"earth-power"],[34,"hyper-voice"],[50,"hyper-beam"],[70,"future-sight"],[90,"judgment-ghost"]],"wild":false,"evolves":[]},
{"id":49314,"name":"Arceus (Dragon)","base":493,"legend":true,"mega":false,"types":["dragon"],"stats":{"hp":120,"atk":120,"def":120,"spa":120,"spd":120,"spe":120},"learn":[[1,"seismic-toss"],[15,"echoed-voice"],[20,"cut"],[24,"swift"],[28,"earth-power"],[33,"hyper-voice"],[50,"hyper-beam"],[70,"future-sight"],[90,"judgment-dragon"]],"wild":false,"evolves":[]},
{"id":49315,"name":"Arceus (Dark)","base":493,"legend":true,"mega":false,"types":["dark"],"stats":{"hp":120,"atk":120,"def":120,"spa":120,"spd":120,"spe":120},"learn":[[1,"seismic-toss"],[15,"echoed-voice"],[20,"cut"],[25,"swift"],[29,"earth-power"],[33,"hyper-voice"],[50,"hyper-beam"],[70,"future-sight"],[90,"judgment-dark"]],"wild":false,"evolves":[]},
{"id":49316,"name":"Arceus (Steel)","base":493,"legend":true,"mega":false,"types":["steel"],"stats":{"hp":120,"atk":120,"def":120,"spa":120,"spd":120,"spe":120},"learn":[[1,"seismic-toss"],[15,"echoed-voice"],[19,"cut"],[24,"swift"],[29,"earth-power"],[33,"hyper-voice"],[50,"hyper-beam"],[70,"future-sight"],[90,"judgment-steel"]],"wild":false,"evolves":[]},
{"id":49317,"name":"Arceus (Fairy)","base":493,"legend":true,"mega":false,"types":["fairy"],"stats":{"hp":120,"atk":120,"def":120,"spa":120,"spd":120,"spe":120},"learn":[[1,"seismic-toss"],[15,"echoed-voice"],[19,"cut"],[23,"swift"],[28,"earth-power"],[33,"hyper-voice"],[50,"hyper-beam"],[70,"future-sight"],[90,"judgment-fairy"]],"wild":false,"evolves":[]},
{"id":52101,"name":"Unfezant (Female)","base":521,"legend":false,"mega":false,"types":["normal","flying"],"stats":{"hp":80,"atk":115,"def":80,"spa":65,"spd":55,"spe":93},"learn":[[1,"gust"],[8,"quick-attack"],[15,"aerial-ace"],[30,"secret-power"],[50,"sky-attack"]],"wild":true,"evolves":[]},
{"id":55001,"name":"Basculin (Blue-Striped Form)","base":550,"legend":false,"mega":false,"types":["water"],"stats":{"hp":70,"atk":92,"def":65,"spa":80,"spd":55,"spe":98},"learn":[[1,"water-gun"],[5,"uproar"],[9,"flail"],[14,"aqua-jet"],[19,"chilling-water"],[23,"water-pulse"],[27,"flip-turn"],[32,"bite"],[37,"waterfall"],[41,"crunch"],[45,"take-down"],[56,"wave-crash"],[76,"thrash"],[85,"head-smash"]],"wild":true,"evolves":[]},
{"id":55501,"name":"Darmanitan (Zen Mode)","base":555,"legend":false,"mega":false,"types":["fire","psychic"],"stats":{"hp":105,"atk":30,"def":105,"spa":140,"spd":105,"spe":55},"learn":[[1,"confusion"],[12,"incinerate"],[20,"flame-burst"],[25,"psybeam"],[29,"extrasensory"],[33,"uproar"],[38,"flamethrower"],[44,"psychic"],[64,"fire-blast"],[84,"focus-blast"]],"wild":true,"evolves":[]},
{"id":58501,"name":"Deerling (Summer Form)","base":585,"legend":false,"mega":false,"types":["normal","grass"],"stats":{"hp":60,"atk":60,"def":50,"spa":40,"spd":50,"spe":75},"learn":[[1,"tackle"],[10,"double-kick"],[15,"trailblaze"],[20,"grassy-glide"],[25,"feint-attack"],[29,"bullet-seed"],[33,"take-down"],[38,"zen-headbutt"],[43,"seed-bomb"],[50,"jump-kick"],[70,"double-edge"],[85,"leaf-storm"]],"wild":true,"evolves":[58601]},
{"id":58502,"name":"Deerling (Autumn Form)","base":585,"legend":false,"mega":false,"types":["normal","grass"],"stats":{"hp":60,"atk":60,"def":50,"spa":40,"spd":50,"spe":75},"learn":[[1,"tackle"],[10,"double-kick"],[15,"trailblaze"],[19,"grassy-glide"],[24,"feint-attack"],[29,"bullet-seed"],[33,"take-down"],[38,"zen-headbutt"],[43,"seed-bomb"],[50,"jump-kick"],[70,"double-edge"],[85,"leaf-storm"]],"wild":true,"evolves":[58602]},
{"id":58503,"name":"Deerling (Winter Form)","base":585,"legend":false,"mega":false,"types":["normal","grass"],"stats":{"hp":60,"atk":60,"def":50,"spa":40,"spd":50,"spe":75},"learn":[[1,"tackle"],[10,"double-kick"],[15,"trailblaze"],[19,"grassy-glide"],[24,"feint-attack"],[29,"bullet-seed"],[33,"take-down"],[37,"zen-headbutt"],[42,"seed-bomb"],[50,"jump-kick"],[70,"double-edge"],[85,"leaf-storm"]],"wild":true,"evolves":[58603]},
{"id":58601,"name":"Sawsbuck (Summer Form)","base":586,"legend":false,"mega":false,"types":["normal","grass"],"stats":{"hp":80,"atk":100,"def":70,"spa":60,"spd":70,"spe":95},"learn":[[1,"tackle"],[10,"double-kick"],[15,"cut"],[20,"trailblaze"],[25,"grassy-glide"],[29,"feint-attack"],[33,"horn-leech"],[38,"bullet-seed"],[43,"take-down"],[47,"zen-headbutt"],[51,"seed-bomb"],[56,"petal-blizzard"],[65,"jump-kick"],[85,"double-edge"]],"wild":true,"evolves":[]},
{"id":58602,"name":"Sawsbuck (Autumn Form)","base":586,"legend":false,"mega":false,"types":["normal","grass"],"stats":{"hp":80,"atk":100,"def":70,"spa":60,"spd":70,"spe":95},"learn":[[1,"tackle"],[10,"double-kick"],[15,"cut"],[19,"trailblaze"],[24,"grassy-glide"],[29,"feint-attack"],[33,"horn-leech"],[37,"bullet-seed"],[42,"take-down"],[47,"zen-headbutt"],[51,"seed-bomb"],[55,"petal-blizzard"],[65,"jump-kick"],[85,"double-edge"]],"wild":true,"evolves":[]},
{"id":58603,"name":"Sawsbuck (Winter Form)","base":586,"legend":false,"mega":false,"types":["normal","grass"],"stats":{"hp":80,"atk":100,"def":70,"spa":60,"spd":70,"spe":95},"learn":[[1,"tackle"],[10,"double-kick"],[15,"cut"],[19,"trailblaze"],[23,"grassy-glide"],[28,"feint-attack"],[33,"horn-leech"],[37,"bullet-seed"],[41,"take-down"],[46,"zen-headbutt"],[51,"seed-bomb"],[55,"petal-blizzard"],[65,"jump-kick"],[85,"double-edge"]],"wild":true,"evolves":[]},
{"id":59201,"name":"Frillish (Female)","base":592,"legend":false,"mega":false,"types":["water","ghost"],"stats":{"hp":55,"atk":40,"def":50,"spa":65,"spd":85,"spe":40},"learn":[[1,"absorb"],[5,"water-gun"],[9,"poison-sting"],[14,"night-shade"],[19,"water-pulse"],[23,"bubble-beam"],[27,"hex"],[32,"scald"],[37,"shadow-ball"],[52,"hydro-pump"],[72,"water-spout"]],"wild":true,"evolves":[59301]},
{"id":59301,"name":"Jellicent (Female)","base":593,"legend":false,"mega":false,"types":["water","ghost"],"stats":{"hp":100,"atk":60,"def":70,"spa":85,"spd":105,"spe":60},"learn":[[1,"absorb"],[5,"water-gun"],[9,"poison-sting"],[14,"night-shade"],[19,"water-pulse"],[23,"bubble-beam"],[27,"hex"],[32,"scald"],[37,"shadow-ball"],[52,"hydro-pump"],[72,"water-spout"]],"wild":true,"evolves":[]},
{"id":64101,"name":"Tornadus (Therian Forme)","base":641,"legend":true,"mega":false,"types":["flying"],"stats":{"hp":79,"atk":100,"def":80,"spa":110,"spd":90,"spe":121},"learn":[[1,"astonish"],[5,"gust"],[13,"revenge"],[18,"acrobatics"],[23,"bite"],[27,"aerial-ace"],[31,"air-cutter"],[36,"air-slash"],[41,"crunch"],[45,"extrasensory"],[50,"fly"],[55,"uproar"],[65,"hammer-arm"],[69,"bleakwind-storm"],[74,"dark-pulse"],[79,"hurricane"],[85,"thrash"]],"wild":false,"evolves":[]},
{"id":64201,"name":"Thundurus (Therian Forme)","base":642,"legend":true,"mega":false,"types":["electric","flying"],"stats":{"hp":79,"atk":105,"def":70,"spa":145,"spd":80,"spe":101},"learn":[[1,"astonish"],[5,"thunder-shock"],[13,"revenge"],[18,"acrobatics"],[23,"bite"],[27,"sky-drop"],[31,"charge-beam"],[36,"electroweb"],[41,"electro-ball"],[45,"shock-wave"],[49,"volt-switch"],[54,"crunch"],[59,"fly"],[63,"discharge"],[67,"thunderbolt"],[72,"uproar"],[77,"hammer-arm"],[81,"wildbolt-storm"],[85,"dark-pulse"],[90,"thunder"]],"wild":false,"evolves":[]},
{"id":64501,"name":"Landorus (Therian Forme)","base":645,"legend":true,"mega":false,"types":["ground","flying"],"stats":{"hp":89,"atk":145,"def":90,"spa":105,"spd":80,"spe":91},"learn":[[1,"sand-tomb"],[6,"mud-shot"],[11,"smack-down"],[15,"scorching-sands"],[20,"rock-tomb"],[30,"bulldoze"],[35,"sandsear-storm"],[39,"rock-slide"],[45,"extrasensory"],[50,"fly"],[65,"stomping-tantrum"],[69,"dig"],[73,"stone-edge"],[78,"hammer-arm"],[83,"earthquake"],[87,"outrage"]],"wild":false,"evolves":[]},
{"id":64601,"name":"Black Kyurem","base":646,"legend":true,"mega":false,"types":["dragon","ice"],"stats":{"hp":125,"atk":170,"def":100,"spa":120,"spd":90,"spe":95},"learn":[[1,"dragon-breath"],[5,"ancient-power"],[10,"glaciate"],[15,"slash"],[24,"dragon-pulse"],[30,"freeze-dry"],[50,"fusion-bolt"],[65,"icicle-spear"],[80,"blizzard"],[85,"draco-meteor"],[90,"outrage"],[94,"freeze-shock"]],"wild":false,"evolves":[]},
{"id":64602,"name":"White Kyurem","base":646,"legend":true,"mega":false,"types":["dragon","ice"],"stats":{"hp":125,"atk":120,"def":90,"spa":170,"spd":100,"spe":95},"learn":[[1,"dragon-breath"],[5,"ancient-power"],[9,"glaciate"],[14,"slash"],[24,"dragon-pulse"],[32,"freeze-dry"],[40,"hyper-voice"],[60,"fusion-flare"],[65,"ice-beam"],[80,"blizzard"],[85,"draco-meteor"],[90,"ice-burn"]],"wild":false,"evolves":[]},
{"id":64801,"name":"Meloetta (Pirouette Forme)","base":648,"legend":true,"mega":false,"types":["normal","fighting"],"stats":{"hp":100,"atk":128,"def":90,"spa":77,"spd":77,"spe":128},"learn":[[1,"confusion"],[5,"round"],[9,"quick-attack"],[14,"sing"],[21,"acrobatics"],[30,"relic-song"],[34,"psyshock"],[43,"u-turn"],[50,"tera-blast"],[54,"wake-up-slap"],[59,"psychic"],[64,"hyper-voice"],[84,"close-combat"]],"wild":false,"evolves":[]},
{"id":64901,"name":"Genesect (Douse Drive)","base":649,"legend":true,"mega":false,"types":["bug","steel"],"stats":{"hp":71,"atk":120,"def":95,"spa":120,"spd":95,"spe":99},"learn":[[1,"quick-attack"],[5,"fury-cutter"],[14,"metal-claw"],[19,"struggle-bug"],[24,"magnet-bomb"],[28,"flame-charge"],[32,"slash"],[37,"u-turn"],[42,"leech-life"],[46,"flash-cannon"],[50,"tri-attack"],[56,"bug-buzz"],[73,"hyper-beam"],[85,"zap-cannon"],[89,"techno-blast-water"],[91,"self-destruct"]],"wild":false,"evolves":[]},
{"id":64902,"name":"Genesect (Shock Drive)","base":649,"legend":true,"mega":false,"types":["bug","steel"],"stats":{"hp":71,"atk":120,"def":95,"spa":120,"spd":95,"spe":99},"learn":[[1,"quick-attack"],[6,"fury-cutter"],[14,"metal-claw"],[18,"struggle-bug"],[23,"magnet-bomb"],[28,"flame-charge"],[32,"slash"],[36,"u-turn"],[41,"leech-life"],[46,"flash-cannon"],[50,"tri-attack"],[56,"bug-buzz"],[73,"hyper-beam"],[85,"zap-cannon"],[89,"techno-blast-electric"],[91,"self-destruct"]],"wild":false,"evolves":[]},
{"id":64903,"name":"Genesect (Burn Drive)","base":649,"legend":true,"mega":false,"types":["bug","steel"],"stats":{"hp":71,"atk":120,"def":95,"spa":120,"spd":95,"spe":99},"learn":[[1,"quick-attack"],[6,"fury-cutter"],[14,"metal-claw"],[18,"struggle-bug"],[22,"magnet-bomb"],[28,"flame-charge"],[33,"slash"],[37,"u-turn"],[41,"leech-life"],[46,"flash-cannon"],[51,"tri-attack"],[56,"bug-buzz"],[73,"hyper-beam"],[85,"zap-cannon"],[89,"techno-blast-fire"],[91,"self-destruct"]],"wild":false,"evolves":[]},
{"id":64904,"name":"Genesect (Chill Drive)","base":649,"legend":true,"mega":false,"types":["bug","steel"],"stats":{"hp":71,"atk":120,"def":95,"spa":120,"spd":95,"spe":99},"learn":[[1,"quick-attack"],[5,"fury-cutter"],[14,"metal-claw"],[19,"struggle-bug"],[23,"magnet-bomb"],[28,"flame-charge"],[33,"slash"],[38,"u-turn"],[42,"leech-life"],[46,"flash-cannon"],[51,"tri-attack"],[56,"bug-buzz"],[73,"hyper-beam"],[85,"zap-cannon"],[90,"techno-blast-ice"],[91,"self-destruct"]],"wild":false,"evolves":[]},
{"id":66601,"name":"Vivillon (Archipelago Pattern)","base":666,"legend":false,"mega":false,"types":["bug","flying"],"stats":{"hp":80,"atk":52,"def":50,"spa":90,"spd":50,"spe":89},"learn":[[1,"tackle"],[6,"stun-spore"],[11,"gust"],[15,"bug-bite"],[19,"struggle-bug"],[24,"air-cutter"],[29,"psybeam"],[33,"supersonic"],[37,"draining-kiss"],[42,"air-slash"],[47,"bug-buzz"],[55,"hurricane"]],"wild":true,"evolves":[]},
{"id":66602,"name":"Vivillon (Continental Pattern)","base":666,"legend":false,"mega":false,"types":["bug","flying"],"stats":{"hp":80,"atk":52,"def":50,"spa":90,"spd":50,"spe":89},"learn":[[1,"tackle"],[6,"stun-spore"],[11,"gust"],[16,"bug-bite"],[20,"struggle-bug"],[24,"air-cutter"],[29,"psybeam"],[34,"supersonic"],[38,"draining-kiss"],[42,"air-slash"],[47,"bug-buzz"],[55,"hurricane"]],"wild":true,"evolves":[]},
{"id":66603,"name":"Vivillon (Elegant Pattern)","base":666,"legend":false,"mega":false,"types":["bug","flying"],"stats":{"hp":80,"atk":52,"def":50,"spa":90,"spd":50,"spe":89},"learn":[[1,"tackle"],[6,"stun-spore"],[10,"gust"],[15,"bug-bite"],[20,"struggle-bug"],[24,"air-cutter"],[28,"psybeam"],[33,"supersonic"],[37,"draining-kiss"],[41,"air-slash"],[46,"bug-buzz"],[55,"hurricane"]],"wild":true,"evolves":[]},
{"id":66604,"name":"Vivillon (Fancy Pattern)","base":666,"legend":false,"mega":false,"types":["bug","flying"],"stats":{"hp":80,"atk":52,"def":50,"spa":90,"spd":50,"spe":89},"learn":[[1,"tackle"],[6,"stun-spore"],[10,"gust"],[15,"bug-bite"],[20,"struggle-bug"],[24,"air-cutter"],[28,"psybeam"],[33,"supersonic"],[38,"draining-kiss"],[42,"air-slash"],[46,"bug-buzz"],[55,"hurricane"]],"wild":true,"evolves":[]},
{"id":66605,"name":"Vivillon (Garden Pattern)","base":666,"legend":false,"mega":false,"types":["bug","flying"],"stats":{"hp":80,"atk":52,"def":50,"spa":90,"spd":50,"spe":89},"learn":[[1,"tackle"],[6,"stun-spore"],[10,"gust"],[15,"bug-bite"],[20,"struggle-bug"],[25,"air-cutter"],[29,"psybeam"],[33,"supersonic"],[38,"draining-kiss"],[43,"air-slash"],[47,"bug-buzz"],[55,"hurricane"]],"wild":true,"evolves":[]},
{"id":66606,"name":"Vivillon (High Plains Pattern)","base":666,"legend":false,"mega":false,"types":["bug","flying"],"stats":{"hp":80,"atk":52,"def":50,"spa":90,"spd":50,"spe":89},"learn":[[1,"tackle"],[6,"stun-spore"],[11,"gust"],[15,"bug-bite"],[19,"struggle-bug"],[24,"air-cutter"],[29,"psybeam"],[33,"supersonic"],[37,"draining-kiss"],[42,"air-slash"],[47,"bug-buzz"],[55,"hurricane"]],"wild":true,"evolves":[]},
{"id":66607,"name":"Vivillon (Icy Snow Pattern)","base":666,"legend":false,"mega":false,"types":["bug","flying"],"stats":{"hp":80,"atk":52,"def":50,"spa":90,"spd":50,"spe":89},"learn":[[1,"tackle"],[6,"stun-spore"],[11,"gust"],[16,"bug-bite"],[20,"struggle-bug"],[24,"air-cutter"],[29,"psybeam"],[34,"supersonic"],[38,"draining-kiss"],[42,"air-slash"],[47,"bug-buzz"],[55,"hurricane"]],"wild":true,"evolves":[]},
{"id":66608,"name":"Vivillon (Jungle Pattern)","base":666,"legend":false,"mega":false,"types":["bug","flying"],"stats":{"hp":80,"atk":52,"def":50,"spa":90,"spd":50,"spe":89},"learn":[[1,"tackle"],[6,"stun-spore"],[10,"gust"],[15,"bug-bite"],[20,"struggle-bug"],[24,"air-cutter"],[28,"psybeam"],[33,"supersonic"],[38,"draining-kiss"],[42,"air-slash"],[46,"bug-buzz"],[55,"hurricane"]],"wild":true,"evolves":[]},
{"id":66609,"name":"Vivillon (Marine Pattern)","base":666,"legend":false,"mega":false,"types":["bug","flying"],"stats":{"hp":80,"atk":52,"def":50,"spa":90,"spd":50,"spe":89},"learn":[[1,"tackle"],[6,"stun-spore"],[10,"gust"],[15,"bug-bite"],[20,"struggle-bug"],[25,"air-cutter"],[29,"psybeam"],[33,"supersonic"],[38,"draining-kiss"],[42,"air-slash"],[46,"bug-buzz"],[55,"hurricane"]],"wild":true,"evolves":[]},
{"id":66610,"name":"Vivillon (Modern Pattern)","base":666,"legend":false,"mega":false,"types":["bug","flying"],"stats":{"hp":80,"atk":52,"def":50,"spa":90,"spd":50,"spe":89},"learn":[[1,"tackle"],[6,"stun-spore"],[11,"gust"],[15,"bug-bite"],[19,"struggle-bug"],[24,"air-cutter"],[28,"psybeam"],[32,"supersonic"],[37,"draining-kiss"],[42,"air-slash"],[46,"bug-buzz"],[55,"hurricane"]],"wild":true,"evolves":[]},
{"id":66611,"name":"Vivillon (Monsoon Pattern)","base":666,"legend":false,"mega":false,"types":["bug","flying"],"stats":{"hp":80,"atk":52,"def":50,"spa":90,"spd":50,"spe":89},"learn":[[1,"tackle"],[6,"stun-spore"],[11,"gust"],[15,"bug-bite"],[19,"struggle-bug"],[24,"air-cutter"],[29,"psybeam"],[33,"supersonic"],[37,"draining-kiss"],[42,"air-slash"],[47,"bug-buzz"],[55,"hurricane"]],"wild":true,"evolves":[]},
{"id":66612,"name":"Vivillon (Ocean Pattern)","base":666,"legend":false,"mega":false,"types":["bug","flying"],"stats":{"hp":80,"atk":52,"def":50,"spa":90,"spd":50,"spe":89},"learn":[[1,"tackle"],[6,"stun-spore"],[11,"gust"],[16,"bug-bite"],[20,"struggle-bug"],[24,"air-cutter"],[29,"psybeam"],[34,"supersonic"],[38,"draining-kiss"],[42,"air-slash"],[47,"bug-buzz"],[55,"hurricane"]],"wild":true,"evolves":[]},
{"id":66613,"name":"Vivillon (Poké Ball Pattern)","base":666,"legend":false,"mega":false,"types":["bug","flying"],"stats":{"hp":80,"atk":52,"def":50,"spa":90,"spd":50,"spe":89},"learn":[[1,"tackle"],[6,"stun-spore"],[10,"gust"],[15,"bug-bite"],[20,"struggle-bug"],[24,"air-cutter"],[28,"psybeam"],[33,"supersonic"],[38,"draining-kiss"],[42,"air-slash"],[46,"bug-buzz"],[55,"hurricane"]],"wild":true,"evolves":[]},
{"id":66614,"name":"Vivillon (Polar Pattern)","base":666,"legend":false,"mega":false,"types":["bug","flying"],"stats":{"hp":80,"atk":52,"def":50,"spa":90,"spd":50,"spe":89},"learn":[[1,"tackle"],[6,"stun-spore"],[10,"gust"],[15,"bug-bite"],[20,"struggle-bug"],[25,"air-cutter"],[29,"psybeam"],[33,"supersonic"],[38,"draining-kiss"],[43,"air-slash"],[47,"bug-buzz"],[55,"hurricane"]],"wild":true,"evolves":[]},
{"id":66615,"name":"Vivillon (River Pattern)","base":666,"legend":false,"mega":false,"types":["bug","flying"],"stats":{"hp":80,"atk":52,"def":50,"spa":90,"spd":50,"spe":89},"learn":[[1,"tackle"],[6,"stun-spore"],[11,"gust"],[15,"bug-bite"],[19,"struggle-bug"],[24,"air-cutter"],[29,"psybeam"],[33,"supersonic"],[37,"draining-kiss"],[42,"air-slash"],[47,"bug-buzz"],[55,"hurricane"]],"wild":true,"evolves":[]},
{"id":66616,"name":"Vivillon (Sandstorm Pattern)","base":666,"legend":false,"mega":false,"types":["bug","flying"],"stats":{"hp":80,"atk":52,"def":50,"spa":90,"spd":50,"spe":89},"learn":[[1,"tackle"],[6,"stun-spore"],[11,"gust"],[16,"bug-bite"],[20,"struggle-bug"],[24,"air-cutter"],[29,"psybeam"],[34,"supersonic"],[38,"draining-kiss"],[43,"air-slash"],[48,"bug-buzz"],[55,"hurricane"]],"wild":true,"evolves":[]},
{"id":66617,"name":"Vivillon (Savanna Pattern)","base":666,"legend":false,"mega":false,"types":["bug","flying"],"stats":{"hp":80,"atk":52,"def":50,"spa":90,"spd":50,"spe":89},"learn":[[1,"tackle"],[6,"stun-spore"],[10,"gust"],[15,"bug-bite"],[20,"struggle-bug"],[24,"air-cutter"],[29,"psybeam"],[34,"supersonic"],[38,"draining-kiss"],[42,"air-slash"],[47,"bug-buzz"],[55,"hurricane"]],"wild":true,"evolves":[]},
{"id":66618,"name":"Vivillon (Sun Pattern)","base":666,"legend":false,"mega":false,"types":["bug","flying"],"stats":{"hp":80,"atk":52,"def":50,"spa":90,"spd":50,"spe":89},"learn":[[1,"tackle"],[6,"stun-spore"],[10,"gust"],[15,"bug-bite"],[20,"struggle-bug"],[24,"air-cutter"],[28,"psybeam"],[33,"supersonic"],[38,"draining-kiss"],[42,"air-slash"],[46,"bug-buzz"],[55,"hurricane"]],"wild":true,"evolves":[]},
{"id":66619,"name":"Vivillon (Tundra Pattern)","base":666,"legend":false,"mega":false,"types":["bug","flying"],"stats":{"hp":80,"atk":52,"def":50,"spa":90,"spd":50,"spe":89},"learn":[[1,"tackle"],[6,"stun-spore"],[10,"gust"],[15,"bug-bite"],[20,"struggle-bug"],[25,"air-cutter"],[29,"psybeam"],[33,"supersonic"],[38,"draining-kiss"],[43,"air-slash"],[47,"bug-buzz"],[55,"hurricane"]],"wild":true,"evolves":[]},
{"id":66801,"name":"Pyroar (Female)","base":668,"legend":false,"mega":false,"types":["fire","normal"],"stats":{"hp":86,"atk":68,"def":72,"spa":109,"spd":66,"spe":106},"learn":[[1,"tackle"],[5,"ember"],[11,"headbutt"],[16,"swift"],[23,"fire-fang"],[30,"burning-jealousy"],[35,"tera-blast"],[40,"flamethrower"],[44,"crunch"],[48,"heat-wave"],[53,"hyper-voice"],[68,"overheat"]],"wild":true,"evolves":[]},
{"id":66901,"name":"Flabébé (Yellow Flower)","base":669,"legend":false,"mega":false,"types":["fairy"],"stats":{"hp":44,"atk":38,"def":39,"spa":61,"spd":79,"spe":42},"learn":[[1,"tackle"],[5,"vine-whip"],[9,"fairy-wind"],[15,"razor-leaf"],[20,"draining-kiss"],[24,"magical-leaf"],[30,"dazzling-gleam"],[36,"giga-drain"],[41,"moonblast"],[54,"energy-ball"],[74,"petal-dance"]],"wild":true,"evolves":[67001]},
{"id":66902,"name":"Flabébé (Orange Flower)","base":669,"legend":false,"mega":false,"types":["fairy"],"stats":{"hp":44,"atk":38,"def":39,"spa":61,"spd":79,"spe":42},"learn":[[1,"tackle"],[6,"vine-whip"],[10,"fairy-wind"],[15,"razor-leaf"],[20,"draining-kiss"],[24,"magical-leaf"],[30,"dazzling-gleam"],[36,"giga-drain"],[41,"moonblast"],[54,"energy-ball"],[74,"petal-dance"]],"wild":true,"evolves":[67002]},
{"id":66903,"name":"Flabébé (Blue Flower)","base":669,"legend":false,"mega":false,"types":["fairy"],"stats":{"hp":44,"atk":38,"def":39,"spa":61,"spd":79,"spe":42},"learn":[[1,"tackle"],[6,"vine-whip"],[10,"fairy-wind"],[15,"razor-leaf"],[20,"draining-kiss"],[25,"magical-leaf"],[30,"dazzling-gleam"],[36,"giga-drain"],[41,"moonblast"],[54,"energy-ball"],[74,"petal-dance"]],"wild":true,"evolves":[67003]},
{"id":66904,"name":"Flabébé (White Flower)","base":669,"legend":false,"mega":false,"types":["fairy"],"stats":{"hp":44,"atk":38,"def":39,"spa":61,"spd":79,"spe":42},"learn":[[1,"tackle"],[6,"vine-whip"],[11,"fairy-wind"],[15,"razor-leaf"],[19,"draining-kiss"],[24,"magical-leaf"],[30,"dazzling-gleam"],[36,"giga-drain"],[41,"moonblast"],[54,"energy-ball"],[74,"petal-dance"]],"wild":true,"evolves":[67004]},
{"id":67001,"name":"Floette (Yellow Flower)","base":670,"legend":false,"mega":false,"types":["fairy"],"stats":{"hp":54,"atk":45,"def":47,"spa":75,"spd":98,"spe":52},"learn":[[1,"tackle"],[5,"vine-whip"],[9,"fairy-wind"],[15,"razor-leaf"],[20,"draining-kiss"],[25,"magical-leaf"],[30,"dazzling-gleam"],[36,"giga-drain"],[46,"moonblast"],[54,"energy-ball"],[74,"petal-dance"]],"wild":true,"evolves":[67101]},
{"id":67002,"name":"Floette (Orange Flower)","base":670,"legend":false,"mega":false,"types":["fairy"],"stats":{"hp":54,"atk":45,"def":47,"spa":75,"spd":98,"spe":52},"learn":[[1,"tackle"],[6,"vine-whip"],[10,"fairy-wind"],[15,"razor-leaf"],[20,"draining-kiss"],[25,"magical-leaf"],[30,"dazzling-gleam"],[36,"giga-drain"],[46,"moonblast"],[54,"energy-ball"],[74,"petal-dance"]],"wild":true,"evolves":[67102]},
{"id":67003,"name":"Floette (Blue Flower)","base":670,"legend":false,"mega":false,"types":["fairy"],"stats":{"hp":54,"atk":45,"def":47,"spa":75,"spd":98,"spe":52},"learn":[[1,"tackle"],[6,"vine-whip"],[11,"fairy-wind"],[15,"razor-leaf"],[19,"draining-kiss"],[25,"magical-leaf"],[30,"dazzling-gleam"],[36,"giga-drain"],[46,"moonblast"],[54,"energy-ball"],[74,"petal-dance"]],"wild":true,"evolves":[67103]},
{"id":67004,"name":"Floette (White Flower)","base":670,"legend":false,"mega":false,"types":["fairy"],"stats":{"hp":54,"atk":45,"def":47,"spa":75,"spd":98,"spe":52},"learn":[[1,"tackle"],[5,"vine-whip"],[10,"fairy-wind"],[15,"razor-leaf"],[19,"draining-kiss"],[25,"magical-leaf"],[30,"dazzling-gleam"],[36,"giga-drain"],[46,"moonblast"],[54,"energy-ball"],[74,"petal-dance"]],"wild":true,"evolves":[67104]},
{"id":67101,"name":"Florges (Yellow Flower)","base":671,"legend":false,"mega":false,"types":["fairy"],"stats":{"hp":78,"atk":65,"def":68,"spa":112,"spd":154,"spe":75},"learn":[[1,"tackle"],[6,"vine-whip"],[10,"fairy-wind"],[15,"razor-leaf"],[20,"draining-kiss"],[25,"magical-leaf"],[30,"dazzling-gleam"],[36,"giga-drain"],[46,"moonblast"],[54,"energy-ball"],[74,"petal-dance"]],"wild":true,"evolves":[]},
{"id":67102,"name":"Florges (Orange Flower)","base":671,"legend":false,"mega":false,"types":["fairy"],"stats":{"hp":78,"atk":65,"def":68,"spa":112,"spd":154,"spe":75},"learn":[[1,"tackle"],[6,"vine-whip"],[11,"fairy-wind"],[15,"razor-leaf"],[19,"draining-kiss"],[25,"magical-leaf"],[30,"dazzling-gleam"],[36,"giga-drain"],[46,"moonblast"],[54,"energy-ball"],[74,"petal-dance"]],"wild":true,"evolves":[]},
{"id":67103,"name":"Florges (Blue Flower)","base":671,"legend":false,"mega":false,"types":["fairy"],"stats":{"hp":78,"atk":65,"def":68,"spa":112,"spd":154,"spe":75},"learn":[[1,"tackle"],[5,"vine-whip"],[10,"fairy-wind"],[15,"razor-leaf"],[19,"draining-kiss"],[25,"magical-leaf"],[30,"dazzling-gleam"],[36,"giga-drain"],[46,"moonblast"],[54,"energy-ball"],[74,"petal-dance"]],"wild":true,"evolves":[]},
{"id":67104,"name":"Florges (White Flower)","base":671,"legend":false,"mega":false,"types":["fairy"],"stats":{"hp":78,"atk":65,"def":68,"spa":112,"spd":154,"spe":75},"learn":[[1,"tackle"],[5,"vine-whip"],[10,"fairy-wind"],[15,"razor-leaf"],[19,"draining-kiss"],[25,"magical-leaf"],[30,"dazzling-gleam"],[36,"giga-drain"],[46,"moonblast"],[54,"energy-ball"],[74,"petal-dance"]],"wild":true,"evolves":[]},
{"id":67601,"name":"Furfrou (Heart Trim)","base":676,"legend":false,"mega":false,"types":["normal"],"stats":{"hp":75,"atk":80,"def":60,"spa":65,"spd":90,"spe":102},"learn":[[1,"tackle"],[12,"headbutt"],[22,"bite"],[35,"take-down"],[42,"sucker-punch"]],"wild":true,"evolves":[]},
{"id":67602,"name":"Furfrou (Star Trim)","base":676,"legend":false,"mega":false,"types":["normal"],"stats":{"hp":75,"atk":80,"def":60,"spa":65,"spd":90,"spe":102},"learn":[[1,"tackle"],[12,"headbutt"],[22,"bite"],[35,"take-down"],[42,"sucker-punch"]],"wild":true,"evolves":[]},
{"id":67603,"name":"Furfrou (Diamond Trim)","base":676,"legend":false,"mega":false,"types":["normal"],"stats":{"hp":75,"atk":80,"def":60,"spa":65,"spd":90,"spe":102},"learn":[[1,"tackle"],[12,"headbutt"],[22,"bite"],[35,"take-down"],[42,"sucker-punch"]],"wild":true,"evolves":[]},
{"id":67604,"name":"Furfrou (Debutante Trim)","base":676,"legend":false,"mega":false,"types":["normal"],"stats":{"hp":75,"atk":80,"def":60,"spa":65,"spd":90,"spe":102},"learn":[[1,"tackle"],[12,"headbutt"],[22,"bite"],[35,"take-down"],[42,"sucker-punch"]],"wild":true,"evolves":[]},
{"id":67605,"name":"Furfrou (Matron Trim)","base":676,"legend":false,"mega":false,"types":["normal"],"stats":{"hp":75,"atk":80,"def":60,"spa":65,"spd":90,"spe":102},"learn":[[1,"tackle"],[12,"headbutt"],[22,"bite"],[35,"take-down"],[42,"sucker-punch"]],"wild":true,"evolves":[]},
{"id":67606,"name":"Furfrou (Dandy Trim)","base":676,"legend":false,"mega":false,"types":["normal"],"stats":{"hp":75,"atk":80,"def":60,"spa":65,"spd":90,"spe":102},"learn":[[1,"tackle"],[12,"headbutt"],[22,"bite"],[35,"take-down"],[42,"sucker-punch"]],"wild":true,"evolves":[]},
{"id":67607,"name":"Furfrou (La Reine Trim)","base":676,"legend":false,"mega":false,"types":["normal"],"stats":{"hp":75,"atk":80,"def":60,"spa":65,"spd":90,"spe":102},"learn":[[1,"tackle"],[12,"headbutt"],[22,"bite"],[35,"take-down"],[42,"sucker-punch"]],"wild":true,"evolves":[]},
{"id":67608,"name":"Furfrou (Kabuki Trim)","base":676,"legend":false,"mega":false,"types":["normal"],"stats":{"hp":75,"atk":80,"def":60,"spa":65,"spd":90,"spe":102},"learn":[[1,"tackle"],[12,"headbutt"],[22,"bite"],[35,"take-down"],[42,"sucker-punch"]],"wild":true,"evolves":[]},
{"id":67609,"name":"Furfrou (Pharaoh Trim)","base":676,"legend":false,"mega":false,"types":["normal"],"stats":{"hp":75,"atk":80,"def":60,"spa":65,"spd":90,"spe":102},"learn":[[1,"tackle"],[12,"headbutt"],[22,"bite"],[35,"take-down"],[42,"sucker-punch"]],"wild":true,"evolves":[]},
{"id":67801,"name":"Meowstic (Female)","base":678,"legend":false,"mega":false,"types":["psychic"],"stats":{"hp":74,"atk":48,"def":76,"spa":83,"spd":81,"spe":104},"learn":[[1,"scratch"],[3,"fake-out"],[6,"disarming-voice"],[10,"confusion"],[18,"covet"],[23,"psybeam"],[28,"sucker-punch"],[32,"psychic-noise"],[36,"expanding-force"],[50,"psychic"]],"wild":true,"evolves":[]},
{"id":68101,"name":"Aegislash (Blade Forme)","base":681,"legend":false,"mega":false,"types":["steel","ghost"],"stats":{"hp":60,"atk":140,"def":50,"spa":140,"spd":50,"spe":60},"learn":[[1,"tackle"],[5,"fury-cutter"],[10,"shadow-sneak"],[15,"aerial-ace"],[19,"pursuit"],[24,"gyro-ball"],[29,"slash"],[33,"night-slash"],[37,"shadow-claw"],[42,"shadow-ball"],[47,"flash-cannon"],[51,"sacred-sword"]],"wild":true,"evolves":[]},
{"id":70031,"name":"Mega Venusaur","base":3,"legend":false,"mega":true,"types":["grass","poison"],"stats":{"hp":80,"atk":100,"def":123,"spa":122,"spd":120,"spe":80},"learn":[[1,"tackle"],[5,"vine-whip"],[12,"razor-leaf"],[17,"acid-spray"],[21,"magical-leaf"],[25,"venoshock"],[30,"poison-powder"],[35,"sleep-powder"],[39,"seed-bomb"],[44,"petal-blizzard"],[49,"take-down"],[53,"poison-jab"],[57,"giga-drain"],[62,"grass-pledge"],[67,"sludge-bomb"],[71,"power-whip"],[85,"double-edge"],[90,"petal-dance"],[95,"solar-beam"],[99,"leaf-storm"]],"wild":true,"evolves":[]},
{"id":70061,"name":"Mega Charizard X","base":6,"legend":false,"mega":true,"types":["fire","dragon"],"stats":{"hp":78,"atk":130,"def":111,"spa":130,"spd":85,"spe":100},"learn":[[1,"scratch"],[5,"ember"],[12,"dragon-breath"],[17,"metal-claw"],[22,"flame-charge"],[26,"incinerate"],[30,"fury-swipes"],[35,"fire-fang"],[40,"slash"],[44,"flamethrower"],[48,"dragon-claw"],[60,"air-slash"],[65,"inferno"],[69,"dragon-rush"],[73,"hurricane"],[78,"fire-blast"],[85,"flare-blitz"],[89,"outrage"],[94,"overheat"]],"wild":true,"evolves":[]},
{"id":70062,"name":"Mega Charizard Y","base":6,"legend":false,"mega":true,"types":["fire","flying"],"stats":{"hp":78,"atk":104,"def":78,"spa":159,"spd":115,"spe":100},"learn":[[1,"scratch"],[6,"ember"],[12,"dragon-breath"],[16,"metal-claw"],[21,"incinerate"],[26,"fury-swipes"],[30,"slash"],[34,"flamethrower"],[50,"air-slash"],[65,"inferno"],[69,"hurricane"],[73,"fire-blast"],[85,"overheat"]],"wild":true,"evolves":[]},
{"id":70091,"name":"Mega Blastoise","base":9,"legend":false,"mega":true,"types":["water"],"stats":{"hp":79,"atk":103,"def":120,"spa":135,"spd":115,"spe":78},"learn":[[0,"flash-cannon"],[5,"tackle"],[10,"water-gun"],[14,"rapid-spin"],[19,"bite"],[24,"water-pulse"],[28,"bubble-beam"],[32,"aqua-tail"],[37,"headbutt"],[56,"hydro-pump"],[76,"skull-bash"]],"wild":true,"evolves":[]},
{"id":70151,"name":"Mega Beedrill","base":15,"legend":false,"mega":true,"types":["bug","poison"],"stats":{"hp":65,"atk":150,"def":40,"spa":15,"spd":80,"spe":145},"learn":[[0,"fury-attack"],[4,"poison-sting"],[8,"twineedle"],[13,"bug-bite"],[18,"pursuit"],[26,"assurance"],[30,"u-turn"],[35,"x-scissor"],[40,"poison-jab"],[55,"outrage"]],"wild":true,"evolves":[]},
{"id":70181,"name":"Mega Pidgeot","base":18,"legend":false,"mega":true,"types":["normal","flying"],"stats":{"hp":83,"atk":80,"def":80,"spa":135,"spd":80,"spe":121},"learn":[[1,"tackle"],[9,"gust"],[15,"swift"],[22,"twister"],[29,"razor-wind"],[45,"fly"],[62,"air-slash"],[66,"hurricane"]],"wild":true,"evolves":[]},
{"id":70651,"name":"Mega Alakazam","base":65,"legend":false,"mega":true,"types":["psychic"],"stats":{"hp":55,"atk":50,"def":65,"spa":175,"spd":105,"spe":150},"learn":[[1,"confusion"],[5,"psybeam"],[15,"psywave"],[20,"night-shade"],[30,"psyshock"],[35,"psychic"],[55,"future-sight"]],"wild":true,"evolves":[]},
{"id":70801,"name":"Mega Slowbro","base":80,"legend":false,"mega":true,"types":["water","psychic"],"stats":{"hp":95,"atk":75,"def":180,"spa":130,"spd":80,"spe":30},"learn":[[1,"tackle"],[6,"water-gun"],[12,"confusion"],[16,"chilling-water"],[20,"psybeam"],[25,"bubble-beam"],[30,"headbutt"],[34,"psychic-noise"],[38,"psyshock"],[43,"surf"],[48,"psychic"],[56,"hydro-pump"],[76,"future-sight"]],"wild":true,"evolves":[]},
{"id":70941,"name":"Mega Gengar","base":94,"legend":false,"mega":true,"types":["ghost","poison"],"stats":{"hp":60,"atk":65,"def":80,"spa":170,"spd":95,"spe":130},"learn":[[1,"lick"],[5,"smog"],[9,"confuse-ray"],[14,"hypnosis"],[19,"poison-gas"],[23,"payback"],[27,"shadow-punch"],[32,"will-o-wisp"],[37,"acid-spray"],[41,"venoshock"],[45,"toxic"],[50,"hex"],[55,"night-shade"],[59,"sucker-punch"],[63,"dark-pulse"],[65,"dream-eater"],[68,"sludge-bomb"],[73,"sludge-wave"],[77,"shadow-ball"]],"wild":true,"evolves":[]},
{"id":71001,"name":"Pumpkaboo (Small Size)","base":710,"legend":false,"mega":false,"types":["ghost","grass"],"stats":{"hp":44,"atk":66,"def":70,"spa":44,"spd":55,"spe":56},"learn":[[1,"astonish"],[5,"shadow-sneak"],[10,"confuse-ray"],[15,"razor-leaf"],[19,"hex"],[23,"bullet-seed"],[32,"seed-bomb"],[37,"shadow-ball"]],"wild":true,"evolves":[71101]},
{"id":71002,"name":"Pumpkaboo (Large Size)","base":710,"legend":false,"mega":false,"types":["ghost","grass"],"stats":{"hp":54,"atk":66,"def":70,"spa":44,"spd":55,"spe":46},"learn":[[1,"astonish"],[5,"shadow-sneak"],[9,"confuse-ray"],[14,"razor-leaf"],[19,"hex"],[23,"bullet-seed"],[32,"seed-bomb"],[37,"shadow-ball"]],"wild":true,"evolves":[71102]},
{"id":71003,"name":"Pumpkaboo (Super Size)","base":710,"legend":false,"mega":false,"types":["ghost","grass"],"stats":{"hp":59,"atk":66,"def":70,"spa":44,"spd":55,"spe":41},"learn":[[1,"astonish"],[6,"shadow-sneak"],[10,"confuse-ray"],[14,"razor-leaf"],[19,"hex"],[24,"bullet-seed"],[32,"seed-bomb"],[36,"shadow-ball"]],"wild":true,"evolves":[71103]},
{"id":71101,"name":"Gourgeist (Small Size)","base":711,"legend":false,"mega":false,"types":["ghost","grass"],"stats":{"hp":55,"atk":85,"def":122,"spa":58,"spd":75,"spe":99},"learn":[[1,"astonish"],[5,"shadow-sneak"],[9,"confuse-ray"],[14,"razor-leaf"],[19,"hex"],[23,"bullet-seed"],[32,"seed-bomb"],[37,"shadow-ball"],[48,"phantom-force"],[68,"power-whip"],[85,"explosion"]],"wild":true,"evolves":[]},
{"id":71102,"name":"Gourgeist (Large Size)","base":711,"legend":false,"mega":false,"types":["ghost","grass"],"stats":{"hp":75,"atk":95,"def":122,"spa":58,"spd":75,"spe":69},"learn":[[1,"astonish"],[6,"shadow-sneak"],[10,"confuse-ray"],[14,"razor-leaf"],[20,"bullet-seed"],[32,"seed-bomb"],[36,"shadow-ball"],[48,"phantom-force"],[68,"power-whip"],[85,"explosion"]],"wild":true,"evolves":[]},
{"id":71103,"name":"Gourgeist (Super Size)","base":711,"legend":false,"mega":false,"types":["ghost","grass"],"stats":{"hp":85,"atk":100,"def":122,"spa":58,"spd":75,"spe":54},"learn":[[1,"astonish"],[6,"shadow-sneak"],[10,"confuse-ray"],[14,"razor-leaf"],[20,"bullet-seed"],[32,"seed-bomb"],[36,"shadow-ball"],[48,"phantom-force"],[68,"power-whip"],[85,"explosion"]],"wild":true,"evolves":[]},
{"id":71151,"name":"Mega Kangaskhan","base":115,"legend":false,"mega":true,"types":["normal"],"stats":{"hp":105,"atk":125,"def":100,"spa":60,"spd":100,"spe":100},"learn":[[1,"pound"],[6,"comet-punch"],[8,"fake-out"],[12,"bite"],[16,"stomp"],[24,"headbutt"],[29,"sucker-punch"],[34,"mega-punch"],[38,"crunch"],[44,"reversal"],[49,"body-slam"],[54,"take-down"],[65,"outrage"],[85,"last-resort"],[85,"mega-kick"],[90,"skull-bash"]],"wild":true,"evolves":[]},
{"id":71271,"name":"Mega Pinsir","base":127,"legend":false,"mega":true,"types":["bug","flying"],"stats":{"hp":65,"atk":155,"def":120,"spa":65,"spd":90,"spe":105},"learn":[[1,"vice-grip"],[12,"seismic-toss"],[16,"fury-cutter"],[21,"bug-bite"],[25,"brick-break"],[29,"wing-attack"],[34,"double-hit"],[39,"x-scissor"],[43,"strength"],[47,"drill-peck"],[52,"submission"],[64,"thrash"],[84,"superpower"],[88,"brave-bird"]],"wild":true,"evolves":[]},
{"id":71301,"name":"Mega Gyarados","base":130,"legend":false,"mega":true,"types":["water","dark"],"stats":{"hp":95,"atk":155,"def":109,"spa":70,"spd":130,"spe":81},"learn":[[4,"whirlpool"],[9,"ice-fang"],[13,"dragon-rage"],[17,"brine"],[22,"tackle"],[27,"bite"],[31,"waterfall"],[35,"crunch"],[40,"flail"],[45,"dragon-tail"],[49,"aqua-tail"],[54,"bounce"],[59,"hyper-beam"],[72,"outrage"],[85,"thrash"]],"wild":true,"evolves":[]},
{"id":71421,"name":"Mega Aerodactyl","base":142,"legend":false,"mega":true,"types":["rock","flying"],"stats":{"hp":80,"atk":135,"def":85,"spa":70,"spd":95,"spe":150},"learn":[[1,"ancient-power"],[6,"bite"],[11,"thunder-fang"],[15,"ice-fang"],[19,"fire-fang"],[24,"supersonic"],[29,"wing-attack"],[33,"smack-down"],[37,"rock-tomb"],[42,"rock-slide"],[47,"rock-blast"],[51,"crunch"],[55,"iron-head"],[60,"take-down"],[65,"fly"],[69,"hyper-beam"],[73,"giga-impact"],[78,"stone-edge"],[85,"sky-attack"]],"wild":true,"evolves":[]},
{"id":71501,"name":"Mega Mewtwo X","base":150,"legend":true,"mega":true,"types":["psychic","fighting"],"stats":{"hp":106,"atk":190,"def":100,"spa":154,"spd":100,"spe":130},"learn":[[1,"confusion"],[6,"swift"],[11,"confuse-ray"],[15,"ancient-power"],[19,"psycho-cut"],[36,"aura-sphere"],[41,"sky-uppercut"],[48,"psychic"],[68,"psystrike"],[85,"close-combat"],[90,"future-sight"]],"wild":false,"evolves":[]},
{"id":71502,"name":"Mega Mewtwo Y","base":150,"legend":true,"mega":true,"types":["psychic"],"stats":{"hp":106,"atk":150,"def":70,"spa":194,"spd":120,"spe":140},"learn":[[1,"confusion"],[5,"swift"],[10,"confuse-ray"],[15,"ancient-power"],[19,"psycho-cut"],[23,"psybeam"],[30,"psychic-noise"],[35,"psyshock"],[40,"aura-sphere"],[48,"psychic"],[68,"psystrike"],[88,"future-sight"]],"wild":false,"evolves":[]},
{"id":71811,"name":"Mega Ampharos","base":181,"legend":false,"mega":true,"types":["electric","dragon"],"stats":{"hp":90,"atk":95,"def":105,"spa":165,"spd":110,"spe":45},"learn":[[1,"tackle"],[6,"thunder-shock"],[10,"thunder-wave"],[15,"thunder-punch"],[20,"charge-beam"],[24,"electroweb"],[28,"shock-wave"],[33,"take-down"],[38,"electro-ball"],[42,"confuse-ray"],[46,"dragon-breath"],[51,"volt-switch"],[56,"power-gem"],[60,"signal-beam"],[64,"discharge"],[69,"thunderbolt"],[73,"dazzling-gleam"],[77,"dragon-pulse"],[82,"thunder"],[87,"zap-cannon"]],"wild":true,"evolves":[]},
{"id":72001,"name":"Hoopa Unbound","base":720,"legend":true,"mega":false,"types":["psychic","dark"],"stats":{"hp":80,"atk":160,"def":60,"spa":170,"spd":130,"spe":80},"learn":[[1,"confusion"],[6,"astonish"],[19,"psybeam"],[30,"psychic-noise"],[35,"psyshock"],[40,"phantom-force"],[50,"dark-pulse"],[65,"hyperspace-fury"],[75,"hyperspace-hole"],[85,"psychic"],[89,"future-sight"]],"wild":false,"evolves":[]},
{"id":72081,"name":"Mega Steelix","base":208,"legend":false,"mega":true,"types":["steel","ground"],"stats":{"hp":75,"atk":125,"def":230,"spa":55,"spd":95,"spe":30},"learn":[[1,"bind"],[6,"tackle"],[10,"rock-throw"],[15,"rock-tomb"],[20,"dragon-breath"],[24,"mud-slap"],[28,"gyro-ball"],[33,"bulldoze"],[38,"rock-slide"],[42,"stomping-tantrum"],[46,"rock-blast"],[51,"iron-head"],[56,"drill-run"],[60,"slam"],[64,"crunch"],[69,"earthquake"],[74,"iron-tail"],[78,"stone-edge"],[85,"double-edge"]],"wild":true,"evolves":[]},
{"id":72121,"name":"Mega Scizor","base":212,"legend":false,"mega":true,"types":["bug","steel"],"stats":{"hp":70,"atk":150,"def":140,"spa":65,"spd":100,"spe":75},"learn":[[1,"vacuum-wave"],[6,"quick-attack"],[11,"fury-cutter"],[15,"bullet-punch"],[19,"pursuit"],[24,"metal-claw"],[29,"wing-attack"],[33,"pounce"],[37,"bug-bite"],[42,"double-hit"],[47,"steel-wing"],[51,"u-turn"],[55,"lunge"],[60,"dual-wingbeat"],[65,"iron-head"],[69,"night-slash"]],"wild":true,"evolves":[]},
{"id":72141,"name":"Mega Heracross","base":214,"legend":false,"mega":true,"types":["bug","fighting"],"stats":{"hp":80,"atk":185,"def":115,"spa":40,"spd":105,"spe":75},"learn":[[1,"tackle"],[5,"arm-thrust"],[10,"night-slash"],[15,"bullet-seed"],[19,"fury-attack"],[23,"fury-cutter"],[28,"pounce"],[33,"aerial-ace"],[37,"low-kick"],[41,"bug-bite"],[46,"chip-away"],[51,"skitter-smack"],[55,"brick-break"],[59,"lunge"],[64,"take-down"],[69,"throat-chop"],[73,"thrash"],[80,"megahorn"],[85,"close-combat"]],"wild":true,"evolves":[]},
{"id":72291,"name":"Mega Houndoom","base":229,"legend":false,"mega":true,"types":["dark","fire"],"stats":{"hp":75,"atk":90,"def":90,"spa":140,"spd":90,"spe":115},"learn":[[1,"ember"],[8,"smog"],[15,"payback"],[19,"snarl"],[23,"incinerate"],[28,"beat-up"],[33,"burning-jealousy"],[37,"dark-pulse"],[45,"heat-wave"],[65,"inferno"],[70,"fire-blast"],[85,"overheat"]],"wild":true,"evolves":[]},
{"id":72481,"name":"Mega Tyranitar","base":248,"legend":false,"mega":true,"types":["rock","dark"],"stats":{"hp":100,"atk":164,"def":150,"spa":95,"spd":120,"spe":71},"learn":[[1,"tackle"],[5,"rock-throw"],[10,"payback"],[15,"bite"],[19,"chip-away"],[23,"mud-slap"],[28,"mud-shot"],[33,"sand-tomb"],[37,"bulldoze"],[42,"knock-off"],[47,"rock-slide"],[51,"stomping-tantrum"],[55,"crunch"],[60,"rock-blast"],[65,"dig"],[69,"foul-play"],[73,"hyper-beam"],[78,"giga-impact"],[83,"earthquake"],[87,"stone-edge"],[91,"thrash"]],"wild":true,"evolves":[]},
{"id":72541,"name":"Mega Sceptile","base":254,"legend":false,"mega":true,"types":["grass","dragon"],"stats":{"hp":70,"atk":110,"def":75,"spa":145,"spd":85,"spe":145},"learn":[[1,"pound"],[6,"leafage"],[11,"mega-drain"],[15,"magical-leaf"],[20,"pursuit"],[25,"assurance"],[29,"leaf-blade"],[33,"giga-drain"],[38,"slam"],[43,"energy-ball"],[47,"dual-chop"],[51,"fury-cutter"],[56,"dragon-pulse"],[61,"x-scissor"],[65,"leaf-storm"],[83,"draco-meteor"]],"wild":true,"evolves":[]},
{"id":72571,"name":"Mega Blaziken","base":257,"legend":false,"mega":true,"types":["fire","fighting"],"stats":{"hp":80,"atk":160,"def":80,"spa":130,"spd":80,"spe":100},"learn":[[1,"scratch"],[5,"ember"],[10,"flame-charge"],[15,"double-kick"],[19,"peck"],[23,"low-sweep"],[28,"aerial-ace"],[33,"slash"],[37,"flame-burst"],[41,"flamethrower"],[46,"brick-break"],[50,"bounce"],[54,"blaze-kick"],[59,"reversal"],[64,"sky-uppercut"],[68,"fire-blast"],[85,"overheat"],[90,"flare-blitz"],[95,"brave-bird"],[99,"close-combat"]],"wild":true,"evolves":[]},
{"id":72601,"name":"Mega Swampert","base":260,"legend":false,"mega":true,"types":["water","ground"],"stats":{"hp":100,"atk":150,"def":110,"spa":95,"spd":110,"spe":70},"learn":[[1,"tackle"],[5,"water-gun"],[9,"rock-smash"],[14,"mud-slap"],[19,"rock-throw"],[23,"mud-shot"],[27,"chilling-water"],[32,"flip-turn"],[37,"bulldoze"],[41,"supersonic"],[45,"rock-slide"],[50,"dig"],[55,"waterfall"],[59,"take-down"],[63,"liquidation"],[68,"high-horsepower"],[73,"hammer-arm"],[77,"earthquake"]],"wild":true,"evolves":[]},
{"id":72821,"name":"Mega Gardevoir","base":282,"legend":false,"mega":true,"types":["psychic","fairy"],"stats":{"hp":68,"atk":85,"def":65,"spa":165,"spd":135,"spe":100},"learn":[[1,"disarming-voice"],[6,"confusion"],[11,"hypnosis"],[15,"draining-kiss"],[19,"magical-leaf"],[24,"psybeam"],[31,"dazzling-gleam"],[42,"psychic"],[49,"moonblast"],[65,"dream-eater"],[69,"future-sight"]],"wild":true,"evolves":[]},
{"id":73021,"name":"Mega Sableye","base":302,"legend":false,"mega":true,"types":["dark","ghost"],"stats":{"hp":50,"atk":85,"def":125,"spa":85,"spd":115,"spe":20},"learn":[[1,"scratch"],[5,"astonish"],[10,"confuse-ray"],[12,"fake-out"],[15,"shadow-sneak"],[19,"fling"],[23,"payback"],[28,"thief"],[33,"hex"],[37,"night-shade"],[41,"fury-swipes"],[46,"knock-off"],[51,"lash-out"],[55,"throat-chop"],[59,"shadow-claw"],[64,"power-gem"],[69,"zen-headbutt"],[73,"shadow-ball"],[77,"phantom-force"],[82,"foul-play"],[87,"poltergeist"]],"wild":true,"evolves":[]},
{"id":73031,"name":"Mega Mawile","base":303,"legend":false,"mega":true,"types":["steel","fairy"],"stats":{"hp":50,"atk":147,"def":125,"spa":55,"spd":95,"spe":50},"learn":[[1,"astonish"],[5,"fairy-wind"],[12,"bite"],[17,"draining-kiss"],[22,"vice-grip"],[26,"sucker-punch"],[30,"crunch"],[35,"flash-cannon"],[40,"iron-head"],[48,"play-rough"]],"wild":true,"evolves":[]},
{"id":73061,"name":"Mega Aggron","base":306,"legend":false,"mega":true,"types":["steel"],"stats":{"hp":70,"atk":140,"def":230,"spa":60,"spd":80,"spe":50},"learn":[[1,"tackle"],[6,"mud-slap"],[10,"metal-claw"],[14,"rock-tomb"],[19,"headbutt"],[24,"rock-slide"],[28,"iron-head"],[32,"rock-blast"],[40,"take-down"],[60,"iron-tail"],[65,"stone-edge"],[72,"heavy-slam"],[85,"double-edge"]],"wild":true,"evolves":[]},
{"id":73081,"name":"Mega Medicham","base":308,"legend":false,"mega":true,"types":["fighting","psychic"],"stats":{"hp":60,"atk":140,"def":85,"spa":80,"spd":85,"spe":100},"learn":[[1,"confusion"],[6,"pound"],[11,"low-kick"],[15,"low-sweep"],[20,"hidden-power"],[25,"psybeam"],[30,"zen-headbutt"],[39,"reversal"],[59,"axe-kick"],[79,"high-jump-kick"]],"wild":true,"evolves":[]},
{"id":73101,"name":"Mega Manectric","base":310,"legend":false,"mega":true,"types":["electric"],"stats":{"hp":70,"atk":75,"def":80,"spa":135,"spd":80,"spe":135},"learn":[[1,"tackle"],[5,"thunder-wave"],[13,"spark"],[18,"charge-beam"],[22,"electro-ball"],[26,"shock-wave"],[31,"bite"],[36,"volt-switch"],[40,"discharge"],[56,"thunder"]],"wild":true,"evolves":[]},
{"id":73191,"name":"Mega Sharpedo","base":319,"legend":false,"mega":true,"types":["water","dark"],"stats":{"hp":70,"atk":140,"def":70,"spa":110,"spd":65,"spe":105},"learn":[[1,"aqua-jet"],[5,"rage"],[10,"poison-fang"],[15,"water-pulse"],[19,"brine"],[23,"assurance"],[28,"ice-fang"],[33,"slash"],[37,"dark-pulse"],[41,"waterfall"],[46,"crunch"],[51,"liquidation"],[55,"take-down"],[65,"hydro-pump"],[85,"skull-bash"]],"wild":true,"evolves":[]},
{"id":73231,"name":"Mega Camerupt","base":323,"legend":false,"mega":true,"types":["fire","ground"],"stats":{"hp":70,"atk":120,"def":100,"spa":145,"spd":105,"spe":20},"learn":[[0,"rock-slide"],[5,"tackle"],[9,"ember"],[13,"bulldoze"],[18,"magnitude"],[23,"incinerate"],[27,"flame-burst"],[31,"lava-plume"],[36,"earth-power"],[41,"take-down"],[45,"flamethrower"],[49,"heat-wave"],[65,"fire-blast"],[85,"double-edge"],[89,"overheat"],[94,"eruption"]],"wild":true,"evolves":[]},
{"id":73341,"name":"Mega Altaria","base":334,"legend":false,"mega":true,"types":["dragon","fairy"],"stats":{"hp":75,"atk":110,"def":110,"spa":110,"spd":105,"spe":80},"learn":[[1,"peck"],[6,"astonish"],[11,"disarming-voice"],[15,"fury-attack"],[19,"acrobatics"],[24,"swift"],[29,"aerial-ace"],[33,"dragon-breath"],[37,"sing"],[42,"facade"],[47,"dual-wingbeat"],[51,"tera-blast"],[55,"take-down"],[60,"moonblast"],[65,"fly"],[69,"dragon-pulse"],[74,"hurricane"],[85,"outrage"],[89,"brave-bird"],[93,"draco-meteor"],[98,"sky-attack"]],"wild":true,"evolves":[]},
{"id":73541,"name":"Mega Banette","base":354,"legend":false,"mega":true,"types":["ghost"],"stats":{"hp":64,"atk":165,"def":75,"spa":93,"spd":83,"spe":75},"learn":[[1,"astonish"],[7,"night-shade"],[16,"will-o-wisp"],[21,"shadow-sneak"],[30,"shadow-ball"],[34,"shadow-claw"],[39,"knock-off"],[44,"sucker-punch"],[53,"phantom-force"],[65,"poltergeist"]],"wild":true,"evolves":[]},
{"id":73591,"name":"Mega Absol","base":359,"legend":false,"mega":true,"types":["dark"],"stats":{"hp":65,"atk":150,"def":60,"spa":115,"spd":60,"spe":115},"learn":[[1,"quick-attack"],[10,"knock-off"],[25,"slash"],[30,"night-slash"],[35,"throat-chop"],[40,"psycho-cut"],[45,"foul-play"],[65,"future-sight"]],"wild":true,"evolves":[]},
{"id":73621,"name":"Mega Glalie","base":362,"legend":false,"mega":true,"types":["ice"],"stats":{"hp":80,"atk":120,"def":80,"spa":120,"spd":80,"spe":100},"learn":[[1,"astonish"],[5,"powder-snow"],[10,"headbutt"],[15,"avalanche"],[23,"freeze-dry"],[30,"icicle-spear"],[35,"ice-spinner"],[40,"ice-beam"],[44,"bite"],[55,"crunch"],[68,"blizzard"]],"wild":true,"evolves":[]},
{"id":73731,"name":"Mega Salamence","base":373,"legend":false,"mega":true,"types":["dragon","flying"],"stats":{"hp":95,"atk":145,"def":130,"spa":120,"spd":90,"spe":120},"learn":[[0,"fly"],[4,"rage"],[8,"ember"],[13,"bite"],[18,"dragon-breath"],[22,"dragon-tail"],[26,"headbutt"],[31,"crunch"],[36,"dragon-claw"],[40,"zen-headbutt"],[55,"flamethrower"],[75,"outrage"],[85,"double-edge"]],"wild":true,"evolves":[]},
{"id":73761,"name":"Mega Metagross","base":376,"legend":false,"mega":true,"types":["steel","psychic"],"stats":{"hp":80,"atk":145,"def":150,"spa":105,"spd":110,"spe":110},"learn":[[1,"confusion"],[6,"tackle"],[10,"zen-headbutt"],[14,"metal-claw"],[19,"gyro-ball"],[24,"flash-cannon"],[28,"pursuit"],[32,"take-down"],[37,"iron-head"],[45,"psychic-fangs"],[52,"meteor-mash"],[65,"hammer-arm"],[82,"hyper-beam"],[87,"future-sight"]],"wild":true,"evolves":[]},
{"id":73801,"name":"Mega Latias","base":380,"legend":true,"mega":true,"types":["dragon","psychic"],"stats":{"hp":80,"atk":100,"def":120,"spa":140,"spd":150,"spe":110},"learn":[[1,"stored-power"],[5,"psywave"],[15,"breaking-swipe"],[20,"confusion"],[25,"dragon-breath"],[30,"psyshock"],[35,"mist-ball"],[45,"dragon-pulse"],[65,"outrage"],[85,"future-sight"],[90,"draco-meteor"]],"wild":false,"evolves":[]},
{"id":73811,"name":"Mega Latios","base":381,"legend":true,"mega":true,"types":["dragon","psychic"],"stats":{"hp":80,"atk":130,"def":100,"spa":160,"spd":120,"spe":110},"learn":[[1,"stored-power"],[5,"psywave"],[15,"breaking-swipe"],[20,"confusion"],[25,"dragon-breath"],[30,"psychic-noise"],[35,"psyshock"],[40,"luster-purge"],[45,"dragon-pulse"],[65,"future-sight"],[85,"draco-meteor"]],"wild":false,"evolves":[]},
{"id":73821,"name":"Primal Kyogre","base":382,"legend":true,"mega":true,"types":["water"],"stats":{"hp":100,"atk":150,"def":90,"spa":180,"spd":160,"spe":90},"learn":[[1,"ancient-power"],[5,"water-pulse"],[9,"body-slam"],[14,"aqua-tail"],[27,"muddy-water"],[36,"ice-beam"],[56,"origin-pulse"],[76,"double-edge"],[90,"water-spout"]],"wild":false,"evolves":[]},
{"id":73831,"name":"Primal Groudon","base":383,"legend":true,"mega":true,"types":["ground","fire"],"stats":{"hp":100,"atk":180,"def":160,"spa":150,"spd":90,"spe":90},"learn":[[1,"mud-shot"],[6,"ancient-power"],[10,"lava-plume"],[15,"earth-power"],[20,"slash"],[40,"earthquake"],[60,"hammer-arm"],[72,"fire-blast"],[85,"solar-beam"],[89,"precipice-blades"],[93,"eruption"]],"wild":false,"evolves":[]},
{"id":73841,"name":"Mega Rayquaza","base":384,"legend":true,"mega":true,"types":["dragon","flying"],"stats":{"hp":105,"atk":180,"def":100,"spa":180,"spd":100,"spe":115},"learn":[[1,"twister"],[6,"ancient-power"],[10,"air-slash"],[14,"crunch"],[19,"dragon-tail"],[24,"dragon-claw"],[28,"extreme-speed"],[36,"dragon-pulse"],[45,"hyper-voice"],[63,"fly"],[72,"hurricane"],[85,"dragon-ascent"],[90,"outrage"],[94,"draco-meteor"],[98,"hyper-beam"]],"wild":false,"evolves":[]},
{"id":74281,"name":"Mega Lopunny","base":428,"legend":false,"mega":true,"types":["normal","fighting"],"stats":{"hp":65,"atk":136,"def":94,"spa":54,"spd":96,"spe":135},"learn":[[1,"pound"],[15,"cut"],[20,"double-kick"],[30,"facade"],[35,"mega-punch"],[40,"drain-punch"],[48,"bounce"],[65,"jump-kick"],[85,"mega-kick"],[90,"high-jump-kick"]],"wild":true,"evolves":[]},
{"id":74451,"name":"Mega Garchomp","base":445,"legend":false,"mega":true,"types":["dragon","ground"],"stats":{"hp":108,"atk":170,"def":115,"spa":120,"spd":95,"spe":92},"learn":[[1,"sand-tomb"],[6,"tackle"],[10,"dragon-rage"],[14,"dragon-breath"],[19,"dragon-tail"],[24,"bulldoze"],[28,"bite"],[32,"stomping-tantrum"],[37,"scale-shot"],[41,"crunch"],[45,"slash"],[50,"dragon-claw"],[55,"dig"],[62,"dual-chop"],[66,"earthquake"],[72,"take-down"],[82,"dragon-rush"],[86,"outrage"]],"wild":true,"evolves":[]},
{"id":74481,"name":"Mega Lucario","base":448,"legend":false,"mega":true,"types":["fighting","steel"],"stats":{"hp":70,"atk":145,"def":88,"spa":140,"spd":70,"spe":112},"learn":[[1,"quick-attack"],[8,"metal-claw"],[15,"power-up-punch"],[19,"low-kick"],[23,"low-sweep"],[30,"brick-break"],[35,"flash-cannon"],[39,"bone-rush"],[48,"meteor-mash"],[53,"dragon-pulse"],[58,"reversal"],[62,"extreme-speed"],[66,"aura-sphere"],[71,"iron-tail"],[85,"focus-blast"],[89,"close-combat"]],"wild":true,"evolves":[]},
{"id":74601,"name":"Mega Abomasnow","base":460,"legend":false,"mega":true,"types":["grass","ice"],"stats":{"hp":90,"atk":132,"def":105,"spa":132,"spd":105,"spe":30},"learn":[[1,"powder-snow"],[5,"leafage"],[15,"trailblaze"],[20,"grassy-glide"],[25,"magical-leaf"],[29,"avalanche"],[33,"ice-punch"],[38,"giga-drain"],[42,"bullet-seed"],[46,"icicle-spear"],[51,"seed-bomb"],[56,"ice-spinner"],[60,"blizzard"],[70,"wood-hammer"],[85,"leaf-storm"]],"wild":true,"evolves":[]},
{"id":74751,"name":"Mega Gallade","base":475,"legend":false,"mega":true,"types":["psychic","fighting"],"stats":{"hp":68,"atk":165,"def":95,"spa":65,"spd":115,"spe":110},"learn":[[1,"disarming-voice"],[6,"confusion"],[11,"hypnosis"],[16,"draining-kiss"],[20,"feint"],[25,"fury-cutter"],[30,"psybeam"],[34,"reversal"],[38,"low-kick"],[43,"low-sweep"],[48,"magical-leaf"],[50,"leaf-blade"],[52,"aerial-ace"],[56,"false-swipe"],[61,"slash"],[65,"dream-eater"],[66,"dazzling-gleam"],[70,"brick-break"],[74,"zen-headbutt"],[79,"close-combat"]],"wild":true,"evolves":[]},
{"id":75311,"name":"Mega Audino","base":531,"legend":false,"mega":true,"types":["normal","fairy"],"stats":{"hp":103,"atk":60,"def":126,"spa":80,"spd":126,"spe":50},"learn":[[1,"pound"],[5,"disarming-voice"],[15,"hidden-power"],[20,"double-slap"],[25,"draining-kiss"],[29,"zen-headbutt"],[33,"secret-power"],[38,"mega-punch"],[43,"take-down"],[47,"dazzling-gleam"],[51,"hyper-voice"],[56,"moonblast"],[85,"last-resort"]],"wild":true,"evolves":[]},
{"id":77191,"name":"Mega Diancie","base":719,"legend":true,"mega":true,"types":["rock","fairy"],"stats":{"hp":50,"atk":160,"def":110,"spa":160,"spd":110,"spe":110},"learn":[[1,"tackle"],[14,"smack-down"],[19,"draining-kiss"],[23,"flail"],[28,"ancient-power"],[33,"dazzling-gleam"],[45,"play-rough"],[49,"rock-slide"],[63,"power-gem"],[68,"diamond-storm"],[77,"moonblast"],[85,"meteor-beam"]],"wild":false,"evolves":[]},
{"id":90025,"name":"Pikachu","base":25,"legend":false,"mega":false,"types":["electric"],"stats":{"hp":35,"atk":55,"def":40,"spa":50,"spd":50,"spe":90},"learn":[[1,"thunder-shock"],[5,"thunder-wave"],[9,"quick-attack"],[14,"sweet-kiss"],[19,"double-kick"],[23,"electro-ball"],[27,"charge-beam"],[32,"electroweb"],[37,"shock-wave"],[41,"spark"],[46,"swift"],[51,"slam"],[55,"thunder-punch"],[59,"thunderbolt"],[64,"wild-charge"],[69,"iron-tail"],[73,"thunder"],[85,"zap-cannon"]],"wild":true,"evolves":[]},
{"id":90125,"name":"Holiday Pikachu","base":25,"legend":false,"mega":false,"types":["electric","ice"],"stats":{"hp":45,"atk":60,"def":50,"spa":70,"spd":60,"spe":95},"learn":[[1,"thunder-shock"],[5,"powder-snow"],[9,"thunder-wave"],[14,"quick-attack"],[19,"sweet-kiss"],[23,"electro-ball"],[27,"charge-beam"],[32,"electroweb"],[37,"shock-wave"],[41,"icy-wind"],[45,"aurora-beam"],[50,"thunder-punch"],[55,"volt-switch"],[59,"discharge"],[63,"thunderbolt"],[68,"ice-beam"],[73,"iron-tail"],[77,"thunder"],[81,"blizzard"],[86,"zap-cannon"]],"wild":true,"evolves":[]},
{"id":90225,"name":"Pikachu Illustrator","base":25,"legend":false,"mega":false,"types":["electric"],"stats":{"hp":35,"atk":55,"def":40,"spa":50,"spd":50,"spe":90},"learn":[[1,"thunder-shock"],[6,"thunder-wave"],[10,"quick-attack"],[14,"sweet-kiss"],[19,"double-kick"],[24,"electro-ball"],[28,"charge-beam"],[32,"electroweb"],[37,"shock-wave"],[42,"spark"],[46,"swift"],[50,"slam"],[55,"thunder-punch"],[59,"thunderbolt"],[63,"wild-charge"],[68,"iron-tail"],[73,"thunder"],[85,"zap-cannon"]],"wild":true,"evolves":[]}],"zones":[{"id":145,"level":100,"hp":6.156,"power":0.352,"weather":"storm","region":"kanto"},
{"id":144,"level":100,"hp":11.336,"power":0.272,"weather":"snow","region":"kanto"},
{"id":146,"level":100,"hp":10.343,"power":0.293,"weather":"ash","region":"kanto"},
{"id":150,"level":100,"hp":4.607,"power":0.349,"burst":"psystrike","region":"kanto"},
{"id":151,"level":100,"hp":4.593,"power":0.509,"region":"kanto"},
{"id":250,"level":100,"hp":13.467,"power":0.305,"burst":"sacred-fire","region":"johto"},
{"id":249,"level":100,"hp":4.569,"power":0.463,"burst":"aeroblast","region":"johto"},
{"id":251,"level":100,"hp":6.576,"power":0.533,"region":"johto"},
{"id":377,"level":100,"hp":6.637,"power":0.6,"burst":"rock-slide","region":"hoenn"},
{"id":378,"level":100,"hp":8.008,"power":0.517,"burst":"blizzard","region":"hoenn"},
{"id":379,"level":100,"hp":4.915,"power":0.771,"burst":"iron-head","region":"hoenn"},
{"id":383,"level":100,"hp":6.703,"power":0.4,"weather":"sun","burst":"precipice-blades","region":"hoenn"},
{"id":382,"level":100,"hp":5.289,"power":0.397,"weather":"storm","burst":"origin-pulse","region":"hoenn"},
{"id":385,"level":100,"hp":5.999,"power":0.54,"weather":null,"burst":"doom-desire","region":"hoenn"},
{"id":386,"level":100,"hp":14.206,"power":0.556,"burst":"psycho-boost","formKnobs":{"38601":{"hp":38.958,"power":0.37},"38602":{"hp":4.731,"power":1.091},"38603":{"hp":8.961,"power":0.748}},"region":"hoenn"},
{"id":480,"level":100,"hp":4.325,"power":1.04,"weather":"snow","burst":"mystical-power","region":"sinnoh"},
{"id":482,"level":100,"hp":9.154,"power":0.512,"burst":"mystical-power","region":"sinnoh"},
{"id":483,"level":100,"hp":4.989,"power":0.244,"when":"day","burst":"roar-of-time","region":"sinnoh"},
{"id":484,"level":100,"hp":4.439,"power":0.218,"when":"night","burst":"spacial-rend","region":"sinnoh"},
{"id":487,"level":100,"hp":4.08,"power":0.374,"burst":"shadow-force","region":"sinnoh"},
{"id":48701,"level":100,"hp":4.633,"power":0.319,"burst":"shadow-force","region":"sinnoh"},
{"id":485,"level":100,"hp":8.452,"power":0.405,"weather":"ash","burst":"magma-storm","region":"sinnoh"},
{"id":486,"level":100,"hp":6.579,"power":0.271,"weather":null,"burst":"giga-impact","region":"sinnoh"},
{"id":643,"level":100,"hp":6.188,"power":0.229,"when":"day","region":"unova"},
{"id":644,"level":100,"hp":4.543,"power":0.369,"when":"night","region":"unova"},
{"id":646,"level":100,"hp":5.181,"power":0.432,"weather":"snow","region":"unova"},
{"id":64601,"level":100,"hp":4.915,"power":0.357,"weather":"snow","region":"unova"},
{"id":64602,"level":100,"hp":6.979,"power":0.19,"weather":"snow","region":"unova"},
{"id":638,"level":100,"hp":10.071,"power":0.366,"region":"unova"},
{"id":639,"level":100,"hp":8.814,"power":0.409,"region":"unova"},
{"id":640,"level":100,"hp":14.803,"power":0.698,"region":"unova"},
{"id":649,"level":100,"hp":17.382,"power":0.436,"region":"unova"},
{"id":494,"level":100,"hp":5.981,"power":0.53,"region":"unova"},
{"id":648,"level":100,"hp":6.22,"power":0.4,"weather":null,"when":"day","region":"unova"},
{"id":64801,"level":100,"hp":6.625,"power":0.705,"weather":null,"when":"night","region":"unova"},
{"id":647,"level":100,"hp":7.125,"power":0.643,"weather":null,"region":"unova"},
{"id":645,"level":100,"hp":16.905,"power":0.205,"region":"unova"},
{"id":716,"level":100,"hp":4.867,"power":0.577,"weather":null,"when":"day","burst":"geomancy","region":"kalos"},
{"id":717,"level":100,"hp":5.542,"power":0.443,"weather":null,"when":"night","burst":"oblivion-wing","region":"kalos"},
{"id":718,"level":100,"hp":10.159,"power":0.531,"weather":null,"burst":"thousand-arrows","region":"kalos"},
{"id":719,"level":100,"hp":9.138,"power":0.853,"weather":null,"burst":"diamond-storm","region":"kalos"},
{"id":720,"level":100,"hp":17.439,"power":0.619,"weather":null,"burst":"hyperspace-hole","region":"kalos"},
{"id":72001,"level":100,"hp":12.911,"power":0.264,"weather":null,"burst":"hyperspace-hole","region":"kalos"},
{"id":721,"level":100,"hp":5.476,"power":0.509,"weather":"snow","burst":"steam-eruption","region":"kalos"},
{"id":488,"level":100,"hp":3.261,"power":0.908,"weather":null,"moon":"full","burst":"moonblast","region":"sinnoh"},
{"id":491,"level":100,"hp":7.865,"power":0.848,"weather":null,"moon":"new","burst":"dark-pulse","region":"sinnoh"},
{"id":492,"level":100,"hp":5.921,"power":1.583,"when":"night","burst":"seed-flare","region":"sinnoh"},
{"id":49201,"level":100,"hp":10.261,"power":0.738,"when":"day","burst":"seed-flare","region":"sinnoh"},
{"id":384,"level":100,"hp":8.828,"power":0.277,"burst":"dragon-ascent","region":"hoenn"},
{"id":71501,"level":100,"hp":3,"power":0.925,"weather":"psyche","burst":"psystrike","region":"kalos","mega":true,"weatherDamage":{"psychic":1.1,"flying":0.75,"fairy":0.75}},
{"id":71502,"level":100,"hp":3.6,"power":0.87,"weather":"psyche","burst":"psystrike","region":"kalos","mega":true,"weatherDamage":{"psychic":1.1,"bug":0.75,"ghost":0.75}},
{"id":73801,"level":100,"hp":3.9,"power":0.89,"weather":"breeze","burst":"mist-ball","region":"kalos","mega":true,"weatherDamage":{"ice":0.75,"bug":0.75}},
{"id":73811,"level":100,"hp":4.2,"power":0.875,"weather":"breeze","burst":"luster-purge","region":"kalos","mega":true,"weatherDamage":{"ice":0.75,"bug":0.75}},
{"id":73841,"level":100,"hp":3.6,"power":0.615,"weather":"gale","burst":"dragon-ascent","region":"kalos","mega":true,"weatherDamage":{"flying":1.1,"ice":0.5,"rock":0.75}},
{"id":77191,"level":100,"hp":4.5,"power":1.225,"weather":"sand","burst":"diamond-storm","region":"kalos","mega":true,"weatherDamage":{"steel":0.5}},
{"id":73821,"level":100,"hp":3.9,"power":0.64,"weather":"storm","burst":"origin-pulse","region":"kalos","mega":true,"weatherDamage":{"water":1.1,"fire":0.9,"grass":0.75}},
{"id":73831,"level":100,"hp":3.6,"power":0.55,"weather":"sun","burst":"precipice-blades","region":"kalos","mega":true,"weatherDamage":{"fire":1.1,"water":0.5}}],"themes":[["water","grass","electric"],["fire","rock","ground"],["ice","psychic","steel"],["ghost","dark","poison"],["dragon","fighting","fairy"],["normal","bug","flying"],["grass","bug","fairy"],["electric","steel","poison"],["ice","water","flying"],["ghost","ground","rock"],["fighting","dark","normal"],["dragon","fire","psychic"]]};
return {data};})();
const {btCore}=(()=>{
/* Numerical simulator only. PokeCatch Tools 6.16.36 by SeaL773.
   https://github.com/SeaL773/pokecatch-tools/blob/63907552316330c012a2c5cf2d63594061eadd3d/src/225-battle-core.js
   Lines 1–594, exported as a module. No userscript, game globals or page integration.
MIT License

Copyright (c) 2026 SeaL773

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.

*/
  // ---- The battle core ----
  // A fight's runs on plain numbers: the turns the battle port plays (world, 230-battle-port.js), action for action and
  // draw for draw, without its objects and events, so that a run of a legend's fight takes some 10 µs in place of
  // milliseconds. What a run depends on is read off the game once (btArena) and handed in as plain data: the constants
  // (K, btCoreK), the Pokémon (btFighter) and the fight, stage after stage.
  // runs plays a team (list, its Pokémon in their places) through a course on n runs, the dice of each given by 4
  // numbers (dice, awayDice's state), and writes 5 numbers a run into out: won (1), the share of the team's health left
  // (lost: how far it got), the game's steps, the turn orders a speed tie left unset (unset, in the port) and the turns
  // of the last fight. Given a tally, it adds 3 numbers up there for each of the team over all runs: the damage it does,
  // as the game's own meter counts it (what a burn or a poison takes is of the one that last inflicted it), its attacks
  // that do damage, and how many of these hit.
function btCore(K) {
    // One core does for all fights on the same constants, as the browser makes faster code of functions there is one of
    const like = JSON.stringify(K);
    if (btCore.like === like) return btCore.core;
    const { CHART, EFF_MIN, EFF_MAX, GAP, CRIT, CRIT_MULT, ODDS, TEAM, WA, WS, WD, WP, THAW, FULL_PARA, SELF_HIT, STATUS_MOVE, PARA_TURNS, DOT_TURNS, BOSS_DOT, LOCK_MAX, LOCK_CD, PARA_BLOCK, RESISTED, RESIST_STEP, RESIST_FLOOR,
      FADE, STALL, ROUNDS, RAGE, RAGE_TEAM, COUNTER, BURST, ZONE_TOTAL, NIGHT_SLEEP, XP_ON, XP_BUDDY, AUTO, WAYS } = K;
    const BURN = 1, POISON = 2, PARA = 3, SLEEP = 4, FREEZE = 5, CONFUSED = 6, TRI = 7, MOST = 32, NO_MOVE = 1e3, DRAWS = 64;
    // The dice (sfc32, at state), DRAWS numbers at a time (drawn, the first of them used). What changes all the time and
    // is shared by functions is a var in here, as each read of a let costs a check whether it is set yet
    const state = new Int32Array(4), drawn = new Float64Array(DRAWS);
    var used = DRAWS;
    function draw() {
      let s0 = state[0], s1 = state[1], s2 = state[2], s3 = state[3];
      for (let i = 0; i < DRAWS; i++) {
        const x = (s0 + s1 | 0) + s3 | 0;
        s3 = s3 + 1 | 0; s0 = s1 ^ s1 >>> 9; s1 = s2 + (s2 << 3) | 0; s2 = (s2 << 21 | s2 >>> 11) + x | 0;
        drawn[i] = (x >>> 0) / 4294967296;
      }
      state[0] = s0; state[1] = s1; state[2] = s2; state[3] = s3;
      used = 0;
    }
    function rnd() { if (used === DRAWS) draw(); return drawn[used++]; }
    // n of them left unread
    function pass(n) { for (let i = 0; i < n; i++) { if (used === DRAWS) draw(); used++; } }

    // ---- What two Pokémon come to ----
    // Each Pokémon as the fight goes by it, made once for a course from what it is handed in as (raw). One of yours holds
    // what it comes to with each foe there (vs, by the foe's number, at; met), a foe the weather it is met under (W, by
    // type)
    const fighter = (raw, at, W, vs) => ({ raw, at, W, vs, hp: raw.hp, spe: raw.spe, boss: +raw.boss, er: raw.er, up: raw.up, burst: raw.burst, goal: raw.goal || 0, grows: +!!raw.next });
    // The course under way (lay): its stages, how many foes it has (foes) and those of yours that came so far (known)
    let trip = null;
    function yours(raw) { let f = trip.known.get(raw); if (!f) trip.known.set(raw, (f = fighter(raw, -1, null, new Array(trip.foes).fill(null)))); return f; }
    // An attacker's moves on a target, kept for all runs: how each works there, and by the status of either (cases, made
    // as it is met) what each is worth (worth: the most damage expected picks best) and what it does (blows). A Ditto
    // fights as its target's species does: yours as each of the foes' (as), a foe's (by its number, cp) as the one of
    // yours it meets tells (copy, of that one as sent: own)
    function typeEff(type, on) { let m = 1; for (const t of on) m *= CHART[type][t]; return m; }
    const copied = ({ kinds, by }, cp, lv) => { const [k, atk, spa, hp] = by[cp]; return { ...kinds[k], lv, atk, spa, hp }; };
    function pairOf(att, def, W, own) {
      const a = att.cp >= 0 && own.copy ? copied(own.copy, att.cp, att.lv) : att.as?.[def.id] || att, raw = Float64Array.from(a.moves, (m) => (m.tl ? 1 : typeEff(m.t, def.t)));
      return { a, d: def, W, raw, eff: raw.map((x) => Math.min(EFF_MAX, Math.max(EFF_MIN, x))), gap: GAP ** (a.lv - def.lv), cases: new Array(36).fill(null), ail: att.ail.filter((x) => typeEff(x.t, def.t) !== 0 && !def.no[x.s]), copied: a !== att, changing: null };
    }
    // Power on a pair of statuses and shares of health. A move that cures a status gets its bonus on the hit
    // and the sure knockout, not in the sum by which the move is picked.
    function boost(m, sa, sd, ha, hd) {
      if (m.low) { const n = Math.floor(48 * ha); for (const row of m.low) if (n <= row[0]) return row[1] / m.base; }
      if (m.share) return Math.max(1 / m.base, m.share === 1 ? ha : hd);
      return (m.half && hd <= 0.5) || (m.foe & (1 << sd)) || (m.self & (1 << sa)) ? m.fullAtk ? 2 / WA[sa] : 2 : 1;
    }
    const damage = (p, c, i, pow) => {
      const m = p.a.moves[i];
      if (m.variable) pow *= boost(m, c.sa, c.sd, c.ha, c.hd);
      return ((2 * p.a.lv / 5 + 2) * pow * (m.ph ? c.atk : c.spa) / (m.ph ? c.def : c.spd) / 50 + 2) * (m.tl ? 1 : m.st * p.W[m.t]) * p.eff[i] * p.gap;
    };
    function caseOf(p, sa, sd, ha = 1, hd = 1) {
      const { a, d } = p, L = 2 * a.lv / 5 + 2, full = ha === 1 && hd === 1;
      // The full-health cases stay. For changes of health keep only the last one, reusing its space.
      const c = (!full && p.changing) || { sa, sd, ha, hd, atk: 0, spa: 0, def: 0, spd: 0, pick: 0, worth: new Float64Array(a.n), blows: new Array(a.moves.length).fill(null), best: null, back: null, mid: null, sure: null, least: null, top: -1 };
      if (!full) {
        c.sa = sa; c.sd = sd; c.ha = ha; c.hd = hd;
        c.blows.fill(null); c.back = c.mid = null;
        p.changing = c;
      } else p.cases[sa * 6 + sd] = c;
      c.atk = a.atk * WA[sa]; c.spa = a.spa * WS[sa]; c.def = d.def * WD[sd]; c.spd = d.spd * WP[sd]; c.pick = a.none;
      let top = 0;
      for (let i = 0; i < a.n; i++) {
        const m = a.moves[i], k = m.variable && !m.cure ? boost(m, sa, sd, ha, hd) : 1;
        const v = c.worth[i] = (L * m.p * k * (m.ph ? c.atk : c.spa) / Math.max(1, m.ph ? c.def : c.spd) / 50 + 2) * (m.acc / 100 * m.st * p.W[m.t]) * p.eff[i];
        if (v > top) { top = v; c.pick = i; }
      }
      if (a.n && !(top > 0)) c.pick = a.struggle;
      c.best = blowOf(p, c, c.pick);
      return c;
    }
    // One move there: the damage it does before its roll, without a crit and with one (does, crit; of a move whose hits
    // differ each hit's, list), how many hits (n, below 0: drawn), its kind (0: does none, 1: does not work there, 2: one
    // hit, 3: several), and whether it does more than damage (more)
    function blowOf(p, c, i) {
      if (c.blows[i]) return c.blows[i];
      const m = p.a.moves[i], does = damage(p, c, i, m.hp);
      return (c.blows[i] = { m, kind: !(m.p > 0) ? 0 : p.eff[i] === 0 ? 1 : m.n ? 3 : 2, acc: m.acc, n: m.n, does, crit: does * CRIT_MULT, list: m.ps ? Float64Array.from(m.ps, (pow) => damage(p, c, i, pow)) : null, tl: m.tl, more: +!!(m.dr || m.fs || m.fire || m.cure) });
    }
    // The moves with the least damage each does there (least, the last does the most: top), in the order one that surely
    // knocks the target out is taken: the most accurate first, then the strongest, less those doing no more than one
    // before them
    function sureOf(p, c) {
      const M = p.a.moves, list = [];
      for (let i = 0; i < p.a.n; i++) if (p.eff[i] !== 0) list.push([i, Math.max(1, Math.floor(damage(p, c, i, M[i].lo) * 0.85))]);
      let top = 0;
      const some = list.sort(([x], [y]) => M[y].acc - M[x].acc || M[y].p - M[x].p).filter(([, dmg]) => dmg > top && (top = dmg));
      c.sure = some.map(([i]) => blowOf(p, c, i));
      c.least = Int32Array.from(some, ([, dmg]) => dmg);
      // Last, as it tells that the two before it are there
      c.top = top;
    }
    // What a legend strikes back with: its own counter, or its weakest move of another type than its own (moveFor), or
    // in some zones (mid) its middling one of its own (midMove)
    function backOf(p, c, mid) {
      const { a, raw } = p, M = a.moves, all = [], weaker = (x, y) => M[x].p - M[y].p;
      for (let i = 0; i < a.n; i++) if (raw[i] !== 0) all.push(i);
      const own = all.filter((i) => M[i].st !== 1).sort(weaker), rest = all.filter((i) => i !== c.pick), off = rest.filter((i) => M[i].st === 1);
      const i = a.counter >= 0 && raw[a.counter] !== 0 ? a.counter : a.counter < 0 && mid && own.length ? own[(own.length - 1) >> 1] : (off.length ? off : rest).sort(weaker)[0] ?? c.pick;
      return (c[mid ? 'mid' : 'back'] = blowOf(p, c, i));
    }
    // One of yours and a foe: each on the other (to, from), and their matchup at the foe's full health (full; weigh)
    function meeting(x, y) { return x.f.vs[y.f.at] = { to: pairOf(x.f.raw, y.f.raw, y.f.W, x.own.raw), from: pairOf(y.f.raw, x.f.raw, y.f.W, x.own.raw), full: -1, edge: 0.5, taken: 0.5, dealt: 0.5, weak: 0.5 }; }
    function met(x, y) { const b = x.f.vs[y.f.at]; return b !== null ? b : meeting(x, y); }
    // How many hits of its best move one needs on a target's health
    function hitsOn(p, health) {
      const c = p.cases[0] || caseOf(p, 0, 0), i = c.pick, m = p.a.moves[i];
      const per = m.p > 0 && p.eff[i] ? Math.max(1, Math.floor(damage(p, c, i, m.p) * 0.925)) * m.acc / 100 : 0;
      return per > 0 ? Math.max(1, health / per) : NO_MOVE;
    }
    // The hits one of yours stands over those it needs (edge), what one hit takes of either's health (taken, dealt), and
    // how weak it is to the foe's best move
    function weigh(b, health, full) {
      const stands = hitsOn(b.from, health), needs = hitsOn(b.to, full), i = b.from.cases[0].pick;
      b.full = full;
      b.edge = Math.log2(stands / needs);
      b.taken = 1 / stands;
      b.dealt = 1 / needs;
      b.weak = b.from.a.moves[i].p > 0 ? b.from.eff[i] : 0;
    }

    // ---- The fight on ----
    // Its Pokémon, each in a seat: yours first (to nA), then the foes (to nF), and what each stands at: who it is (f;
    // own: as sent), health and its most (whole numbers, as all damage is), status (st; slept, lost, bit, cap, lock: the
    // port's sleep, lost, bit, stCap and lockCd), who burnt or poisoned it (burnt), confusion, statuses landed (landed),
    // whether its next attack does not miss (sure), whether it still acts this turn (due) and is on the field (on). What
    // is asked at every turn is told as 0 or 1, as comparing numbers is quicker than asking whether something is true
    const seats = Array.from({ length: MOST }, (_, i) => ({ i, mine: 0, f: null, own: null, hp: 0, full: 0, st: 0, slept: 0, lost: 0, bit: 0, cap: 0, lock: 0, burnt: 0, conf: 0, landed: 0, sure: 0, due: 0, on: 0 }));
    // The seats on either side of the field (null: empty), the turn's order, yours still standing, and those to come in
    const [inA, inF, queue, field, want, there] = Array.from({ length: 6 }, () => new Array(MOST).fill(null));
    // By seat: its speed as the order goes by it, its matchup, its experience
    const spe = new Float64Array(MOST), edge = new Float64Array(MOST), xp = new Float64Array(MOST), sums = new Float64Array(128), resists = [];
    // What a hit adds to a legend's rage by how many of yours stand (since v0.6.354: the fewer, the more), and what fills
    // it: the game's TEAM / n and RAGE, ten times over, as whole numbers
    const ADDS = Array.from({ length: TEAM + 1 }, (_, n) => 10 * TEAM / (RAGE_TEAM ? Math.max(1, n) : TEAM)), FULL = 10 * RAGE;
    var S = null, power = 1, counter = 1, burst = 1, nA = 0, nF = 0, sentA = 0, sentF = 0, turn = 0, calm = 0, rage = 0, q = 0, qn = 0, over = 0, ties = 0, standing = -1, changed = 0, sorted = 0, tally = null;
    function isUp(from, to) { for (let i = from; i < to; i++) if (seats[i].hp > 0) return true; return false; }
    function caseAt(p, x, y) {
      if (p.a.varHp) {
        const ha = p.a.varHp & 1 ? Math.min(1, x.hp / (p.copied ? p.a.hp : x.full)) : 1, hd = p.a.varHp & 2 ? y.hp / y.full : 1;
        if (ha !== 1 || hd !== 1) {
          const c = p.changing;
          return c && c.sa === x.st && c.sd === y.st && c.ha === ha && c.hd === hd ? c : caseOf(p, x.st, y.st, ha, hd);
        }
      }
      const c = p.cases[x.st * 6 + y.st];
      return c !== null ? c : caseOf(p, x.st, y.st);
    }

    // Statuses: a boss's resistance growing with each landed, its sleep and freeze fading
    function resist(n) { while (resists.length <= n) resists.push(Math.max(RESIST_FLOOR, RESIST_STEP ** resists.length)); return resists[n]; }
    function chance(y, s) { return y.f.er * (RESISTED[s] ? resist(y.landed) : 1); }
    function open(y, s) { return s === CONFUSED ? y.conf === 0 : !(y.st > 0 || ((s === SLEEP || s === FREEZE) && y.lock > 0)); }
    function wake(x) {
      if (x.st === PARA) sorted = 0; else if (x.f.boss > 0) x.lock = LOCK_CD + 1;
      x.st = x.slept = x.lost = x.cap = x.bit = 0;
    }
    function inflict(y, s) {
      if (s === CONFUSED) y.conf = 2 + Math.floor(rnd() * 4);
      else { y.st = s; if (s === PARA) sorted = 0; y.lost = y.bit = y.cap = 0; if (s === SLEEP) y.slept = 1 + Math.floor(rnd() * 3); }
    }
    function landStatus(y, s, x) {
      inflict(y, s);
      if (s === BURN || s === POISON) y.burnt = x.i;
      if (!RESISTED[s]) return;
      const n = ++y.landed, f = y.f.boss > 0 && FADE[s], most = f?.length ? f[Math.min(n, f.length) - 1] : 0;
      if (most) { y.cap = most; if (s === SLEEP) y.slept = 1 + Math.floor(rnd() * most); }
    }
    function hurt(x, n) { x.hp = x.hp > n ? x.hp - n : 0; }
    // One down: its side's last ends the fight, else the next comes in
    function down(x) {
      if (x.hp > 0 || over > 0) return;
      changed = 1;
      if (x.mine > 0) { standing = -1; if (!isUp(0, nA)) over = 2; } else if (!isUp(nA, nF)) over = 1;
    }

    // Damage scaled, rounded as the game does, and one hit's: with its crit and its spread
    function scaled(n, k) { return Math.max(1, n * k + 0.5 | 0); }
    function one(does, crit) { return Math.max(1, (rnd() < CRIT ? crit : does) * (0.85 + rnd() * 0.15) | 0); }
    // One move's roll on a target, scaled (k), hits past the target's fall left out: the damage, 0 for a miss. by: the
    // one whose misses are kept, as one that missed does not miss its next attack
    function roll(b, by, y, k) {
      if (b.kind === 0) return 0;
      if (by !== null && by.sure > 0) by.sure = 0;
      else if (rnd() * 100 > b.acc) { if (by !== null) by.sure = 1; return 0; }
      return b.kind === 2 ? scaled(one(b.does, b.crit), k) : b.kind === 1 ? 0 : many(b, y, k);
    }
    function many(b, y, k) {
      let hits = b.n, sum = 0, left = y.hp;
      if (hits < 0) { hits = 2; let v = rnd(); for (let r = 0; r < ODDS.length && (v -= ODDS[r]) > 0; r++) hits = r + 3; }
      for (let h = 0; h < hits; h++) {
        const n = scaled(b.list ? one(b.list[h], b.list[h] * CRIT_MULT) : one(b.does, b.crit), k);
        if (left > 0) { left -= n; sum += n; }
      }
      return sum;
    }
    // What a move that did damage does besides: some of it back to a draining attacker (was: the target's health before),
    // then its status
    function after(x, y, m, was) {
      if (m.dr) {
        const got = Math.min(x.full - x.hp, Math.max(1, Math.ceil(x.full * m.dr)));
        if (was > 0 && x.hp > 0 && got > 0) x.hp += got;
      }
      if (!(y.hp > 0)) return;
      if (m.cure && (m.foe & (1 << y.st))) wake(y);
      if (y.st === FREEZE && m.fire) wake(y);
      if (!m.fs) return;
      let s = m.fs;
      if (s === TRI) { const v = Math.floor(rnd() * 3); s = v === 0 ? BURN : v === 1 ? PARA : FREEZE; }
      if (rnd() * 100 < m.fc * chance(y, s) && !y.f.raw.no[s] && open(y, s)) landStatus(y, s, x);
    }
    function ailOf(p, y) { for (let i = 0; i < p.ail.length; i++) if (open(y, p.ail[i].s)) return p.ail[i]; return null; }
    // An attack: the move that surely knocks the target out, else a status move by its odds, else the best
    function attack(x, y, p, k) {
      const c = caseAt(p, x, y);
      let b = null;
      if (c === p.changing) {
        for (const i of p.a.finish) if (p.eff[i] && scaled(Math.max(1, Math.floor(damage(p, c, i, p.a.moves[i].lo) * 0.85)), k) >= y.hp) { b = blowOf(p, c, i); break; }
      } else {
        if (c.top < 0) sureOf(p, c);
        if (scaled(c.top, k) >= y.hp && c.top > 0) { let j = 0; while (scaled(c.least[j], k) < y.hp) j++; b = c.sure[j]; }
      }
      if (b === null) {
        b = c.best;
        const s = p.ail.length ? ailOf(p, y) : null;
        if (s !== null && (rnd() < STATUS_MOVE || b.tl)) {
          if (rnd() * 100 < s.c * chance(y, s.s)) { landStatus(y, s.s, x); calm = 0; }
          return 0;
        }
      }
      const n = roll(b, x, y, k);
      if (tally !== null && x.mine > 0) { tally[3 * x.i] += n; tally[3 * x.i + 1]++; tally[3 * x.i + 2] += +(n > 0); }
      if (n > 0) {
        const was = y.hp;
        calm = 0;
        hurt(y, n);
        if (b.more > 0) after(x, y, b.m, was);
        down(y);
      }
      return n;
    }
    // Yours standing on the field, in their places (field), and how many: looked up again once one falls or comes in
    function mine() {
      if (standing < 0) { standing = 0; for (let i = 0; i < sentA; i++) { const x = inA[i]; if (x !== null && x.hp > 0) field[standing++] = x; } }
      return standing;
    }
    // The move a foe picks for the whole field: the most damage expected in all
    function bestOn(x, n) {
      const a = x.f.raw;
      let best = a.none, top = 0;
      for (let i = 0; i < a.n; i++) sums[i] = 0;
      for (let j = 0; j < n; j++) { const y = field[j], v = caseAt(met(y, x).from, x, y).worth; for (let i = 0; i < a.n; i++) sums[i] += v[i]; }
      for (let i = 0; i < a.n; i++) if (sums[i] > top) { top = sums[i]; best = i; }
      return a.n && !(top > 0) ? a.struggle : best;
    }
    function anyOf(n) { return field[rnd() * n | 0]; }
    // A foe striking a full field at once (aoe)
    function sweep(x, n) {
      const i = ailOf(met(field[0], x).from, field[0]) && rnd() < STATUS_MOVE ? -1 : bestOn(x, n), m = i < 0 ? null : x.f.raw.moves[i], k = power * (ZONE_TOTAL / n);
      if (!m || m.p <= 0) { const y = anyOf(n); attack(x, y, met(y, x).from, power); return; }
      for (let j = 0; j < n; j++) {
        const y = field[j], p = met(y, x).from, d = roll(blowOf(p, caseAt(p, x, y), i), null, y, k), was = y.hp;
        if (d > 0) { calm = 0; hurt(y, d); after(x, y, m, was); }
      }
      for (let j = 0; j < n; j++) down(field[j]);
    }
    // The legend's rage: hit, it strikes one back, or all of them once it is full. What scales these strikes is reckoned
    // as the fight begins (counter, burst)
    function strike(x, y, b, k) {
      const n = roll(b, x, y, k);
      if (n > 0) { calm = 0; hurt(y, n); if (b.m.cure && y.hp > 0 && (b.m.foe & (1 << y.st))) wake(y); }
    }
    function strikeBack() {
      let x = null;
      for (let i = 0; i < sentF && x === null; i++) if (inF[i] !== null && inF[i].hp > 0 && inF[i].f.boss > 0) x = inF[i];
      if (x === null || x.st === SLEEP || x.st === FREEZE) return;
      if (x.st === PARA && rnd() < PARA_BLOCK) return;
      const n = mine();
      rage += ADDS[n];
      if (n === 0) return;
      if (rage < FULL) {
        const y = anyOf(n), p = met(y, x).from, c = caseAt(p, x, y), b = S.mid > 0 ? c.mid : c.back;
        strike(x, y, b !== null ? b : backOf(p, c, S.mid), counter);
        down(y);
        return;
      }
      const own = x.f.burst, all = own < 0 ? bestOn(x, n) : -1;
      for (let j = 0; j < n; j++) {
        const y = field[j], p = met(y, x).from, c = caseAt(p, x, y);
        const i = own < 0 && j && (x.f.raw.varHp & 2 || x.f.raw.cures) ? bestOn(x, n) : all;
        strike(x, y, own < 0 ? blowOf(p, c, i) : p.raw[own] !== 0 ? blowOf(p, c, own) : c.best, burst);
      }
      rage = 0;
      for (let j = 0; j < n; j++) down(field[j]);
    }

    // The matchup of one of yours on the n foes there. On one: the hits it stands over those it needs. On several (since
    // v0.6.33): the hits it stands from them all at once over the fewest it needs on any of them, less where one's best
    // move is of a type it is weak to
    function edgeOn(x, n) {
      let taken = 0, dealt = 0, weak = 0;
      for (let j = 0; j < n; j++) {
        const y = there[j], b = met(x, y);
        if (b.full !== y.full) weigh(b, x.full, y.full);
        if (n === 1) return b.edge;
        taken += b.taken;
        dealt = Math.max(dealt, b.dealt);
        weak = Math.max(weak, b.weak);
      }
      return Math.log2(dealt / taken) - (weak >= 4 ? 1.5 : weak >= 2 ? 0.5 : 0);
    }
    function has(list, n, x) { for (let i = 0; i < n; i++) if (list[i] === x) return true; return false; }
    // The seats of a side (list, n of them) filled with those wanted, as many as it has room for (size): how many it has
    let came = 0;
    function fill(list, n, some, wanted, size) {
      if (n === 0) { for (; n < wanted; n++) { list[n] = some[n]; some[n].on = came = 1; } return n; }
      for (let i = 0; i < size; i++) {
        const cur = i < n ? list[i] : null;
        if (cur !== null && has(some, wanted, cur)) continue;
        let next = null;
        for (let j = 0; j < wanted && next === null; j++) if (!has(list, n, some[j])) next = some[j];
        if (next === null && cur === null) continue;
        while (n <= i) list[n++] = null;
        list[i] = next;
        if (cur !== null) { cur.on = cur.due = 0; if (cur.mine > 0) cur.conf = 0; }
        if (next !== null) { next.on = 1; came = 1; }
      }
      while (n && list[n - 1] === null) n--;
      return n;
    }
    // Who is on the field: yours by their matchup on the foes there, those already in a little ahead, the foes as they
    // come. Tells whether one came in, which takes a step of its own
    function sendIn() {
      changed = came = 0;
      standing = -1;
      // With all of both sides on the field already, the fallen only leave it
      if (sentA === nA && sentF === nF - nA) { for (let i = 0; i < nF; i++) { const x = seats[i]; if (!(x.hp > 0)) x.on = x.due = 0; } return 0; }
      sorted = 0;
      let foes = 0, n = 0;
      for (let i = nA; i < nF && foes < S.foeSlots; i++) if (seats[i].hp > 0) there[foes++] = seats[i];
      // The best of yours as they come, as many as there is room for
      for (let i = 0; i < nA; i++) {
        const x = seats[i];
        if (!(x.hp > 0)) continue;
        const v = edge[i] = AUTO && foes ? edgeOn(x, foes) + (x.on > 0 ? 0.1 : 0) : 0;
        let j = n < S.slots ? n++ : n;
        for (; j > 0 && edge[want[j - 1].i] < v; j--) if (j < n) want[j] = want[j - 1];
        if (j < n) want[j] = x;
      }
      sentA = fill(inA, sentA, want, n, S.slots);
      sentF = fill(inF, sentF, there, foes, S.foeSlots);
      return came;
    }
    // The turn's order, the fastest first, kept while nothing it turns on changes. A tie is drawn on as this browser's
    // sort compares (WAYS, sortAs in the port), and counted where that leaves the order unset (unset)
    function order() {
      q = 0;
      if (sorted > 0) return;
      sorted = 1;
      qn = 0;
      for (let i = 0; i < sentA; i++) if (inA[i] !== null && inA[i].hp > 0) line(inA[i]);
      for (let i = 0; i < sentF; i++) if (inF[i] !== null && inF[i].hp > 0) line(inF[i]);
      if (sorted === 0) tie();
    }
    // One more in the order, behind any as fast as it
    function line(x) {
      const v = spe[x.i] = x.f.spe * (x.st === PARA ? 0.25 : 1);
      let j = qn++;
      x.due = 1;
      while (j > 0 && spe[queue[j - 1].i] < v) { queue[j] = queue[j - 1]; j--; }
      queue[j] = x;
      if (j > 0 && spe[queue[j - 1].i] === v) sorted = 0;
    }
    function tie() {
      let n = 0;
      for (let i = 0; i < sentA; i++) if (inA[i] !== null && inA[i].hp > 0) queue[n++] = inA[i];
      for (let i = 0; i < sentF; i++) if (inF[i] !== null && inF[i].hp > 0) queue[n++] = inF[i];
      const way = WAYS[Math.min(n, WAYS.length - 1)], cmp = (x, y) => spe[y.i] - spe[x.i] || rnd() - 0.5;
      let i = 1;
      if (way === 'run' && n > 1) {
        const desc = cmp(queue[1], queue[0]) < 0;
        let prev = queue[1];
        for (i = 2; i < n; i++) { const o = cmp(queue[i], prev); if (desc ? o >= 0 : o < 0) break; prev = queue[i]; }
        if (desc) for (let x = 0, y = i - 1; x < y; x++, y--) { const t = queue[x]; queue[x] = queue[y]; queue[y] = t; }
      }
      for (; i < n; i++) {
        const x = queue[i];
        let lo = 0, hi = i;
        if (way === 'linear') for (lo = i; lo > 0 && cmp(queue[lo - 1], x) > 0;) lo--;
        else while (lo < hi) { const mid = lo + ((hi - lo) >> 1); if (cmp(x, queue[mid]) < 0) hi = mid; else lo = mid + 1; }
        for (let j = i; j > lo; j--) queue[j] = queue[j - 1];
        queue[lo] = x;
      }
      if (way === 'linear') return;
      for (let j = 0; j < n; j++) { let same = 0; for (let k = 0; k < n; k++) if (spe[queue[k].i] === spe[queue[j].i]) same++; if (same > (way === 'binary' ? 2 : 1)) { ties++; return; } }
    }
    // The foe one of yours goes for: a draw each, which tells nothing where there is but one
    function target(x) {
      if (sentF === 1) { pass(1); return inF[0]; }
      let y = null, top = -1;
      for (let i = 0; i < sentF; i++) {
        const z = inF[i];
        if (z === null || !(z.hp > 0)) continue;
        const p = met(x, z).to, c = caseAt(p, x, z), m = c.best.m, k = m.variable ? boost(m, x.st, z.st, x.hp / x.full, z.hp / z.full) : 1;
        const v = Math.max(0, m.p) * k * (m.tl ? 1 : p.eff[c.pick]) / Math.max(1, z.hp) * (0.95 + rnd() * 0.1);
        if (y === null || v > top) { top = v; y = z; }
      }
      return y;
    }
    // What one's status does first: whether it keeps it from acting (held; before, in the port)
    function held(x) {
      const s = x.st;
      if ((s === SLEEP || s === FREEZE) && x.f.boss > 0) {
        if (x.lost < Math.min(LOCK_MAX, x.cap || Infinity) && (s === SLEEP ? x.lost < x.slept : rnd() >= THAW)) { x.lost++; return true; }
        wake(x);
      } else if (s === SLEEP) {
        if (x.slept > 0) { x.slept--; return true; }
        x.st = 0;
      } else if (s === FREEZE) {
        if (rnd() >= THAW) return true;
        x.st = 0;
      } else if (s === PARA) { x.bit++; return rnd() < FULL_PARA; }
      return false;
    }
    // What its paralysis, its burn or its poison does last (after, in the port)
    function wear(x) {
      if (x.st === PARA) { const n = x.cap || PARA_TURNS; if (n && x.bit >= n) { x.st = x.bit = x.cap = 0; sorted = 0; } } else if (x.st === BURN || x.st === POISON) {
        const big = x.mine === 0 && (S.boss > 0 || x.f.boss > 0), turns = big ? BOSS_DOT : DOT_TURNS, n = Math.max(1, Math.floor(x.full / (big ? x.f.raw.hurt : 8)));
        calm = 0;
        if (tally !== null && x.mine === 0) tally[3 * x.burnt] += n;
        hurt(x, n);
        down(x);
        x.bit++;
        if (turns && x.bit >= turns && x.hp > 0) x.st = x.bit = 0;
      }
    }
    // One's action, and what a legend struck gives back
    function act(x) {
      let skip = false, done = 0;
      if (x.st > 0) skip = held(x);
      if (x.conf > 0 && !skip && --x.conf > 0 && rnd() < SELF_HIT) { calm = 0; hurt(x, x.f.raw.self); down(x); skip = true; }
      if (!skip) {
        if (x.mine > 0) { const y = target(x); done = attack(x, y, met(x, y).to, 1); } else {
          const n = mine();
          if (S.sweeps > 0 && n > 1) sweep(x, n); else { const y = anyOf(n); attack(x, y, met(y, x).from, power); }
        }
      }
      if (x.st !== 0 && over === 0 && x.hp > 0) wear(x);
      if (done > 0 && S.rages > 0 && over === 0) strikeBack();
    }

    // ---- A run ----
    // A course as the runs go by it, its foes made ready, each numbered by the weather it is met under
    const trips = new WeakMap();
    function lay(x) {
      const seen = x.skies.map(() => new Map());
      let foes = 0;
      const stages = x.stages.map((s) => {
        const of = seen[s.sky], foe = (raw) => { let f = of.get(raw); if (!f) of.set(raw, (f = fighter(raw, foes++, x.skies[s.sky], null))); return f; };
        return { ...s, boss: +s.boss, rages: +s.rages, mid: +s.mid, sweeps: +s.sweeps, foes: s.foes.map(foe), way: s.way && { ...s.way, list: s.way.list.map((e) => ({ w: e.w, f: e.f.map(foe) })) } };
      });
      const laid = { stages, foes, known: new Map() };
      trips.set(x, laid);
      return laid;
    }
    const lone = [null];
    // A stage's foes met, as the game's step sets the fight up: a wild one on a zone's way drawn first (way: wayFoe in
    // the port: the species, its level, its form, what making it draws, and whether it sleeps at night). A legend's
    // health and damage grow with your team (lift: the port's aura and meet), as it stands by then
    function begin(stage) {
      S = stage;
      const L = S.lift;
      let most = 0, back = S.back;
      power = S.power;
      if (L) {
        for (let i = 0; i < nA; i++) most += seats[i].f.up;
        const up = L.aura ? (most / nA) ** L.aura : 1, p = L.power * up ** 2 || 1;
        most = Math.floor(L.hp * (L.wide * (L.health * up)));
        power = L.on * p;
        back = L.back * p;
      }
      counter = back * COUNTER;
      burst = back * BURST;
      let foes = S.foes, naps = false;
      if (S.way) {
        let v = rnd() * S.way.total, f = S.way.list[0].f[0];
        for (const e of S.way.list) if ((v -= e.w) <= 0) { f = e.f[Math.floor(rnd() * e.f.length)]; break; }
        pass(S.way.draws + (f.raw.more ? 1 : 0));
        lone[0] = f;
        foes = lone;
        naps = f.raw.naps && rnd() < NIGHT_SLEEP;
      }
      nF = nA + foes.length;
      for (let i = 0; i < foes.length; i++) { const x = seats[nA + i]; x.f = foes[i]; x.hp = x.full = most || x.f.hp; x.st = x.slept = x.lost = x.bit = x.sure = x.cap = x.lock = 0; }
      for (let i = 0; i < nF; i++) { const x = seats[i]; x.on = x.due = x.conf = x.landed = 0; }
      if (naps) inflict(seats[nA], SLEEP);
      sentA = sentF = turn = calm = rage = over = 0;
      sendIn();
      order();
    }
    // The fight on to its end, for max steps at most: the steps taken; over then tells how: 1 the foes down, 2 yours,
    // 3 drawn out
    function play(max) {
      let steps = 0;
      while (over === 0 && steps < max) {
        steps++;
        if (changed > 0 && sendIn() > 0) continue;
        let x = null;
        do {
          if (q === qn) {
            turn++;
            for (let i = nA; i < nF; i++) if (seats[i].lock > 0) seats[i].lock--;
            if (++calm > STALL || turn > ROUNDS) { over = 3; return steps; }
            order();
          }
          x = queue[q++];
        } while (x.due === 0 || x.hp === 0);
        act(x);
      }
      return steps;
    }
    // Experience one of yours gets, and the levels it gains with it, where the fight can give it any (next: as it is a
    // level up, need: what that takes; gainXp in the port)
    let kos = 0;
    function feed(x, n) {
      const i = x.i, was = x.f;
      let f = was;
      for (xp[i] += n; f.grows > 0 && xp[i] >= f.raw.need; f = yours(f.raw.next)) xp[i] -= f.raw.need;
      if (f === was) return;
      x.f = f;
      x.full = f.hp;
      if (x.hp > 0) x.hp += f.hp - was.hp;
    }
    // A foe down that gives some (S.more): what each gets, then the candy of your companion, once enough are down (goal)
    // since its last (kos; the game's buddyKo)
    function gain(foe) {
      for (let i = 0; i < nA; i++) { const x = seats[i]; if (x.f.grows > 0) feed(x, Math.round(foe.raw.xp * (x.on > 0 ? XP_ON : 1) * (x.f.raw.buddy ? XP_BUDDY : 1) * S.more)); }
      for (let i = 0; i < nA; i++) { const x = seats[i]; if (x.f.goal && ++kos >= x.f.goal) { kos = 0; if (x.f.grows > 0) feed(x, x.f.raw.candy); } }
    }
    function share(from, to) { let left = 0, all = 0; for (let i = from; i < to; i++) { left += seats[i].hp; all += seats[i].full; } return left / (all || 1); }
    function heal() { for (let i = 0; i < nA; i++) { const x = seats[i]; x.hp = x.full; x.st = x.slept = x.lost = x.bit = x.conf = x.cap = 0; } }
    function runs(list, course, dice, n, out, o = 0, sums = null) {
      trip = trips.get(course) || lay(course);
      tally = sums;
      nA = list.length;
      // The course is let go of after the runs, one that fails too: the core is kept, and would keep all known of it
      try {
        for (let i = 0; i < MOST; i++) seats[i].mine = +(i < nA);
        for (let i = 0; i < nA; i++) seats[i].own = yours(list[i]);
        for (let r = 0; r < n; r++, o += 5) {
          for (let i = 0; i < 4; i++) state[i] = dice[4 * r + i];
          used = DRAWS;
          ties = 0;
          for (let i = 0; i < nA; i++) { const x = seats[i]; x.f = x.own; x.full = x.f.hp; x.sure = x.lock = 0; xp[i] = x.f.raw.xp; }
          heal();
          let steps = 0, won = 1, far = 0;
          kos = course.ko;
          for (let i = 0; i < trip.stages.length; i++) {
            const stage = trip.stages[i];
            if (stage.heal) heal();
            pass(stage.draws);
            begin(stage);
            steps += stage.steps + play(20000);
            // A fight drawn out goes to the side with more health left, its foe down as any other
            const down = over === 1 || (over === 3 && !stage.hard && share(0, nA) > share(nA, nF));
            if (down && S.more) gain(seats[nA].f);
            if (down || (over === 3 && stage.passes)) continue;
            won = 0;
            far = Math.min(1, Math.max(0, (stage.at + (1 - share(nA, nF))) / course.nodes));
            break;
          }
          out[o] = won; out[o + 1] = won ? share(0, nA) : far; out[o + 2] = steps; out[o + 3] = ties; out[o + 4] = turn;
        }
      } finally { trip = null; }
      return out;
    }
    btCore.like = like;
    return (btCore.core = { runs });
  }
return {btCore};})();
const {stats,dex,byName,rules,weather,moveInfo,profile,fighter,checkTeam}=(()=>{
// Offline numeric adapter for SeaL773's battle core. No access to a live account.

const {rules:C,moves,types, status}=data;
const typesList=Object.keys(types);
const statuses=['','burn','poison','paralysis','sleep','freeze','confusion','tri'];
const immune={burn:['fire'],freeze:['ice'],poison:['steel','poison'],paralysis:['electric']};
const exceptions=new Set(['spore','sacred-fire','nuzzle','zap-cannon','inferno','dynamic-punch']);
const stats=['atk','def','spa','spd','spe'];
const dex=new Map(data.cards.map(d=>[d.id,d]));
const names=new Map();
for(const d of data.cards) names.set(d.name,names.has(d.name)?null:d);
function byName(name){
  const d=names.get(name);
  if(!d) throw Error((d===null?'Ambiguous form • ':'Unknown form • ')+name);
  return d;
}
const integer=(v,lo,hi)=>Number.isInteger(v)&&v>=lo&&v<=hi;
function rules(auto) {
  if(typeof auto!=='boolean') throw Error('Select Auto Switch');
  const X=C.STATUS_FX,B=C.BOSS_STATUS,R=C.STATUS_RESIST,L=C.LEGEND_ZONE;
  const scale=k=>statuses.slice(0,6).map(s=>X.STAT[s]?.[0]===k?X.STAT[s][1]:1);
  return {
    CHART:typesList.map(a=>typesList.map(d=>types[a][d]??1)),EFF_MIN:C.TYPE_EFF_MIN,EFF_MAX:C.TYPE_EFF_MAX,
    GAP:C.LEVEL_GAP,CRIT:C.CRIT_CHANCE,CRIT_MULT:C.CRIT_MULT,ODDS:C.MULTI_HIT_ODDS,TEAM:C.TEAM_SIZE,
    WA:scale('atk'),WS:scale('spa'),WD:scale('def'),WP:scale('spd'),THAW:C.THAW_CHANCE,
    FULL_PARA:C.FULL_PARA_CHANCE,SELF_HIT:C.CONFUSION_SELF_HIT,STATUS_MOVE:C.STATUS_MOVE_CHANCE,
    PARA_TURNS:X.PARA_TURNS,DOT_TURNS:X.DOT_TURNS,BOSS_DOT:B.DOT_TURNS,LOCK_MAX:B.LOCK_MAX,
    LOCK_CD:B.LOCK_CD,PARA_BLOCK:B.PARA_BLOCK,FADE:statuses.map(s=>B.FADE[s]||null),
    RESISTED:statuses.map(s=>R.ON.includes(s)),RESIST_STEP:R.STEP,RESIST_FLOOR:R.FLOOR,
    STALL:C.STALL_ROUNDS,ROUNDS:C.MAX_ROUNDS,RAGE:L.RAGE,RAGE_TEAM:L.RAGE_TEAM,COUNTER:L.COUNTER,
    BURST:L.BURST,ZONE_TOTAL:C.BOSS_ZONE_TOTAL,NIGHT_SLEEP:C.NIGHT_SLEEP,XP_ON:C.XP_ACTIVE_BONUS,
    XP_BUDDY:C.BUDDY_XP_MULT,AUTO:auto,WAYS:['linear']
  };
}
function weather(zone) {
  const night=zone.night||zone.when==='night'||zone.moon;
  return typesList.map(t=>(zone.weatherDamage?.[t]??C.weather[zone.weather]?.[t]??1)*(night?C.NIGHT_DAMAGE[t]??1:1));
}
function moveInfo(key) {
  const m=moves[key];
  if(!Object.hasOwn(moves,key))throw Error('Unknown move');
  const h=C.MULTI_HIT[key],raw=m.power||0;
  const hits=h==='2-5'?C.MULTI_HIT_ODDS.reduce((a,v,i)=>a+(i+2)*v,0):h??1;
  const p=C.SIGNATURE_POWER[key]??C.MOVE_POWER_OVERRIDES[key]??(Array.isArray(h)?h.reduce((a,v)=>a+v,0):raw*hits);
  const [lo,hi,min]=C.ACC_CURVE;
  const acc=p>0?100-(100-min)*Math.min(1,Math.max(0,p-lo)/(hi-lo)):m.acc||100;
  const effect=status[key],cap=exceptions.has(key)?75:raw?30:75;
  const hp=C.POWER_HP[key],when=C.POWER_IF[key];
  const mask=list=>(list||[]).reduce((v,status)=>v|1<<statuses.indexOf(status),0);
  return {key,p,acc,variable:!!(hp||when),low:hp?.low,base:hp?p:0,
    share:!hp||hp.low?0:hp.foe?2:1,half:!!when?.half,foe:mask(when?.foe),self:mask(when?.self),
    fullAtk:!!when?.fullAtk,cure:!!when?.cure,
    lo:h==='2-5'?2*raw:p,hp:h?raw:p,n:h==='2-5'?-1:Array.isArray(h)?h.length:h||0,
    ps:Array.isArray(h)?h:null,ph:m.cat==='phys',t:typesList.indexOf(m.type),dr:C.DRAIN[key]||0,
    fire:m.type==='fire',fs:effect?statuses.indexOf(effect[0]):0,fc:effect?Math.min(cap,effect[1]):0};
}
function profile(id,changes={}) {
  return {id,level:100,rank:5,shiny:false,ban:[],up:{},down:null,...changes};
}
function fighter(p,{tier=0,zone=null,underground=false,mult=1,ditto=false}={}) {
  const {id,level:lv,rank,shiny,bonus,up,down,ban}=p,d=dex.get(id);
  if(!d||id===132&&!ditto) throw Error('Unsupported Pokémon or Ditto');
  if(!integer(lv,1,100)||!integer(rank,0,5)||typeof shiny!=='boolean'||!Array.isArray(ban))
    throw Error('Check Lv, rank, shiny and moves');
  if(shiny&&!integer(bonus,0,C.SHINY_DEX.STEPS))throw Error('Set the regional shiny bonus for '+d.name);
  const taste=C.TASTES;
  if(!up||typeof up!=='object'||Array.isArray(up)||Object.keys(up).length>taste.RAISED||
      Object.entries(up).some(([k,v])=>!stats.includes(k)||!Number.isFinite(v)||v<0||v>taste.MAX)||
      (down!=null&&(!stats.includes(down)||up[down]>0)))throw Error('Invalid taste');
  const effective=tier&&rank>tier?tier+(rank-tier)*C.ELITE.OVER:rank;
  const raise=C.UG.RANK_STAT**effective;
  const scale=(1+(shiny?bonus*(C.SHINY_DEX.MAX/C.SHINY_DEX.STEPS):0))*mult*raise;
  const computed={};
  for(const k of stats){
    const u=(up[k]||0)/taste.MAX;
    const modifier=1+taste.CAP*((1-taste.LIN)*(1-(1-u)**2)+taste.LIN*u)-(down===k?taste.DIS0:0);
    computed[k]=Math.floor((Math.floor(2*d.stats[k]*lv/100)+5)*scale*modifier);
  }
  const rawHP=Math.floor((Math.floor(2*d.stats.hp*lv/100)+lv+10)*scale);
  const hpBase=rawHP*Math.min(C.HP_LEVEL_MAX,1+C.HP_LEVEL_SCALE*lv/100)*(underground?C.HP_BOOST:1);
  const learned=d.learn.filter(([at])=>at<=lv).map(([,k])=>k);
  if(ban.some(k=>!learned.includes(k))) throw Error('Move unavailable at this Lv • '+d.name);
  const known=learned.filter(k=>!ban.includes(k));
  const attacks=[],ail=[];
  function add(k,tl=false){
    if(!k)return -1;
    const a=moveInfo(k);
    return attacks.push({...a,st:d.types.includes(moves[k].type)?1.5:1,tl})-1;
  }
  for(const k of known){
    const a=moveInfo(k);
    if(a.p>0&&!C.MOVE_BLACKLIST.includes(k)&&!attacks.some(x=>x.key===k))add(k);
    if(!a.p&&a.fs)ail.unshift({t:a.t,s:a.fs,c:Math.min(moves[k].acc||status[k][1],75)});
  }
  if(!attacks.length&&ban.length)throw Error('Keep a damaging move • '+d.name);
  const n=attacks.length,struggle=add('struggle',true);
  const burst=add(zone?.burst),counter=add(zone?.counter);
  const varHp=attacks.reduce((v,m)=>v|m.share|(m.half?2:m.low?1:0),0);
  const finish=varHp?Array.from({length:n},(_,i)=>i).sort((a,b)=>attacks[b].acc-attacks[a].acc||attacks[b].p-attacks[a].p):null;
  return {id,lv,varHp,finish,cures:attacks.some(m=>m.cure),...computed,hpBase,hp:Math.floor(hpBase),t:d.types.map(t=>typesList.indexOf(t)),
    moves:attacks,n,struggle,none:struggle,burst,counter,ail,
    no:statuses.map(s=>d.types.some(t=>immune[s]?.includes(t))),
    self:Math.max(1,Math.floor((2*lv/5+2)*40*computed.atk/computed.def/50+2)),
    boss:!!zone,er:1,hurt:C.BOSS_STATUS.HURT,as:null,cp:-1,up:shiny?1:Math.max(1,lv/100*raise),
    xp:0,need:0,next:null,buddy:false};
}
function checkTeam(team,mining=false){
  if(!Array.isArray(team)||team.length!==(mining?3:6)) throw Error('Choose '+(mining?3:6)+' Pokémon');
  const list=team.map(p=>dex.get(p?.id));
  if(list.some(x=>!x))throw Error('Unknown Pokémon');
  if(new Set(list.map(x=>x.mega?'mega'+x.id:x.base)).size!==team.length)throw Error('Use distinct species');
  if(list.filter(x=>x.mega).length>1)throw Error('Choose one Mega or Primal');
  const ids=list.map(x=>x.id);
  if(C.TEAM_APART.some(([a,b])=>ids.includes(a)&&b.some(x=>ids.includes(x))))throw Error('Incompatible Kyurem pairing');
  if(team.some(x=>x.at&&!['Team','PC'].includes(x.at)||mining&&x.used))throw Error('Pokémon unavailable');
  if(mining&&team.some(x=>x.level!==100))throw Error('Underground currently requires Lv 100 to avoid unmodeled level gains');
}
return {stats,dex,byName,rules,weather,moveInfo,profile,fighter,checkTeam};})();
const {shinyRegions,alternateBases,snapshot}=(()=>{
// Only the Mac server sees the details. Per-tab copy numbers disambiguate identical Pokémon.


const boundaries=[151,251,386,493,649,721];
const region=id=>boundaries.findIndex(hi=>id<=hi);
const shinyRegions=boundaries.map((_,r)=>data.cards.filter(d=>region(d.id)===r&&!d.legend&&!data.rules.quest.includes(d.id)).map(d=>d.id));
const alternateBases=Object.fromEntries(data.cards.filter(d=>d.id!==d.base&&!d.mega).map(d=>[d.id,d.base]));
const integer=(v,max)=>Number.isInteger(v)&&v>=0&&v<=max;
function snapshot(roster,sim){
  const full=Array.isArray(sim?.details)&&sim.details.length===roster.length;
  const speed=full&&Number.isFinite(sim.speed)?Math.max(1,...data.rules.SPEEDS.filter(n=>n<=sim.speed)):null;
  const out={speed,auto:!full||sim.auto!==false,basic:!full,mons:[],loans:[],skipped:0};
  const seen=new Set();
  function project(row,item,loan=false){
    const {n,l,r,s,key,at}=row;
    const d=item?dex.get(item.id):byName(n);
    if(!d||d.name!==n||!integer(l,100)||!l||!integer(r,5)||typeof s!=='boolean'||seen.has(key))throw Error();
    const bonus=loan?item.bonus:sim?.bonus?.[region(d.base)];
    const assumed=s&&!integer(bonus,10);
    const up={};
    for(const k of stats){
      const v=item?.up?.[k];
      if(v!=null&&(!Number.isFinite(v)||v<0||v>25))throw Error();
      if(v)up[k]=v;
    }
    const down=item?.down??null;
    if(Object.keys(up).length>2||down!==null&&(!stats.includes(down)||up[down]))throw Error();
    const ban=Array.isArray(item?.ban)?d.learn.filter(([lv,k])=>lv<=l&&item.ban.includes(k)).map(x=>x[1]):[];
    seen.add(key);
    return profile(d.id,{level:l,rank:r,shiny:s,key,at,loan,up,down,ban,assumed,bonus:s&&!assumed?bonus:0});
  }
  roster.forEach((row,i)=>{
    if(!['PC','Team','Underground'].includes(row.at))return;
    try{out.mons.push(project(row,full?sim.details[i]:null))}catch{out.skipped++}
  });
  if(full&&Array.isArray(sim.loans)){
    for(const m of sim.loans.slice(0,48)){
      try{
        out.loans.push(project({key:-1-out.loans.length,n:dex.get(m.id).name,l:m.l,r:m.r,s:m.s,at:'PC'},m,true));
      }catch{out.skipped++}
    }
  }
  return out;
}
return {shinyRegions,alternateBases,snapshot};})();
const {samples,zones,encounter,targets,timing,solve}=(()=>{
// Isolated simulations with shared, artificial randomness. No game state or network.



// Independent repeatable samples, never derived from an account or game state.
function samples(n, seed=42) {
  if (!Number.isInteger(n) || n<1 || n>1000000) throw RangeError('Invalid trial count');
  const words = new Int32Array(4*n);
  for(let i=0;i<words.length;i++) {
    seed=(seed+0x9e3779b9)|0;
    let x=Math.imul(seed^(seed>>>16),0x21f0aaad);
    x=Math.imul(x^(x>>>15),0x735a2d97);
    words[i]=x^(x>>>15);
  }
  return words;
}
const C=data.rules;
const zones=data.zones.flatMap(z=>[z,...Object.entries(z.formKnobs||{}).map(([id,v])=>({...z,...v,parent:z.id,id:+id}))]);
const common={steps:1,draws:0,sky:0,hard:false,passes:false,foeSlots:1,sweeps:false};
function encounter(team,bossID,mode=0,cache=new Map()){
  checkTeam(team.map(p=>p.at==="Underground"?{...p,at:"PC"}:p));
  const zone=zones.find(z=>z.id===bossID);
  if(!zone)throw Error('Unsupported encounter');
  if(!Number.isInteger(mode)||mode<0||mode>6)throw Error('Invalid difficulty');
  const tier=Math.min(mode,5),shiny=mode===6,E=C.ELITE;
  if(tier&&team.filter(p=>dex.get(p.id).legend).length>E.LEGENDS)throw Error('Choose one Legendary or Mythical for Elite and shiny fights');
  const allies=team.map(p=>cache.get(p)??fighter(p,{tier}));
  const enemy=fighter(profile(zone.id,{rank:tier,level:tier?100:zone.level,shiny,bonus:Math.round(C.foeBonus*C.SHINY_DEX.STEPS/C.SHINY_DEX.MAX)}),{zone});
  let {hp,power:damage}=zone;
  if(tier){
    const modifiers=table=>table[zone.id]||table[zone.parent]||table[zone.chromaOf];
    const [h,p]=modifiers(C.adjust)?.[tier-1]||[1,1];
    const [sh,sp]=shiny&&modifiers(C.chroma)||[1,1];
    const fixed=zone.elite?.[zone.id]?.[tier]||zone.elite?.[tier];
    hp=fixed?.hp??E.BASE.hp*h*sh*E.HP[tier];
    damage=fixed?.power??E.BASE.power*p*sp*E.POWER[tier];
    enemy.er=E.RESIST[tier];enemy.hurt=E.HURT[tier];
  }
  const aura=tier?1:(allies.reduce((sum,m)=>sum+m.up,0)/team.length)**C.LEGEND_ZONE.AURA;
  const width=1+C.ENEMY_HP_PER_ALLY*(C.TEAM_SIZE-1);
  enemy.hp=Math.floor(enemy.hpBase*(width*(hp*aura)));
  const power=C.ENEMY_DAMAGE.static*(damage*aura**2);
  const stage={...common,hard:!!tier,at:0,foes:[enemy],slots:C.TEAM_SIZE,boss:false,rages:true,mid:!zone.counter,
    power,back:power};
  return {team:allies,course:{stages:[stage],nodes:1,ko:0,skies:[weather(zone)]},aura};
}

const targets=zones.map(z=>({id:z.id,n:dex.get(z.id).name,region:z.region,mega:!!z.mega}));
const labels={atk:'Atk',def:'Def',spa:'SpA',spd:'SpD',spe:'Spe'};
const roman=['Unranked','I','II','III','IV','V'];
const options=p=>({key:p.key,level:p.level,rank:p.rank,up:p.up,down:p.down});
const view=p=>({...options(p),n:dex.get(p.id).name,s:p.shiny,at:p.loan?'Borrowed':p.at});
const finalCount=500;
const rolls=samples(finalCount,206);
const early=samples(80,3588);

// Fight averages only victories. Per Win also counts time spent on defeats.
function timing(wins,wonSteps,totalSteps,speed){
  const seconds=C.ACTION_MS/(C.SPEED_PACE[speed]??speed)/1000;
  return {fight:wins?seconds*wonSteps/wins:null,perWin:wins?seconds*totalSteps/wins:null};
}

function tryTraining(team,run,baseline,pool,target,mode){
  const shortlist=[],ref=run(team,48,early);
  const pace=x=>x.perWin??Infinity;
  function trial(i,p,title){
    const next=team.slice();
    next[i]=p;
    if(!fits(next,mode))return;
    const probe=run(next,48,early);
    shortlist.push({i,title,next,probe});
  }
  const rankTop=Math.min(mode||5,5);
  team.forEach((p,i)=>{
    if(p.loan)return;
    if(p.level<100)trial(i,{...p,level:100},'Lv 100');
    for(const rank of new Set([p.rank+1,rankTop])){
      if(rank>p.rank&&rank<=5)trial(i,{...p,level:100,rank},(p.level<100?'Lv 100 · ':'')+'Rank '+roman[rank]);
    }
    for(const k of stats){
      if(k===p.down)continue;
      if(p.down&&!p.up[k])trial(i,{...p,down:k},'Dislike '+labels[k]);
      if(p.up[k]===C.TASTES.MAX)continue;
      const down=p.down||(['atk','spa','spe'].find(x=>x!==k));
      trial(i,{...p,up:{[k]:C.TASTES.MAX},down},labels[k]+' +20% · '+labels[down]+' −20%');
    }
  });
  // Test reserves at their projected stats, so a low-rank copy can beat a
  // stronger current team member. Preserve the actual form and shiny state.
  const reserves=pool.filter(p=>!p.loan&&!team.some(x=>x.key===p.key)).map(p=>{
    const rank=Math.max(rankTop,p.rank);
    const trained={...p,level:100,rank};
    return {p,trained,value:merit(fighter(trained,{tier:Math.min(mode,5)}),target).value};
  }).sort((a,b)=>b.value-a.value);
  const seen=new Set();
  for(const {p,trained} of reserves){
    if(seen.has(p.id))continue;
    seen.add(p.id);
    const title=[p.level<100?'Lv 100':'',p.rank<trained.rank?'Rank '+roman[p.rank]+' → '+roman[trained.rank]:''].filter(Boolean).join(' · ');
    team.forEach((slot,i)=>{if(!slot.loan)trial(i,trained,title||'As Is')});
    if(seen.size===12)break;
  }
  const compare=(a,b)=>b.probe.wins-a.probe.wins||pace(a.probe)-pace(b.probe)||b.probe.score-a.probe.score;
  const ideas=[],used=new Set();
  for(const candidate of shortlist.sort(compare)){
    const {next,i,title,probe}=candidate,p=next[i];
    if(used.has(p.key))continue;
    if(probe.wins<ref.wins-3)continue;
    const {wins,record,fight,perWin}=run(next,finalCount,rolls);
    const gain=wins-baseline.wins;
    const changed=record.reduce((n,w,k)=>n+(w!==baseline.record[k]),0);
    const faster=gain>=0&&wins>=20&&baseline.wins>=20&&perWin<baseline.perWin*0.97;
    if(gain>1.96*Math.sqrt(changed)||faster){
      ideas.push({i,title,wins,gain,fight,perWin,edit:view(p)});
      used.add(p.key);
    }
    if(ideas.length>=5)break;
  }
  return ideas.sort((a,b)=>b.gain-a.gain||a.perWin-b.perWin);
}

function editsFor(rows,pool,loan){
  if(!Array.isArray(rows)||rows.length!==6||new Set(rows.map(x=>x.key)).size!==6)
    throw Error('Choose six distinct Pokémon.');
  const slots=rows.map(row=>{
    const p=pool.find(x=>x.key===row.key);
    if(!p)throw Error('Pokémon unavailable. Run Calc again.');
    if(p.loan)return p;
    const {rank,level,up,down}=row;
    if(!Number.isInteger(rank)||rank<0||rank>5||!Number.isInteger(level)||level>100||
      (level!==p.level&&level!==100)||!up||Array.isArray(up)||typeof up!=='object'||
      Object.keys(up).some(k=>!stats.includes(k))||down!==null&&!stats.includes(down))throw Error('Invalid custom edit.');
    if(level<p.level||!up||!Object.values(up).every(x=>x>0)||down===undefined)throw Error('Check Lv and tastes.');
    return {...p,rank,level,up,down};
  });
  if(loan&&!slots.includes(loan))throw Error('Check the selected loan.');
  return slots;
}

function merit(f,target){
  const boss=dex.get(target.id);

  const power=Math.max(1,...f.moves.slice(0,f.n).map(m=>{
    const type=Object.keys(data.types)[m.t];
    const hit=boss.types.reduce((x,t)=>x*(data.types[type]?.[t]??1),1);
    return (m.ph?f.atk:f.spa)*m.p*m.st*m.acc/100*hit;
  }));
  const bulk=Math.sqrt(f.hp*(f.def+f.spd));
  return {value:power*bulk*(1+f.spe/1000),stat:f.hp+f.def+f.spd+f.atk+f.spa+f.spe};
}

function fits(team,mode){
  if(mode&&team.filter(x=>dex.get(x.id).legend).length>C.ELITE.LEGENDS)return false;
  const ids=team.map(x=>x.id),cards=ids.map(id=>dex.get(id));
  return cards.filter(x=>x.mega).length<=1&&new Set(cards.map(x=>x.mega?'mega':x.base)).size===team.length&&
    !C.TEAM_APART.some(([a,b])=>ids.includes(a)&&b.some(x=>ids.includes(x)));
}

// Screen legal lineups, then give the finalists more runs. Never use final
// scoring trials to choose swaps or to stop the search.
function search(pool,loan,run,prepared,target,mode){
  const sorted=pool.map(p=>({p,...merit(prepared.get(p),target)}));
  const ranked=field=>sorted.slice().sort((a,b)=>b[field]-a[field]||Number(a.p.at==='Underground')-Number(b.p.at==='Underground')).map(x=>x.p);
  const attack=ranked('value'),strong=ranked('stat');
  function fill(order){
    const team=loan?[loan]:[];
    for(const p of order){
      if(team.length===6)break;
      if(p!==loan&&fits([...team,p],mode))team.push(p);
    }
    return team;
  }
  const seen=new Set(),short=[];
  function screen(team){
    const key=team.map(x=>x.key).join(',');
    if(team.length!==6||seen.has(key)||!fits(team,mode))return;
    seen.add(key);
    short.push({team,score:run(team,10,early).score,away:team.filter(p=>p.at==='Underground').length});
  }
  const compare=(a,b)=>b.score-a.score||a.away-b.away;
  for(const order of [attack,strong,attack.filter(x=>x.at!=='Underground'),attack.filter(x=>x.at==='Team').concat(attack)])screen(fill(order));
  if(!short.length)throw Error('Need six eligible Pokémon. Check the loan and Underground settings.');
  const distinct=list=>[...new Map(list.slice().reverse().map(x=>[x.id,x])).values()].reverse().slice(0,14);
  const candidates=[...new Set([...distinct(attack),...distinct(strong)])];
  for(let round=0;round<3;round++){
    const best=short.sort(compare)[0].team;
    for(let i=0;i<6;i++){
      if(best[i]===loan)continue;
      for(const x of candidates){
        if(best.includes(x))continue;
        const trial=best.slice();trial[i]=x;screen(trial);
      }
    }
    if(short.sort(compare)[0].team===best)break;
  }
  const finals=short.slice(0,7);
  for(const item of finals)item.score=run(item.team,80,early).score;
  return finals.sort(compare)[0].team;
}

function solve(snapshot,request){
  const {id,mode,loan:loanKey,home,action}=request;
  const target=targets.find(t=>t.id===id);
  if(!target||!Number.isInteger(mode)||mode<(target.mega?1:0)||mode>6||typeof home!=='boolean'||
    !['calc','custom','train'].includes(action))throw Error('Check the fight settings.');
  const loan=loanKey==null?null:snapshot.loans.find(p=>p.key===loanKey);
  if(loanKey!=null&&!loan)throw Error('Loan unavailable.');
  const pool=[],prepared=new Map(),tier=Math.min(mode,5);
  let skipped=snapshot.skipped;
  for(const p of loan?[...snapshot.mons,loan]:snapshot.mons){
    if(home&&p.at==='Underground')continue;
    try{prepared.set(p,fighter(p,{tier}));pool.push(p)}catch{skipped++}
  }
  if(loan&&!prepared.has(loan))throw Error('Loan unsupported.');
  const engine=btCore(rules(snapshot.auto));
  function run(team,n,words){
    const scene=encounter(team,id,mode,prepared);
    const out=new Float64Array(5*n),record=new Uint8Array(n);
    engine.runs(scene.team,scene.course,words,n,out);
    if(!out.every(Number.isFinite))throw Error('Could not model this fight.');
    let score=0,wins=0,wonSteps=0,totalSteps=0;
    for(let i=0;i<n;i++){
      const steps=out[i*5+2];
      totalSteps+=steps;
      if(out[i*5]){wins++;wonSteps+=steps;score+=1;record[i]=1}
      else score+=0.5*out[i*5+1];
    }
    if(wins===n)score+=0.01/(1+wonSteps);
    return {score,wins,record,...timing(wins,wonSteps,totalSteps,snapshot.speed??1)};
  }
  const team=action==='calc'?search(pool,loan,run,prepared,target,mode):editsFor(request.team,pool,loan);
  const result=run(team,finalCount,rolls);
  return {team:team.map(view),wins:result.wins,n:finalCount,skipped,
    speed:snapshot.speed??null,fight:result.fight,perWin:result.perWin,
    assumed:team.some(p=>p.assumed),auto:snapshot.auto,
    ideas:action==='train'?tryTraining(team,run,result,pool,target,mode):null};
}
return {samples,zones,encounter,targets,timing,solve};})();
return {targets,dex,snapshot,shinyRegions,alternateBases,solve};
}
