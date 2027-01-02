// Uses the same checked-in tier lists and recommendation functions as Dock.
const drafts={battle:[]};
let listIndex=0,search='',limit=30,filter='all';
const nameOf=m=>m.n+(m.s?' ✦':'');
const describe=m=>'Lv '+m.l+' · '+ranks[m.r]+' · '+m.at;
function button(title,action){
  const b=node('button',title);b.onclick=action;return b;
}
// Older bridge reports have names only. Never substitute a related form or
// guess among duplicate names. Explicit species IDs (e.g. eggs) take priority.
const spriteIds=new Map();
for(const [id,name] of NAMES)spriteIds.set(name,spriteIds.has(name)?null:id);
const missingSprites=new Map();
function attachSprite(element,mon){
  if(!mon)return element;
  const name=mon.n??mon.name;
  const id=String(mon.id??spriteIds.get(name));
  if(!NAMES.has(id)||(name&&NAMES.get(id)!==name))return element;
  const url='/sprite/'+id+'.png'+((mon.s??mon.shiny)===true?'?shiny=1':'');
  if(missingSprites.get(url)>Date.now())return element;
  const img=node('img','');
  img.alt='';img.className='sprite';img.loading='lazy';img.decoding='async';
  img.onerror=()=>{
    // Timers refresh often. Avoid retrying missing art on every report.
    missingSprites.set(url,Date.now()+60000);
    img.remove();element.classList.remove('hasSprite');
  };
  element.classList.add('hasSprite');element.prepend(img);img.src=url;
  return element;
}
function line(title,info,action,mon){
  const row=node('div','');row.className='row';
  const left=node('div',title);if(info)left.append(node('small',info));
  row.append(attachSprite(left,mon));
  if(action)row.append(action);
  return row;
}
function choice(labels,value,change){
  const s=node('select','');s.setAttribute('aria-label','List');
  labels.forEach((x,i)=>s.add(new Option(x,String(i))));
  s.value=String(value);s.onchange=()=>{limit=30;change(+s.value);display(true)};
  return s;
}
function timerDuration(ms){
  const minutes=Math.ceil(ms/60000);
  if(ms<60000)return '<1 min';
  if(minutes<60)return minutes+' min';
  const hours=Math.floor(minutes/60);
  if(hours>=24){
    const days=Math.floor(hours/24);
    return days+(days===1?' day':' days')+(hours%24?' '+hours%24+' h':'');
  }
  return hours+' h'+(minutes%60?' '+minutes%60+' min':'');
}
const timerClock=new Intl.DateTimeFormat([],{hour:'numeric',minute:'2-digit'});
const timerDay=new Intl.DateTimeFormat([],{month:'short',day:'numeric'});
let carePosting=false,careNotice='';
const careLabels={
  off:'Waiting for Mac',opening:'Opening Day Care',prompt:'Check Mac Screen',hidden:'Show Game Tab on Mac',
  away:'Return to Day Care',sync:'Waiting for Mac Save',setup:'Check Ditto and Parents',
  full:'Nests Full',empty:'Out of Oran and Pecha',checking:'Waiting for Game',hatch:'Hatching',
  belue:'Giving Belue',oran:'Feeding Oran',pecha:'Feeding Pecha',error:'Stopped · Check Mac'
};
async function setDayCare(enable,session){
  if(carePosting||!session||current?.last?.session!==session)return;
  if(enable&&!window.confirm('Start Auto Hatch on this Mac tab? It opens Day Care and keeps hatching and spending Belue, then Oran and Pecha, even with your phone closed. Feeding continues without Belue. SeaL previously warned of a possible save reset or permanent ban. Current enforcement is unverified.'))return;
  carePosting=true;careNotice='';display();
  try{
    const r=await fetch('/day-care',{method:'POST',signal:AbortSignal.timeout(8000),
      headers:{'Content-Type':'application/json','X-Mega-Care':'1'},
      body:JSON.stringify({action:enable?'start':'stop',session,confirm:enable})});
    if(!r.ok)throw Error();
    if(current?.last?.session===session)current.autoHatch=enable;
  }catch{careNotice='Check the Mac connection and refresh.'}
  finally{carePosting=false;display();void check()}
}
function drawDayCare(root,last){
  if(last.level<10){root.append(node('p','Auto Hatch needs Mac Bridge 0.7.1.'));return}
  const c=last.care;
  if(!c)return;
  const on=current.autoHatch===true;
  const box=node('div','');box.className='careBox';
  const action=button(carePosting?'Waiting':on?'Pause':'Auto Hatch',()=>setDayCare(!on,last.session));
  action.disabled=carePosting||!on&&(posting||current.result==='Waiting');
  action.id='careSwitch';action.setAttribute('aria-pressed',String(on));
  const status=on||c.phase==='error'?careLabels[c.phase]:'Off';
  box.append(line(status,'Belue '+c.belue+' · '+c.charges+' of 4 Charges',action));
  const berries=node('div','Oran '+c.oran+' → Pecha '+c.pecha);
  berries.append(node('small',c.hatched+' Hatched · '+c.fed+' Fed'));
  box.append(berries);
  if(on&&!c.belue&&!c.charges)box.append(node('p','Continuing Without Belue'));
  if(careNotice)box.append(node('p',careNotice));
  root.append(box);
}
function drawTimers(root,last,age){
  root.replaceChildren();
  if(!last){root.append(node('p','Waiting for a fresh Mac report.'));return}
  if(last.level<9){root.append(node('p','Timers need Mac Bridge 0.6.2. Check Updates.'));return}
  const t=last.timers;
  if(!t){root.append(node('p','Timer data unavailable. Check the game on your Mac.'));return}
  const now=new Date();
  const tomorrow=new Date(now);tomorrow.setDate(now.getDate()+1);
  function dayOf(end){
    return end.toDateString()===now.toDateString()?'':end.toDateString()===tomorrow.toDateString()?'Tomorrow':timerDay.format(end);
  }
  let group;
  function addSection(heading){
    group=node('article','');
    group.className='timeGroup';group.append(heading);root.append(group);
  }
  function row(label,ms,detail='',state='',estimate=false){
    const entry=node('div','');entry.className='timer';
    const title=node('div',label),time=node('b',''),duration=node('div','');
    if(detail)title.append(node('small',detail));
    if(!state&&typeof ms==='number'){
      const left=ms-age;
      if(left<=0)state=estimate?'Measuring':'Ready';
      else{
        const end=new Date(now.getTime()+left);
        const day=dayOf(end);
        time.textContent=timerClock.format(end);
        if(day)time.prepend(node('small',day));
        duration.textContent=(estimate?'≈ ':'')+timerDuration(left);
      }
    }
    if(state||ms==null){
      time.textContent=state||'Unavailable';
      time.className=state==='Ready'?'ready':'status';
    }
    entry.append(title,duration,time);
    group.append(entry);
    return entry;
  }
  const heading=node('h2','Underground');
  if(t.bays?.length&&t.bays.every(b=>b.free||b.left!==null)){
    const latest=Math.max(...t.bays.map(b=>b.left||0))-age;
    if(latest>0){
      const end=new Date(now.getTime()+latest);
      heading.append(node('small',['All Back',dayOf(end),timerClock.format(end)].filter(Boolean).join(' ')));
    }
  }
  addSection(heading);
  if(!t.bays?.length)group.append(node('p','Bay times unavailable'));
  t.bays?.forEach((b,i)=>row('Bay '+(i+1)+(b.name?' · '+b.name:''),b.left,'',b.free?'Free':''));
  const care=node('h2','Day Care'),nests=t.incubator;
  if(nests?.length&&nests.every(Boolean)){
    const total=nests.reduce((n,e)=>n+e.shiny.length,0);
    care.append(node('small',nests.length+(nests.length===1?' Egg':' Eggs')+' · '+total+' Pokémon'));
  }
  addSection(care);
  drawDayCare(group,last);
  if(!t.eggs?.length)group.append(node('p',t.eggs?'No Eggs Incubating':'Hatch times unavailable'));
  t.eggs?.forEach((left,i)=>{
    const egg=nests?.[i],name=egg&&NAMES.get(String(egg.id));
    const label='Egg '+(i+1);
    if(!name){row(label,left);return}
    const twins=egg.shiny.length===2;
    const entry=row(label+(twins?' · Twins':''),left);
    entry.classList.add('nest');
    const names=node('small','');
    const same=twins&&Boolean(egg.shiny[0])===Boolean(egg.shiny[1]);
    for(const s of same?egg.shiny.slice(0,1):egg.shiny){
      const mon=node('span',name);
      if(s===true)mon.append(node('span',' ✦'));
      if(same)mon.append(' ×2');
      // A matching pair shares one portrait. Show each variant for mixed twins.
      attachSprite(twins&&!same?mon:entry.firstChild,{id:egg.id,s});
      names.append(mon);
    }
    entry.firstChild.append(names);
  });
  addSection(node('h2','Training · Rare Candy'));
  const team=last.report.team;
  if(!team.some(m=>m.l<100))group.append(node('p','No Team Pokémon Below Lv 100'));
  team.forEach((m,i)=>{
    if(m.l>=100)return;
    const eta=t.training[i],ready=m.l>=CANDY_AT[m.r];
    const detail=(m.r?'Rank '+ranks[m.r]+' · ':'')+'Lv '+m.l+(ready?' · '+rareFor(m)+' Rare':' → '+CANDY_AT[m.r]);
    const state=ready?'Ready':eta==='paused'?'Paused':eta==='measuring'?'Measuring':'';
    attachSprite(row(nameOf(m),eta,detail,state,true).firstChild,m);
  });
}
const trainingUI={slot:null,search:'',posting:false,swap:null,fail:'',offer:'',split:[]};
function finishSwap(swap,next){
  if(!swap||trainingUI.swap!==swap||next.result==='Waiting')return;
  trainingUI.swap=null;
  if(trainingUI.slot!==swap.slot)return;
  const actual=next.last?.training?.slots[swap.slot];
  if(next.result==='Confirmed'&&actual?.key===swap.key&&actual.lock===swap.key){
    trainingUI.slot=null;trainingUI.search='';
  }else{
    trainingUI.fail=next.result&&next.result!=='Confirmed'?next.result:'Move not confirmed · Check Team on Mac';
  }
}
function drawTraining(main,roster){
  const t=current?.last?.training,ui=trainingUI;
  const head=node('div','');head.className='trainTop';
  head.append(node('h2','Training'),button('Team',()=>selectTab('team')));main.append(head);
  if(!t||!roster){main.append(node('p',current?.last?.level<12?'Training needs Mac Bridge 0.8.0.':'Check the Team on Mac.'));return}
  const byKey=new Map(roster.map(m=>[m.key,m])),mon=k=>byKey.get(k);
  const stale=current.age>15000||current.last.revision!==revision;
  const busy=posting||ui.posting||!!ui.swap||current.result==='Waiting'||stale||current.autoHatch;
  const farm=t.farm==='Ready';
  const blocked=m=>!!t.farm&&(!t.spend||t.spend.fighters.includes(m.key));
  const oldBridge=current.last.level<13&&['good','warn'].includes(current.last.state);
  const labels=['S','M','XL','Big','Rare'];
  const cost=use=>use.map((n,i)=>n?n+' '+labels[i]:'').filter(Boolean).join(' · ');
  const send=async(op,args={},question)=>{
    if(busy||ui.posting||question&&!window.confirm(question))return;
    const payload={op,session,revision,token:t.token,confirm:true,...args};
    ui.posting=true;ui.fail='';
    if(op==='choose'){
      ui.swap={slot:args.slot,key:args.key,name:nameOf(mon(args.key))};
      scrollTo(0,0);
    }
    display(true);
    try{
      const res=await fetch('/training',{method:'POST',headers:{'Content-Type':'application/json','X-Mega-Training':'1'},
        body:JSON.stringify(payload),signal:AbortSignal.timeout(8000)});
      if(!res.ok){
        ui.swap=null;
        ui.fail=op==='backup'?'Backup Changed · Choose Again':op==='choose'?'Refresh and check the team before trying again':'Review Team and Inventory · Refresh';
      }else{
        if(op!=='choose'){ui.slot=null;ui.search=''}
        if(current)current.result='Waiting';
      }
    }catch{ui.swap=null;ui.fail=op==='choose'?'Connection interrupted · Check Team before retrying':'Review Team and Inventory · Refresh'}
    finally{ui.posting=false;display(true);void check()}
  };
  const action=(text,fn,primary=false)=>{
    const b=button(text,fn);b.disabled=!!busy;
    if(primary)b.className='trainPrimary';return b;
  };
  const status=ui.swap?'Setting '+ui.swap.name+' in Slot '+(ui.swap.slot+1)+'…':
    ui.fail||(stale?'Waiting for Mac':current.autoHatch?'Pause Auto Hatch to Train':busy?'Waiting':t.notice);
  if(status){
    const message=node('p',status);message.setAttribute('role','status');main.append(message);
  }
  if(!stale&&!current.autoHatch&&!t.offer){
    const hint=node('div','');hint.className='trainFarm';
    if(oldBridge)hint.append(node('strong','Giant Chasm rotation with SeaL needs Mac Bridge 0.8.2.'));
    else if(t.spendWait){
      const why={'Adventure':'Open Adventure, Map or Team on Mac','Team Selection':'Check the selected team on Mac',
        'SeaL Rules':'Review the rules in SeaL','SeaL Notice':'SeaL has an active notice','SeaL Mode':'Unsupported SeaL mode',
        'SeaL':'Check SeaL status on Mac','Mac Game Tab':'Bring the game tab to the front on Mac',
        'Open Prompt':'Close the open prompt on Mac','Chapter Battle':'Waiting for a regular chapter battle'};
      hint.append(node('strong','Training Waiting · '+(why[t.spendWait]||t.spendWait)));
    }
    else if(farm)hint.append(node('strong','Team 1 · Giant Chasm · '+(t.backup?.away?'Waiting':t.auto?'Running':'Ready')));
    else if(t.spend&&t.farm!=='Trainee in Battle')hint.append(node('strong',t.spend.zone?'Zone Hunt · Training Ready':'Chapter Farming · Training Ready'));
    else if(t.farm)hint.append(node('strong','Waiting · '+t.farm));
    if(t.farm&&current.last.level<14)hint.append(node('small','Training while farming needs Mac Bridge 0.8.3.'));
    else if(t.farm&&!farm&&t.auto)hint.append(node('small','Rotation Waiting · '+t.farm));
    if(hint.childElementCount)main.append(hint);
  }
  if(t.offer){
    const {gems,key,need,warning}=t.offer,m=mon(key);if(!m)return;
    if(ui.offer!==t.token){
      ui.offer=t.token;
      ui.split=gems.map(g=>gems.length===1?need:0);
    }
    const total=ui.split.reduce((a,b)=>a+b,0);
    main.append(line(nameOf(m),(m.r?'Rank '+ranks[m.r]:'Unranked')+' → Rank '+ranks[need]+' · Lv 100 → 5',null,m));
    const controls=node('div','');controls.className='trainGems';
    gems.forEach((g,i)=>{
      const row=line(g.name,g.have+' in Bag');
      if(gems.length>1){
        const change=d=>{ui.split[i]+=d;display(true)};
        const minus=action('−',()=>change(-1)),plus=action('+',()=>change(1));
        minus.disabled||=!ui.split[i];plus.disabled||=total>=need||ui.split[i]>=g.have;
        minus.setAttribute('aria-label','Remove '+g.name);plus.setAttribute('aria-label','Add '+g.name);
        row.append(minus,node('strong',ui.split[i]),plus);
      }else row.append(node('strong','×'+need));
      controls.append(row);
    });
    main.append(controls,node('p',total+' of '+need+(need===1?' Gem':' Gems')+' Selected'));
    if(warning)main.append(node('p','This Pokémon can no longer evolve after Rank Up.'));
    const mix=ui.split.map((n,i)=>n?n+' '+gems[i].name:'').filter(Boolean).join(' + ');
    const rank=action('Rank Up',()=>send('rank',{key,split:ui.split},
      'Spend '+mix+' on '+nameOf(m)+' for Rank '+ranks[need]+'? Returns to Lv 5.'+(warning?' It will no longer evolve.':'')),true);
    rank.disabled||=total!==need||blocked(m)||t.offer.blocked;
    if(blocked(m)||t.offer.blocked)main.append(node('small','Battle or Gems Changed · Cancel and Review'));
    const buttons=node('div','');buttons.className='trainTop';
    buttons.append(action('Cancel',()=>send('cancel',{key})),rank);main.append(buttons);return;
  }
  const backup=t.backup;
  if(backup?.away)ui.slot=null;
  if(ui.slot!=null){
    const slot=ui.slot,s=t.slots[slot],prev=mon(s.lock);
    const field=node('input','');field.type='search';field.placeholder='Search PC';field.value=ui.search;
    const options=node('div','');
    const render=()=>{
      options.replaceChildren();
      const choices=roster.filter(m=>m.at==='PC'&&m.l<100&&m.key!==backup?.key&&!t.slots.some((r,i)=>r.lock===m.key||i!==slot&&mon(r.key)?.n===m.n)&&
        m.n.toLowerCase().includes(ui.search.trim().toLowerCase())).sort((a,b)=>(b.key===s.next)-(a.key===s.next)||tierCopyOrder(a,b)||a.n.localeCompare(b.n));
      if(!choices.length)options.append(node('p','No Available Pokémon'));
      const seen=new Map();
      for(const m of choices.slice(0,limit)){
        const label=nameOf(m)+' '+describe(m),copy=(seen.get(label)||0)+1;seen.set(label,copy);
        options.append(line(nameOf(m)+(copy>1?' · Copy '+copy:''),describe(m)+(s.next===m.key&&s.listed?' · Tier Pick':''),
          action('Set',()=>send('choose',{slot,key:m.key},'Set '+nameOf(m)+' at Lv '+m.l+' in Slot '+(slot+1)+' and lock it?'+
            (prev?' This replaces the lock on '+nameOf(prev)+'.':'')+' The current trainee goes to the PC.')),m));
      }
      if(choices.length>limit)options.append(button('Show More',()=>{limit+=30;render()}));
    };
    field.oninput=()=>{ui.search=field.value;limit=30;render()};
    const cancel=button('Cancel',()=>{ui.slot=null;ui.fail='';display(true)});
    cancel.disabled=field.disabled=!!ui.swap;
    main.append(line('Slot '+(slot+1),'Set and Lock',cancel),field,options);render();return;
  }
  const lead=mon(t.slots[0].key),chosen=mon(backup?.key),away=mon(backup?.away);
  const rule=backup?.mode==='any'?'use any free shiny Rank V Legendary or Mega.':
    chosen?'use only '+nameOf(chosen)+' if available.':'wait for a backup.';
  head.insertBefore(action(t.auto?'Pause Rotation':'Auto Rotate',()=>send(t.auto?'pause':'start',{},t.auto?null:
    'Replace Lv 100 trainees with tier picks and return locked Pokémon after Rank Up? '+
    (backup?'If your carrier leaves for Underground or a raid, '+rule+' ':'')+
    (farm?'SeaL keeps farming Giant Chasm on Team 1. ':'')+'No candy or gems are spent. Runs on this Mac tab even when the phone is closed.'),!t.auto),head.lastChild);
  if(lead)main.append(line(nameOf(lead),'Slot 1 · Carrier · Lv '+lead.l,null,lead));
  if(backup){
    if(away)main.append(line(nameOf(away),'Previous Carrier · '+away.at,null,away));
    const box=node('div','');box.className='trainBackup';
    const select=node('select','');select.id='trainBackup';select.disabled=!!busy;
    const label=node('label','Backup Carrier');label.htmlFor=select.id;
    select.add(new Option('Wait for Me','wait'));
    select.add(new Option('Any Eligible','any'));
    const seen=new Map();
    for(const key of backup.choices){
      const m=mon(key),title=nameOf(m)+' · Lv '+m.l+' · V';
      const n=(seen.get(title)||0)+1;seen.set(title,n);
      select.add(new Option(title+(n>1?' · Copy '+n:''),String(key)));
    }
    if(backup.mode==='pick'&&!backup.next){
      const saved=new Option(chosen?nameOf(chosen):'Unavailable','saved');
      saved.disabled=true;select.add(saved);
    }
    select.value=backup.mode==='pick'?String(backup.next??'saved'):backup.mode;
    select.onchange=()=>send('backup',/^[0-9]+$/.test(select.value)?{mode:'pick',key:+select.value}:{mode:select.value});
    const next=mon(backup.next);
    let note='Free Shiny Rank V Legendary or Mega';
    if(chosen&&chosen===lead)note='In Slot 1 · Choose Your Next Backup';
    else if(backup.mode==='pick'&&!next)note='Waiting · '+(chosen?.at==='PC'?'Team Conflict':chosen?.at||'Unavailable');
    else if(next)note=(t.auto?'Next':'Enable Auto Rotate')+' · '+nameOf(next)+' · Lv '+next.l;
    else if(!backup.choices.length)note='No Eligible Backup in the PC';
    else if(away)note='Waiting · Choose a Backup';
    box.append(label,select,node('small',note));main.append(box);
    if(away){
      main.append(node('p','Trainees Waiting · Slots 2–6'));
      t.slots.slice(1).forEach((s,i)=>{
        const m=mon(s.key);
        if(m)main.append(line(nameOf(m),'Slot '+(i+2)+' · Lv '+m.l+(s.lock===m.key?' · Locked':''),null,m));
      });
      return;
    }
  }
  const review=(m,slot)=>{
    const b=action('Rank Up',()=>send('review',{slot,key:m.key}),true);
    b.disabled||=blocked(m);return b;
  };
  t.slots.slice(1).forEach((s,index)=>{
    const slot=index+1,m=mon(s.key),p=mon(s.lock),next=mon(s.next);
    const box=node('article','');box.className='trainSlot';
    const choose=action(m?'Change':'Choose',()=>{ui.search='';ui.fail='';ui.slot=slot;limit=30;display(true);scrollTo(0,0)});
    if(slot>1&&!t.slots[slot-1].key)choose.disabled=true;
    const manage=node('div','');manage.className='trainManage';
    manage.append(node('small','Slot '+(slot+1)+(p&&p!==m?' · Cover':'')+(p===m&&m?' · Locked':'')));
    if(p||m&&!(m.r===5&&m.l===100))manage.append(action(p?'Unlock':'Lock',()=>send(p?'unlock':'lock',{slot,key:m?.key},
      p?'Release '+nameOf(p)+' from Slot '+(slot+1)+'?':null)));
    manage.append(choose);box.append(manage);
    if(m){
      const {plan}=s,prices=plan&&cost(plan.use);
      const use=action('Level Up',()=>send('level',{slot,key:m.key},
        'Use '+prices+' on '+nameOf(m)+'? Lv '+m.l+' → about Lv '+plan?.to+'. Stops if the inventory changes.'),true);
      use.disabled||=!prices||blocked(m);
      const detail=tierProgress(m,ranks)+(m.l<100?' · Rare at '+CANDY_AT[m.r]:'');
      box.append(line(nameOf(m),detail,m.l<100?use:m.r===5?node('small','Done'):review(m,slot),m));
      if(m.l<100)box.append(node('small',prices?prices+' → '+(plan.to===m.l?'Partial XP':'≈ Lv '+plan.to):plan?'No Candy Available':'XP or Bag Unavailable'));
    }
    if(m&&t.spend?.fighters.includes(m.key))box.append(node('small','Waiting · In Battle'));
    if(p&&p!==m)box.append(line(nameOf(p),'Locked · '+tierProgress(p,ranks)+' · '+p.at,
      p.home&&p.l===100&&p.r<5?review(p,slot):null,p));
    if(next)box.append(node('small',(p===next?'Returning':s.listed?'Next Tier Pick':'Next')+' · '+nameOf(next)));
    main.append(box);
  });
  const help=node('details','');
  help.append(node('summary','How It Works'),node('p','Choose a PC Pokémon to lock it to a slot. At Lv 100 it waits in the PC for Rank Up. With rotation on, a temporary Pokémon trains until your pick returns. The lock ends at Rank V, Lv 100.'),
    node('p','Team 1 can use a backup when the carrier leaves for Underground or a Shiny Raid. Pick one shiny Rank V Legendary or Mega from the PC. Mega waits if that copy is busy. Any Eligible prefers the highest Lv. A raid that keeps the party intact needs no swap. The original carrier stays free when it returns.'),
    node('p','Rotation checks destryyy’s lists, then other eligible PC Pokémon. On Team 1, SeaL can keep farming Giant Chasm with Replay Chapter or a Hunt Queue looping the chapter. Keep Adventure, Map or Team visible on Mac. Active fighters wait for a break.'),
    node('p','Level Up and Rank Up work during regular Chapter farming and eligible Legend or Elite zone hunts on any team. Wait for the selected Pokémon to leave the field. For automatic swaps outside Team 1 at Giant Chasm, pause SeaL and open Map or Team. Changing the team elsewhere or reloading stops rotation.'),
    node('p','Level Up uses Exp. Candies from S to Big until the Rare Candy level, then Rare Candies toward Lv 100. Counts are per Pokémon. Rank Up opens the game’s gem choices before you spend.'));main.append(help);
}

function drawPhone(main,tab,r,roster){
  if(tab==='train')return drawTraining(main,roster);
  if(!roster){main.append(node('p','Install Mac Bridge 0.2.1 and reload the game to load your list.'));return}
  const snap={...r,mons:roster};
  if(tab==='level'){
    main.append(node('h2','Rare Candy '+(r.rare??'?')+' · Exp. Candy Big '+(r.big??'?')));
    const keys=['all','team','rare','big'];
    const controls=node('div','');controls.className='levelControls';
    const view=choice(['All Pokémon','Team Only','Rare Candy','Exp. Candy Big'],keys.indexOf(filter),i=>filter=keys[i]);
    const slots=button('Trainee Slots 2–6',()=>selectTab('train'));slots.className='trainPrimary';
    controls.append(view,slots);
    main.append(controls,node('p','Team first, then PC. Big estimates exclude partial XP.'));
    // Allocate once across the collection so a filter never reallocates the same candy.
    const plan=candyPlan(snap,new Set()).filter(x=>filter==='all'||(filter==='team'?x.m.at==='Team':x.kind===filter));
    for(const {m,kind,threshold,need,ready} of plan.slice(0,limit)){
      const step=kind==='big'?'≤ '+need+' Big → Lv '+threshold:need+' Rare → Lv 100';
      const status=node('span',ready==null?'Check Bag':ready?'Ready':'Short');
      main.append(line(nameOf(m),describe(m)+' · '+step,status,m));
    }
    more(main,plan);return;
  }
  if(tab==='mine')return drawMining(main,roster,current.last);
  if(tab==='battle'){
    const draft=drafts[tab],max=6;
    main.append(node('h2','Battle Draft · '+draft.length+' of '+max),
      node('p','Phone plan only. Check daily use and activity rules in game. Apply manually.'));
    for(const key of draft){
      const m=roster.find(x=>x.key===key);
      main.append(line(m?nameOf(m):'Unavailable',m?describe(m)+(m.home?'':' · Unavailable'):'',button('Remove',()=>{draft.splice(draft.indexOf(key),1);display(true)}),m));
    }
    const input=node('input','');input.type='search';input.placeholder='Search Your Pokémon';input.value=search;
    const matches=node('div','');
    function options(){
      matches.replaceChildren();
      const others=draft.map(k=>roster.find(x=>x.key===k)).filter(Boolean);
      const available=roster.filter(m=>m.home&&!others.some(o=>o.n===m.n)&&
        m.n.toLowerCase().includes(search.trim().toLowerCase())).sort((a,b)=>b.r-a.r||b.l-a.l);
      for(const m of available.slice(0,limit)){
        const add=button('Add',()=>{draft.push(m.key);display(true)});
        const mega=x=>/^(Mega|Primal) /.test(x.n);
        const conflicts=[['White Kyurem','Reshiram'],['Black Kyurem','Zekrom'],['White Kyurem','Black Kyurem']];
        add.disabled=draft.length>=max||others.some(o=>mega(o)&&mega(m)||conflicts.some(pair=>pair.includes(o.n)&&pair.includes(m.n)));
        matches.append(line(nameOf(m),describe(m),add,m));
      }
      if(available.length>limit)matches.append(button('Show More',()=>{limit+=30;options()}));
    }
    input.oninput=()=>{search=input.value;limit=30;options()};main.append(input,matches);options();return;
  }
  const group=lists[listIndex],t=group.t;
  main.append(choice(lists.map(x=>x.title),listIndex,i=>listIndex=i));
  const source=node(t.link?'a':'small',guideCredit(t));
  if(t.link){source.href=t.link;source.target='_blank';source.rel='noreferrer'}
  main.append(source);
  const rows=recommendations(compareList(group,roster),tab);
  if(tab==='tiers')main.append(line('Tier · Pokémon','',node('span','Owned   Shiny')));
  for(const x of rows.slice(0,limit)){
    const m=tab==='rank'?x.ready:x.best;
    const detail=m?'':x.alternate?'Other Form · '+nameOf(x.alternate):'Missing';
    const mark=has=>has?'✓':r.skipped?'?':'–';
    const end=node('span',tab==='rank'?'Next Rank '+ranks[m.r+1]:tab==='shiny'?'Target':'');
    if(tab==='tiers'){
      end.className='checks';
      for(const [key,yes] of [['Owned',x.owned],['Shiny',x.shiny]]){
        const b=node('b',mark(yes));b.setAttribute('aria-label',key+' '+mark(yes));end.append(b);
      }
    }
    const names=qualifies(x.n);
    const subject=m||(names.length===1?{n:names[0]}:null);
    const row=line(x.tier+' · '+(m?m.n:names.join(' / ')),detail,end,subject);
    const details=row.firstChild;
    if(tab==='tiers'&&x.done){
      row.classList.add('tierDone');
      const badge=node('div','');
      badge.className='completion';
      badge.append(node('strong','COMPLETE'));
      row.append(badge);
    }
    if(m){
      if(m.s){
        const star=node('b',' ✦');
        star.className='copyStar';star.setAttribute('role','img');star.setAttribute('aria-label','Shiny');
        details.append(star);
      }
      const stats=node('strong',tierProgress(m,ranks)),info=node('small','');
      stats.className='copyStats';
      info.append(stats,' · '+m.at);
      details.append(info);
    }
    if(x.gem){
      const other=node('small',gemDetail(x.gem));
      if(x.gem.both)other.className='bothRanks';
      details.append(other);
    }
    main.append(row);
  }
  more(main,rows);
  const help=node('details','');
  help.append(node('summary','How It Works'),node('p',tab==='tiers'?tierDoneNote+' '+tierCopyNote:tierCopyNote));
  if(group.pool)help.append(node('p',gemNotes(group)));
  main.append(help);
}
function more(main,rows){
  if(rows.length>limit)main.append(button('Show More · '+limit+' of '+rows.length,()=>{limit+=30;display(true)}));
  if(!rows.length)main.append(node('p','No matches'));
}
function drawQueue(area,q){
  if(!q){area.append(node('p','Hunt Queue needs Mac Bridge 0.5.2.'));return}
  const command=(op,title)=>{
    const b=node('button',title);
    b.dataset.view='queue:'+q.token+':'+op;
    return b;
  };
  const bar=node('div','');bar.className='queueBar';
  bar.append(node('h2','Hunt Queue · '+q.status));
  if(q.action==='pause')bar.append(command('pause','Pause Hunt Queue'));
  if(q.action==='play'){
    const play=command('play','Play Hunt Queue');
    play.dataset.confirm=(q.status==='Paused'?'Resume Hunt Queue and other paused SeaL tasks':'Start automated Hunt Queue')+
      ' on Mac? SeaL previously warned of a possible save reset or permanent ban. Current enforcement is unverified.';
    bar.append(play);
  }
  area.append(bar);
  if(q.warning)area.append(node('p','SeaL’s rules notice is open. Play is unavailable.'));
  if(q.status==='Running'||q.status==='Paused')area.append(node('p','Pause and resume affect all active SeaL tasks.'));
  if(q.limited)area.append(node('p','Showing the first 200 targets. Edit on Mac.'));
  else if(!q.entries.length)area.append(node('p','No targets visible.'));
  if(q.status==='Running'&&q.entries.length>1)area.append(node('p','Pause to change priority.'));
  for(const [i,e] of q.entries.entries()){
    const moves=node('div','');moves.className='queueMoves';
    if(q.sortable&&q.entries.length>1){
      for(const op of ['up','down']){
        const b=command(op+':'+i,op==='up'?'↑':'↓');
        b.setAttribute('aria-label','Move '+e.name+(op==='up'?' Up':' Down'));
        b.dataset.lock=String(op==='up'?i===0:i===q.entries.length-1);
        moves.append(b);
      }
    }
    const row=line((i+1)+'. '+e.name,e.detail,moves,{n:e.name.replace(/^shiny /i,''),s:/^shiny /i.test(e.name)});
    row.classList.add('queueRow');
    if(e.active)row.classList.add('running');
    if(e.count)row.firstChild.append(node('small',e.count+' '+e.unit));
    area.append(row);
  }
}
const eventTitles={raid:'Shiny Raid',mraid:'Mega Raid',bloc:'Pokéblock Boss',candy:'Candy Factory',
  tower:'Battle Tower',wb:'World Boss',wbz:'World Boss · Capture'};
function teamSummary(item,score){
  return score.team.map((raw,i)=>{
    const m=member(raw,score.icons?.[i]);
    const role=item.event==='raid'?(i===score.own?'Allies\n':i===0?'Yours\n':''):'';
    return role+m.name+(m.shiny?' ✦':'')+' · '+m.detail;
  }).join('\n');
}
function eventHeading(card,head,item,menu,control){
  const caption=eventTitles[item.event];
  const preview=item.preview?' · Preview':'';
  if(item.title!==caption)card.append(node('h2',caption+preview));
  card.append(head);
  if(item.note&&!item.scores.length)head.firstChild.append(node('small',item.note));
  if(item.event==='mraid'){
    const bar=node('div','');bar.className='options megaSteps';
    for(const step of menu.filter(m=>m.parent===item.action&&m.action.startsWith('step:'))){
      const b=control(step,step.title+(step.done?' ✓':''));
      b.setAttribute('aria-label',item.title+' · '+(step.title==='✦'?'Shiny':step.title)+(step.done?' · Done':''));
      bar.append(b);
    }
    if(bar.childElementCount)card.append(bar);
  }
}
function renderPanel(last){
  const area=el('#panel');
  const group=last?.menu?.find(m=>m.action.startsWith('group:')&&m.selected)?.action||'';
  const scroll=area.dataset.group===group?area.scrollTop:0;
  area.dataset.group=group;
  area.replaceChildren();
  area.classList.toggle('battles',last?.view==='battle');
  if(!last)return;
  if(last.version===1){area.append(node('p','Update Mac Bridge to 0.2.1.'));return}
  const control=(item,title)=>{
    const b=node('button',title);b.dataset.view=item.action;b.dataset.lock=String(item.disabled);
    b.setAttribute('aria-pressed',item.selected);return b;
  };
  if(last.view==='queue')drawQueue(area,last.queue);
  if(last.view==='dex')area.append(node('h2','SeaL Dex'),node('p','Pokédex open on Mac.'),button('View My Tiers',()=>selectTab('tiers')));
  if(last.view==='battle'){
    const actions=node('div','');actions.className='battle-actions';
    const zoom=button(area.classList.contains('expanded')?'Compact':'Expand',()=>{
      const expanded=area.classList.toggle('expanded');
      zoom.textContent=expanded?'Compact':'Expand';
      document.body.classList.toggle('focusBattle',expanded);
      scrollTo(0,0);
    });
    actions.append(button('Plan Battle Team',()=>selectTab('battle')),zoom);area.append(actions);
    for(const type of ['group:','region:']){
      const bar=node('div','');bar.className='options '+(type==='group:'?'groups':'regions');
      for(const item of last.menu.filter(i=>i.action.startsWith(type)))bar.append(control(item,item.title));
      if(bar.childElementCount)area.append(bar);
    }
    const fights=last.menu.filter(i=>i.action.startsWith('calc:')||i.kind==='eventStatus');
    const nav=last.menu.find(i=>i.action.startsWith('event:'));
    if(nav&&!last.menu.some(i=>/^(map|fight):/.test(i.action))){
      const bar=node('div','');bar.className='options';bar.append(control(nav,nav.title));area.append(bar);
    }
    for(const item of fights){
      const card=node('article','');card.className='fight';
      if(item.kind==='eventStatus'){
        card.append(line(item.title,item.subtitle));area.append(card);continue;
      }
      const scores=item.scores;
      const calc=control(item,scores.length?'Recalc':'Calc');
      const hunt=last.menu.find(m=>m.parent===item.action&&m.action.startsWith('hunt:'));
      const title=item.title+(item.event==='raid'?' ✦':'');
      const subtitle=item.event==='bloc'?item.subtitle.replace(/^Pokéblock boss · /i,''):item.subtitle;
      const head=line(title,subtitle,calc,{n:item.title,s:item.event==='raid'});
      if(item.event){
        card.classList.add('event');
        eventHeading(card,head,item,last.menu,control);
      }else card.append(head);
      if(hunt){
        const actions=node('div','');actions.className='huntActions';
        const add=control(hunt,hunt.selected?'In Hunt':'+ Hunt');
        add.setAttribute('aria-label',(hunt.selected?'In Hunt · ':'Add to Hunt · ')+item.title);
        add.dataset.confirm='Add '+item.title+' ✦ to the Hunt queue on Mac? This leaves Auto off.';
        actions.append(add,calc);head.append(actions);
        if(hunt.disabled&&!hunt.selected&&last.state!=='off')head.firstChild.append(node('small','Turn Auto Off to Add'));
      }
      area.append(card);
      if(scores.length){
        if(['tower','candy'].includes(item.event))card.append(node('small','Average Floor'));
        const pair=node('div','');pair.className='comparison';
        if(item.event)pair.classList.add('eventScores');
        if(item.event==='wb')pair.classList.add('attacks');
        for(const [index,s] of scores.entries()){
          const group=node('div','');group.className='lineup';
          const odds=node('strong',s.score.replace(/^Lv\.\s*/,'Lv '));
          const pct=parseFloat(s.score);
          odds.className=!s.score.endsWith('%')?'metric':pct>=90?'high':pct>=60?'mid':'low';
          const heading=node('div','');heading.className='chance';heading.append(node('b',s.title),odds);
          group.append(heading);
          const facts=[s.wins.replace(/^(\d+)\/(\d+)$/,'$1 of $2'),s.time].filter(Boolean);
          if(facts.length)group.append(node('small',facts.join(' · ')));
          const team=node('div','');team.className='members';
          for(const [i,raw] of s.team.entries()){
            if(item.event==='raid'&&(i===0||i===s.own)){
              const role=node('small',s.own==null?'Raid Team':i===s.own?'Allies':'Yours');role.className='role';team.append(role);
            }
            const m=member(raw,s.icons?.[i]);
            const cell=node('div','');cell.className='member';
            if(m.image)cell.append(m.image);
            const who=node('div',m.name);
            if(m.shiny)who.append(node('em',' ✦'));
            who.append(node('small',m.detail));cell.append(who);team.append(cell);
          }
          if(s.team.length)group.append(team);
          const offer=last.menu.find(m=>m.parent===item.action&&m.row===index&&m.action.startsWith('apply:'));
          if(offer){
            const apply=control(offer,'Apply');
            if(offer.borrowed){
              const tag=node('small','Borrowed');tag.className='borrowed';group.append(tag);
            }
            apply.dataset.confirm=(offer.borrowed?'Includes a borrowed Pokémon.\n':'')+'Replace the live team for '+title+' '+item.subtitle+' and save?\n\n'+teamSummary(item,s);
            group.append(apply);
          }
          const step=last.menu.find(m=>m.parent===item.action&&m.row===index&&/^(map|fight):/.test(m.action));
          if(!step&&!offer&&item.event){
            const current=last.menu.find(m=>m.parent===item.action&&m.row===index&&m.action.startsWith('current:'));
            if(current)group.append(control(current,'Use Current Team'));
          }
          if(step){
            const start=step.action.startsWith('fight:');
            const b=control(step,start?'Start Fight':step.title);
            if(start){
              const event=eventTitles[item.event];
              const target=event&&event!==title?event+' · '+title:title;
              const cost=event?'\nThis may use an event attempt.':'';
              b.dataset.confirm='Start '+target+' on Mac now?\n'+item.subtitle+cost+'\n\n'+teamSummary(item,s);
            }
            group.append(b);
          }
          pair.append(group);
        }
        card.append(pair);
        if(item.event&&item.note)card.append(node('small',item.note));
      }
      drawSim(card,last.menu,item.action,control);
    }
    for(const entry of last.menu.filter(i=>i.kind==='open'&&!last.menu.some(m=>m.action===i.parent))){
      area.append(node('h2',entry.subtitle));
      drawSim(area,last.menu,entry.parent,control);
    }
    if(!fights.length)area.append(node('p',group==='group:raid'?'No event fights shown yet.':
      last.level<4?'Events Requires Mac Bridge 0.5.3':'Select a supported battle category or check the Mac panel.'));
  }
  area.scrollTop=scroll;
}
function member(raw,id){
  const parts=raw.split(' · ');
  const name=parts[0].replace(/\s+Lv\.?\s*\d+.*$/i,'');
  const level=raw.match(/\bLv\.?\s*(\d+)/i)?.[1];
  const rank=raw.match(/\bRank\s+([IV]+)\b/i)?.[1];
  const shiny=id?.startsWith('s')||parts.includes('Shiny');
  let image=null;
  if(id&&pictures[id]){
    image=node('img','');image.alt='';image.src=pictures[id];
  }
  const detail=[level&&'Lv '+level,rank].filter(Boolean).join(' · ');
  return {name,detail,shiny,image};
}
function drawSim(area,menu,parent,control){
  const items=menu.filter(i=>i.parent===parent&&i.action.startsWith('sim:'));
  const open=items.find(i=>i.kind==='open');
  if(!open)return;
  const box=node('div','');box.className='sim';area.append(box);
  box.append(control(open,open.title));
  if(!open.selected)return;
  box.append(node('small',open.running?'Running · Simulation Only':'Simulation Only'));
  const stats=node('div','');stats.className='trial-stats';box.append(stats);
  for(const stat of open.stats)stats.append(node('div',stat));
  const headings={slot:'Trial Team',rank:'Rank',up:'Likes',dn:'Dislikes',take:'Choose Pokémon',use:'Try Training Plan'};
  if(open.progress)box.append(node('small',open.progress));
  let group,bar;
  for(const item of items){
    if(item===open||(item.kind==='use'&&open.training[item.trainingIndex]))continue;
    const key=headings[item.kind]||'';
    if(key!==group){
      group=key;
      if(key)box.append(node('h2',key));
      bar=node('div','');bar.className='options';box.append(bar);
    }
    const b=control(item,item.kind==='use'?item.title+' · '+item.subtitle:item.title);
    if(item.kind==='slot'||item.kind==='take'){
      bar.classList.add('slots');
      const m=member(item.title,item.icon);
      b.textContent='';
      if(m.image)b.append(m.image);
      const desc=node('div',m.name+(m.shiny?' ✦':''));
      if(m.detail)desc.append(node('small',m.detail));
      b.append(desc);b.title=item.title;
      b.setAttribute('aria-label',item.title);
      if(item.selected&&open.note)box.append(node('small',m.name+' · '+open.note));
      if(item.subtitle)b.append(node('small',item.subtitle));
    }
    if(item.kind==='rank'&&item.title==='0')b.textContent='—';
    if(item.kind==='full')b.textContent='Lv 100';
    if(item.kind==='find')b.textContent='Find What to Train';
    if(item.kind==='drop')b.textContent='Take Out';
    if(item.kind==='clear')b.textContent='Clear Trial';
    if(item.kind==='have')b.textContent='Stock Only';
    bar.append(b);
  }
  if(open.training.length)box.append(node('h2','Training Suggestions'));
  for(const [i,result] of open.training.entries()){
    const option=items.find(x=>x.kind==='use'&&x.trainingIndex===i);
    const row=line(result,'',option?control(option,option.selected?'Selected':'Try'):null);
    row.classList.add('training');
    box.append(row);
  }

}

// Mining drafts are scoped to this Mac game tab. Use the exact copy, even
// when several Pokémon have identical names, levels and shiny status.
let minePlans,mineIndex,manualOpen=false;
function resetMining(){
  minePlans=[{area:0,keys:[]}];mineIndex=0;manualOpen=false;
}
resetMining();
function fitsMine(m,others){
  const mega=x=>/^(Mega|Primal) /.test(x.n);
  const apart=[['White Kyurem','Reshiram'],['Black Kyurem','Zekrom'],['White Kyurem','Black Kyurem']];
  return !others.some(o=>o.n===m.n||mega(o)&&mega(m)||apart.some(a=>a.includes(o.n)&&a.includes(m.n)));
}
function mineScore(m,area){
  return (UG_SOLO.floors[m.n]?.[area]||0)*(UG_SOLO.rank[m.r]*m.l/100)**2;
}
function showSeaLPlan(main,plan,remote){
  const label={plan:'Work it out',again:'Again',stop:'Stop'}[plan.command];
  const act=plan.action?remote(label,plan.action):node('button',label);
  if(!plan.action)act.disabled=true;
  act.className='planAction';
  const status=plan.state==='Done Today'&&plan.remaining?plan.remaining+' · Done Today':plan.state||plan.remaining;
  const head=line('SeaL Teams',status,act);
  head.classList.add('planHead');main.append(head);
  for(const row of plan.rows){
    const card=node('article','');card.className='bayPlan';
    const members=row.team.map(raw=>{
      const m=member(raw);
      const total=/ · stat total (\d+)/.exec(raw)?.[1];
      return [m.name+(m.shiny?' ✦':''),m.detail+(total?' · '+total+' Stats':''),m];
    });
    const summary=members.map(([name,detail])=>name+' · '+detail).join('\n');
    const launch={open:'Open Underground',exp:'Expeditions',start:'Start',send:'Send Anyway'}[row.step];
    const order=row.end&&row!==plan.rows[0]?'\nStarting out of order can change SeaL’s projected floors.':'';
    const warning=row.step==='start'?'Start '+row.title+' from Floor '+row.start+'?\n\n'+summary+
      '\n\nThis uses one expedition. Pokémon on your team may return to the PC.'+order:
      row.step==='send'?'Send '+row.title+' from Floor '+row.start+' anyway?\n\n'+row.note+' This uses one expedition.':null;
    const action=row.action&&launch?remote(launch,row.action,warning):row.action?remote('Apply',row.action,
      'Apply '+row.title+' from Floor '+row.start+'?\n\n'+summary+
      '\n\nSeaL saves the team and may move Pokémon out of other bays. Check the starting floor in Underground. You still choose when to send them.'):
      node('span',row.applied?'Applied':row.waiting?'Waiting':'Check Mac');
    const destination=row.estimate||row.end;
    const floors=row.start?(destination?'Floor '+row.start+' → ':'Start Floor '+row.start):'';
    const header=line(row.title,floors,action);
    if(row.start&&destination){
      const end=node('strong',(row.estimate?'≈':'')+destination);
      end.title=row.estimate?'Estimated Floor':'Projected Floor in SeaL Order';
      header.querySelector('small').append(end);
    }
    card.append(header);
    if(row.cancel)card.append(line('Battling Now',row.note,remote('Cancel',row.cancel)));
    else if(row.note)card.append(node('small',row.note));
    else if(row.pick&&!row.action)card.append(node('small','Open Underground to set the starting floor.'));
    const list=node('div','');list.className='miners';
    for(const [name,detail,mon] of members){
      const cell=node('div',name.replace(/ ✦$/,'\u00a0✦'));cell.append(node('small',detail));list.append(attachSprite(cell,mon));
    }
    card.append(list);
    main.append(card);
  }
}
function drawMining(main,roster,last){
  const info=last.mining,editor=info?.editor,used=new Set(info?.used);
  const byKey=new Map(roster.map(m=>[m.key,m]));
  const plan=minePlans[mineIndex],areas=Object.keys(UG_SOLO.areas);
  const reserved=new Set(minePlans.filter(p=>p!==plan).flatMap(p=>p.keys));
  const waiting=posting||current.result==='Waiting';
  const remote=(title,action,confirm)=>{
    const b=node('button',title);
    b.dataset.view=action;b.disabled=waiting||current.age>15000;
    if(confirm){b.dataset.mining='true';b.dataset.confirm=confirm}
    return b;
  };
  const live=last.view==='mine';
  const showPlan=live&&info?.plan;
  if(showPlan){
    showSeaLPlan(main,info.plan,remote);
    if(last.level===7&&info.plan.rows.length)
      main.append(node('p','Floor ranges and Start need Mac Bridge 0.6.1.'));
  }
  if(live){
    if(!showPlan)main.append(node('p',last.level<7?'SeaL Teams requires Mac Bridge 0.6.0.':'Waiting for SeaL’s Teams controls on Mac.'));
    const count=info?.used==null?'Daily Use Unknown':used.size+' Used Today';
    const title=node('h2','Underground');
    title.append(node('small',count));title.className='bayTitle';main.append(title);
    for(const bay of last.bays)main.append(line(bay.title,bay.team.join(' • '),node('span',bay.state)));
    if(!last.bays.length)main.append(node('p','No bays reported by SeaL.'));
    if(showPlan&&workspace==='mine'){
      const manual=node('details','');
      manual.open=manualOpen||!!editor;
      manual.ontoggle=()=>{if(manual.isConnected)manualOpen=manual.open};
      manual.append(node('summary','Manual Setup'));
      main.append(manual);main=manual;
    }
    const controls=node('div','');controls.className='mineControls';
    for(const {id,action} of info?.buttons||[]){
      const title=id==='open'?'Open Underground':id==='close'?'Close Picker':'Edit Bay '+id;
      controls.append(remote(title,action));
    }
    if(controls.childElementCount)main.append(controls);
    else if(info)main.append(node('p','No editable bay visible. Check Underground on Mac.'));
    if(waiting||error||current.result==='Check Mac Panel')main.append(node('p',error||(waiting?'Waiting for Mac':'Check Mac Panel')));
  }else{
    main.append(node('h2','Mining Teams'),remote('Open SeaL Mining','mine'));
    main.append(node('p',info?.used==null?'Daily use unknown. Check the game picker.':used.size+' Used Today'));
  }
  if(!info)main.append(node('p','Planning Only · Bridge 0.4.0 adds Mac team editing.'));
  const change=(title,key)=>remote(title,'pick:'+editor.token+':'+key,
    title+' '+nameOf(byKey.get(key))+' (Lv '+byKey.get(key).l+' · '+ranks[byKey.get(key).r]+')'+(title==='Remove'?' from':' in')+' Bay '+editor.bay+' on Mac? This saves the team without sending it.');
  if(editor){
    main.append(node('h2','Bay '+editor.bay+' · '+editor.team.length+' of 3'));
    for(const k of editor.team){
      const m=byKey.get(k);
      main.append(line(nameOf(m),describe(m),editor.options.includes(k)?change('Remove',k):null,m));
    }
    if(!editor.team.length)main.append(node('p','Choose a draft, then tap Set for each Pokémon.'));
  }
  const toolbar=node('div','');toolbar.className='mineControls';
  const pick=choice(minePlans.map((p,i)=>'Team '+(i+1)+' · '+p.keys.length+'/3'),mineIndex,i=>{mineIndex=i;search=''});
  pick.setAttribute('aria-label','Mining Team');
  const area=choice(areas,plan.area,i=>plan.area=i);
  area.setAttribute('aria-label','Mining Area');
  const create=button('+ Team',()=>{mineIndex=minePlans.push({area:0,keys:[]})-1;search='';display(true)});
  if(minePlans.length>1&&!plan.keys.length){
    create.textContent='Delete';
    create.onclick=()=>{minePlans.splice(mineIndex,1);mineIndex=0;search='';display(true)};
  }
  toolbar.append(pick,area,create);
  main.append(node('h2','Phone Draft · '+plan.keys.length+' of 3'),toolbar);
  const valid=m=>m?.home&&!used.has(m.key)&&!reserved.has(m.key);
  for(const key of plan.keys){
    const m=byKey.get(key);
    const actions=node('div','');actions.className='mineControls';
    let detail=m?describe(m):'';
    if(!valid(m))detail+=used.has(key)?' · Used Today':' · Unavailable';
    else if(editor){
      if(editor.team.includes(key))detail+=' · On Mac';
      else if(editor.options.includes(key)&&fitsMine(m,editor.team.map(k=>byKey.get(k))))actions.append(change('Set',key));
      else detail+=editor.team.length===3?' · Bay Full':' · Not Selectable';
    }
    actions.append(button('Drop',()=>{plan.keys.splice(plan.keys.indexOf(key),1);display(true)}));
    main.append(line(m?nameOf(m):'Missing',detail,actions,m));
  }
  const ranked=roster.filter(m=>valid(m)&&(!editor||editor.options.includes(m.key)||editor.team.includes(m.key)))
    .sort((a,b)=>mineScore(b,plan.area)-mineScore(a,plan.area)||b.r-a.r||b.l-a.l||Number(b.s)-Number(a.s));
  const fits=m=>fitsMine(m,plan.keys.map(k=>byKey.get(k)).filter(Boolean));
  if(plan.keys.length<3){
    const fill=button('Suggest Team',()=>{
      for(const m of ranked){
        if(plan.keys.length===3)break;
        if(mineScore(m,plan.area)&&fits(m))plan.keys.push(m.key);
      }
      display(true);
    });
    fill.disabled=!ranked.some(m=>fits(m)&&mineScore(m,plan.area));
    main.append(fill);
    const input=node('input','');input.type='search';input.placeholder='Search Your Pokémon';input.value=search;
    const list=node('div','');
    function options(){
      list.replaceChildren();
      const shown=ranked.filter(m=>fits(m)&&m.n.toLowerCase().includes(search.trim().toLowerCase()));
      for(const m of shown.slice(0,limit)){
        list.append(line(nameOf(m),describe(m)+(mineScore(m,plan.area)?'':' · Unrated'),button('Add',()=>{
          plan.keys.push(m.key);search='';limit=30;display(true);
        }),m));
      }
      if(!shown.length)list.append(node('p','No matching Pokémon available.'));
      if(shown.length>limit)list.append(button('Show More',()=>{limit+=30;options()}));
    }
    input.oninput=()=>{search=input.value;limit=30;options()};
    main.append(input,list);options();
  }
  const help=node('details','');
  help.append(node('summary','How It Works'),node('p','Select the area shown on Mac. Suggest Team fills empty slots using Tracker’s historical solo runs from v0.6.331, scaled by Lv and rank. No floor or loot prediction. Drafts reserve each copy once and reset on reload. Drop edits the draft only. Set and Remove change the open Mac team one Pokémon at a time. The game checks final eligibility.'));
  main.insertBefore(help,toolbar);
}

// Independent Mac calculations. This view has no data-view commands or Apply.
let simScreen=null;
function showSimulator(root,stamp){
  if(simScreen?.stamp===stamp)return;
  const old=simScreen;
  const screen=simScreen={stamp,kind:old?.kind||'Legend',id:old?.id,tier:old?.tier||1,
    home:old?.home||false,loan:null,active:0,base:null,answer:null,working:false,open:false};
  function message(text){root.replaceChildren(node('p',text))}
  if(!stamp){message('Waiting for a fresh Mac report.');return}
  message('Loading Fights…');
  async function request(payload){
    const options={signal:AbortSignal.timeout(20000)};
    if(payload)Object.assign(options,{method:'POST',headers:{'Content-Type':'application/json','X-Mega-Sim':'1'},
      body:JSON.stringify({...payload,revision:stamp})});
    const res=await fetch('/sim',options),data=await res.json();
    if(!res.ok)throw Error(typeof data==='string'?data:'Check Mac connection.');
    return data;
  }
  const cls=(tag,name,text='')=>{const e=node(tag,text);e.className=name;return e};
  const pct=(wins,n)=>Number((wins*100/n).toFixed(1))+'%';
  const time=sec=>{
    if(sec==null)return '—';
    const n=Math.round(sec);
    if(n<60)return n+' s';
    if(n>=3600)return Math.floor(n/3600)+' h '+Math.floor(n%3600/60)+' min';
    return Math.floor(n/60)+' min '+n%60+' s';
  };
  function delta(after,before){
    const points=Number(((after.wins-before.wins)*100/before.n).toFixed(1));
    const difference=(x,y)=>x==null||y==null?'—':Math.abs(x-y)<.05?'same time':
      (Math.abs(x-y)<10?Number(Math.abs(x-y).toFixed(1))+' s':time(Math.abs(x-y)))+(x<y?' faster':' slower');
    return (points>0?'+':'')+points+' pts · '+(before.wins?difference(after.perWin,before.perWin)+' per win':after.wins?'First wins':'No wins');
  }
  function fightDelta(a,b){
    const diff=b.fight-a.fight;
    if(a.fight==null||b.fight==null)return 'Winning Fight '+time(a.fight);
    return 'Winning Fight '+time(a.fight)+' · '+(Math.abs(diff)<.05?'same time':
      Number(Math.abs(diff).toFixed(1))+' s '+(diff>0?'faster':'slower'));
  }
  function act(text,fn,on){
    const b=button(text,fn);
    if(on!=null)b.setAttribute('aria-pressed',on);
    b.disabled=screen.working;
    return b;
  }
  function select(label,values,current,change){
    const e=node('select','');e.setAttribute('aria-label',label);
    for(const [k,title] of values)e.add(new Option(title,k));
    e.value=String(current);e.disabled=screen.working;
    e.onchange=()=>{change(e.value);reset()};
    return e;
  }
  function reset(){
    Object.assign(screen,{base:null,answer:null,open:false,active:0,error:''});paint();
  }
  function revert(){
    screen.answer=screen.base;screen.team=structuredClone(screen.base.team);screen.error='';paint();
  }
  async function calculate(action){
    if(screen.working||screen!==simScreen)return;
    const {id,kind,tier,loan,home}=screen;
    screen.error='';screen.working=action;paint();
    try{
      const result=await request({action,id,mode:kind==='Legend'?0:tier,loan,home,
        team:action==='calc'?undefined:screen.team});
      if(screen!==simScreen)return;
      if(action==='calc'){screen.base=result;screen.active=0}
      screen.answer=result;screen.team=structuredClone(result.team);
    }catch(e){screen.error=e.message;if(screen.answer)screen.team=structuredClone(screen.answer.team)}
    finally{screen.working=false;paint()}
  }
  function paint(){
    if(screen!==simScreen)return;
    const {info,kind,id,tier,answer,base,working}=screen;
    root.replaceChildren();
    const bar=cls('div','msBar');
    for(const k of ['Legend','Elite','Mega Raid']){
      bar.append(act(k,()=>{screen.kind=k;reset()},kind===k));
    }
    const options=info.targets.filter(t=>t.mega===(kind==='Mega Raid'));
    screen.id=options.find(t=>t.id===id)?.id??options[0].id;
    const pick=cls('div','msBar msFight');
    pick.append(select('Opponent',options.map(t=>[t.id,t.n]),screen.id,x=>screen.id=+x));
    if(kind!=='Legend')pick.append(select('Difficulty',ranks.slice(1).concat('Shiny').map((x,i)=>[i+1,x]),tier,x=>screen.tier=+x));
    const calc=act(working==='calc'?'Running…':'Calc',()=>calculate('calc'));calc.className='msCalc';pick.append(calc);
    root.append(bar,pick);
    if(info.loans.length){
      root.append(select('Borrowed Pokémon',[['','My Pokémon'],...info.loans.map(m=>[m.key,'Borrow '+nameOf(m)+' · Lv '+m.l+' · '+ranks[m.r]])],
        screen.loan??'',x=>screen.loan=x?+x:null));
    }
    if(screen.loan)root.append(node('p','Saved loan preview · Check availability in the game.'));
    if(info.away){
      const toggle=cls('div','msBar msPool');
      toggle.append(act('Include Underground · '+info.away,()=>{screen.home=false;reset()},!screen.home),
        act('Ready Now',()=>{screen.home=true;reset()},screen.home));root.append(toggle);
    }
    if(info.basic)root.append(node('p','Basic list · Update Mac Bridge for tastes, speed and loans.'));
    if(screen.error)root.append(cls('p','msWarn',screen.error));
    if(answer){
      const metrics=cls('div','msMetrics');
      for(const [name,value] of [['Win Chance',pct(answer.wins,answer.n)],['Winning Fight',time(answer.fight)],['Per Win',time(answer.perWin)]]){
        const stat=node('div','');stat.append(node('small',name),node('b',value));metrics.append(stat);
      }
      root.append(metrics,node('p',answer.wins+' of '+answer.n+' · Boss Estimate · '+(answer.speed?'×'+answer.speed:'×1 assumed')));
      if(answer.wins!==base.wins||answer.perWin!==base.perWin||answer.fight!==base.fight)
        root.append(cls('p','msDiff',delta(answer,base)+' vs original'),node('p',fightDelta(answer,base)));
      if(answer.assumed)root.append(node('p','Unknown shiny bonus counted as 0%.'));
      if(answer.team.some(p=>p.at==='Underground'))root.append(cls('p','msWarn','Waiting for Underground'));
      const slots=cls('div','msTeam');
      screen.team.forEach((p,i)=>{
        const b=act(nameOf(p),()=>{screen.active=i;screen.open=true;paint()},screen.open&&screen.active===i);
        const away=p.at==='Underground';
        b.className=away?'msAway':'';
        b.append(node('small','Lv '+p.level+' · '+ranks[p.rank]+(away||p.at==='Borrowed'?' · '+p.at:'')));
        slots.append(attachSprite(b,p));
      });
      root.append(slots);
      const custom=node('details','');custom.open=screen.open;
      custom.append(node('summary','Custom Simulation'));
      custom.ontoggle=()=>{
        if(!custom.isConnected)return;
        screen.open=custom.open;
        if(custom.open&&custom.childElementCount===1)editor(custom);
      };
      root.append(custom);
      if(custom.open)editor(custom);
      if(answer.skipped)root.append(node('p',answer.skipped+' unsupported or unreadable'));
    }
    const how=node('details','');
    how.append(node('summary','How It Works'),
      node('p','Mega searches your Team and PC, plus Underground unless you choose Ready Now. A saved loan takes one slot. Game unlocks and loan eligibility are not checked.'),
      node('p','500 local trials at full health against the boss only. Game v0.6.41, fixed zone conditions. Approach battles, catch rolls and live buffs are excluded.'),
      node('p','Winning Fight averages victories. Per Win includes time spent losing. A dash means no wins. Points measure the difference in win percentage.'),
      node('p','Find What to Train checks rank, Lv 100 and tastes, plus selected replacements at the same form. Rank upgrades assume retraining to Lv 100. One like gives up to 20%, two split it. Check gems and Pokéblocks in the game. Try only changes this preview.'));
    root.append(how);
  }
  function editor(box){
    const {answer,active,team,working}=screen,p=team[active];
    const label={atk:'Atk',def:'Def',spa:'SpA',spd:'SpD',spe:'Spe'};
    const likes=Object.entries(p.up).map(([stat,n])=>label[stat]+' +'+Math.round(20*(1.6*n/25-.6*(n/25)**2))+'%');
    const description=['Lv '+p.level,ranks[p.rank],...likes,p.down&&label[p.down]+' −20%'].filter(Boolean).join(' · ');
    const head=line(nameOf(p),description,act('Reset',revert),p);
    box.append(head);
    function edit(change){
      Object.assign(p,change);
      screen.open=true;void calculate('custom');
    }
    function group(label,items,pressed,change){
      const row=cls('div','msBar msEdit');row.append(node('small',label));
      for(const [k,title] of items)row.append(act(title,()=>change(k),pressed(k)));
      box.append(row);
    }
    if(p.at==='Borrowed')box.append(node('p','Borrowed · Fixed stats'));
    else{
      const stats=Object.entries(label);
      group('Rank',ranks.map((v,i)=>[i,i?v:'0']),i=>i===p.rank,i=>edit({rank:i,level:100}));
      group('Likes',stats,k=>!!p.up[k],k=>{
        const keys=Object.keys(p.up).filter(x=>x!==k);
        if(!p.up[k])keys.push(k);
        if(keys.length>2){screen.error='Remove one like first.';paint();return}
        // Invert the game's taste curve for two equal 10% bonuses.
        const value=keys.length===2?25*(1.6-Math.sqrt(1.36))/1.2:25;
        edit({up:Object.fromEntries(keys.map(x=>[x,value])),down:p.down===k?null:p.down});
      });
      group('Dislikes',stats,k=>p.down===k,k=>{
        const up={...p.up};delete up[k];edit({up,down:k===p.down?null:k});
      });
    }
    const find=act(working==='train'?'Finding Upgrades…':working?'Calculating…':'Find What to Train',()=>calculate('train'));
    find.className='msFind';box.append(find);
    if(answer.ideas&&!working){
      if(!answer.ideas.length)box.append(node('p','No clear gain found in the changes tested.'));
      for(const idea of answer.ideas){
        const old=team[idea.i],replacement=old.key!==idea.edit.key;
        const row=line(nameOf(idea.edit)+(replacement?' for '+nameOf(old):''),idea.title,act('Try',()=>{
          screen.active=idea.i;screen.team[idea.i]=structuredClone(idea.edit);void calculate('custom');
        }),idea.edit);
        const label=row.firstChild;
        if(idea.edit.at==='Underground')label.append(cls('small','msWarn','Underground'));
        label.append(cls('small','msDiff',delta(idea,answer)),node('small',pct(idea.wins,answer.n)+' · '+time(idea.perWin)+' per win'),node('small',fightDelta(idea,answer)));
        box.append(row);
      }
    }
  }
  request().then(info=>{
    if(screen!==simScreen)return;
    if(info.revision!==stamp)throw Error('Waiting for the latest Pokémon list.');
    screen.info=info;paint();
    if(old?.answer)root.prepend(node('p','Mac list updated. Run Calc again.'));
  }).catch(e=>{
    if(screen!==simScreen)return;
    message(e.message);root.append(button('Retry',()=>{simScreen=null;showSimulator(root,stamp)}));
  });
}

// Embedded Tracker reference for the fixed Mac updater file list.

// Keep filters on this phone, separate from the Pokémon search and Mac commands.
const bagFilters={query:'',group:''};
const bagAmount=new Intl.NumberFormat(undefined,{maximumFractionDigits:20});
const bagText=text=>text.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();
function drawBag(main,bag){
  if(!Array.isArray(bag)||!bag.length){
    const reason=current.age>15000?'Waiting for a fresh Bag report from Mac.':
      current.last?.level<12?'Bag needs Mac Bridge 0.8.0.':'Bag unavailable. Check the game on Mac.';
    main.replaceChildren(node('p',Array.isArray(bag)?'Bag Is Empty':reason));
    return;
  }
  const groups=new Map();
  for(const item of bag){
    if(!groups.has(item.group))groups.set(item.group,[]);
    groups.get(item.group).push(item);
  }
  if(!groups.has(bagFilters.group))bagFilters.group='';
  // Updating quantities must not dismiss the keyboard or move the cursor.
  let controls=main.querySelector('.bagFilters');
  if(!controls){
    controls=node('div','');controls.className='bagFilters';
    const field=node('input','');field.type='search';field.placeholder='Search Bag';
    field.setAttribute('aria-label','Search Bag');field.autocomplete='off';
    field.autocapitalize='none';field.spellcheck=false;field.value=bagFilters.query;
    const picker=node('select','');picker.setAttribute('aria-label','Bag Group');
    controls.append(field,picker);
    const summary=node('div','');summary.className='bagSummary';
    const count=node('small','');count.setAttribute('role','status');
    summary.append(count,button('Clear',()=>{
      field.value=picker.value='';
      field.oninput();
    }));
    const list=node('div','');list.className='bagList';
    main.replaceChildren(controls,summary,list);
  }
  const [field,picker]=controls.children;
  const summary=main.querySelector('.bagSummary'),list=main.querySelector('.bagList');
  const categories=[...groups.keys()].sort((a,b)=>Number(b==='Currency')-Number(a==='Currency'));
  if(picker.length!==categories.length+1||categories.some((g,i)=>picker.options[i+1].value!==g)){
    picker.replaceChildren(new Option('All Groups',''),...categories.map(g=>new Option(g,g)));
  }
  if(picker.value!==bagFilters.group)picker.value=bagFilters.group;
  function render(){
    bagFilters.query=field.value;bagFilters.group=picker.value;
    const terms=bagText(field.value).trim().split(/\s+/).filter(Boolean);
    const sections=[];
    let shown=0;
    for(const group of categories){
      if(picker.value&&picker.value!==group)continue;
      const section=node('article',''),entries=node('dl','');
      if(group==='Currency')entries.className='bagWallet';
      for(const {name,count,linked} of groups.get(group)){
        const label=bagText(group+' '+name);
        if(!terms.every(term=>label.includes(term)))continue;
        const item=node('div','');
        const term=node('dt',name);
        if(linked)term.append(node('small',bagAmount.format(count-linked)+' Here · '+bagAmount.format(linked)+' Linked'));
        item.append(term,node('dd',bagAmount.format(count)));
        entries.append(item);shown++;
      }
      if(entries.childElementCount){
        section.append(node('h2',group),entries);
        sections.push(section);
      }
    }
    summary.hidden=!picker.value&&!terms.length;
    summary.firstChild.textContent=shown?shown+' of '+bag.length:'No Matching Items';
    list.replaceChildren(...sections);
  }
  field.oninput=picker.onchange=render;
  render();
}

// Generated. How far one Pokemon gets alone in each Underground area, from floor 1: the average of 4 runs in the
// game's own engine (v0.6.331, offline, random fights), at Lv 100, Rank V, not shiny, +20% on its better attack.
// It only ranks swaps. It is not a floor to expect. "rank" scales a floor for Rank 0 to V.
"use strict";
const UG_SOLO = {
  areas: {"Flooded": 0, "Volcanic": 1, "Crystal": 2, "Shadowy": 3, "Ancient": 4, "Tunnels": 5},
  rank: [0.78, 0.82, 0.85, 0.89, 0.93, 1],
  floors: {
    "Abomasnow": [101, 98, 96, 98, 96, 100],
    "Absol": [98, 98, 99, 98, 95, 102],
    "Accelgor": [99, 90, 92, 90, 88, 96],
    "Aegislash": [94, 97, 111, 98, 100, 105],
    "Aegislash (Blade Forme)": [99, 95, 104, 99, 99, 105],
    "Aerodactyl": [100, 97, 95, 114, 110, 112],
    "Aggron": [102, 98, 97, 102, 93, 104],
    "Alakazam": [104, 96, 93, 93, 97, 101],
    "Alomomola": [95, 102, 100, 91, 99, 99],
    "Altaria": [111, 104, 100, 97, 100, 107],
    "Ambipom": [99, 94, 98, 96, 98, 98],
    "Ampharos": [108, 95, 106, 100, 106, 120],
    "Arbok": [99, 96, 96, 96, 94, 104],
    "Arcanine": [105, 100, 124, 117, 100, 105],
    "Arceus": [148, 132, 116, 107, 108, 131],
    "Arceus (Bug)": [130, 108, 119, 106, 102, 107],
    "Arceus (Dark)": [124, 116, 118, 113, 108, 123],
    "Arceus (Dragon)": [122, 146, 126, 120, 106, 126],
    "Arceus (Electric)": [110, 110, 150, 110, 138, 139],
    "Arceus (Fairy)": [120, 148, 134, 109, 141, 136],
    "Arceus (Fighting)": [139, 138, 100, 104, 104, 110],
    "Arceus (Fire)": [125, 112, 137, 124, 125, 132],
    "Arceus (Flying)": [120, 126, 133, 110, 134, 123],
    "Arceus (Ghost)": [122, 134, 146, 110, 133, 139],
    "Arceus (Grass)": [119, 126, 125, 100, 110, 111],
    "Arceus (Ground)": [102, 119, 120, 105, 113, 129],
    "Arceus (Ice)": [116, 136, 131, 114, 106, 164],
    "Arceus (Poison)": [123, 107, 120, 133, 122, 142],
    "Arceus (Psychic)": [149, 127, 124, 105, 155, 137],
    "Arceus (Rock)": [110, 102, 105, 108, 110, 152],
    "Arceus (Steel)": [142, 117, 134, 138, 106, 145],
    "Arceus (Water)": [100, 142, 137, 103, 149, 118],
    "Archeops": [107, 100, 96, 108, 100, 124],
    "Armaldo": [102, 96, 90, 96, 97, 112],
    "Aromatisse": [96, 98, 94, 98, 101, 102],
    "Articuno": [102, 105, 96, 102, 111, 126],
    "Aurorus": [96, 102, 87, 98, 90, 107],
    "Avalugg": [96, 100, 93, 97, 96, 106],
    "Azelf": [100, 104, 99, 91, 108, 107],
    "Banette": [100, 98, 103, 97, 102, 100],
    "Barbaracle": [97, 103, 110, 103, 100, 115],
    "Bastiodon": [91, 93, 92, 96, 89, 104],
    "Beartic": [104, 108, 104, 102, 103, 120],
    "Beheeyem": [99, 99, 99, 93, 101, 100],
    "Bellossom": [107, 102, 98, 93, 102, 102],
    "Bisharp": [106, 94, 114, 114, 93, 100],
    "Black Kyurem": [148, 129, 109, 143, 110, 205],
    "Blastoise": [95, 106, 103, 97, 104, 102],
    "Blaziken": [108, 105, 116, 112, 101, 109],
    "Blissey": [92, 88, 88, 89, 84, 90],
    "Bouffalant": [103, 98, 105, 104, 99, 101],
    "Braviary": [101, 110, 96, 104, 115, 117],
    "Breloom": [109, 103, 104, 92, 98, 93],
    "Bronzong": [104, 93, 100, 98, 104, 108],
    "Carbink": [92, 96, 91, 90, 96, 108],
    "Carracosta": [93, 99, 98, 95, 97, 103],
    "Celebi": [116, 107, 102, 97, 106, 100],
    "Chandelure": [122, 104, 112, 104, 110, 108],
    "Charizard": [101, 94, 109, 104, 108, 105],
    "Chesnaught": [112, 104, 102, 98, 92, 101],
    "Chimecho": [102, 99, 101, 92, 99, 99],
    "Cinccino": [100, 99, 101, 94, 96, 99],
    "Clawitzer": [99, 130, 99, 95, 102, 103],
    "Claydol": [99, 101, 99, 94, 99, 99],
    "Clefable": [92, 99, 98, 92, 96, 102],
    "Cloyster": [92, 104, 98, 97, 95, 96],
    "Cobalion": [107, 97, 105, 99, 99, 114],
    "Cofagrigus": [100, 102, 101, 93, 98, 98],
    "Conkeldurr": [107, 116, 106, 99, 101, 109],
    "Cradily": [99, 101, 97, 96, 96, 100],
    "Crawdaunt": [98, 104, 99, 105, 97, 100],
    "Cresselia": [105, 106, 99, 102, 118, 108],
    "Crobat": [99, 96, 99, 100, 110, 105],
    "Crustle": [108, 97, 94, 100, 100, 117],
    "Cryogonal": [101, 104, 98, 96, 97, 104],
    "Darkrai": [102, 98, 103, 99, 94, 99],
    "Darmanitan": [109, 103, 127, 108, 103, 115],
    "Darmanitan (Zen Mode)": [122, 122, 138, 113, 106, 138],
    "Delphox": [111, 105, 102, 100, 116, 106],
    "Deoxys": [100, 102, 101, 97, 101, 102],
    "Deoxys (Attack Forme)": [98, 98, 92, 98, 101, 99],
    "Deoxys (Defense Forme)": [102, 102, 100, 98, 105, 106],
    "Deoxys (Speed Forme)": [98, 100, 98, 102, 102, 102],
    "Dialga": [146, 131, 132, 168, 106, 163],
    "Diancie": [93, 104, 92, 108, 101, 128],
    "Dodrio": [108, 101, 100, 115, 104, 106],
    "Donphan": [98, 101, 100, 105, 107, 107],
    "Dragalge": [105, 100, 97, 99, 107, 110],
    "Dragonite": [106, 103, 100, 116, 106, 122],
    "Drapion": [107, 92, 99, 112, 98, 106],
    "Drifblim": [98, 94, 96, 92, 99, 99],
    "Druddigon": [111, 108, 107, 109, 100, 105],
    "Durant": [102, 94, 100, 101, 96, 100],
    "Dusknoir": [110, 103, 112, 100, 104, 108],
    "Eelektross": [98, 97, 102, 109, 96, 109],
    "Electivire": [99, 100, 106, 100, 105, 100],
    "Electrode": [94, 94, 94, 94, 98, 95],
    "Emboar": [120, 104, 122, 107, 108, 114],
    "Empoleon": [100, 108, 112, 107, 102, 101],
    "Entei": [106, 106, 154, 118, 115, 151],
    "Escavalier": [125, 98, 115, 101, 99, 105],
    "Espeon": [104, 102, 100, 92, 103, 102],
    "Excadrill": [112, 102, 119, 101, 99, 111],
    "Exeggutor": [110, 113, 109, 102, 104, 100],
    "Exploud": [99, 98, 94, 94, 93, 100],
    "Feraligatr": [99, 112, 110, 100, 104, 110],
    "Ferrothorn": [130, 93, 98, 98, 94, 100],
    "Flareon": [102, 97, 102, 111, 102, 111],
    "Floatzel": [94, 102, 99, 99, 102, 102],
    "Florges": [99, 107, 100, 94, 107, 101],
    "Florges (Blue Flower)": [95, 102, 97, 90, 104, 104],
    "Florges (Orange Flower)": [97, 102, 100, 93, 100, 100],
    "Florges (White Flower)": [102, 99, 98, 95, 103, 108],
    "Florges (Yellow Flower)": [100, 100, 98, 102, 96, 103],
    "Flygon": [107, 106, 98, 98, 105, 104],
    "Forretress": [102, 92, 101, 100, 97, 100],
    "Froslass": [101, 96, 97, 98, 98, 108],
    "Furfrou": [98, 93, 94, 94, 93, 98],
    "Furfrou (Dandy Trim)": [98, 89, 92, 92, 94, 98],
    "Furfrou (Debutante Trim)": [96, 96, 95, 97, 94, 97],
    "Furfrou (Diamond Trim)": [96, 94, 92, 92, 93, 98],
    "Furfrou (Heart Trim)": [97, 98, 96, 96, 90, 99],
    "Furfrou (Kabuki Trim)": [96, 92, 96, 95, 96, 98],
    "Furfrou (La Reine Trim)": [96, 93, 98, 96, 94, 98],
    "Furfrou (Matron Trim)": [95, 94, 96, 98, 96, 98],
    "Furfrou (Pharaoh Trim)": [97, 93, 96, 97, 96, 98],
    "Furfrou (Star Trim)": [99, 95, 94, 94, 94, 98],
    "Gallade": [109, 101, 118, 101, 99, 105],
    "Galvantula": [97, 95, 100, 94, 98, 104],
    "Garbodor": [108, 92, 92, 99, 98, 110],
    "Garchomp": [104, 100, 102, 110, 114, 115],
    "Gardevoir": [100, 101, 98, 101, 106, 106],
    "Gastrodon": [94, 114, 96, 94, 100, 102],
    "Gastrodon (East Sea)": [89, 114, 100, 96, 105, 99],
    "Genesect": [115, 106, 121, 102, 106, 134],
    "Genesect (Burn Drive)": [133, 99, 119, 116, 101, 124],
    "Genesect (Chill Drive)": [122, 100, 113, 112, 106, 150],
    "Genesect (Douse Drive)": [124, 110, 113, 109, 101, 137],
    "Genesect (Shock Drive)": [112, 99, 112, 117, 110, 121],
    "Gengar": [104, 99, 98, 106, 99, 104],
    "Gigalith": [100, 95, 96, 101, 94, 120],
    "Giratina": [113, 120, 110, 109, 117, 116],
    "Giratina (Origin Forme)": [138, 140, 140, 120, 107, 162],
    "Glaceon": [107, 104, 99, 104, 96, 118],
    "Glalie": [100, 94, 89, 98, 98, 112],
    "Gliscor": [105, 107, 109, 107, 117, 110],
    "Gogoat": [108, 102, 102, 94, 99, 98],
    "Golduck": [94, 109, 107, 98, 100, 102],
    "Golem": [92, 104, 109, 105, 102, 120],
    "Golurk": [102, 103, 112, 110, 111, 106],
    "Goodra": [109, 111, 100, 103, 100, 109],
    "Gorebyss": [96, 125, 106, 101, 108, 102],
    "Gothitelle": [101, 95, 96, 89, 102, 104],
    "Gourgeist": [102, 97, 99, 94, 99, 94],
    "Gourgeist (Large Size)": [100, 101, 105, 96, 97, 102],
    "Gourgeist (Small Size)": [98, 102, 94, 98, 96, 96],
    "Gourgeist (Super Size)": [106, 99, 100, 95, 92, 104],
    "Granbull": [100, 99, 100, 103, 106, 100],
    "Greninja": [98, 104, 103, 98, 98, 100],
    "Groudon": [107, 134, 116, 109, 127, 125],
    "Grumpig": [98, 98, 98, 96, 100, 100],
    "Gyarados": [100, 119, 111, 109, 122, 106],
    "Hariyama": [102, 115, 112, 102, 102, 102],
    "Hawlucha": [104, 99, 99, 104, 106, 105],
    "Haxorus": [108, 99, 99, 106, 106, 121],
    "Heatmor": [102, 98, 104, 102, 98, 100],
    "Heatran": [113, 102, 130, 148, 101, 135],
    "Heliolisk": [96, 97, 100, 100, 92, 102],
    "Heracross": [111, 104, 133, 97, 99, 107],
    "Hippowdon": [98, 108, 123, 105, 108, 116],
    "Hitmonchan": [105, 106, 102, 99, 96, 108],
    "Hitmonlee": [101, 103, 103, 99, 102, 97],
    "Hitmontop": [102, 98, 105, 98, 102, 100],
    "Ho-Oh": [124, 105, 159, 156, 114, 170],
    "Honchkrow": [100, 102, 100, 102, 101, 112],
    "Hoopa": [103, 102, 111, 91, 119, 101],
    "Hoopa Unbound": [126, 102, 115, 100, 115, 102],
    "Houndoom": [99, 99, 100, 104, 93, 107],
    "Huntail": [91, 102, 97, 98, 102, 102],
    "Hydreigon": [110, 102, 102, 107, 97, 108],
    "Hypno": [102, 100, 99, 96, 101, 101],
    "Infernape": [106, 97, 106, 102, 96, 102],
    "Jellicent": [96, 125, 102, 99, 98, 107],
    "Jellicent (Female)": [98, 114, 114, 98, 104, 106],
    "Jirachi": [111, 101, 104, 111, 114, 122],
    "Jolteon": [96, 91, 99, 93, 96, 102],
    "Jynx": [97, 99, 96, 99, 102, 100],
    "Kabutops": [99, 106, 106, 100, 98, 127],
    "Kangaskhan": [104, 94, 100, 98, 99, 110],
    "Keldeo": [103, 136, 118, 98, 106, 103],
    "Kingdra": [100, 125, 109, 104, 103, 102],
    "Kingler": [97, 125, 103, 95, 104, 104],
    "Klinklang": [101, 93, 101, 103, 98, 107],
    "Krookodile": [100, 102, 104, 102, 103, 99],
    "Kyogre": [108, 193, 138, 126, 138, 172],
    "Kyurem": [117, 104, 99, 119, 110, 151],
    "Landorus": [106, 126, 121, 114, 142, 111],
    "Landorus (Therian Forme)": [102, 114, 116, 124, 140, 134],
    "Lapras": [98, 118, 104, 98, 99, 124],
    "Latias": [110, 104, 97, 104, 104, 111],
    "Latios": [103, 104, 100, 106, 105, 102],
    "Leafeon": [102, 98, 102, 96, 100, 104],
    "Leavanny": [108, 90, 98, 94, 98, 94],
    "Lickilicky": [99, 99, 98, 102, 99, 106],
    "Lilligant": [100, 95, 99, 84, 96, 96],
    "Lopunny": [98, 97, 100, 100, 99, 99],
    "Lucario": [105, 110, 106, 102, 99, 103],
    "Ludicolo": [99, 120, 102, 94, 99, 98],
    "Lugia": [112, 114, 109, 108, 125, 144],
    "Lunatone": [100, 102, 98, 99, 104, 100],
    "Luxray": [104, 94, 102, 95, 94, 104],
    "Machamp": [110, 104, 101, 101, 100, 99],
    "Magmortar": [101, 97, 108, 101, 98, 107],
    "Magnezone": [104, 100, 104, 114, 100, 127],
    "Malamar": [103, 99, 108, 104, 98, 96],
    "Mamoswine": [109, 109, 116, 106, 108, 108],
    "Manaphy": [100, 119, 104, 100, 99, 111],
    "Mandibuzz": [102, 98, 98, 105, 110, 105],
    "Manectric": [92, 79, 94, 92, 93, 102],
    "Mantine": [92, 100, 97, 98, 104, 100],
    "Maractus": [98, 100, 100, 91, 90, 97],
    "Masquerain": [99, 97, 96, 95, 97, 99],
    "Mega Abomasnow": [128, 104, 104, 101, 94, 117],
    "Mega Absol": [108, 99, 102, 105, 98, 106],
    "Mega Aerodactyl": [107, 102, 99, 112, 108, 154],
    "Mega Aggron": [104, 104, 115, 118, 103, 142],
    "Mega Alakazam": [103, 101, 100, 91, 101, 121],
    "Mega Altaria": [110, 104, 98, 102, 111, 116],
    "Mega Ampharos": [116, 107, 118, 106, 119, 166],
    "Mega Audino": [101, 100, 99, 96, 100, 111],
    "Mega Banette": [109, 103, 104, 101, 105, 108],
    "Mega Beedrill": [102, 98, 97, 96, 98, 97],
    "Mega Blastoise": [104, 126, 123, 100, 105, 114],
    "Mega Blaziken": [120, 106, 134, 113, 119, 110],
    "Mega Camerupt": [97, 104, 126, 104, 102, 114],
    "Mega Charizard X": [130, 101, 135, 102, 111, 118],
    "Mega Charizard Y": [108, 110, 123, 109, 120, 121],
    "Mega Diancie": [100, 102, 100, 104, 125, 142],
    "Mega Gallade": [132, 115, 161, 102, 112, 106],
    "Mega Garchomp": [128, 116, 114, 114, 115, 159],
    "Mega Gardevoir": [112, 104, 102, 103, 122, 121],
    "Mega Gengar": [111, 103, 114, 105, 115, 122],
    "Mega Glalie": [106, 102, 99, 111, 99, 119],
    "Mega Gyarados": [106, 154, 126, 119, 118, 125],
    "Mega Heracross": [158, 126, 149, 107, 109, 101],
    "Mega Houndoom": [124, 102, 102, 117, 98, 128],
    "Mega Kangaskhan": [108, 105, 111, 106, 104, 132],
    "Mega Latias": [134, 154, 108, 110, 114, 136],
    "Mega Latios": [138, 119, 110, 101, 132, 145],
    "Mega Lopunny": [108, 103, 134, 103, 99, 119],
    "Mega Lucario": [108, 99, 104, 110, 104, 109],
    "Mega Manectric": [101, 82, 90, 100, 103, 102],
    "Mega Mawile": [107, 103, 104, 114, 102, 114],
    "Mega Medicham": [118, 110, 110, 106, 102, 99],
    "Mega Metagross": [116, 104, 157, 101, 126, 170],
    "Mega Mewtwo X": [150, 134, 160, 107, 130, 110],
    "Mega Mewtwo Y": [136, 116, 138, 106, 142, 152],
    "Mega Pidgeot": [107, 119, 99, 110, 114, 124],
    "Mega Pinsir": [116, 102, 102, 106, 109, 122],
    "Mega Rayquaza": [116, 132, 106, 129, 146, 150],
    "Mega Sableye": [98, 98, 103, 92, 98, 100],
    "Mega Salamence": [124, 109, 106, 104, 114, 143],
    "Mega Sceptile": [112, 112, 99, 104, 100, 102],
    "Mega Scizor": [124, 100, 114, 140, 103, 119],
    "Mega Sharpedo": [98, 109, 106, 104, 99, 104],
    "Mega Slowbro": [99, 124, 111, 102, 107, 115],
    "Mega Steelix": [108, 111, 119, 121, 106, 169],
    "Mega Swampert": [96, 131, 147, 113, 114, 126],
    "Mega Tyranitar": [118, 113, 142, 117, 101, 156],
    "Mega Venusaur": [124, 106, 105, 112, 106, 102],
    "Meganium": [103, 100, 96, 85, 97, 97],
    "Meloetta": [101, 102, 100, 102, 108, 111],
    "Meloetta (Pirouette Forme)": [106, 98, 108, 102, 96, 104],
    "Meowstic": [98, 98, 96, 96, 99, 99],
    "Meowstic (Female)": [96, 98, 94, 94, 99, 98],
    "Mesprit": [103, 103, 102, 96, 111, 103],
    "Metagross": [115, 99, 120, 103, 138, 138],
    "Mew": [111, 104, 115, 103, 116, 112],
    "Mewtwo": [118, 113, 109, 106, 130, 137],
    "Mienshao": [101, 103, 105, 99, 101, 96],
    "Milotic": [99, 132, 109, 95, 101, 104],
    "Miltank": [99, 102, 100, 100, 99, 102],
    "Mismagius": [98, 99, 98, 96, 98, 98],
    "Moltres": [106, 109, 107, 107, 107, 120],
    "Mr. Mime": [99, 98, 99, 102, 102, 98],
    "Muk": [118, 96, 102, 99, 111, 123],
    "Musharna": [98, 103, 100, 98, 102, 107],
    "Nidoking": [102, 100, 102, 101, 111, 101],
    "Nidoqueen": [103, 106, 106, 107, 109, 120],
    "Ninetales": [102, 99, 102, 100, 102, 106],
    "Ninjask": [99, 90, 94, 94, 96, 91],
    "Noctowl": [99, 94, 96, 99, 102, 104],
    "Noivern": [101, 100, 94, 100, 99, 107],
    "Octillery": [99, 114, 101, 100, 103, 101],
    "Omastar": [94, 104, 99, 96, 97, 117],
    "Palkia": [152, 173, 128, 113, 123, 132],
    "Pangoro": [100, 106, 129, 103, 99, 104],
    "Pelipper": [90, 110, 99, 97, 106, 102],
    "Phione": [84, 110, 97, 98, 93, 100],
    "Pidgeot": [98, 96, 96, 107, 103, 100],
    "Pinsir": [101, 99, 104, 92, 98, 98],
    "Politoed": [98, 120, 104, 100, 103, 100],
    "Poliwrath": [98, 112, 106, 100, 105, 102],
    "Porygon-Z": [104, 100, 97, 103, 94, 99],
    "Porygon2": [105, 97, 99, 100, 100, 102],
    "Primal Groudon": [141, 171, 154, 171, 151, 160],
    "Primal Kyogre": [122, 246, 160, 129, 128, 200],
    "Primeape": [98, 102, 107, 98, 97, 101],
    "Probopass": [97, 92, 94, 100, 91, 109],
    "Pyroar": [102, 99, 99, 99, 96, 102],
    "Pyroar (Female)": [105, 100, 102, 104, 102, 105],
    "Qwilfish": [101, 99, 94, 100, 105, 104],
    "Raichu": [95, 89, 98, 96, 98, 103],
    "Raikou": [100, 100, 100, 102, 108, 144],
    "Rampardos": [105, 98, 100, 100, 104, 125],
    "Rapidash": [101, 98, 100, 109, 100, 108],
    "Rayquaza": [109, 102, 104, 113, 129, 123],
    "Regice": [126, 109, 102, 104, 102, 117],
    "Regigigas": [154, 120, 147, 118, 110, 170],
    "Regirock": [105, 100, 106, 104, 98, 139],
    "Registeel": [112, 100, 109, 109, 101, 120],
    "Relicanth": [94, 103, 102, 102, 100, 124],
    "Reshiram": [172, 129, 156, 123, 118, 215],
    "Reuniclus": [108, 99, 103, 96, 107, 101],
    "Rhyperior": [98, 105, 105, 112, 104, 115],
    "Roserade": [113, 102, 100, 99, 100, 102],
    "Rotom": [97, 91, 99, 97, 97, 106],
    "Rotom (Fan Form)": [96, 98, 104, 97, 104, 118],
    "Rotom (Frost Form)": [106, 99, 101, 102, 98, 106],
    "Rotom (Heat Form)": [116, 95, 104, 101, 99, 104],
    "Rotom (Mow Form)": [96, 102, 98, 98, 99, 108],
    "Rotom (Wash Form)": [93, 100, 100, 97, 97, 112],
    "Salamence": [106, 109, 103, 100, 110, 119],
    "Samurott": [101, 124, 104, 100, 102, 105],
    "Sandslash": [90, 100, 100, 98, 104, 99],
    "Sawk": [102, 99, 108, 95, 96, 104],
    "Sawsbuck": [104, 99, 103, 98, 99, 99],
    "Sawsbuck (Autumn Form)": [96, 102, 101, 99, 99, 102],
    "Sawsbuck (Summer Form)": [101, 99, 98, 97, 99, 102],
    "Sawsbuck (Winter Form)": [103, 99, 98, 100, 99, 99],
    "Sceptile": [99, 99, 99, 92, 94, 98],
    "Scizor": [112, 99, 99, 108, 98, 116],
    "Scolipede": [108, 96, 96, 96, 97, 99],
    "Scrafty": [102, 99, 117, 101, 97, 102],
    "Seismitoad": [98, 105, 111, 99, 97, 99],
    "Serperior": [100, 102, 98, 92, 93, 94],
    "Sharpedo": [92, 99, 99, 104, 98, 95],
    "Shaymin": [109, 104, 105, 88, 97, 97],
    "Shaymin (Sky Forme)": [108, 106, 100, 102, 101, 100],
    "Shiftry": [106, 99, 99, 95, 95, 97],
    "Shuckle": [82, 79, 74, 63, 78, 88],
    "Sigilyph": [98, 102, 100, 96, 107, 99],
    "Simipour": [96, 105, 98, 98, 99, 100],
    "Simisage": [97, 95, 102, 92, 93, 95],
    "Simisear": [99, 95, 108, 100, 96, 99],
    "Skarmory": [100, 98, 100, 111, 119, 114],
    "Skuntank": [105, 96, 103, 101, 102, 103],
    "Slaking": [114, 126, 128, 115, 110, 154],
    "Slowbro": [98, 118, 102, 99, 114, 102],
    "Slowking": [99, 112, 108, 97, 103, 100],
    "Slurpuff": [94, 92, 96, 93, 101, 99],
    "Snorlax": [107, 102, 118, 110, 102, 108],
    "Solrock": [99, 99, 102, 100, 100, 118],
    "Spiritomb": [99, 99, 101, 95, 96, 99],
    "Staraptor": [104, 100, 102, 114, 115, 112],
    "Starmie": [99, 101, 99, 99, 102, 102],
    "Steelix": [99, 98, 103, 96, 98, 105],
    "Stoutland": [99, 98, 102, 101, 98, 104],
    "Stunfisk": [98, 100, 106, 98, 99, 118],
    "Sudowoodo": [100, 97, 100, 105, 99, 112],
    "Suicune": [103, 122, 113, 106, 117, 122],
    "Swampert": [96, 121, 105, 96, 98, 108],
    "Sylveon": [101, 98, 98, 95, 102, 102],
    "Talonflame": [102, 100, 103, 98, 107, 101],
    "Tangrowth": [100, 106, 99, 92, 101, 103],
    "Tauros": [97, 99, 99, 100, 99, 102],
    "Tentacruel": [99, 110, 101, 100, 99, 100],
    "Terrakion": [113, 104, 108, 106, 99, 162],
    "Throh": [116, 100, 102, 94, 100, 104],
    "Thundurus": [104, 98, 104, 107, 103, 132],
    "Thundurus (Therian Forme)": [110, 100, 102, 106, 107, 142],
    "Togekiss": [108, 99, 102, 102, 104, 103],
    "Tornadus": [101, 107, 98, 105, 107, 120],
    "Tornadus (Therian Forme)": [102, 102, 103, 102, 114, 118],
    "Torterra": [106, 109, 108, 107, 106, 106],
    "Toxicroak": [108, 96, 100, 101, 99, 100],
    "Trevenant": [117, 102, 99, 100, 99, 105],
    "Typhlosion": [100, 99, 107, 102, 103, 121],
    "Tyranitar": [103, 103, 109, 104, 99, 102],
    "Tyrantrum": [104, 101, 112, 109, 100, 154],
    "Umbreon": [98, 98, 101, 92, 98, 99],
    "Unfezant": [99, 97, 94, 100, 104, 104],
    "Unfezant (Female)": [96, 94, 98, 101, 101, 112],
    "Ursaring": [108, 104, 100, 107, 99, 102],
    "Uxie": [102, 102, 101, 97, 107, 102],
    "Vanilluxe": [102, 103, 102, 100, 102, 110],
    "Vaporeon": [100, 132, 104, 102, 100, 106],
    "Venusaur": [115, 109, 101, 97, 99, 101],
    "Victini": [106, 99, 105, 102, 158, 113],
    "Victreebel": [99, 101, 97, 94, 99, 97],
    "Vileplume": [107, 110, 100, 104, 103, 100],
    "Virizion": [109, 103, 98, 90, 94, 93],
    "Volcanion": [125, 138, 125, 129, 104, 126],
    "Volcarona": [113, 97, 104, 102, 110, 114],
    "Wailord": [97, 114, 102, 102, 99, 103],
    "Walrein": [103, 123, 101, 98, 101, 133],
    "Weavile": [106, 97, 97, 102, 94, 105],
    "Weezing": [102, 99, 97, 102, 102, 108],
    "Whimsicott": [95, 99, 95, 88, 95, 96],
    "White Kyurem": [162, 134, 122, 155, 126, 224],
    "Xatu": [98, 98, 94, 98, 103, 100],
    "Xerneas": [122, 109, 110, 106, 134, 116],
    "Yanmega": [97, 97, 90, 96, 98, 101],
    "Yveltal": [113, 120, 165, 149, 129, 168],
    "Zangoose": [100, 99, 102, 98, 99, 102],
    "Zapdos": [102, 101, 102, 106, 108, 138],
    "Zebstrika": [99, 87, 99, 95, 100, 102],
    "Zekrom": [134, 102, 112, 115, 144, 150],
    "Zoroark": [97, 94, 94, 97, 92, 102],
    "Zygarde": [107, 115, 106, 112, 104, 109],
  },
};
