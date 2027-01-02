import {test} from 'node:test';
import assert from 'node:assert/strict';
import {once} from 'node:events';
import http from 'node:http';
import vm from 'node:vm';
import {services,bridge as bridgeForCare} from './server.mjs';

const host='mac.test.ts.net:8443',login='test@example.invalid';
const auth={host,'tailscale-user-login':login};
const local={host:'127.0.0.1:47321','x-mega-bridge':'1'};
const post={...auth,origin:'https://'+host};
async function setup(t,automation,spriteRequest){
  let time=10000;
  const {collector,dashboard}=services({host,login,automation,spriteRequest,now:()=>time});
  for(const app of [collector,dashboard]){
    app.listen(0,'127.0.0.1');await once(app,'listening');t.after(()=>app.close());
  }
  function call(path,headers=auth,body){
    const target=path.includes('bridge')?collector:dashboard;
    return new Promise((resolve,reject)=>{
      const req=http.request({host:'127.0.0.1',port:target.address().port,path,method:body?'POST':'GET',
        headers:{...headers,'content-type':'application/json'}},res=>{
        let s='';res.setEncoding('utf8');res.on('data',chunk=>s+=chunk);
        res.on('end',()=>resolve([res.statusCode,res.headers['content-type'].includes('json')?JSON.parse(s):s]));
      });
      req.on('error',reject);req.end(body?JSON.stringify(body):undefined);
    });
  }
  return {call,advance:ms=>time+=ms};
}
// Use the actual userscript with synthetic local data and an isolated clock.
async function timerFixture(t,save,preferences=null){
  const {call,advance}=await setup(t);
  const [,source]=await call('/mega-bridge.user.js',local);
  let now=Date.UTC(2026,11,28,22,59),tick,request;
  const context={crypto,document:{querySelector:()=>null,addEventListener(){}},
    Date:class extends Date{static now(){return now}},
    localStorage:{getItem:k=>JSON.stringify(k==='mega-remote-training-v1'?preferences:save)},setInterval:fn=>tick=fn,
    GM_xmlhttpRequest:req=>{request=req}};
  vm.runInNewContext(source.replace('send();\nsetInterval(send,5000);',
    'globalThis.bayTimers=bayTimers;\nglobalThis.xpLeft=xpLeft;\nsetInterval(send,5000);'),context);
  function sample(ms=0){
    now+=ms;tick();
    const msg=JSON.parse(request.data);
    request.onload({status:200,responseText:'null'});
    assert.doesNotMatch(request.data,/private-|hatchAt|"xp"|laidAt|"uid"/);
    return msg;
  }
  return {call,advance,now,sample,bayTimers:context.bayTimers,xpLeft:context.xpLeft};
}
test('Timers keep numbered bays and egg deadlines across midnight without leaking unknown fields',async t=>{
  const save={mons:[],team:[],pension:{eggs:[]},under:{extra:3,slots:[]}};
  const {now,call,sample,bayTimers}=await timerFixture(t,save);
  save.under.slots=[{bay:2,end:now+600000,theme:'lush'},{bay:0,end:now-1,theme:'dark'}];
  save.pension.eggs=[{id:'private-species',hatchAt:now+300000},{hatchAt:now-500},null,{hatchAt:'bad'}];
  const msg=sample();
  assert.deepEqual(msg.timers.bays.map(b=>[b.name,b.left,b.free]),[
    ['Shadowy',0,false],['',null,true],['Overgrown',600000,false],['',null,true]]);
  assert.deepEqual(msg.timers.eggs,[300000,0,null,null]);
  assert.equal((await call('/bridge',local,msg))[0],200);
  assert.deepEqual((await call('/state'))[1].last.timers,msg.timers);
  const shown=bayTimers(null,[{title:'Bay 1 · Crystal',state:'Back in 2 h 5 min'},
    {title:'Bay 3 · Hideout',state:'Back, ready to collect'}],now);
  assert.equal(shown[0].left,7500000);assert.equal(shown[2].left,0);
  assert.equal(shown[1].free,false);
  save.under.day='2026-12-29';
  const later=sample(305000).timers;
  assert.equal(later.bays[2].left,295000);assert.equal(later.eggs[0],0);
  save.under.slots[0].recalled=now+305000;
  assert.equal(sample().timers.bays[2].left,0);
  save.under.slots=[];save.pension.eggs=[];
  assert.ok(sample().timers.bays.every(b=>b.free));assert.deepEqual(sample().timers.eggs,[]);
  save.under.slots=[{bay:1,end:1},{bay:1,end:2}];
  assert.ok(sample().timers.bays.every(b=>!b.free&&b.left===null));
  save.pension=null;save.under=null;
  assert.deepEqual(sample().timers,{bays:null,eggs:null,training:[]});
});
test('incubator matches SeaL nest order, twin species and separate results, keeping IDs on the Mac',async t=>{
  const save={mons:[],team:[],pension:{eggs:[]}};
  const {call,now,sample}=await timerFixture(t,save);
  save.pension.eggs=[
    {id:17201,hatchAt:now+1000,shiny:true},
    {id:133,k:981,uid:'private-egg',so:1,sg:'private-data',hatchAt:now+2000,
      two:{uid:'private-twin',id:134,k:982,bx:1,so:0}},
    {id:490,hatchAt:now+3000,so:1},
    {id:490,hatchAt:now+4000,shiny:true}
  ];
  const msg=sample();
  assert.equal(msg.level,17);
  assert.deepEqual(msg.timers.eggs,[1000,2000,3000,4000]);
  assert.deepEqual(msg.timers.incubator,[
    {id:17201,shiny:[true]}, {id:133,shiny:[true,false]},
    {id:490,shiny:[false]}, {id:490,shiny:[true]}
  ]);
  assert.equal((await call('/bridge',local,msg))[0],200);
  assert.deepEqual((await call('/state'))[1].last.timers,msg.timers);
  delete save.pension.eggs[1].two.so;
  assert.deepEqual(sample().timers.incubator[1],{id:133,shiny:[true,null]});
  save.pension.eggs.shift();
  delete save.pension.eggs[0].two;
  assert.deepEqual(sample().timers.incubator[0],{id:133,shiny:[true]});
});
test('four nests can show eight Pokémon with one deadline each, including zero berries',async t=>{
  const save={mons:[],team:[],items:{},pension:{eggs:[]}};
  const {now,sample}=await timerFixture(t,save);
  save.pension.eggs=Array.from({length:4},(_,i)=>({id:133,k:i*2,two:{k:i*2+1},hatchAt:now}));
  const msg=sample();
  assert.deepEqual(msg.timers.eggs,[0,0,0,0]);
  assert.equal(msg.timers.incubator.flatMap(e=>e.shiny).length,8);
  assert.equal(msg.care.phase,'off');
  save.pension.eggs.push({id:25,k:9,hatchAt:now});
  const invalid=sample();
  assert.equal(invalid.timers.eggs,null);
  assert.equal(invalid.timers.incubator,undefined);
  assert.equal(invalid.care,null);
});
test('incubator ignores legacy, malformed, mismatched and missing data without losing existing timers',async t=>{
  const save={mons:[],team:[],pension:{eggs:[]}};
  const {now,sample,call}=await timerFixture(t,save);
  save.pension.eggs=[{id:133,hatchAt:now,two:false},{id:999999,hatchAt:now+100},{id:447,hatchAt:now+200}];
  const msg=sample();
  assert.deepEqual(msg.timers.incubator,[{id:133,shiny:[null]},null,{id:447,shiny:[null]}]);
  const send=async m=>{
    assert.equal((await call('/bridge',local,m))[0],200);
    const t=(await call('/state'))[1].last.timers;
    assert.deepEqual(t.eggs,[0,100,200]);
    return t.incubator;
  };
  assert.equal(await send({...msg,level:10,build:'0.7.1'}),undefined);
  msg.timers.incubator=[{id:133,shiny:[true]}];
  assert.equal(await send(msg),undefined);
  msg.timers.incubator=[{id:'bad',shiny:[true]},{id:1,shiny:[true,true,true]},
    {id:447,shiny:['yes',true],uid:'private-uid'}];
  assert.deepEqual(await send(msg),[null,null,{id:447,shiny:[null,true]}]);
  delete msg.timers.incubator;
  assert.equal(await send(msg),undefined);
});
test('XP sampling follows exact copies through a level up, reordering, pauses and rank changes',async t=>{
  const a={id:289,uid:'private-a',level:95,xp:0},b={...a,uid:'private-b',shiny:true};
  const save={team:[a.uid,b.uid],mons:[a,b],adv:{unlocked:70}};
  const {sample,xpLeft}=await timerFixture(t,save);
  const after=xpLeft({l:96,r:0},0,1.35);
  a.xp=xpLeft({l:95,r:0},0,1.35)-after-1000;
  const read=ms=>sample(ms).timers.training;
  assert.deepEqual(read(),['measuring','measuring']);
  a.level++;a.xp=0;
  assert.deepEqual(read(15000),['measuring','measuring']);
  a.xp+=1000;save.team.reverse();
  assert.deepEqual(read(15000),['measuring',(after-1000)*15]);
  read(60000);
  assert.deepEqual(read(60000),['paused','paused']);
  a.xp+=500;
  assert.deepEqual(read(5000),['paused','measuring']);
  b.rank=1;b.level=75;
  assert.deepEqual(read(5000),['measuring','measuring']);
  save.team=[b.uid];read(5000);save.team.push(a.uid);
  assert.deepEqual(read(5000),['measuring','measuring']);
  a.xp=1;b.xp=-1;
  assert.deepEqual(read(5000),[null,'measuring']);
  a.level=97;
  assert.deepEqual(read(5000),[null,null]);
});
test('Compressed teams use partial XP and all six Rare Candy thresholds',async t=>{
  const levels=[97,90,84,78,72,66],team=levels.map((_,i)=>'private-'+i);
  const save={team,fmt:2,mz:{m:levels.map((l,i)=>[team[i],483,l-1,100,0,0,0,{rank:i}])}};
  const {sample,xpLeft}=await timerFixture(t,save);
  assert.equal(xpLeft({l:96,r:0},100,1.35),Math.floor(Math.floor(.8*96**2.4+10)*40**(86/104)*3*1.35)-100);
  assert.deepEqual(sample().timers.training,levels.map(()=>'measuring'));
  save.mz.m.forEach(x=>x[3]+=2000);sample(15000);
  save.mz.m.forEach(x=>x[3]+=2000);
  assert.deepEqual(sample(15000).timers.training,levels.map((l,r)=>Math.ceil(xpLeft({l:l-1,r},4100,1.35)*7.5)));
  save.mz.m.forEach(x=>x[2]++);
  const msg=sample(5000);
  assert.deepEqual(msg.timers.training,levels.map(()=>null));
  assert.ok(msg.report.candy.every(c=>c.kind==='rare'&&c.threshold===c.l));
});
test('identity, origin and operation checks fail closed',async t=>{
  const {call}=await setup(t);
  for(const headers of [{host},{...auth,host:'other'},{...auth,'tailscale-user-login':'guest'}])
    assert.equal((await call('/state',headers))[0],403);
  assert.equal((await call('/view',auth,{view:'dex'}))[0],403);
  assert.equal((await call('/view',post,{view:'arbitrary'}))[0],400);
  assert.equal((await call('/bridge',{host:local.host},{v:1}))[0],403);
  assert.equal((await call('/view',post,{view:'battle'}))[0],409);
});
test('the packaged userscript shares allowed fields and confirms a Mac view change',async t=>{
  const {call}=await setup(t);
  const [,source]=await call('/mega-bridge.user.js',local);
  const save={unrelated:'private-field',mons:[{id:483,uid:'private-id',level:98,rank:1,shiny:true}],team:['private-id'],items:{'rare-candy':4}};
  const panel={classList:{contains:()=>true},hasAttribute:()=>false,querySelector:selector=>
    selector.includes('statebar')?{dataset:{state:'off'}}:selector.includes('button')?
    {click(){tab='dex'}}:{dataset:{tab}}};
  let tick,tab='chapter';
  const queue=[];
  vm.runInNewContext(source,{crypto,document:{querySelector:()=>panel,addEventListener(){}},
    localStorage:{getItem:()=>JSON.stringify(save)},setInterval:fn=>tick=fn,GM_xmlhttpRequest:req=>queue.push(req)});
  async function flush(){
    const r=queue.shift();assert.ok(!r.data.includes('private-'));
    assert.equal(r.url,'http://127.0.0.1:47321/bridge');
    const [status,obj]=await call('/bridge',local,JSON.parse(r.data));r.onload({status,responseText:JSON.stringify(obj)});
  }
  await flush();
  const {report}= (await call('/state'))[1].last;
  assert.equal(report.team[0].n,'Dialga');assert.equal(report.candy[0].need,2);
  assert.equal((await call('/view',post,{view:'dex'}))[0],202);
  tick();await flush();assert.equal(tab,'dex');await flush();
  assert.equal((await call('/state'))[1].result,'Confirmed');
});
test('late requests expire and stale collections disappear',async t=>{
  const {call,advance}=await setup(t);
  await call('/bridge',local,{client:'one',v:1,report:null});
  assert.equal((await call('/bridge',local,{client:'two',v:1,report:null}))[0],409);
  await call('/view',post,{view:'tiers'});advance(31000);
  assert.equal((await call('/state'))[1].result,'Timed Out');
  advance(300000);
  assert.equal((await call('/state'))[1].last,null);
  assert.equal((await call('/view',post,{view:'refresh'}))[0],409);
});
test('v2 only dispatches approved controls currently offered on the Mac',async t=>{
  const {call}=await setup(t);
  const base={client:'two',v:2,view:'battle',report:null};
  const item={action:'calc:elite:145:1',title:'Elite',disabled:false};
  await call('/bridge',local,{...base,menu:[item,{...item,action:'apply:foo'}]});
  const state=(await call('/state'))[1];
  assert.equal(state.last.menu.length,1);
  for(const view of ['apply:foo','calc:raid:1','tiers','run','plan'])assert.equal((await call('/view',post,{view}))[0],400);
  assert.equal((await call('/view',post,{view:'calc:gym:3'}))[0],409);
  assert.equal((await call('/view',post,{view:item.action}))[0],202);
});
test('Events allow only current fight keys, enabled controls and supported Mega Raid steps',async t=>{
  const {call,advance}=await setup(t);
  const base={client:'mac',v:2,level:4,view:'battle',report:null};
  const day='2026-12-28';
  const mega='mraid:384:'+day+':c2:ahead';
  const step='step:'+mega+':7';
  const keys=['raid:hoenn:'+day,'wb:12:0','wbz:12','bloc:'+day,'candy:'+day,'tower:'+day,mega];
  const menu=keys.map(k=>({action:'calc:'+k,title:'Fight',disabled:k.startsWith('raid:')}));
  menu.push({action:step,title:'Capture',disabled:false},{action:'',kind:'eventStatus',title:'Arceus',subtitle:'Waiting'});
  assert.equal((await call('/bridge',local,{...base,menu}))[0],200);
  const state=(await call('/state'))[1];
  assert.equal(state.bridge.required,17);
  assert.deepEqual(state.last.menu.slice(0,7).map(m=>m.event),['raid','wb','wbz','bloc','candy','tower','mraid']);
  assert.equal(state.last.menu[6].preview,true);
  assert.equal(state.last.menu[7].parent,'calc:'+mega);
  for(const view of ['','calc:raid:none:'+day,'calc:raid:hoenn:','calc:mraid:384:'+day+':6','calc:draw:'+day,
    'calc:bloc:','step:'+mega+':8','step:wb:12:0:1','event:start','event:draw','apply:wb:12:0'])
    assert.equal((await call('/view',post,{view}))[0],400,view);
  for(const view of ['calc:raid:hoenn:'+day,'calc:candy:2026-12-27','step:'+mega+':4'])
    assert.equal((await call('/view',post,{view}))[0],409,view);
  advance(15001);
  assert.equal((await call('/view',post,{view:step}))[0],409);
  await call('/bridge',local,{...base,menu});
  assert.equal((await call('/view',post,{view:step}))[0],202);
});
test('Only Pokéblock Boss accepts ten Pokémon and a previous bridge still serves Battles',async t=>{
  const {call}=await setup(t);
  const base={client:'mac',v:2,level:4,view:'battle',report:null};
  const team=Array.from({length:10},(_,i)=>'Pokémon '+i);
  const report=(key,team)=>call('/bridge',local,{...base,menu:[{action:'calc:'+key,title:'Fight',
    scores:[{score:'Rank IV',team,icons:team.map((_,i)=>'p'+i),title:'Best'}]}]});
  assert.equal((await report('bloc:2026-12-28',team))[0],200);
  const score=(await call('/state'))[1].last.menu[0].scores[0];
  assert.deepEqual(score.team,team);assert.equal(score.icons[9],'p9');
  assert.equal((await report('bloc:2026-12-28',[...team,'extra']))[0],400);
  assert.equal((await report('elite:384:1',team))[0],400);
  await call('/bridge',local,{...base,build:'0.5.2',level:3,menu:[{action:'group:elite',title:'Elite',disabled:false}]});
  assert.equal((await call('/state'))[1].bridge.state,'Compatible');
  assert.equal((await call('/view',post,{view:'group:raid'}))[0],409);
  assert.equal((await call('/view',post,{view:'group:elite'}))[0],202);
});
test('Apply is restricted to current offers, expires early and cannot be replayed after removal',async t=>{
  const {call,advance}=await setup(t);
  const view='apply:12345678-1234-1234-1234-123456789abc';
  const base={client:'mac',v:2,view:'battle',report:null};
  const item={action:view,parent:'calc:elite:644:1',row:1,title:'Apply',disabled:false};
  await call('/bridge',local,{...base,menu:[item]});
  assert.equal((await call('/view',post,{view}))[0],202);
  assert.equal((await call('/view',post,{view}))[0],409);
  advance(15001);
  assert.equal((await call('/bridge',local,base))[1],null);
  assert.equal((await call('/view',post,{view}))[0],409);
  assert.equal((await call('/view',post,{view:'sim:4:0'}))[0],409);
});
test('game reload requires an active compatible bridge and an owner request',async t=>{
  const {call,advance}=await setup(t);
  const report={client:'game',v:2,report:null};
  const action={view:'reload-game'};
  await call('/bridge',local,report);
  assert.equal((await call('/view',post,action))[0],400);
  report.build='0.3.0';
  await call('/bridge',local,report);
  assert.equal((await call('/view',auth,action))[0],403);
  assert.equal((await call('/view',post,action))[0],202);
  const cmd=(await call('/bridge',local,report))[1];
  assert.equal(cmd.view,action.view);
  await call('/bridge',local,{...report,ack:{id:cmd.id,ok:true}});
  advance(16000);
  assert.equal((await call('/view',post,action))[0],409);
});
test('portrait requests are private, reject remote links, expire and tolerate the previous bridge',async t=>{
  const {call,advance}=await setup(t);
  const base={client:'test',v:2,view:'battle',report:null,build:'0.3.0',menu:[
    {action:'calc:elite:644:1',title:'Zekrom',scores:[{title:'Best',score:'81%',team:['Dialga Lv.98']}]}]};
  assert.equal((await call('/bridge',local,base))[0],200);
  assert.deepEqual((await call('/state'))[1].last.menu[0].scores[0].icons,[]);
  const png='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';
  const x={...base,build:'0.3.1',portraits:{s483:png,p2:'https://invalid.example',x:png}};
  await call('/bridge',local,x);
  assert.equal((await call('/portraits',{host}))[0],403);
  const [code,data]=await call('/portraits');
  assert.equal(code,200);assert.deepEqual(data.images,{s483:png});
  assert(!JSON.stringify((await call('/state'))[1]).includes(png));
  await call('/bridge',local,x);
  assert.equal((await call('/state'))[1].last.imageRevision,data.imageRevision);
  advance(91000);assert.equal((await call('/portraits'))[0],409);
  await call('/bridge',local,{...x,view:'mine'});
  assert.equal((await call('/portraits'))[0],409);
});
test('only the reload handoff may ask the title screen to continue once',async t=>{
  const {call,advance}=await setup(t);
  const base={v:2,build:'0.3.2',client:'a',report:null};
  await call('/bridge',local,base);
  assert.equal((await call('/view',post,{view:'continue-title'}))[0],400);
  await call('/view',post,{view:'reload-game'});
  const {id}=(await call('/bridge',local,base))[1];
  await call('/bridge',local,{...base,ack:{id,ok:true}});
  const next={...base,client:'b',resume:id};
  assert.equal((await call('/bridge',local,{...next,resume:'wrong'}))[0],409);
  assert.equal((await call('/bridge',local,next))[1].view,'continue-title');
  assert.equal((await call('/bridge',local,{...next,ack:{id,ok:true},entry:'Title Closed'}))[1],null);
  assert.equal((await call('/state'))[1].result,'Title Closed');
  advance(20000);
  assert.equal((await call('/bridge',local,{...next,client:'c'}))[1],null);
  await call('/view',post,{view:'reload-game'});
  const expired=(await call('/bridge',local,{...base,client:'c'}))[1];
  advance(91000);
  assert.equal((await call('/bridge',local,{...base,resume:expired.id}))[1],null);
});

test('Tampermonkey metadata and full downloads are local and never count as activation',async t=>{
  const {call,advance}=await setup(t);
  const report={v:2,client:'game',build:'0.3.2',report:null};
  const status=async()=> (await call('/state'))[1].bridge;
  await call('/bridge',local,report);
  const initial=await status();
  assert.equal(initial.state,'Compatible');
  assert.equal(initial.scriptRequest,null);
  assert.equal((await call('/mega-bridge.meta.js',auth))[0],403);
  const [code,meta]=await call('/mega-bridge.meta.js?cache=123',local);
  assert.equal(code,200);
  assert(meta.endsWith('// ==/UserScript==\n'));
  assert(!meta.includes('GM_xmlhttpRequest('));
  assert(meta.includes('@version      '+initial.offered+'\n'));
  assert(meta.includes('@updateURL    http://127.0.0.1:47321/mega-bridge.meta.js'));
  assert(meta.includes('@downloadURL  http://127.0.0.1:47321/mega-bridge.user.js'));
  assert.equal((await status()).metadataRequest,10000);
  advance(100);
  const [,full]=await call('/mega-bridge.user.js?_v=123',local);
  assert(full.startsWith(meta));
  assert(full.includes('build:"'+initial.offered+'"'));
  assert.equal((await status()).scriptRequest,10100);
  assert.equal((await status()).state,'Compatible');
  assert.equal((await call('/bridge',local,report))[1],null);
  await call('/bridge',local,{...report,build:initial.offered});
  assert.equal((await status()).state,'Current');
  await call('/bridge',local,{...report,build:'0.3.1'});
  assert.equal((await status()).state,'Update Needed');
  await call('/bridge',local,{...report,build:version.replace(/\d+$/,n=>String(Number(n)+10))});
  assert.equal((await status()).state,'Newer');
  advance(91000);
  assert.equal((await status()).state,'Waiting');
});
test('GitHub feed contains a complete bridge and changes only installation URLs',async()=>{
  const {script,meta}=await import('./build-feed.mjs');
  const {bridge}=await import('./server.mjs');
  new vm.Script(script);
  assert(script.startsWith(meta));
  assert.equal(script.slice(meta.length),bridge.slice(bridge.indexOf('// ==/UserScript==')+'// ==/UserScript==\n'.length));
  assert.match(script,/http:\/\/127\.0\.0\.1:47321\/bridge/);
});
test('Mining editor requires a recent matching bay offer and copy',async t=>{
  const {call,advance}=await setup(t);
  const token='12345678-aaaa-4444-bbbb-123456789abc';
  const report={total:1,shiny:0,skipped:0,rare:null,big:null,team:[],away:[],candy:[],
    roster:[{key:1,n:'Dialga',s:false,l:99,r:5,at:'PC'}]};
  const mining={used:[],buttons:[],editor:{token,team:[],options:[1],bay:2}};
  const send=view=>call('/view',post,{view}).then(r=>r[0]);
  await call('/bridge',local,{client:'test',v:2,view:'mine',report,mining});
  assert.equal(await send('pick:'+token+':2'),409);
  assert.equal(await send('pick:'+token+':send'),400);
  assert.equal(await send('bay:'+token+':close'),409);
  advance(16000);
  assert.equal(await send('pick:'+token+':1'),409);
});
test('Use Current Team allows four live event types and checks bridge capabilities',async t=>{
  const {call,advance}=await setup(t);
  const view='current:12345678-1234-1234-1234-123456789abc';
  const base={client:'mac',v:2,level:7,view:'battle',report:null};
  for(const event of ['candy:2026-12-28','bloc:2026-12-28','raid:unova:2026-12-28','mraid:73841:2026-12-22:3',
    'mraid:73841:2026-12-22:c2:ahead','wb:4:2','tower:2026-12-28','raid:other:2026-12-28']){
    const item={action:view,parent:'calc:'+event,row:0,disabled:false};
    await call('/bridge',local,{...base,menu:[item]});
    const eligible=['candy','raid','bloc','mraid'].includes(event.split(':')[0])&&!event.endsWith('ahead')&&!event.includes('other');
    assert.equal((await call('/view',post,{view}))[0],eligible?202:409);
    advance(16000);
  }
});
test('Mining preserves SeaL ranges, including estimates from the previous bridge',async t=>{
  const {call}=await setup(t);
  const report={total:0,shiny:0,skipped:0,rare:null,big:null,team:[],away:[],candy:[],roster:[]};
  const send=(level,fields)=>{
    const row={bay:1,title:'Bay 1',team:['A','B','C'],start:150,...fields};
    const plan={command:'again',remaining:'4 of 10 left',state:'',rows:[row]};
    return call('/bridge',local,{client:'mac',v:2,level,view:'mine',report,mining:{buttons:[],plan}});
  };
  for(const [level,fields,end,estimate] of [
    [8,{end:373},373,0],[8,{estimate:292},0,292],[7,{estimate:292},0,292],[7,{},0,0],[7,{end:373},0,0]
  ]){
    assert.equal((await send(level,fields))[0],200);
    const [row]=(await call('/state'))[1].last.mining.plan.rows;
    assert.deepEqual([row.start,row.end,row.estimate],[150,end,estimate]);
  }
  for(const end of [-1,1.5,100000,'373'])assert.equal((await send(8,{end}))[0],400);
});
test('Only a current applied team offers a matching Start or game prompt for one bay',async t=>{
  const {call,advance}=await setup(t);
  const prefix='dig:12345678-aaaa-4444-bbbb-123456789abc:';
  const report={total:0,shiny:0,skipped:0,rare:null,big:null,team:[],away:[],candy:[],roster:[]};
  const row={bay:2,title:'Bay 2',team:['A','B','C'],start:150,end:373,applied:true,step:'start',action:prefix+'start:2'};
  const send=async key=>(await call('/view',post,{view:prefix+key}))[0];
  async function offer(change={},level=8){
    const plan={command:'again',remaining:'1 of 4 left',state:'',rows:[{...row,...change}]};
    assert.equal((await call('/bridge',local,{client:'mac',v:2,view:'mine',report,level,mining:{buttons:[],plan}}))[0],200);
  }
  await offer({},7);
  assert.equal(await send('start:2'),409);
  for(const change of [{bay:3},{applied:false},{waiting:true},{start:0},{team:['A']},{step:'open'}]){
    await offer(change);
    assert.equal(await send('start:2'),409);
  }
  await offer();
  for(const key of ['start:1','send:2','cancel:2'])assert.equal(await send(key),409);
  assert.equal(await send('start:2'),202);
  assert.equal(await send('start:2'),409);
  advance(16000);
  await offer({step:'send',action:prefix+'send:2',cancel:prefix+'cancel:2'});
  assert.equal(await send('start:2'),409);
  assert.equal(await send('cancel:2'),202);
});
test('SeaL Mining rejects unrelated commands, stale controls and mismatched bays',async t=>{
  const {call,advance}=await setup(t);
  const prefix='dig:12345678-aaaa-4444-bbbb-123456789abc:';
  const report={total:0,shiny:0,skipped:0,rare:null,big:null,team:[],away:[],candy:[],roster:[]};
  const plan={command:'again',action:prefix+'again',remaining:'1 of 4 left',state:'',
    rows:[{bay:1,title:'Bay 1',team:['A','B','C'],start:1,action:prefix+'apply:1'}]};
  const base={client:'mac',v:2,level:7,view:'mine',report,mining:{buttons:[],plan}};
  const send=async k=>(await call('/view',post,{view:prefix+k}))[0];
  for(const change of [{view:'battle'},{level:6},{}]){
    await call('/bridge',local,{...base,...change});
    assert.equal(await send('send'),400);
    assert.equal(await send('apply:2'),409);
    assert.equal(await send('stop'),409);
    assert.equal(await send('apply:1'),change.view||change.level?409:202);
  }
  advance(16000);
  assert.equal(await send('again'),409);
  assert.equal((await call('/bridge',local,base))[1],null);
  assert.equal(await send('again'),202);
});
test('Use Current Team requires a fresh Candy Factory offer from a capable bridge',async t=>{
  const {call,advance}=await setup(t);
  const view='current:12345678-1234-1234-1234-123456789abc';
  const item={action:view,parent:'calc:candy:2026-12-28',row:0,disabled:false};
  const base={client:'mac',v:2,level:6,view:'battle',report:null,menu:[item]};
  const send=async()=> (await call('/view',post,{view}))[0];
  for(const override of [{view:'mine'},{menu:[]},{level:5},{menu:[{...item,disabled:true}]},
    {menu:[{...item,parent:'calc:bloc:2026-12-28'}]},{menu:[{...item,parent:'calc:candy:fake'}]}]){
    await call('/bridge',local,{...base,...override});
    assert.equal(await send(),409);
  }
  await call('/bridge',local,base);
  advance(16000);
  assert.equal(await send(),409);
  await call('/bridge',local,base);
  assert.equal(await send(),202);
  assert.equal(await send(),409);
  advance(15000);
  assert.equal((await call('/bridge',local,base))[1],null);
  assert.equal((await call('/state'))[1].result,'Timed Out');
});
test('Fight requests require a fresh enabled offer in Battles and expire after 15 seconds',async t=>{
  const {call,advance}=await setup(t);
  const view='fight:12345678-1234-1234-1234-123456789abc';
  const item={action:view,parent:'calc:elite:644:1',row:1,title:'Start Fight',disabled:false};
  const base={client:'mac',v:2,view:'battle',report:null,menu:[item]};
  const send=async()=> (await call('/view',post,{view}))[0];
  for(const override of [{view:'mine'},{menu:[]},{menu:[{...item,disabled:true}]}]){
    await call('/bridge',local,{...base,...override});
    assert.equal(await send(),409);
  }
  await call('/bridge',local,base);
  advance(16000);
  assert.equal(await send(),409);
  await call('/bridge',local,base);
  assert.equal(await send(),202);
  assert.equal(await send(),409);
  advance(15000);
  assert.equal((await call('/bridge',local,base))[1],null);
  assert.equal((await call('/state'))[1].result,'Timed Out');
});

import {automatic,version} from './server.mjs';
import {mkdtempSync,readFileSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
const prefs={install:true,reload:true,enter:true};
test('automatic checks opt in, use authenticated HTTPS only and install the checked release',async()=>{
  const next=version.replace(/\d+$/,n=>String(Number(n)+1));
  let time=1000,ready=true;
  const calls=[];
  const request=async(url,opts)=>{
    assert.equal(opts.redirect,'error');
    assert.deepEqual(opts.headers,{Origin:'https://'+host,'X-Mega-Update':'1'});
    calls.push(url);
    return {ok:true,json:async()=>({installed:url.endsWith('check')?version:next,available:next})};
  };
  const a=automatic({host,now:()=>time,request,path:null});
  a.activate();
  await a.tick(()=>true);assert.equal(calls.length,0);
  a.configure(prefs);
  await a.tick(()=>false);assert.equal(calls.length,0);
  await a.tick(()=>ready);
  assert.deepEqual(calls,['https://'+host+'/updates/check','https://'+host+'/updates/install/'+next]);
  time+=599999;await a.tick(()=>ready);assert.equal(calls.length,2);
  time++;
  const checking=a.tick(()=>ready);ready=false;await checking;
  assert.equal(calls.length,3);
});
test('a failed private check offers the phone fallback and does not switch builds',async()=>{
  const a=automatic({host,now:Date.now,path:null,request:async()=>({ok:false})});
  a.activate();a.configure(prefs);await a.tick(()=>true);
  assert.equal(a.status().mode,'Use Phone');
  assert.equal(a.status().busy,false);
});
test('automatic settings require the owner and do not accept arbitrary target versions',async t=>{
  const {call}=await setup(t);
  const headers={...post,'x-mega-update':'1'};
  for(const h of [post,{...headers,origin:'https://other'},{...headers,'tailscale-user-login':'other'}])
    assert.equal((await call('/automatic',h,prefs))[0],403);
  assert.equal((await call('/automatic',headers,{install:'yes'}))[0],400);
  assert.equal((await call('/automatic',headers,{...prefs,install:false,enter:false}))[0],200);
  const report={client:'chrome',v:2,build:version,report:null};
  await call('/bridge',local,report);
  await call('/view',post,{view:'reload-game'});
  const cmd=(await call('/bridge',local,report))[1];
  assert.equal((await call('/bridge',local,{...report,client:'new',resume:cmd.id}))[1],null);
  assert.equal((await call('/state'))[1].result,'Reloaded · Continue Off');
});
test('new bridge capabilities trigger one guarded reload, never during play or for dashboard-only changes',async t=>{
  const {call,advance}=await setup(t,{required:2});
  await call('/automatic',{...post,'x-mega-update':'1'},{...prefs,install:false});
  const beat=async(level,guard)=>(await call('/bridge',local,{v:2,build:'0.4.1',client:'chrome',report:null,level,guard}))[1];
  assert.equal(await beat(1,'Ready'),null);
  advance(1800000);
  for(const pair of [[1,'Busy'],[1,'Unknown'],[0,'Ready'],[2,'Ready']])assert.equal(await beat(...pair),null);
  assert.equal((await beat(1,'Ready')).view,'reload-idle');
  advance(3600000);
  assert.equal(await beat(1,'Ready'),null);
});
test('preferences survive restart, and rollback pauses installs and reloads',t=>{
  const dir=mkdtempSync(join(tmpdir(),'automatic-'));t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const path=join(dir,'automatic.json');
  const load=()=>{const a=automatic({host,path,now:Date.now});a.activate();return a};
  load().configure(prefs);
  assert.equal(load().status().install,true);
  const data=JSON.parse(readFileSync(path));
  writeFileSync(path,JSON.stringify({...data,version:'9.0.0'}));
  const back=load().status();
  assert(!back.install&&!back.reload);
  assert.match(back.history[0].event,/Rolled Back/);
});

test('the packaged bridge checks activity again immediately before a scheduled reload',async t=>{
  const {call}=await setup(t);
  const [,source]=await call('/mega-bridge.user.js',local);
  let time=0,tick,scheduled,reloaded=0;
  const queue=[],events={},save={adv:{},team:['test'],mons:[]};
  const document={body:{classList:{contains:()=>false}},querySelectorAll:()=>[],
    querySelector:q=>q==='#screen-map.active'?{}:q==='#cc-panel .cc-statebar'?{dataset:{state:'off'}}:null,
    addEventListener:(e,fn)=>events[e]=fn};
  vm.runInNewContext(source,{crypto,document,Date:class extends Date{static now(){return time}},
    localStorage:{getItem:()=>JSON.stringify(save)},sessionStorage:{getItem:()=>null,setItem(){}},
    setTimeout:fn=>scheduled=fn,setInterval:fn=>tick=fn,location:{reload:()=>reloaded++},GM_xmlhttpRequest:r=>queue.push(r)});
  function report(cmd=null){
    const req=queue.shift();const data=JSON.parse(req.data);
    req.onload({status:200,responseText:JSON.stringify(cmd)});return data.guard;
  }
  assert.equal(report(),'Busy');
  time=130000;save.adv.zone={id:12};tick();assert.equal(report(),'Busy');
  delete save.adv.zone;tick();assert.equal(report({view:'reload-idle',id:'one'}),'Ready');
  events.keydown();scheduled();assert.equal(reloaded,0);report();
  time+=130000;tick();assert.equal(report({view:'reload-idle',id:'two'}),'Ready');
  scheduled();assert.equal(reloaded,1);
});

test('Hunt requires a recent add offer, Auto off, and an unqueued Elite catch',async t=>{
  const {call,advance}=await setup(t);
  const view='hunt:12345678-1234-1234-1234-123456789abc';
  const offer={action:view,parent:'calc:elite:384:c2',title:'Hunt',disabled:false,selected:false};
  const report=(state='off',changes={})=>call('/bridge',local,{client:'game',v:2,report:null,view:'battle',state,menu:[{...offer,...changes}]});
  const add=async()=> (await call('/view',post,{view}))[0];
  for(const args of [['good'],['paused'],['off',{selected:true}],['off',{parent:'calc:elite:384:1'}],['off',{disabled:true}]]){
    await report(...args);assert.equal(await add(),409);
  }
  await report();advance(16000);assert.equal(await add(),409);
  await report();assert.equal(await add(),202);assert.equal(await add(),409);
  advance(15000);assert.equal((await report())[1],null);
});

test('Queue controls require current order, valid direction, mode and a fresh, unblocked offer',async t=>{
  const {call,advance}=await setup(t);
  const token='12345678-1234-1234-1234-123456789abc';
  const queue={token,status:'Off',action:'play',warning:false,sortable:true,
    entries:['Zekrom','Rayquaza'].map(name=>({name,detail:'Elite',count:'0',unit:'Balls thrown'}))};
  const report=(extra={})=>call('/bridge',local,{client:'game',v:2,view:'queue',report:null,queue:{...queue,...extra}});
  const send=async(op)=>(await call('/view',post,{view:'queue:'+token+':'+op}))[0];
  await report({warning:true});
  assert.equal(await send('play'),409);
  await report({entries:[]});assert.equal(await send('play'),409);
  await report({token:token.replace('1','2')});assert.equal(await send('up:1'),409);
  await report({status:'Running',action:'pause'});
  assert.equal(await send('play'),409);assert.equal(await send('up:1'),409);
  await report();
  for(const op of ['pause','up:0','down:1','up:2'])assert.equal(await send(op),409);
  assert.equal(await send('delete:0'),400);
  advance(16000);assert.equal(await send('play'),409);
  await report();assert.equal(await send('up:1'),202);
  assert.equal(await send('up:1'),409);
  advance(15000);assert.equal((await report())[1],null);
});

test('Sim uses the local Mac worker without a panel, raw identifiers or game commands',async t=>{
  const save={adv:{speed:4},team:['private-1'],fmt:2,mz:{m:[382,134,350,130,395,693].map((id,i)=>
    ['private-'+i,id,100,0,0,0,0,{rank:3,taste:{up:{spa:25},h:'atk'}}])},
    fl:{copies:{other:{id:9,level:100,lent:'private-friend',uid:'private-loan'}}}};
  const {sample,call}=await timerFixture(t,save);
  const msg=sample();
  assert.equal(msg.sim.speed,4);
  assert.equal(msg.sim.details[0].up.spa,25);
  assert.deepEqual(await call('/bridge',local,msg),[200,null]);
  const [code,info]=await call('/sim');
  assert.equal(code,200);assert.equal(info.loans.length,1);
  assert.equal(info.basic,false);
  const other=structuredClone(msg);
  other.client='another-tab';other.sim.loans=[];other.sim.speed=1;
  assert.equal((await call('/bridge',local,other))[0],409);
  assert.deepEqual((await call('/sim'))[1],info);
  assert.doesNotMatch(JSON.stringify(info),/private-|uid/);
  const q={id:73831,mode:1,home:false,action:'calc',revision:info.revision};
  const h={...post,'x-mega-sim':'1'};
  assert.equal((await call('/sim',post,q))[0],403);
  assert.equal((await call('/sim',{...h,origin:'https://other.example'},q))[0],403);
  assert.equal((await call('/sim',{host}))[0],403);
  const [status,a]=await call('/sim',h,q);
  assert.equal(status,200);
  assert.equal(a.n,500);
  assert.equal(a.speed,4);
  assert.deepEqual(await call('/bridge',local,sample()),[200,null]);
  save.mz.m[0][7].taste.up.spa=10;
  assert.deepEqual(await call('/bridge',local,sample()),[200,null]);
  assert.equal((await call('/sim',h,q))[0],409);
});
test('stale reports cannot start a Sim',async t=>{
  const {advance,call}=await setup(t);
  const roster=[{n:'Weavile',l:90,r:4,s:false,at:'PC',key:1}];
  const report={total:1,roster,team:[],away:[],skipped:0,candy:[],shiny:0,rare:0,big:0};
  assert.deepEqual(await call('/bridge',local,{client:'test',v:2,report}),[200,null]);
  const [,info]=await call('/sim');
  assert.ok(info.basic);
  advance(31000);
  assert.equal((await call('/sim'))[0],409);
  assert.equal((await call('/sim',{...post,'x-mega-sim':'1'},{revision:info.revision}))[0],409);
});

test('Auto Hatch runs only for a fresh owner-approved tab, ends on pause, timeout or tab replacement',async t=>{
  const {call,advance}=await setup(t);
  const msg={v:2,client:'mac',level:10,build:'0.7.1',view:'absent',
    report:{roster:[],team:[],away:[],candy:[],total:0,skipped:0,rare:0,big:0,shiny:0},
    timers:{eggs:[0]},care:{charges:0,belue:1,oran:2,pecha:3,phase:'off',hatched:0,fed:0,private:'unrelated'}};
  const state=async()=>(await call('/state'))[1];
  const report=async m=>call('/bridge',local,m??msg);
  const headers={...post,'x-mega-care':'1'};
  assert.deepEqual(await report(),[200,null]);
  const {last,autoHatch}=await state();
  assert.equal(autoHatch,false);assert.equal(last.care.private,undefined);
  const start={action:'start',confirm:true,session:last.session};
  const change=(body=start,h=headers)=>call('/day-care',h,body);
  for(const h of [post,{...headers,origin:'https://other.test'},{...headers,'tailscale-user-login':'wrong'}]){
    assert.equal((await change(start,h))[0],403);
  }
  assert.equal((await change({...start,confirm:false}))[0],400);
  assert.equal((await change({...start,session:'stale'}))[0],409);
  assert.equal((await change())[0],202);
  const [,cmd]=await report();
  assert.ok(cmd.careRun);
  assert.equal((await report({...msg,client:'other'}))[0],409);
  assert.deepEqual((await report())[1],cmd);
  assert.equal((await change({action:'stop'}))[0],200);
  assert.deepEqual(await report(),[200,null]);
  assert.equal((await change())[0],202);
  advance(15001);assert.equal((await state()).autoHatch,false);
  assert.equal((await change())[0],409);
  assert.deepEqual(await report(),[200,null]);
  assert.equal((await change())[0],202);
  const [,again]=await report();
  assert.notEqual(again.careRun,cmd.careRun);
  assert.deepEqual(await report({...msg,care:{...msg.care,phase:'error',run:again.careRun}}),[200,null]);
  assert.equal((await state()).autoHatch,false);
  await report();
  assert.equal((await change())[0],202);
  advance(16000);
  assert.deepEqual(await report({...msg,client:'new'}),[200,null]);
  assert.equal((await change())[0],409);
  await report({...msg,client:'new',level:9});
  assert.equal((await state()).last.care,null);
  assert.equal((await change({...start,session:(await state()).last.session}))[0],409);
  await report({...msg,client:'new',care:{...msg.care,oran:-1}});
  assert.equal((await state()).last.care,null);
});

function careFixture(){
  let now=1800000000000;
  const save={pension:{eggs:[],bx:0},items:{'belue-berry':2,'berry-oran':2,'berry-pecha':3,'berry-sitrus':99}};
  const clicks=[],state={hatched:0,fed:0};
  const el={getClientRects:()=>[{}],getBoundingClientRect:()=>({x:1,y:1,width:10,height:10}),
    closest:()=>null,getAttribute:()=>null,scrollIntoView(){},matches:()=>false,contains:()=>true};
  let next=true,blocked=false,stockError=false,ready=false;
  const nests={...el,querySelector:q=>q.includes('.next')&&next?{}:null,
    querySelectorAll:()=>save.pension.eggs.map(e=>({...el,dataset:{egg:String(e.uid)},matches:q=>q==='button.ready'&&ready,
      click:()=>clicks.push('hatch')}))};
  const page={querySelector:q=>q==='#pen-eggs'?nests:null,querySelectorAll:q=>{
    const key=q.match(/data-berry="([^"]+)"/)?.[1];
    if(!key)return [];
    return [{...el,querySelector:()=>({textContent:'×'+(stockError?99:save.items[key])}),click:()=>clicks.push(key)}];
  }};
  const document={body:{classList:{contains:()=>false}},querySelector:q=>q==='#screen-pension.active'?page:null,
    querySelectorAll:()=>blocked?[el]:[],elementFromPoint:()=>el,addEventListener(){}};
  const env={crypto,Date:class extends Date{static now(){return now}},document,getComputedStyle:()=>({visibility:'visible',opacity:'1'})};
  vm.runInNewContext(bridgeForCare.replace('send();\nsetInterval(send,5000);','globalThis.runStep=careStep;'),env);
  return {save,state,clicks,step:()=>env.runStep(state,save),advance:ms=>now+=ms,
    ready:(uid='test')=>{ready=true;save.pension.eggs.push({uid,hatchAt:now-1})},
    full:()=>next=false,prompt:value=>blocked=value,mismatch:()=>stockError=true};
}

test('one charge per new egg, use saved charges before Belue and continue without Belue',()=>{
  const t=careFixture(),{save,step,clicks}=t;
  save.pension.bx=1;
  assert.equal(step(),'oran');
  save.items['berry-oran']--;save.pension.bx=0;save.pension.eggs.push({uid:'first'});
  assert.equal(step(),'belue');
  save.items['belue-berry']--;save.pension.bx=1;
  assert.equal(step(),'oran');
  save.items['berry-oran']--;save.pension.bx=0;save.pension.eggs.push({uid:'second'});
  assert.equal(step(),'belue');
  save.items['belue-berry']--;save.pension.bx=1;
  assert.equal(step(),'pecha');
  save.items['berry-pecha']--;save.pension.bx=0;save.pension.eggs.push({uid:'third'});
  assert.equal(step(),'pecha');
  save.items['berry-pecha']--;t.full();
  assert.equal(step(),'full');
  assert.deepEqual(clicks,['berry-oran','belue-berry','berry-oran','belue-berry','berry-pecha','berry-pecha']);
});
test('Day Care stops on stale stock, ambiguous save, prompts and unconfirmed actions',()=>{
  const t=careFixture();
  t.prompt(true);assert.equal(t.step(),'prompt');t.prompt(false);
  t.mismatch();assert.equal(t.step(),'sync');
  t.save.items['berry-pecha']=-1;assert.equal(t.step(),'error');
  assert.deepEqual(t.clicks,[]);
  for(const hatch of [false,true]){
    const a=careFixture();
    if(hatch)a.ready();
    assert.equal(a.step(),hatch?'hatch':'belue');
    assert.equal(a.step(),'checking');
    a.advance(21000);assert.equal(a.step(),'error');
    assert.equal(a.clicks.length,1);
  }
});
test('two ready eggs wait for the first hatch animation before another click',()=>{
  const t=careFixture();t.ready('first');t.ready('second');
  assert.equal(t.step(),'hatch');
  t.save.pension.eggs.shift();
  assert.equal(t.step(),'hatch');
  t.advance(14000);assert.equal(t.step(),'hatch');
  assert.deepEqual(t.clicks,['hatch']);
  t.advance(1000);assert.equal(t.step(),'hatch');
  assert.deepEqual(t.clicks,['hatch','hatch']);
  t.save.pension.eggs.shift();
  assert.equal(t.step(),'belue');
  assert.equal(t.state.hatched,2);
});
test('ready eggs can still hatch with no berries and a full incubator',()=>{
  const t=careFixture();t.full();t.ready();t.save.items={};
  assert.equal(t.step(),'hatch');
  t.save.pension.eggs=[];
  assert.equal(t.step(),'full');assert.equal(t.state.hatched,1);
  assert.deepEqual(t.clicks,['hatch']);
  const a=careFixture();a.save.items={'berry-sitrus':5};
  assert.equal(a.step(),'empty');assert.deepEqual(a.clicks,[]);
});

test('sprite requests require the private owner, only fetch public game PNGs, and reuse them',async t=>{
  const urls=[];
  const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=','base64');
  const {call}=await setup(t,{},async(url,opts)=>{
    assert.equal(opts.redirect,'error');assert.equal(opts.credentials,'omit');assert.equal(opts.headers,undefined);
    urls.push(url);
    return new Response(url.includes('/25.png')?png:'bad',{headers:{'Content-Type':'image/png'}});
  });
  assert.equal((await call('/sprite/25.png',{host}))[0],403);
  for(const u of ['0.png','999999.png','25.png?shiny=2','25.png?extra=1','abc.png','25.png/extra'])
    assert.equal((await call('/sprite/'+u))[0],404);
  assert.equal(urls.length,0);
  for(const s of ['','?shiny=1','?shiny=1'])assert.equal((await call('/sprite/25.png'+s))[0],200);
  assert.equal((await call('/sprite/133.png'))[0],404);
  assert.deepEqual(urls,['25','shiny/25','133'].map(s=>'https://pokecatch-online.app/assets/pokemon/'+s+'.png?i=2012'));
});

test('Bag mirrors currency, linked stock, Plates and available stones without history or spent items',async t=>{
  const save={mons:[],team:[],money:1200000000,tower:{bp:58},items:{coin:50,'event-shard':30,'rare-candy':7,
    'poke-ball':10,'taste-bitter':4,'oran-berry':2,'moon-stone':1,'jaw-fossil':1,'zero':0,'bad':-1,'bad!':1},
    link:{stash:{items:{coin:22,'rare-candy':3,'pecha-berry':9},money:765}},
    under:{geodes:[0,0,7,0,1],gems:{'dragon:2':16,'fire:1':3,'steel:7':3},plates:{fairy:1,steel:0}},
    mega:{g:{'charizardite-x':[0,5]},s:{'charizardite-y':[2,8]}},stats:{spent:{'private-personal':2500}}};
  const {call,sample}=await timerFixture(t,save);
  const msg=sample(),rows=msg.bag;
  const totals=Object.fromEntries(rows.map(x=>[x.name,x.count]));
  assert.deepEqual(totals,{'Pokédollars':1200000000,'Linked Pokédollars':765,Coins:72,'Battle Points':58,Shards:30,
    'Rare Candy':10,'Poké Ball':10,'Green Pokéblock':4,'Oran Berry':2,'Moon Stone':1,'Jaw Fossil':1,'Pecha Berry':9,
    'Rare Geode':7,'Supreme Geode':1,'Rare Dragon Gem':16,'Uncommon Fire Gem':3,'Pixie Plate':1,'Charizardite Y ✦':2});
  assert.equal(rows.find(x=>x.name==='Rare Candy').linked,3);
  assert.equal(msg.report.rare,7);
  const expected=structuredClone(rows);
  rows[0].linked=Infinity;rows[1].extra='private-extra';
  rows.push({group:'Items',name:'<b>Bad</b>',count:1},{group:'Other',name:'Private',count:5});
  assert.equal((await call('/bridge',local,msg))[0],200);
  assert.deepEqual((await call('/state'))[1].last.bag,expected);
  delete save.items;
  assert.equal(sample().bag,null);
});

test('Training honors six switch levels, partial XP, overshoot, limited stock and Lv 100',async t=>{
  const lead={id:483,uid:'private-lead',level:100,rank:5};
  const m={id:445,uid:'private-g',level:96,rank:0,xp:0};
  const save={team:[lead.uid,m.uid],mons:[lead,m],adv:{unlocked:80},items:{'rare-candy':150,'exp-candy-s':2,'exp-candy-big':99}};
  const {sample,xpLeft}=await timerFixture(t,save);
  const plan=()=>sample().training.slots[1].plan;
  assert.equal(sample().training.slots[0].plan,null);
  for(const [rank,threshold] of [97,90,84,78,72,66].entries()){
    Object.assign(m,{level:threshold-1,rank,xp:xpLeft({l:threshold-1,r:rank},0,1.35)-10});
    assert.deepEqual(plan(),{use:[1,0,0,0,100-threshold],afterExp:threshold,to:100});
    m.level++;m.xp=0;
    assert.deepEqual(plan(),{use:[0,0,0,0,100-threshold],afterExp:threshold,to:100});
    m.level++;assert.equal(plan().use[4],99-threshold);
  }
  m.level=100;assert.equal(plan(),null);
  m.level=65;delete m.xp;assert.equal(plan(),null);
  m.xp=0;save.items={'rare-candy':5};
  assert.deepEqual(plan(),{use:[0,0,0,0,0],afterExp:65,to:65});
  m.level=66;assert.equal(plan().to,71);
  m.level=65;m.xp=xpLeft({l:65,r:5},0,1.35)-1;save.items={'exp-candy-big':500,'rare-candy':100};
  assert.deepEqual(plan().use,[0,0,0,1,34]);
});

test('Two completed slots get distinct tier picks, honoring exact shiny copies and excluding away Pokémon',async t=>{
  const mons=[[483,100],[445,100],[133,100],[250,99],[250,55,true],[643,30],[382,21],[644,64],[483,44,true]]
    .map(([id,level,shiny=false],i)=>({id,level,shiny,uid:'private-'+i}));
  const save={mons,team:mons.slice(0,3).map(m=>m.uid),under:{slots:[{mons:[mons[6]]}]},tradeOut:{mon:mons[7]}};
  const {sample}=await timerFixture(t,save);
  const {training,report}=sample();
  const picks=training.slots.slice(1,3).map(s=>report.roster.find(m=>m.key===s.next));
  assert.deepEqual(picks.map(m=>m.n).sort(),['Ho-Oh','Reshiram']);
  assert.equal(picks.find(m=>m.n==='Ho-Oh').s,true);
  assert.equal(training.slots[0].next,null);
  assert.ok(picks.every(m=>m.at==='PC'));
});

test('Training rejects stale or unconfirmed spend, wrong copies, carrier changes and invalid gem splits',async t=>{
  const save={team:['private-lead','private-1'],items:{'rare-candy':5},
    mons:[{id:483,uid:'private-lead',level:100,rank:5},{id:445,uid:'private-1',level:97}]};
  const {call,sample,advance}=await timerFixture(t,save);
  const msg=sample();
  await call('/bridge',local,msg);
  const {last}= (await call('/state'))[1];
  const {slots,token}=last.training;
  const q={op:'level',session:last.session,revision:last.revision,token,slot:1,key:slots[1].key,confirm:true};
  const headers={...post,'x-mega-training':'1'};
  const send=async (p={})=>(await call('/training',headers,{...q,...p}))[0];
  assert.equal((await call('/training',post,q))[0],403);
  for(const change of [{token:'different'},{key:slots[0].key},{slot:0},{confirm:false},{op:'unknown'}])
    assert.equal(await send(change),400);
  assert.equal(await send({revision:'old'}),409);
  assert.equal(await send({session:'old'}),409);
  advance(15001);assert.equal(await send(),409);
  msg.training.offer={key:q.key,need:2,gems:[{name:'Ground',have:1},{name:'Dragon',have:3}]};
  await call('/bridge',local,msg);
  for(const split of [[-1,3],[1,0],[2,0],[0,3],[1,1,0]])assert.equal(await send({op:'rank',split}),400);
  assert.equal(await send({op:'rank',split:[1,1]}),202);
  assert.equal(await send({op:'rank',split:[1,1]}),409);
});

test('A changed Bag revokes a queued spend before delivery but never suppresses Pause',async t=>{
  const save={team:['private-lead','private-1'],items:{'rare-candy':5},
    mons:[{id:483,uid:'private-lead',level:100,rank:5},{id:445,uid:'private-1',level:97}]};
  const {call,sample}=await timerFixture(t,save);
  const enqueue=async op=>{
    const {last:{session,revision,training}}=(await call('/state'))[1];
    const body={op,session,revision,token:training.token,slot:1,key:training.slots[1].key,confirm:true};
    assert.equal((await call('/training',{...post,'x-mega-training':'1'},body))[0],202);
  };
  await call('/bridge',local,sample());
  await enqueue('level');
  save.items['rare-candy']=1;
  assert.equal((await call('/bridge',local,sample()))[1],null);
  assert.match((await call('/state'))[1].result,/Inventory Changed/);
  await enqueue('pause');
  save.mons[1].level=98;
  assert.equal((await call('/bridge',local,sample()))[1].training.op,'pause');
});

test('Set follows the selected PC copy through unrelated catches, Bag changes and XP gains',async t=>{
  const save={team:['private-lead','private-1'],items:{'rare-candy':5},mons:[
    {id:483,uid:'private-lead',level:100,rank:5},{id:445,uid:'private-1',level:87},
    {id:250,uid:'private-2',level:62},{id:250,uid:'private-3',level:62,shiny:true}]};
  const {call,sample}=await timerFixture(t,save);
  const headers={...post,'x-mega-training':'1'};
  await call('/bridge',local,sample());
  const {last:{session,revision,training,report}}=(await call('/state'))[1];
  const chosen=sample().report.roster.find(m=>m.s);
  assert.equal(report.total,4);
  const q={op:'choose',session,revision,token:training.token,slot:1,key:chosen.key,confirm:true};
  assert.equal((await call('/training',headers,{...q,slot:4}))[0],400);
  assert.equal((await call('/training',headers,q))[0],202);
  save.items['rare-candy']++;
  save.mons[1].level++;
  save.mons.push({id:25,uid:'private-catch',level:3});
  const next=sample();
  const [status,cmd]=await call('/bridge',local,next);
  assert.equal(status,200);
  assert.notEqual(next.training.token,q.token);
  assert.deepEqual(cmd.training,{op:'choose',slot:1,key:chosen.key,token:next.training.token});
  assert.equal((await call('/state'))[1].result,'Waiting');
  save.team[1]=save.mons[3].uid;
  const ack=sample();
  ack.training.slots[1].lock=chosen.key;
  ack.ack={id:cmd.id,ok:true};
  await call('/bridge',local,ack);
  assert.equal((await call('/state'))[1].result,'Confirmed');
});

test('Set stops for changed locks, team or target and needs an exact slot and lock to confirm',async t=>{
  const save={team:['private-lead','private-1'],items:{},mons:[
    {id:483,uid:'private-lead',level:100,rank:5},{id:445,uid:'private-1',level:87},
    {id:250,uid:'private-2',level:62},{id:250,uid:'private-3',level:62,shiny:true}]};
  const {call,sample}=await timerFixture(t,save);
  const headers={...post,'x-mega-training':'1'};
  const chosen=sample().report.roster.find(m=>m.s);
  const enqueue=async()=>{
    save.team[1]='private-1';save.mons[3].level=62;
    await call('/bridge',local,sample());
    const {last:{session,revision,training}}=(await call('/state'))[1];
    const q={op:'choose',session,revision,token:training.token,slot:1,key:chosen.key,confirm:true};
    assert.equal((await call('/training',headers,q))[0],202);
  };
  for(const change of ['target','team','lock']){
    await enqueue();
    if(change==='target')save.mons[3].level++;
    if(change==='team')save.team[1]='private-2';
    const msg=sample();
    if(change==='lock'){
      msg.training.slots[1].lock=chosen.key;
      msg.training.token=crypto.randomUUID();
    }
    assert.equal((await call('/bridge',local,msg))[1],null);
    assert.match((await call('/state'))[1].result,/changed/);
  }
  for(const outcome of ['wrong copy','no lock','blocked']){
    await enqueue();
    const [,cmd]=await call('/bridge',local,sample());
    if(outcome!=='blocked')save.team[1]=outcome==='wrong copy'?'private-2':'private-3';
    const ack=sample();
    ack.ack={id:cmd.id,ok:outcome!=='blocked'};
    if(outcome==='wrong copy')ack.training.slots[1].lock=chosen.key;
    if(outcome==='blocked')ack.training.notice='Pause SeaL and try again';
    await call('/bridge',local,ack);
    assert.match((await call('/state'))[1].result,outcome==='blocked'?/Pause SeaL/:/not confirmed/);
  }
});

test('Giant Chasm rotation can start across XP gains, but never across a team or activity change',async t=>{
  const save={team:['private-lead','private-1'],items:{},mons:[
    {id:483,uid:'private-lead',level:100,rank:5},{id:445,uid:'private-1',level:97},
    {id:250,uid:'private-2',level:62}]};
  const {call,sample}=await timerFixture(t,save);
  const headers={...post,'x-mega-training':'1'};
  const report=async(farm='Ready')=>{
    const msg=sample();msg.training.farm=farm;
    return (await call('/bridge',local,msg))[1];
  };
  for(const change of ['team','chapter','xp']){
    save.team[1]='private-1';
    await report();
    const {last:{session,revision,training}}=(await call('/state'))[1];
    assert.equal(training.farm,'Ready');
    const request={op:'start',session,revision,token:training.token,confirm:true};
    assert.equal((await call('/training',headers,request))[0],202);
    if(change==='team')save.team[1]='private-2';
    if(change==='xp')save.mons[1].level=100;
    const cmd=await report(change==='chapter'?'Giant Chasm':'Ready');
    if(change!=='xp')assert.equal(cmd,null);
    else{
      assert.equal(cmd.training.op,'start');
      assert.notEqual(cmd.training.token,training.token);
    }
  }
});

test('Team 1 backup permits only free shiny Rank V Legendaries and Megas, by exact copy',async t=>{
  const make=(id,n,level=100,rank=5,shiny=true)=>({uid:'private-'+n,id,level,rank,shiny});
  const mons=[make(483,0),make(445,1,60),make(382,2,86),make(382,3),make(70061,4),make(64601,5),
    make(151,6),make(49301,7),make(643,8,100,4),make(250,9,100,5,false),make(289,10),
    {...make(384,11),lent:true},make(487,12),make(717,13),make(249,14),make(74451,15)];
  const team=mons.slice(0,2).map(m=>m.uid);
  const save={mons,team,teamSets:{on:0,list:[team.slice()]},items:{},adv:{chapter:83},
    under:{slots:[{mons:[mons[12]]}]},pension:{mons:[{mon:mons[13]}]},tradeOut:{mon:mons[14]}};
  const {call,sample}=await timerFixture(t,save);
  const msg=sample();
  const byKey=k=>msg.report.roster.find(m=>m.key===k);
  const b=msg.training.backup;
  assert.equal(b.mode,'wait');
  assert.deepEqual(b.choices.map(k=>byKey(k).l),[100,100,100,100,86]);
  assert.deepEqual(b.choices.map(k=>byKey(k).n).sort(),['Black Kyurem','Kyogre','Kyogre','Mega Charizard X','Mega Garchomp']);
  assert.equal((await call('/bridge',local,msg))[0],200);
  const {last}=(await call('/state'))[1];
  assert.deepEqual(last.training.backup,b);
  const postBackup=async change=>(await call('/training',{...post,'x-mega-training':'1'},
    {session:last.session,revision:last.revision,token:last.training.token,op:'backup',mode:'pick',confirm:true,...change}))[0];
  for(const m of msg.report.roster)if(!b.choices.includes(m.key))assert.equal(await postBackup({key:m.key}),400);
  for(const args of [{mode:'any',key:b.choices[0]},{mode:'unknown'},{key:null},{key:b.choices[0],confirm:false}])
    assert.equal(await postBackup(args),400);
  const key=b.choices.at(-1);
  assert.equal(await postBackup({key}),202);
  // Going Underground between the phone tap and the Mac poll invalidates the pick.
  save.under.slots.push({mons:[mons[2]]});
  assert.equal((await call('/bridge',local,sample()))[1],null);
  save.teamSets.on=1;
  assert.equal(sample().training.backup,null);
});

test('Backup choice respects a Mega trainee and Kyurem pair restrictions',async t=>{
  const mons=[483,70061,643,644,70062,77191,64601,64602,64101].map((id,i)=>
    ({id,uid:'private-'+i,rank:5,shiny:true,level:i===1?45:100}));
  const team=mons.slice(0,4).map(m=>m.uid);
  const {sample}=await timerFixture(t,{mons,team,teamSets:{on:0,list:[team.slice()]}});
  const msg=sample();
  assert.deepEqual(msg.training.backup.choices,[msg.report.roster.at(-1).key]);
});

test('Carrier handoff needs a verified departure and the exact original trainee order',async t=>{
  const mons=[483,445,289,382,643].map((id,i)=>({id,uid:'private-'+i,rank:5,level:i===0||i===4?100:73,shiny:true}));
  const team=mons.slice(0,3).map(m=>m.uid);
  const save={mons,team,teamSets:{on:0,list:[team.slice()]},adv:{chapter:83},items:{},
    eventTeams:{'raid:unova':[team[0]]},under:{slots:[]}};
  const preferences={lead:team[0],tail:team.slice(1),pins:[team[1],null,null,null,null],
    backup:{mode:'pick',uid:mons[3].uid}};
  const {sample}=await timerFixture(t,save,preferences);
  const original=sample().training;
  assert.equal(original.auto,false);
  assert.equal(original.backup.key,original.backup.next);
  assert.ok(!original.slots.some(s=>s.next===original.backup.key));
  team.shift();
  // A saved raid lineup alone cannot authorize a move.
  assert.equal(sample().training.backup.away,null);
  save.under.slots=[{mons:[mons[0]]}];
  const waiting=sample().training;
  assert.equal(waiting.backup.away,original.slots[0].key);
  assert.equal(waiting.slots[0].key,null);
  assert.equal(waiting.slots[1].lock,original.slots[1].key);
  assert.ok(waiting.slots.every(s=>s.next===null&&s.plan===null));
  save.under.slots=[];
  assert.equal(sample().training.backup.away,original.slots[0].key);
  preferences.backup.uid='private-missing';
  assert.equal(sample().training.backup.next,null);
  preferences.backup.mode='any';
  const any=sample();
  assert.equal(any.training.backup.next,any.report.roster.find(m=>m.n==='Reshiram').key);
  team.reverse();
  save.under.slots=[{mons:[mons[0]]}];
  assert.equal(sample().training.backup.away,null);
});

test('Farming spend binds the target, Chapter, team and stock across unrelated XP changes',async t=>{
  const save={team:['private-lead','private-1','private-2'],items:{'rare-candy':3},adv:{unlocked:80},
    mons:[{id:483,uid:'private-lead',level:100},{id:445,uid:'private-1',level:97,xp:0},
      {id:250,uid:'private-2',level:55,xp:0}]};
  const {sample,call}=await timerFixture(t,save);
  const scope=crypto.randomUUID();
  const headers={...post,'x-mega-training':'1'};
  function report(){
    const msg=sample();
    msg.training.farm='Team 1';
    msg.training.spend={token:scope,fighters:[msg.training.slots[0].key]};
    return msg;
  }
  for(const change of ['old','fighter','chapter','target','bag','team','other']){
    save.mons[1].level=97;save.items['rare-candy']=3;
    const initial=report(),key=initial.training.slots[1].key;
    if(change==='old')initial.level=13;
    if(change==='fighter')initial.training.spend.fighters=[key];
    await call('/bridge',local,initial);
    const {last:{session,revision,training}}=(await call('/state'))[1];
    const q={op:'level',key,slot:1,session,revision,token:training.token,confirm:true};
    const [status]=await call('/training',headers,q);
    if(['old','fighter'].includes(change)){assert.equal(status,400);continue}
    assert.equal(status,202);
    if(change==='bag')save.items['rare-candy']--;
    if(change==='target')save.mons[1].level++;
    save.mons[2].level++;
    const next=report();
    if(change==='chapter')next.training.spend.token=crypto.randomUUID();
    if(change==='team')next.training.slots[2].lock=next.training.slots[2].key;
    const [,cmd]=await call('/bridge',local,next);
    if(change==='other'){
      assert.equal(cmd.training.key,key);
      assert.equal(cmd.training.token,next.training.token);
    }else assert.equal(cmd,null,change);
  }
});
