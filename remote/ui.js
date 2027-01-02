const el=q=>document.querySelector(q);
let pictures={},pictureRevision=null;
let roster=null,revision=null,session=null,signature='',menuSignature='';
const views={absent:'Tools Missing',closed:'Panel Closed',battle:'Battles',mine:'Mining',chapter:'Chapter',queue:'Hunt',slots:'Casino',dex:'Pokédex',rank:'Rank Up',shiny:'Shiny',candy:'Leveling',tiers:'Tiers'};
const states={off:'Off',paused:'Paused',bad:'Check Mac',good:'Running',warn:'Notice'};
let current=null,tab='team',offline=false,posting=false,error='',busy=false;
function node(tag,value){
  const e=document.createElement(tag);e.textContent=value;return e;
}
let workspace='mega',megaTab='team',returnScroll=0;
let changing=false,phoneDue=0,loadedVersion='',previousVersion='';
const prefKeys=['install','reload','enter'];
function updateControls(info,fresh){
  const cfg=info?.automatic;
  if(!cfg)return;
  loadedVersion||=info.offered;
  const changed=loadedVersion!==info.offered;
  el('#serverVersion').textContent=info.offered;
  for(const k of prefKeys){
    if(!changing)el('#'+k).checked=cfg[k];
    el('#'+k).disabled=changing||cfg.busy;
  }
  el('#runUpdate').disabled=changing||cfg.busy;
  el('#rollback').disabled=changing||cfg.busy;
  const messages={'Waiting for Mac':'Waiting for Mac Report','Use Phone':'Mac Check Unavailable · Using Phone While Open',
    'Checked':'Mac Check OK','Checking':'Checking GitHub…','Installing':'Installing…','Off':'Automatic Updates Off'};
  el('#schedule').textContent=(messages[cfg.mode]||cfg.mode)+(cfg.install&&cfg.next>Date.now()&&!cfg.busy?
    ' · Next '+new Date(cfg.next).toLocaleTimeString([],{hour:'numeric',minute:'2-digit'}):'');
  const needs=fresh&&info.level<info.required;
  el('#guard').textContent=!fresh?'Waiting for Chrome':!needs?'No game reload needed for current features.':
    !info.level?'First upgrade needs a manual reload from this phone after Tampermonkey updates.':
    cfg.attempted?'Reload attempted. Still waiting for Tampermonkey.':
    !cfg.reload?'Automatic Safe Reload Off':info.guard==='Ready'?'Ready · Waiting for Update Window':'Waiting for Idle Map';
  if(!cfg.enter)el('#guard').textContent+=' · Continue Off';
  el('#updatesLink').classList.toggle('reloadNeeded',changed);
  if(!changing&&changed){
    el('#notice').textContent='Dashboard updated. Refresh to load it. Unsaved drafts will reset.';
    el('#runUpdate').textContent='Refresh Dashboard';
  }
  const history=JSON.stringify(cfg.history);
  if(previousVersion!==history){
    previousVersion=history;
    el('#history').replaceChildren(...cfg.history.map(h=>node('small',new Date(h.at).toLocaleString()+' · '+h.event)));
  }
  if(!changed&&cfg.install&&cfg.mode==='Use Phone'&&fresh&&Date.now()>=phoneDue&&!document.hidden&&
    !posting&&!changing&&current.result!=='Waiting'&&!['Running','Waiting'].includes(current.last.calculation?.state)){
    phoneDue=Date.now()+600000;
    void phoneUpdate(true);
  }
}
function updateRequest(path,body){
  return fetch(path,{method:'POST',headers:{'X-Mega-Update':'1',...(body?{'Content-Type':'application/json'}:{})},
    body:body?JSON.stringify(body):undefined,signal:AbortSignal.timeout(100000)}).then(r=>{
    if(!r.ok)throw Error();
    return r.json();
  });
}
async function phoneUpdate(auto=false){
  if(changing)return;
  if(loadedVersion&&loadedVersion!==current?.bridge?.offered){if(!auto)location.reload();return}
  changing=true;
  const note=el('#notice');
  try{
    note.textContent='Checking GitHub…';
    const s=await updateRequest('/updates/check');
    if(!s.available){note.textContent='Dashboard Up to Date';return}
    if(auto&&(!current?.bridge?.automatic?.install||document.hidden||posting||current.result==='Waiting'||
      current.autoHatch&&!['full','empty'].includes(current.last?.care?.phase))){
      note.textContent='Update Available';return;
    }
    if(!auto&&!confirm('Update dashboard to '+s.available+'? Phone drafts will reset.')){
      note.textContent='Update Available';return;
    }
    note.textContent='Installing '+s.available+'…';
    const done=await updateRequest('/updates/install/'+s.available);
    if(done.installed!==s.available)throw Error();
    if(auto)note.textContent='Update Installed · Refresh Dashboard';
    else location.reload();
  }catch{note.textContent='Update unconfirmed. Check Update History.'}
  finally{changing=false;void updateBadge();void check()}
}
el('#runUpdate').onclick=()=>phoneUpdate();
for(const key of prefKeys)el('#'+key).onchange=async()=>{
  if(changing)return;
  const options=Object.fromEntries(prefKeys.map(k=>[k,el('#'+k).checked]));
  const warnings={install:'Automatically install published Mega Remote server updates on your Mac? Updates can reset phone drafts.',
    reload:'Allow one automatic game reload when a new bridge feature is needed? Unsaved progress may be lost.'};
  if(options[key]&&warnings[key]&&!confirm(warnings[key])){el('#'+key).checked=false;return}
  changing=true;
  for(const k of prefKeys)el('#'+k).disabled=true;
  try{
    const saved=await updateRequest('/automatic',options);
    if(current?.bridge)current.bridge.automatic=saved;
    el('#notice').textContent='Saved';
  }catch{el('#notice').textContent='Settings not confirmed. Check connection and retry.'}
  finally{changing=false;display();void check()}
};
function showBridge(info,fresh){
  updateControls(info,fresh);
  const available=fresh&&info?.active;
  const stamp=t=>t==null?'None':new Date(t).toLocaleString();
  el('#bridgeTitle').textContent=available?'Mac Bridge '+info.active+' · '+info.state:'Mac Bridge · Waiting';
  el('#offer').textContent=info?.offered||'—';
  el('#metaTime').textContent=stamp(info?.metadataRequest);
  el('#scriptTime').textContent=stamp(info?.scriptRequest);
  const tips={
    Current:'The game tab is running the latest bridge.',
    Compatible:info?.active?.startsWith('0.3.')?'Mining edits need 0.4.0 and Start Fight needs 0.4.1.':
      info?.active==='0.4.0'?'Start Fight needs Bridge 0.4.1.':
      info?.level===16?'Primal and Mega card matching needs Bridge 0.8.6. Waiting for Tampermonkey.':
      info?.level===15?'Zone training needs Bridge 0.8.5. Waiting for Tampermonkey.':
      info?.level===14?'Training status details need Bridge 0.8.4. Waiting for Tampermonkey.':
      info?.level===13?'Level Up and Rank Up while farming need Bridge 0.8.3. Waiting for Tampermonkey.':
      info?.level===12?'Giant Chasm rotation with SeaL needs Bridge 0.8.2. Waiting for Tampermonkey.':
      info?.level===11?'Training and Bag need Bridge 0.8.0. Waiting for Tampermonkey.':
      info?.level===10?'Egg details, Training and Bag need Bridge 0.8.0. Waiting for Tampermonkey.':
      info?.level===9?'Auto Hatch needs Bridge 0.7.1. Waiting for Tampermonkey.':
      info?.level===8?'Timers need Bridge 0.6.2. Waiting for Tampermonkey.':
      info?.level===7?'Mining floor ranges and Start need Bridge 0.6.1. Waiting for Tampermonkey.':
      info?.level===6?'SeaL Mining and new event teams need Bridge 0.6.0. Waiting for Tampermonkey.':
      info?.level===5?'Use Current Team needs Bridge 0.5.5. Waiting for Tampermonkey.':
      info?.level===4?'Starting event fights needs Bridge 0.5.4. Waiting for Tampermonkey.':
      info?.level===3?'Events needs Bridge 0.5.3. Waiting for Tampermonkey.':
      info?.level<info?.required?'Hunt Queue needs Bridge 0.5.2. Waiting for Tampermonkey.':'No action needed.',
    Newer:'The active bridge is newer than the server. Check for server updates.',
    'Update Needed':'Some features need Bridge '+info?.minimum+' or later. Check automatic updates in Tampermonkey.'
  };
  el('#bridgeHint').textContent=available?tips[info.state]:'Waiting for a version from the Mac.';
  el('#reloadBridge').dataset.lock=String(!available);
}
function display(force=false){
  const last=current?.last,age=current?.age,r=last?.report;
  const fresh=!offline&&last&&age<=90000;
  el('#live').textContent=offline?'Offline':fresh?'Connected':age!=null?'Stale':'Waiting';
  el('#live').dataset.up=String(!!fresh);
  el('#age').textContent=offline?'Check VPN':age==null?'Waiting for Mac Bridge':(age<60000?Math.floor(age/1000)+' s':Math.floor(age/60000)+' min')+' ago';
  el('#mac').textContent=last?'Mac · '+(views[last.view]||'Unknown View')+' · '+(states[last.state]||'Status Unknown'):'No recent report';
  showBridge(current?.bridge,fresh);
  const job=fresh&&current.result==='Calculation Requested'&&last.calculation;
  el('#result').textContent=error||(job?job.name+' · '+(job.name==='Candy Factory'&&job.state==='Done'?'Calc Done':job.state):current?.result)||'';
  // The live Mining card reports progress and Applied, replacing the acknowledgement.
  el('#result').hidden=!error&&['Confirmed','Saved','Plan Requested','Team Requested','Stop Requested'].includes(current?.result);
  const sim=workspace==='sim',mega=workspace==='mega',mine=workspace==='mine',timing=workspace==='timers';
  if(mega&&tab==='train'&&!error&&(trainingUI.swap||trainingUI.fail===current?.result||
    last?.training?.notice===current?.result))el('#result').hidden=true;
  el('#showSim').setAttribute('aria-pressed',sim);
  el('#megaSim').hidden=!sim;
  if(sim){
    el('#result').hidden=true;
    if(fresh&&r)el('#mac').textContent='Mac · '+r.total+' Pokémon';
    showSimulator(el('#megaSim'),fresh&&roster&&age<=30000?revision:null);
  }else if(simScreen&&(!fresh||simScreen.stamp!==revision)){
    simScreen=null;
    el('#megaSim').replaceChildren();
  }
  el('#showTimers').setAttribute('aria-pressed',timing);
  el('#showTimers').classList.toggle('careOn',current?.autoHatch===true);
  el('#timers').hidden=!timing;
  if(timing){
    el('#result').hidden=true;
    if(current?.autoHatch)el('#mac').textContent='Mac · Auto Hatch On';
    drawTimers(el('#times'),fresh&&age<=15000?last:null,age);
  }
  el('#home').setAttribute('aria-pressed',mega||workspace==='dex');
  el('nav').hidden=!mega;
  const more=el('#toolSheet [data-tab="'+tab+'"]');
  el('#moreTools').setAttribute('aria-pressed',!!more);
  el('#moreTools span').textContent=more?.textContent||'More';
  el('main').dataset.page=tab;
  el('nav').classList.toggle('training',tab==='train');
  el('main').hidden=!(mega||mine);
  el('#tools').hidden=mega||mine||timing||sim;
  const opening=posting||current?.result==='Waiting';
  const menuKey=JSON.stringify([workspace,workspace!==last?.view&&opening,fresh&&[last.version,last.view,last.menu,last.queue,pictureRevision]]);
  if(menuKey!==menuSignature){
    menuSignature=menuKey;
    const area=el('#panel');
    if(!mega&&!mine&&!timing&&!sim&&fresh&&workspace===last.view)renderPanel(last);
    else if(!mega&&!mine&&!timing&&!sim)area.replaceChildren(node('p',!fresh?'Waiting for Mac':opening?'Opening on Mac…':'Select '+views[workspace]+' to reopen on Mac.'));
    else area.replaceChildren();
  }
  for(const b of document.querySelectorAll('section [data-view]')){
    if(b.dataset.view==='queue')b.dataset.lock=String(!(last?.level>=3));
    b.disabled=!fresh||(/^(queue|apply|current|step|map|fight|hunt|event):/.test(b.dataset.view)&&age>15000)||(last.version===1&&['mine','battle'].includes(b.dataset.view))||posting||current.result==='Waiting'||b.dataset.lock==='true';
    b.setAttribute('aria-pressed',b.parentElement.id==='controls'||b.dataset.view==='dex'?b.dataset.view===workspace:
      last?.menu?.some(x=>x.action===b.dataset.view&&x.selected)||false);
  }
  for(const b of document.querySelectorAll('[data-tab]'))b.setAttribute('aria-pressed',b.dataset.tab===tab);
  if(!mega&&!mine)return;
  const key=JSON.stringify([workspace,!!fresh,tab,revision,r,tab==='train'?[last?.training,age>15000,current?.autoHatch,current?.result,posting,trainingUI.swap,trainingUI.fail]:
    tab==='bag'?[last?.bag,age>15000]:tab==='mine'?[age>15000,last?.bays,last?.mining,last?.view,posting,current?.result,error]:null]);
  if(!force&&signature===key)return;
  signature=key;
  const main=el('main');
  if(tab==='bag'&&fresh){drawBag(main,age<=15000?last.bag:null);return}
  const focused=(tab==='mine'||tab==='train')&&!force&&main.querySelector('input:focus');
  main.replaceChildren();
  if(!fresh){main.append(node('p','Keep the Mac awake with the game open in Chrome.'));return}
  if(!r){main.append(node('p','Chrome connected. Local Pokémon list unavailable.'));return}
  const title={away:'Underground & Day Care',candy:'Rare Candy '+(r.rare??'?')+' · Exp. Candy Big '+(r.big??'?')};
  if(tab!=='team'&&!title[tab]){
    if(r.skipped)main.append(node('p',r.skipped+' unreadable entries'));
    drawPhone(main,tab,r,roster);
    if(focused){
      const field=main.querySelector('input');
      field?.focus({preventScroll:true});field?.setSelectionRange(focused.selectionStart,focused.selectionEnd);
    }
    return;
  }
  if(tab==='team'){
    const counts=node('div','');counts.className='teamCounts';
    counts.append(node('strong',r.total+' Pokémon'),node('b',r.shiny+' shiny'));
    const train=button('Training',()=>selectTab('train'));train.id='trainLink';
    counts.append(train);main.append(counts);
    const head=node('div','');head.className='teamHead';
    head.append(node('div','Current Team'),node('div','Level'),node('div','Rank'));
    main.append(head);
  }else main.append(node('h2',title[tab]));
  if(r.skipped)main.append(node('p',r.skipped+' unreadable entries'));
  // Use the current dashboard rules even when the game tab still has an older bridge.
  const rows=tab==='candy'?candyPlan({...r,mons:r.team.map(m=>({...m,home:true}))},new Set())
    .map(({m,kind,threshold,need})=>({...m,kind,threshold,need})):r[tab];
  for(const m of rows){
    const row=node('div','');row.className='row';
    const left=attachSprite(node('div',m.n),m);
    if(m.s)left.append(node('b',' ✦'));
    if(tab==='team'){
      row.classList.add('teamSlot');
      const lv=node('div','Lv '+m.l),rank=node('div',m.r?ranks[m.r]:'—');
      rank.title='Rank '+ranks[m.r];rank.setAttribute('aria-label',rank.title);
      rank.className=m.r===5?'maxRank':'';
      row.append(left,lv,rank);main.append(row);continue;
    }
    const detail='Lv '+m.l+' · '+ranks[m.r];
    left.append(node('small',detail));
    const step=m.kind==='rare'?m.need+' Rare':'≤ '+m.need+' Big → Lv '+m.threshold;
    row.append(left,node('span',tab==='away'?m.at:step));main.append(row);
  }
  if(!rows.length)main.append(node('p','None listed'));
  if(tab==='candy')main.append(node('p','Team only. Big estimates exclude partial XP. Counts are per Pokémon.'));
}
async function check(){
  if(busy)return;busy=true;
  // A poll begun before Set was accepted cannot confirm or reject that move.
  const swap=trainingUI.posting?null:trainingUI.swap;
  try{
    const res=await fetch('/state',{signal:AbortSignal.timeout(8000)});
    if(!res.ok)throw Error();
    const next=await res.json();
    const id=next.last?.revision;
    const rev=next.age<=90000?next.last?.imageRevision:null;
    if(!rev||rev!==pictureRevision){
      pictures={};pictureRevision=null;
      if(rev)try{
        const response=await fetch('/portraits',{signal:AbortSignal.timeout(3500)});
        if(response.ok){
          const payload=await response.json();
          if(payload.imageRevision===rev){pictures=payload.images;pictureRevision=rev}
        }
      }catch{} // Text controls remain usable during an image fetch failure.
    }
    if(session!==next.last?.session){
      trainingUI.slot=null;trainingUI.swap=null;trainingUI.offer='';trainingUI.fail='';resetMining();drafts.battle.length=0;session=next.last?.session;
    }
    if(!id||next.age>90000){roster=null;revision=null}
    else if(revision!==id){
      const list=await fetch('/roster',{signal:AbortSignal.timeout(8000)});
      const payload=list.ok?await list.json():null;
      if(payload?.revision!==id){revision=null;roster=null}
      else{
        roster=payload.roster.map(m=>({...m,home:m.at==='Team'||m.at==='PC'}));
        revision=id;
      }
    }
    finishSwap(swap,next);
    current=next;offline=false;
  }catch{offline=true;current=null}
  busy=false;display();
}
function showWorkspace(value){
  if(workspace===value)return;
  workspace=value;
  el('#panel').classList.remove('expanded');
  document.body.classList.remove('focusBattle');
  scrollTo(0,0);
}
function selectTab(value){
  showWorkspace('mega');
  tab=megaTab=value;limit=30;search='';trainingUI.slot=null;
  scrollTo(0,0);
  display(true);
}
el('#showSim').onclick=()=>{showWorkspace('sim');display(true)};
el('#home').onclick=()=>selectTab(megaTab);
let priorWorkspace='mega';
el('#showTimers').onclick=()=>{
  if(workspace==='timers')showWorkspace(priorWorkspace);
  else{priorWorkspace=workspace;showWorkspace('timers')}
  display(true);
};
const sheet=el('#toolSheet');
el('#moreTools').onclick=()=>sheet.showModal();
el('#closeSheet').onclick=()=>sheet.close();
sheet.onclick=e=>{
  const tool=e.target.closest('button');
  if(tool||e.target===sheet)sheet.close();
  if(tool?.dataset.tab)selectTab(tool.dataset.tab);
};
el('nav').onclick=e=>{if(e.target.dataset.tab)selectTab(e.target.dataset.tab)};
document.addEventListener('click',async e=>{
  const target=e.target.closest('[data-view]');
  const view=target?.dataset.view;if(!view||posting)return;
  if(target.dataset.mining&&(!window.confirm(target.dataset.confirm)||!current||offline||current.result==='Waiting'))return;
  if(view==='reload-game'&&!window.confirm('Reload the Mac game'+(current?.bridge?.automatic?.enter===false?' and stay at the title screen':' and press Continue when available')+'? Unsaved progress may be lost. This does not force Tampermonkey to install updates.'))return;
  if((/^(apply|fight|hunt):/.test(view)||view.endsWith(':play'))&&(!target.dataset.confirm||!window.confirm(target.dataset.confirm)))return;
  if(['mine','battle','queue','dex'].includes(view)){
    showWorkspace(view);
    if(view==='mine'){tab='mine';limit=30;search=''}
  }
  if(view.startsWith('group:')||view.startsWith('region:'))scrollTo(0,0);
  posting=true;error='';display();
  try{
    const res=await fetch('/view',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({view}),signal:AbortSignal.timeout(8000)});
    if(!res.ok)throw Error();
  }catch{error='Request failed. Check the Mac.'}
  await check();posting=false;display();
});
el('#check').onclick=check;
document.addEventListener('visibilitychange',()=>{if(!document.hidden)check()});
setInterval(()=>{if(!document.hidden)check()},5000);
check();

// Keep the live view, scroll position and phone drafts mounted while checking
// versions. /updates still belongs to the separate launcher for recovery.
function showUpdates(){
  const open=location.hash==='#updates';
  if(sheet.open)sheet.close();
  if(open&&!el('#dashboard').hidden)returnScroll=scrollY;
  el('#dashboard').hidden=el('#bar').hidden=open;
  el('#bridgeInfo').hidden=!open;
  el('#updatesLink').setAttribute('aria-expanded',open);
  el('#updatesLink').textContent=open?'Back':'Updates';
  document.body.classList.toggle('updating',open);
  scrollTo(0,open?0:returnScroll);
  if(open)void updateBadge();
}
el('#updatesLink').onclick=e=>{
  e.preventDefault();
  if(location.hash==='#updates'){
    if(history.state?.fromDashboard){history.back();return}
    history.replaceState(null,'','/');
  }else history.pushState({fromDashboard:true},'','#updates');
  showUpdates();
};
window.addEventListener('popstate',showUpdates);
let badgeRead=0;
async function updateBadge(){
  if(document.hidden)return;
  const read=++badgeRead;
  try{
    const r=await fetch('/updates/status',{signal:AbortSignal.timeout(5000)});
    if(!r.ok)throw Error();
    const s=await r.json();
    if(read!==badgeRead)return;
    const a=el('#updatesLink');
    a.title=s.available?'Update to '+s.available:'Check Versions';
    a.classList.toggle('available',!!s.available);
    el('#availableRow').hidden=!s.available;
    el('#available').textContent=s.available||'';
    el('#lastCheck').textContent=s.checked?'Last Check · '+new Date(s.checked).toLocaleString():'Waiting for Check';
    const back=el('#rollback');
    back.hidden=!s.previous;
    back.textContent='Roll Back to '+s.previous;
    back.dataset.version=s.previous||'';
  }catch{
    el('#lastCheck').textContent='Update status unavailable';
    el('#rollback').hidden=true;
  }
}
el('#rollback').onclick=async()=>{
  const version=el('#rollback').dataset.version;
  if(!version||changing||!confirm('Roll back to '+version+'? The dashboard will reload and unsaved phone drafts will reset.'))return;
  changing=true;
  el('#notice').textContent='Rolling Back…';
  try{
    const status=await updateRequest('/updates/rollback/'+version);
    if(status.installed!==version)throw Error();
    location.replace('/');
  }catch{el('#notice').textContent='Rollback unconfirmed. Check Update History.'}
  finally{changing=false;void updateBadge();void check()}
};
if(location.hash==='#updates')showUpdates();
else updateBadge();
setInterval(updateBadge,300000);
document.addEventListener('visibilitychange',updateBadge);
