// Only visible labels and current team summaries. Never copy raw page markup.
const findAll=(root,q)=>Array.from(root?.querySelectorAll?.(q)||[]);
const label=el=>(el?.textContent||'').trim().slice(0,70);
function bayLabel(el){
  const copy=el?.cloneNode(true);
  for(const icon of findAll(copy,'.cc-ugth i'))icon.remove();
  return label(copy).replace(/\s+/g,' ');
}
const picLabel=p=>p.title.split(' · ').filter((s,i)=>!i||/^(Lv\.? ?\d+|Shiny|Rank [IV]+)$/i.test(s)).join(' · ').slice(0,70);
const pics=(root,q)=>findAll(root,q).slice(0,6).map(picLabel);
// Only the fight heading. A daily type, taste or Master Ball is often an
// image, and reading the card's full text would include friend names.
function eventSubtitle(name){
  const sub=name.querySelector('small')?.cloneNode(true);
  if(!sub)return '';
  for(const badge of findAll(sub,'.cc-bttype[title]'))badge.replaceWith(badge.title);
  for(const img of findAll(sub,'img[alt]'))img.replaceWith(img.alt+' ');
  return sub.textContent.trim().replace(/\s+/g,' ').slice(0,130);
}
function eventNote(card){
  if(card.querySelector('.cc-btc.cc-btlo'))return 'Check Mac Before Using This Result';
  for(const el of findAll(card,':scope > .cc-btc')){
    const s=label(el);
    if(/^(Open this raid in the game once|No attacks left today|No Pokémon can fight here|The Battle Tower can’t start now|Calc and Apply once this Candy Factory run ends|Today’s \d+ attacks: [\d,. ]+ damage)$/.test(s))return s;
    if(s.startsWith('Could not work it out'))return 'Calculation Failed';
  }
  return '';
}
function eventStatus(header){
  const title=label(header.querySelector('.cc-btname b'));
  const sub=label(header.querySelector('.cc-btname small'));
  const running=header.querySelector('button[data-bt-stop]');
  const queued=label(header.querySelector('button:disabled'))==='Queued';
  if(!title||(!running&&!queued&&title!=='Arceus'&&!/^Open the game.s Event page to load/.test(sub)))return null;
  const subtitle=running?'Running':queued?'Waiting':sub;
  return {action:'',kind:'eventStatus',title,subtitle,disabled:true};
}
function scoreRows(card,event){
  // Wide rows are alternate move bans. Tower has scores without Pokémon.
  return findAll(card,':scope > .cc-btg > .cc-btk').filter(k=>
    k.querySelector(event?'.cc-btp, .cc-btpct':'.cc-btpct')&&
    (!event||!k.nextElementSibling?.matches('.cc-btw'))).slice(0,4);
}
function readScore(row,event){
  const team=row.nextElementSibling;
  const members=findAll(team,'.cc-pic[title]').slice(0,event==='bloc'?10:6);
  const split=members.findIndex(p=>p.classList.contains('cc-btsep'));
  // If SeaL ever changes its ally divider, do not guess which copies the
  // player owns or offer to save a team with ambiguous membership.
  const own=split<0?members.length:split;
  return {title:label(row.querySelector('.cc-btl')),score:label(row.querySelector('.cc-btpct, .cc-btp')),
    wins:label(row.querySelector('.cc-btof')),time:label(row.querySelector('.cc-btt')),
    ...(event==='raid'?{own:own<=2?own:null}:{}),
    icons:members.map(portrait),team:members.map(picLabel)};
}
function megaSteps(card,key,menu){
  const id=key.split(':')[1];
  for(const btn of findAll(card,':scope > .cc-seg > button[data-bt-mstep]')){
    const [boss,step]=btn.dataset.btMstep.split(':');
    if(id!==boss||!/^[1-7]$/.test(step)||btn.dataset.btMstep!==id+':'+step)continue;
    menu.push({action:'step:'+key+':'+step,parent:'calc:'+key,title:label(btn),btn,
      selected:btn.classList.contains('cc-sel'),disabled:btn.disabled||!visible(btn),done:!!btn.querySelector('svg')});
  }
}
// The game calls the Event tab "raid". Opening it loads the daily cards.
// Never substitute a raid's draw, reroll, team or start button for navigation.
function eventNavigation(menu){
  if(findAll(document,'dialog[open],.modal.open,#evt-pick.open,[aria-modal="true"]').some(visible))return;
  const hub=document.querySelector('#screen-raid.active #raid-root');
  if(hub?.querySelector('.rh-pn'))return;
  const btn=hub?oneButton(hub,'.rh-home button.rh-hb[data-raid-page="chroma"]'):
    oneButton(document,'#tabs button[data-screen="raid"]:not(.locked)');
  if(!btn||btn.matches('[data-raid-draw],[data-raid-reroll],[data-raid-go],[data-raid-edit]'))return;
  menu.push({btn,action:hub?'event:raids':'event:open',title:hub?'Open Shiny Raids':'Open Events on Mac',disabled:false});
}
let offers=new Map();
function panelData(panel,view){
  portraits={};portraitSize=0;
  const next=new Map();
  const menu=[];
  const add=(type,btn,value)=>{
    const action=type+':'+value;
    if(!permitted(action))return;
    const item={action,title:label(btn),selected:btn.classList.contains('cc-sel'),disabled:btn.disabled,btn};
    const event=type==='calc'&&eventKind(value);
    if(type==='calc'){
      const card=btn.closest('.cc-bt');
      const name=card?.querySelector('.cc-bth .cc-btname');
      if(!name||card.querySelector('.cc-draw'))return;
      item.title=label(name.querySelector('b'));
      item.subtitle=event?eventSubtitle(name):label(name.querySelector('small'));
      item.scores=scoreRows(card,event).map(k=>readScore(k,event));
      if(event){
        item.note=eventNote(card);
        item.disabled||=!visible(btn)||btn.getAttribute('aria-disabled')==='true';
        if(event==='mraid')megaSteps(card,value,menu);
      }
    }
    menu.push(item);
    if(type==='calc'){
      const card=btn.closest('.cc-bt');
      if(card.querySelector('.cc-btc.cc-btlo'))return;
      if(event&&(event==='tower'||value.endsWith(':ahead')||/\b(?:Done|Caught) today\b|\b0 left today\b/i.test(item.subtitle)))return;
      // SeaL toggles queue membership. Only expose the add direction for a
      // matching Elite shiny catch card, never a generic Dex or run control.
      const catchId=/^elite:([1-9]\d*):c2$/.exec(value)?.[1];
      if(catchId&&item.title){
        const header=btn.closest('.cc-bth');
        const adds=findAll(header,':scope > button.cc-qadd[data-cx-add]');
        const plus=adds[0],pressed=plus?.getAttribute('aria-pressed');
        if(adds.length===1&&plus.dataset.cxAdd===catchId&&visible(plus)&&
           ['true','false'].includes(pressed)&&plus.classList.contains('cc-in')===(pressed==='true')&&
           findAll(panel,'button[data-cx-add="'+catchId+'"]').length===1){
          const selected=pressed==='true';
          const disabled=selected||plus.disabled||panel.querySelector('.cc-statebar')?.dataset.state!=='off';
          const stamp=JSON.stringify(['hunt',action,item.title,item.subtitle,selected,disabled]);
          const token=offers.get(stamp)||'hunt:'+crypto.randomUUID();
          next.set(stamp,token);
          menu.push({action:token,title:'Hunt',parent:action,selected,disabled,btn:plus});
        }
      }
      // Only the ordinary Best row. Exclude move bans, trained teams and restore.
      const picks=findAll(card,'.cc-btg > .cc-bte > button[data-bt-apply]:not([data-bt-which]):not([data-bt-bans])');
      const pick=picks[0],team=pick?.parentElement.previousElementSibling;
      if(picks.length!==1||pick.disabled||btn.disabled||pick.dataset.btApply!==value||
        !team?.matches('.cc-ugsp')||!team.previousElementSibling?.matches('.cc-btk'))return;
      const row=scoreRows(card,event).indexOf(team.previousElementSibling);
      if(!item.scores[row]?.team.length)return;
      if(event&&(item.disabled||!visible(pick)||pick.getAttribute('aria-disabled')==='true'||
          event==='raid'&&!item.scores[row].own||
          findAll(team,'.cc-pic').length!==item.scores[row].team.length||
          team.querySelector('.cc-btout,.cc-btcut')||item.scores[row].team.some(x=>!x)))return;
      const borrowed=Array.from(team.querySelectorAll('.cc-pic[title]')).some(p=>/lent|borrow/i.test(p.title)||p.querySelector('.cc-lentb'));
      const stamp=JSON.stringify([value,item.title,item.subtitle,item.scores.map(s=>[s.team,s.score,s.own]),row,borrowed]);
      const token=offers.get(stamp)||'apply:'+crypto.randomUUID();
      next.set(stamp,token);
      menu.push({action:token,title:'Apply',borrowed,parent:action,row,disabled:false,btn:pick});
    }
  };
  if(view==='battle'){
    for(const b of findAll(panel,'button[data-bt-view]'))add('group',b,b.dataset.btView);
    for(const b of findAll(panel,'button[data-bt-reg]'))add('region',b,b.dataset.btReg);
    const events=menu.some(m=>m.action==='group:raid'&&m.selected);
    const single=!menu.some(m=>m.action.startsWith('group:'));
    for(const header of findAll(panel,'.cc-bt > .cc-bth')){
      if(header.parentElement.querySelector('.cc-draw'))continue;
      const b=header.querySelector('button[data-bt-calc]');
      if(b)add('calc',b,b.dataset.btCalc);
      else if(events||single){
        const status=eventStatus(header);
        if(status)menu.push(status);
      }
    }
    if(events||single&&menu.some(m=>m.kind==='eventStatus'||m.action.startsWith('calc:')&&eventKind(m.action.slice(5))))
      eventNavigation(menu);
  }
  fightOffer(menu);
  if(view==='battle')offerCurrentTeams(menu,next);
  addSimulation(view==="battle"?panel:null,menu);
  const bays=[];
  if(view==='mine')for(const bay of findAll(panel,'.cc-ugbay')){
    const team=pics(bay,'.cc-ugmem[title]');
    if(team.length||label(bay.querySelector('.cc-ugd'))==='Free')bays.push({title:bayLabel(bay.querySelector('.cc-ughd > b:first-child')),
      state:label(bay.querySelector('.cc-ugd')),team});
  }
  offers=next;
  return {menu,bays};
}

// Keep SeaL's Pokémon IDs on the Mac. Invalidate all old targets if the
// selected fight, slot, options, or picker order changes between reports.
let simSignature='',simGeneration=0;
function addSimulation(panel,menu){
  const controls=[];
  for(const toggle of findAll(panel,'.cc-bt .cc-try button[data-try-open]')){
    const key=toggle.dataset.tryOpen;
    if(!calculable(key)||! /^(elite|zone|league|mraid|wbz):/.test(key))continue;
    if(eventKind(key)&&!menu.some(m=>m.action==='calc:'+key&&!m.disabled))continue;
    const root=toggle.closest('.cc-try');
    const expanded=toggle.getAttribute('aria-expanded')==='true';
    const parent='calc:'+key;
    const title=label(toggle.closest('.cc-bt').querySelector('.cc-btname b'));
    const add=(btn,kind,caption,selected)=>controls.push({
      btn,parent,kind,title:caption.slice(0,70),selected,disabled:btn.disabled,
      subtitle:kind==='open'?title:''
    });
    add(toggle,'open','Custom Simulation',expanded);
    if(!expanded)continue;
    const first=controls.at(-1);
    first.stats=findAll(root,'.cc-tryfigs > div').slice(0,4).map(d=>
      findAll(d,'small,b').map(label).filter(Boolean).join(' · ').slice(0,70));
    first.note=label(root.querySelector('.cc-tryed > small'));
    first.running=!!root.querySelector('.cc-bar:not([hidden])');
    first.training=findAll(root,'.cc-tryfinds li').slice(0,16).map(li=>
      findAll(li,'.cc-btname b,.cc-btname small,.cc-btk b,.cc-btt,.cc-tryc').map(label).filter(Boolean).join(' · ').slice(0,150));
    first.progress=label(root.querySelector('.cc-tryact .cc-btc'));
    for(const b of findAll(root,'button[data-try]')){
      const kind=b.dataset.try;
      if(!['slot','take','pick','drop','undo','back','page','rank','up','dn','full','shiny','reset','box','find','stop','have','clear','use'].includes(kind))continue;
      const caption=['slot','take'].includes(kind)?b.title:label(b)||b.getAttribute('aria-label');
      if(!caption)continue;
      add(b,kind,caption,b.getAttribute('aria-pressed')==='true');
      const c=controls.at(-1);
      if(kind==='slot'||kind==='take')c.icon=portrait(b);
      if(kind==='slot'){
        const stats=findAll(root,'.cc-trydoes > div')[Number(b.dataset.tv)];
        c.subtitle=findAll(stats,'b,small').map(label).join(' · ').slice(0,70);
      }
      if(kind==='use')c.trainingIndex=findAll(root,'.cc-tryfinds li').indexOf(b.closest('li'));
      if(kind==='use')c.subtitle=label(b.closest('li')?.querySelector('.cc-btname b'));
    }
  }
  const sig=JSON.stringify(controls.map(c=>[c.parent,c.kind,c.btn.dataset.tv,c.title,c.selected,c.disabled,c.note,c.kind==='use'?c.subtitle:null,c.training]));
  if(sig!==simSignature){simSignature=sig;simGeneration++}
  controls.forEach((c,i)=>menu.push({...c,action:'sim:'+simGeneration+':'+i}));
}

// Mirror only already-rendered SeaL Pokémon images. No sprite URLs leave Chrome.
const thumbs=new WeakMap();
let portraits={},portraitSize=0;
function portrait(pic){
  const img=pic?.querySelector('img[data-spr]');
  const match=/^assets\/pokemon\/(shiny\/)?(\d{1,8})\.png$/.exec(img?.dataset.spr||'');
  if(!match||!img.complete||!img.naturalWidth||!img.naturalHeight)return '';
  const key=(match[1]?'s':'p')+match[2];
  if(portraits[key])return key;
  if(portraitSize>230000)return '';
  try{
    let entry=thumbs.get(img);
    if(!entry||entry.key!==key||entry.src!==img.currentSrc){
      const c=document.createElement('canvas');c.width=c.height=64;
      const ctx=c.getContext('2d'),scale=60/Math.max(img.naturalWidth,img.naturalHeight);
      const w=Math.round(img.naturalWidth*scale),h=Math.round(img.naturalHeight*scale);
      ctx.imageSmoothingEnabled=scale<1;
      ctx.drawImage(img,Math.floor((64-w)/2),Math.floor((64-h)/2),w,h);
      entry={key,src:img.currentSrc,data:c.toDataURL('image/png')};
      thumbs.set(img,entry);
    }
    if(entry.data.length>25000)return '';
    portraits[key]=entry.data;portraitSize+=entry.data.length;
    return key;
  }catch{return ''}
}

// Mirror only the Hunt list. Never read tooltips, storage or other sortable lists.
let queueStamp='',queueToken='';
function huntQueue(panel,view){
  if(view!=='queue'){queueStamp='';return null}
  const list=panel.querySelector('.cc-body ol.cc-q');
  const rows=findAll(list,':scope > li.cc-qi[data-qi]');
  const entries=rows.map(li=>{
    const raw=label(li.querySelector('.cc-qn b'));
    const count=label(li.querySelector('.cc-every b'));
    return {name:raw.replace(/^shiny\s+(.+)/i,'$1 ✦').slice(0,70),
      detail:label(li.querySelector('.cc-qn small')),active:li.classList.contains('cc-active'),
      count:/^[\d., ]+$/.test(count)?count:'',unit:label(li.querySelector('.cc-every small'))};
  });
  const mode=panel.querySelector('.cc-autocard .cc-mode');
  const choice=mode?.querySelector('button.cc-sel[aria-pressed="true"]')?.dataset.mode;
  const paused=mode?.classList.contains('cc-paused');
  const power=oneButton(panel,'.cc-statebar button[data-power]');
  const state=panel.querySelector('.cc-statebar')?.dataset.state;
  const running=choice==='queue'&&!paused&&power?.dataset.label?.startsWith('true:');
  const off=choice==='off'&&state==='off';
  const resume=choice==='queue'&&paused&&state==='paused';
  const status=running?'Running':resume?'Paused':off?'Off':'Check Mac';
  const warning=panel.querySelector('[data-risk]')?.hidden!==true;
  const complete=!!list&&rows.length===list.children.length&&rows.length<=200&&
    rows.every((li,i)=>entries[i].name&&/^\d+$/.test(li.dataset.qi)&&li.querySelector('button.cc-grip'));
  const action=running?'pause':!warning&&complete&&entries.length&&power?.dataset.label?.startsWith('false:')&&
    (off||resume)?'play':'';
  const sortable=complete&&(off||resume);
  // Bind each command to the order, mode and action. Counters may change between reports.
  const stamp=JSON.stringify([status,action,sortable,warning,rows.map((li,i)=>[li.dataset.qi,entries[i].name,entries[i].detail])]);
  if(stamp!==queueStamp){queueToken=crypto.randomUUID();queueStamp=stamp}
  return {data:{token:queueToken,status,action,warning,sortable,entries:entries.slice(0,200),limited:rows.length>200},rows,power};
}
function editQueue(panel,view){
  const q=huntQueue(panel,'queue');
  if(!q||!queuePermitted(q.data,view))return false;
  const [,,op,index]=view.split(':');
  queueStamp='';
  if(op==='play'||op==='pause'){
    q.power.click();
    return true; // Only the next status report confirms the change.
  }
  const grip=q.rows[+index].querySelector('button.cc-grip');
  if(!grip||!visible(grip)||grip.disabled)return false;
  grip.dispatchEvent(new KeyboardEvent('keydown',{key:op==='up'?'ArrowUp':'ArrowDown',bubbles:true,cancelable:true}));
  return true;
}
