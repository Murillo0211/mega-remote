// ==UserScript==
// @name         Mega Remote · Mac Bridge
// @namespace    Murillo0211.mega-remote
// @version      0.8.6
// @updateURL    http://127.0.0.1:47321/mega-bridge.meta.js
// @downloadURL  http://127.0.0.1:47321/mega-bridge.user.js
// @description  Share collection and Bag totals with your private Mega Remote. Use SeaL, Day Care and opt-in training controls.
// @match        https://pokecatch-online.app/*
// @connect      127.0.0.1
// @grant        GM_xmlhttpRequest
// @run-at       document-idle
// @noframes
// ==/UserScript==
(()=>{
'use strict';
// INSERT PLANNER
const url='http://127.0.0.1:47321/bridge';
const client=crypto.randomUUID();
// INSERT PANEL
// Keep the applied copy IDs in Chrome. Navigation never presses a fight button.
let applied=null;
function fightTeam(key,snapshot){
  try{
    const ids=(snapshot?snapshot.save:JSON.parse(localStorage.getItem('gachamon-save-v1')))?.eventTeams?.[key];
    if(Array.isArray(ids)&&ids.length&&ids.length<=(key==='bloc'?10:6)&&new Set(ids).size===ids.length&&
      ids.every(id=>typeof id==='string'&&id.length||Number.isSafeInteger(id)))return JSON.stringify(ids);
  }catch{}
  return null;
}
function eventBinding(card,row,snapshot){
  const {action:parent,title,subtitle}=card,score=card.scores[row];
  const [,event,id,date,step]=parent.split(':');
  const key={raid:'raid:'+id,bloc:'bloc',candy:'candy',mraid:'zone:'+id,wb:'wb',wbz:'zone:493'}[event];
  if(!key||parent.endsWith(':ahead'))return null;
  const ids=fightTeam(key,snapshot);
  if(!ids)return null;
  return {parent,row,key,ids,event,id,date,tier:step==='c2'?'6':step,own:score.own,
    title,subtitle,team:score.team,until:Date.now()+180000,stage:null};
}
function rememberFight(parent,row,menu){
  const match=/^calc:(?:elite:(\d+):([1-5])|zone:(\d+)|league:([a-z]+):([1-5]))$/.exec(parent);
  const card=menu.find(m=>m.action===parent),score=card?.scores[row];
  if(!score?.team.length)return;
  if(eventKind(parent.slice(5))){
    const f=eventBinding(card,row);
    if(f&&!eventTeamProblem(f))applied=f;
    return;
  }
  if(!match)return;
  const [,elite,t,zone,league,lt]=match,id=elite||zone||league;
  if(league&&!regions.includes(league))return;
  const region=league||menu.find(m=>m.selected&&m.action.startsWith('region:'))?.action.slice(7);
  const key=(league?'league:':'zone:')+id;
  const ids=fightTeam(key);
  if(!ids||JSON.parse(ids).length!==score.team.length)return;
  applied={parent,row,key,ids,region,id,league,tier:t||lt||'',title:card.title,subtitle:card.subtitle,
    team:score.team,until:Date.now()+180000,stage:null};
}
const oneButton=(root,selector)=> {
  const buttons=findAll(root,selector).filter(b=>visible(b)&&!b.disabled&&b.getAttribute('aria-disabled')!=='true');
  return buttons.length===1?buttons[0]:null;
};
// The Applied mark belongs to SeaL. Check the saved copies independently on
// the Mac, including their order and form, before offering a game control.
function eventTeamProblem(f,snapshot={}){
  const changed='Team Changed · Recalc';
  try{
    const save=snapshot.save||JSON.parse(localStorage.getItem('gachamon-save-v1'));
    const ids=save.eventTeams[f.key];
    if(JSON.stringify(ids)!==f.ids)return changed;
    if(!save.adv)return 'Check Game on Mac';
    if(save.candy?.run||save.candyRun?.run)return 'Candy Factory Run in Progress';
    if(save.adv.zone||save.adv.event||save.adv.raid||save.adv.league||save.adv.tower||save.adv.battle)
      return 'Battle in Progress';
    const day={raid:f.date,bloc:f.id,candy:f.id}[f.event];
    if(day&&day!==parisDate.format(new Date()))return 'Event Day Changed · Recalc';
    if(f.current&&f.event==='mraid'){
      // MegaRaid.weekKey uses the Tuesday of the current Paris week.
      const week=new Date(parisDate.format(new Date())+'T12:00:00Z');
      week.setUTCDate(week.getUTCDate()-(week.getUTCDay()+5)%7);
      if(f.date!==week.toISOString().slice(0,10))return 'Raid Week Changed · Recalc';
    }
    if(f.event==='wb'&&save.wb?.pick!==f.id+':'+f.date)return changed;
    const own=f.event==='raid'?f.own:f.team.length;
    if(!own||ids.length<own||ids.length>f.team.length)return changed;
    const roster=snapshot.roster??=new Map(collection(save).mons.map(m=>[m.key,m]));
    return ids.every((id,i)=>{
      const m=roster.get(id);
      if(i>=own)return !m; // Borrowed copies are verified against the ally portraits below.
      if(!m?.home)return false;
      const label=[m.n+' Lv.'+m.l,m.s&&'Shiny',m.r&&'Rank '+ranks[m.r]].filter(Boolean).join(' · ');
      return label===f.team[i];
    })?'':changed;
  }catch{return 'Check Saved Team on Mac'}
}
// After a recalculation SeaL can show just Now with a small Best marker.
// An unmarked Now row alone is not evidence of an equipped recommendation.
const eventFinished=card=>/\b(?:Done|Caught) today\b|\b0 left today\b/i.test(card.subtitle);
function currentRow(card,menu){
  const event=currentEvent(card.action);
  if(!event||card.disabled||card.note||eventFinished(card)||
     menu.filter(m=>m.action===card.action).length!==1)return -1;
  const root=card.btn.closest('.cc-bt');
  // Low odds also use cc-btlo. Only a warning, cut or away member invalidates the team.
  if(root.querySelector('.cc-btc.cc-btlo,.cc-btcut,.cc-btout,[data-bt-apply],[data-bt-stop]'))return -1;
  if(event==='mraid'){
    const steps=menu.filter(m=>m.parent===card.action&&m.action.startsWith('step:'));
    const stage=card.action.split(':').pop();
    const next=steps.find(m=>!m.done);
    if(!next?.selected||next.disabled||steps.filter(m=>m.selected).length!==1||
       !next.action.endsWith(':'+(stage==='c2'?'6':stage)))return -1;
  }
  const rows=scoreRows(root,event);
  // Accept one Now or Best row, or a Now/Best comparison with Applied on Best.
  if(rows.length>2||rows.length===2&&(card.scores[0].title!=='Now'||card.scores[1].title!=='Best'))return -1;
  const i=rows.length-1,score=card.scores[i];
  if(!score?.team.length||score.team.some(x=>!x)||event==='raid'&&score.own!==2)return -1;
  const team=rows[i].nextElementSibling,end=team?.nextElementSibling;
  if(!team?.matches('.cc-ugsp')||!end?.matches('.cc-bte')||
     findAll(team,'.cc-pic').length!==score.team.length)return -1;
  const mark=end.firstElementChild;
  if(!mark||end.children.length!==1||!visible(mark))return -1;
  const now=i===0&&score.title==='Now';
  if(now&&mark.matches('.cc-btc')&&label(mark)==='Best')return i;
  return (now||score.title==='Best')&&mark.matches('.cc-done')&&label(mark)==='Applied'?i:-1;
}
// Share the roster for one panel read only. Each tap re-reads the panel and
// save. The token binds the exact copies and raid split without sharing IDs.
const currentTeams=new WeakMap();
function offerCurrentTeams(menu,next){
  let snapshot;
  for(const card of menu.filter(m=>currentEvent(m.action))){
    if(applied?.parent===card.action||card.disabled||card.note||eventFinished(card))continue;
    const row=currentRow(card,menu);
    if(row<0){
      if(card.scores.length===1&&card.scores[0].title==='Now')
        card.note=currentEvent(card.action)==='mraid'?'Check Current Raid Stage · Recalc':'Current Team Unverified · Recalc';
      continue;
    }
    if(!snapshot){
      try{snapshot={save:JSON.parse(localStorage.getItem('gachamon-save-v1'))}}
      catch{snapshot={save:null}}
    }
    const f=eventBinding(card,row,snapshot);
    if(!f){card.note='Check Saved Team on Mac';continue}
    f.current=true;
    const problem=eventTeamProblem(f,snapshot);
    if(problem){card.note=problem;continue}
    const stamp=JSON.stringify(['current',f.parent,row,f.title,f.subtitle,f.team,f.own,f.ids]);
    const action=offers.get(stamp)||'current:'+crypto.randomUUID();
    next.set(stamp,action);
    const item={action,title:'Use Current Team',parent:f.parent,row,disabled:false};
    currentTeams.set(item,f);
    menu.push(item);
  }
}
// Each step permits one visible control. A second dialog, a different event,
// or a second button with the same role makes the current step unavailable.
function eventButton(root,selector,attrs){
  const buttons=findAll(root,selector);
  if(buttons.length!==1)return null;
  const b=buttons[0];
  return visible(b)&&!b.matches('.locked,:disabled,[aria-disabled="true"]')&&
    Object.keys(b.dataset).every(k=>attrs.includes(k))?b:null;
}
function eventPortraits(root,selector,team){
  const slots=findAll(root,selector);
  return slots.length===team.length&&slots.every((slot,i)=>{
    const imgs=findAll(slot,'.sprbox img[data-id]');
    if(imgs.length!==1||!visible(slot))return false;
    const src=/^(?:\.\/)?assets\/pokemon\/(shiny\/)?(\d+)\.png(?:\?.*)?$/.exec(imgs[0].getAttribute('src')||'');
    const name=team[i].split(' Lv.')[0];
    return src&&src[2]===imgs[0].dataset.id&&NAMES.get(src[2])===name&&
      !!src[1]===team[i].split(' · ').includes('Shiny');
  });
}
function eventStart(f,page){
  if(f.event==='raid'){
    const rows=findAll(page,'.rc-det[data-rc="'+f.id+'"]');
    const row=rows[0];
    if(rows.length!==1||row.matches('.done,.run')||label(row.querySelector('.ttl h3'))!==f.title)return null;
    const mine=eventButton(row,'button.rc-grp[data-raid-edit="'+f.id+'"]',['raidEdit']);
    const slots='.rc-mon:not(.free)';
    if(!mine||!eventPortraits(mine,slots,f.team.slice(0,f.own))||
       !eventPortraits(row,'.rc-team .rc-grp[data-raid-lend="'+f.id+'"] '+slots,f.team.slice(f.own))||
       findAll(row,'.rc-team .lent '+slots).length!==JSON.parse(f.ids).length-f.own)return null;
    return eventButton(row,'.mp-act button.mp-go[data-raid-go="'+f.id+'"]',['raidGo']);
  }
  if(f.event==='bloc'){
    const src=page.querySelector('.bb-boss img')?.getAttribute('src')||'';
    const boss=/^assets\/pokemon\/(?:(?:art|anim)\/)?(?:still\/)?(\d+)\.(?:gif|png)(?:\?.*)?$/.exec(src);
    if(!boss||NAMES.get(boss[1])!==f.title||!eventPortraits(page,'.bb-tiles .bb-tile:not(.free)',f.team))return null;
    return eventButton(page,'.bb-res button.mp-go[data-bb-go]',['bbGo']);
  }
  if(f.event==='candy'){
    // Resume shares data-cr-go. It also has a Stop button and no editable team.
    if(page.querySelector('[data-cr-stop],[data-cr-follow],.cr-start .on:not([data-cr-from="1"])')||
       !eventPortraits(page,'.cr-slots button.cr-slot[data-cr-team]:not(.free)',f.team))return null;
    return eventButton(page,'.cr-act button.mp-go[data-cr-go]',['crGo']);
  }
  if(f.event==='mraid'){
    const tier='[data-mr-tier="'+f.tier+'"]';
    const team=eventButton(page,'button.lz-mons[data-mr-team="'+f.id+'"]'+tier,['mrTeam','mrTier']);
    if(!team||!eventPortraits(team,'.lz-mon:not(.free)',f.team))return null;
    return eventButton(page,'.mp-act button.mp-go[data-mr-go="'+f.id+'"]'+tier,['mrGo','mrTier']);
  }
  if(f.event==='wb'||f.event==='wbz'){
    const capture=f.event==='wbz';
    const team=capture?eventButton(page,'.wb-capv button.lz-mons[data-wbz-team]',['wbzTeam']):
      eventButton(page,'.wb-atkteam button.lz-mons[data-wb-pick]',['wbPick']);
    if(!team||!eventPortraits(team,'.lz-mon:not(.free)',f.team))return null;
    if(capture)return eventButton(page,'.wb-capv .mp-act button.mp-go[data-wbz-go]',['wbzGo']);
    const left=Number(/\b(\d+) left today\b/.exec(f.subtitle)?.[1]);
    if(!left||findAll(page,'.wb-res .wb-atk .pips .on').length!==left)return null;
    return eventButton(page,'.wb-res button.mp-go[data-wb-atk]',['wbAtk']);
  }
  return null;
}
function eventStep(f){
  const tab={raid:'chroma',bloc:'bloc',candy:'candy',mraid:'mega',wb:'wb',wbz:'wb'}[f.event];
  const root=document.querySelector('#screen-raid.active #raid-root');
  const panel=root?.querySelector(':scope > .rh-pn');
  const dialog=panel?.querySelector('.rh-pane[role="dialog"]');
  if(document.body.classList.contains('titled')||
     findAll(document,'dialog[open],.modal.open,.cl-modal,.cl-wiped,#evt-pick.open,[role="dialog"],[aria-modal="true"],input[type="password"]').some(el=>el!==dialog&&visible(el)))return null;
  if(!['off','paused'].includes(document.querySelector('#cc-panel .cc-statebar')?.dataset.state))return ['Pause SeaL First',null];
  if(!root)return ['Open Events on Mac',eventButton(document,'#tabs button[data-screen="raid"]',['screen'])];
  if(!panel){
    const home=root.querySelector('.rh-home');
    if(tab==='mega')return ['Open Mega Raid',eventButton(home,'.rh-hb.mr.tap:not(.next)[data-raid-drawer="mega"]',['raidDrawer'])];
    if(tab==='wb')return ['Open World Boss',eventButton(home,'button.rh-hb.wb[data-wb-go]',['wbGo'])];
    const title={chroma:'Open Shiny Raids',candy:'Open Candy Factory',bloc:'Open Pokéblock Boss'}[tab];
    return [title,eventButton(home,'button.rh-hb[data-raid-page="'+tab+'"]',['raidPage','glintFade'])];
  }
  const current=panel.dataset.pn;
  if(!['chroma','bloc','candy','mega','wb'].includes(current))return null;
  const page=dialog?.querySelector('.rh-pn-box#'+current+'-root');
  if(!page||!visible(page))return null;
  if(current!==tab)return ['Back to Events',eventButton(page,'button.rh-pn-x[data-raid-close]',['raidClose'])];
  return ['Start Fight',eventStart(f,page)];
}
function fightStep(f){
  if(findAll(document,'dialog[open],.modal.open,#evt-pick.open,[aria-modal="true"]').some(visible))return null;
  const map=document.querySelector('#screen-map.active');
  if(!map)return ['Open Map',oneButton(document,'#tabs [data-screen="map"]')];
  if(f.region&&!map.querySelector('.rg.active[data-rg="'+f.region+'"]'))
    return ['Select Region',oneButton(map,'.rg.open[data-rg="'+f.region+'"]:not([data-depart])')];
  const row='button.mp-row[data-ch="'+(f.league?'L':'Z'+f.id)+'"]';
  if(!map.querySelector(row+'.sel'))return ['Select Opponent',oneButton(map,row)];
  const team=oneButton(map,f.league?'button[data-lg-team="'+f.id+'"]':'button[data-lz-team="'+f.id+'"]:not([data-lz-chroma])');
  if(!team||!f.league&&(team.dataset.lzTier||'')!==f.tier||team.querySelector('.lz-away'))return null;
  const names=findAll(team,'.lz-mon[title]').map(b=>b.title.trim());
  if(names.length!==f.team.length||names.some((n,i)=>n!==f.team[i].split(' · ')[0].replace(/\s+Lv\.?\s*\d+.*$/i,'')))return null;
  const btn=oneButton(map,f.league?'button.mp-go[data-league="'+f.id+'"]':'button.mp-go[data-zone="'+f.id+'"]');
  if(!btn||(btn.dataset.tier||'')!==f.tier)return null;
  return ['Start Fight',btn];
}
function fightOffer(menu){
  const f=applied;
  if(!f)return;
  const card=menu.find(m=>m.action===f.parent);
  const end=findAll(card?.btn.closest('.cc-bt'),'.cc-btg > .cc-bte')[f.row];
  if(Date.now()>f.until||(f.event?eventTeamProblem(f):fightTeam(f.key)!==f.ids)||!card||card.disabled||card.title!==f.title||card.subtitle!==f.subtitle||
     JSON.stringify(card.scores[f.row]?.team)!==JSON.stringify(f.team)||
     (f.current?currentRow(card,menu)!==f.row||card.scores[f.row].own!==f.own:!end?.querySelector('.cc-done'))||
     card.btn.closest('.cc-bt').querySelector('.cc-btc.cc-btlo,.cc-btcut,.cc-btout')){
    applied=null;return;
  }
  const [title,btn]=(f.event?eventStep(f):fightStep(f))||[];
  const stage=btn||title==='Pause SeaL First'?title:f.event?'Check Mac Event':'Check Mac Map';
  if(stage!==f.stage){
    f.stage=stage;
    f.action=(stage==='Start Fight'?'fight:':'map:')+crypto.randomUUID();
  }
  menu.push({action:f.action,parent:f.parent,row:f.row,title:stage,disabled:!btn,btn});
}

let ack=null,active=false,calculation=null;
function scoreKey(item){
  return JSON.stringify(item.scores.map(({score,wins,team,time})=>[score,wins,team,time]));
}
// A one-use handoff between two documents in the same tab. The server must
// also have an outstanding phone reload before authorizing a title click.
const reloadKey='mega-remote.reload';
function takeReload(){
  try{
    const raw=sessionStorage.getItem(reloadKey);
    if(!raw)return null;
    sessionStorage.removeItem(reloadKey);
    const ticket=JSON.parse(raw);
    if(performance.getEntriesByType('navigation')[0]?.type==='reload'&&
       typeof ticket.id==='string'&&Number.isFinite(ticket.until)&&
       Date.now()<ticket.until&&ticket.until<=Date.now()+90000)return ticket;
  }catch{}
  return null;
}
let ticket=takeReload(),entry=null;
function visible(el){
  if(!el.getClientRects().length||el.closest('[hidden],[inert],[aria-hidden="true"]'))return false;
  const css=getComputedStyle(el);
  return css.visibility==='visible'&&Number(css.opacity)>0;
}
function continueTitle(until){
  let pressed=false;
  entry='Waiting for Title';
  function finish(state){entry=state;send()}
  function inspect(){
    if(Date.now()>=until)return finish('Check Mac · Entry Timed Out');
    if(document.querySelector('.cl-wiped,.cl-modal')||
       Array.from(document.querySelectorAll('.modal,dialog[open],[role="dialog"],[aria-modal="true"],input[type="password"]')).some(visible))
      return finish('Check Mac · Prompt Open');
    const titled=document.body?.classList.contains('titled');
    if(pressed&&!titled)return finish('Title Closed');
    if(titled&&!pressed){
      const buttons=Array.from(document.querySelectorAll('.title-fx button.ti-go')).filter(visible);
      if(buttons.length>1)return finish('Check Mac · Multiple Choices');
      const b=buttons[0];
      if(b&&!b.disabled&&!b.matches(':disabled,[aria-disabled="true"]')){
        if(!/^(continue|continuer)$/i.test(b.textContent.trim()))return finish('Check Mac · No Continue');
        const r=b.getBoundingClientRect();
        if(b.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))){
          pressed=true;
          entry='Continue Pressed';
          b.click();
        }
      }
    }
    setTimeout(inspect,500);
  }
  setTimeout(inspect,0);
}
// Narrow, optional battle fields. No save, friend names, raw copy IDs or dice.
const simRegions=/* INSERT REGIONS */[];
const simForms=/* INSERT FORMS */{};
function simReport(save,mons){
  const stats=['atk','def','spa','spd','spe'];
  const brief=m=>{
    const row={id:m.id};
    if(m.taste){
      row.up=Object.fromEntries(stats.filter(k=>Number.isFinite(m.taste.up?.[k])).map(k=>[k,m.taste.up[k]]));
      if(stats.includes(m.taste.h))row.down=m.taste.h;
    }
    if(Array.isArray(m.ban))row.ban=m.ban.filter(k=>typeof k==='string'&&/^[a-z0-9-]{1,40}$/.test(k)).slice(0,40);
    return row;
  };
  const index=new Map();
  for(const v of [...array(save.mons??save.mz?.m),...array(save.under?.slots).flatMap(s=>array(s?.mons))]){
    if(!v)continue;
    const m=Array.isArray(v)?{...v[7],uid:v[0],id:v[1]}:v;
    if(Number.isSafeInteger(m.id))index.set(m.uid,brief(m));
  }
  const caught=new Set();
  for(const [id,v] of Object.entries(save.dex||{})){
    if(Array.isArray(v)?save.mz?.dx===1&&v[3]:v?.shiny)caught.add(simForms[id]??Number(id));
  }
  const bonus=save.dex&&typeof save.dex==='object'&&!Array.isArray(save.dex)?
    simRegions.map(ids=>Math.floor(10*ids.filter(id=>caught.has(id)).length/ids.length)):null;
  const loans=Object.values(save.fl?.copies||{}).filter(m=>m?.lent&&Number.isSafeInteger(m.id)&&
    Number.isInteger(m.level)&&Number.isInteger(m.rank??0)).slice(0,48).map(m=>({...brief(m),
      l:m.level,r:m.rank??0,s:!!m.shiny,bonus:Number.isFinite(m.sb)?Math.round(m.sb*50):null}));
  return {details:mons.map(m=>index.get(m.key)??null),loans,bonus,speed:Number.isFinite(save.adv?.speed)?save.adv.speed:null,auto:save.autoSwitch!==false};
}
const keys=new Map();
function copyKey(m){
  if(!keys.has(m.key))keys.set(m.key,keys.size+1);
  return keys.get(m.key);
}
// Only offer individual controls from the game's own Underground screen.
// A picker belongs to us only if we opened it from a specific idle bay.
let picker=null,ugStamp='',ugToken='',ugTargets=new Map();
const parisDate=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Paris'});
// A game prompt can follow a single, user-confirmed Start. Only the warning
// about leaving the active party is supported, and only for that same start.
let departure=null;
function partyPrompt(modal,team){
  const p=modal.querySelector(':scope > .modal-body > p:only-child');
  const names=findAll(p,'b').map(label);
  if(!names.length||names.length>3||names.some(n=>!team.some(m=>m.startsWith(n+' · Lv.'))))return null;
  const warning=names.length===1?
    ' is battling right now: it leaves your team and goes back to the PC after the expedition. Send it anyway?':
    ' are battling right now: they leave your team and go back to the PC after the expedition. Send them anyway?';
  const buttons=findAll(modal,':scope > .modal-actions.duo > button');
  const text=p.textContent.trim();
  if(!['en','en-GB'].some(lang=>text===new Intl.ListFormat(lang).format(names)+warning)||buttons.length!==2||
     buttons.some(b=>!visible(b)||b.disabled||b.getAttribute('aria-disabled')==='true')||
     !buttons[0].matches('.btn.ghost')||label(buttons[0])!=='Cancel'||
     !buttons[1].matches('.btn.primary')||label(buttons[1])!=='Send anyway')return null;
  return {step:'send',b:buttons[1],cancel:buttons[0],note:names.join(', ').slice(0,110)+' will return to the PC.'};
}
function miningStep(panel,raw,row,remaining){
  const wait=note=>({note});
  const i=row.bay-1,under=raw.under;
  const ids=raw.eventTeams?.['under:'+i];
  if(!/^[1-9]\d* of \d+ left$/.test(remaining)||under?.day!==parisDate.format(new Date())||
     !under.used||array(under.slots).some(s=>s?.bay===i))return wait('Check Bay Availability');
  if(!fightTeam('under:'+i,{save:raw})||ids.length!==3||ids.some(id=>under.used[id]))
    return wait('Check Applied Team');
  if(!['off','paused'].includes(panel.querySelector('.cc-statebar')?.dataset.state))return wait('Pause SeaL First');
  const dialogs=findAll(document,'dialog[open],.modal,.cl-modal,.cl-wiped,#evt-pick.open,[role="dialog"],[aria-modal="true"],input[type="password"]').filter(visible);
  const modal=document.querySelector('#modal-root.open > .modal');
  const key=JSON.stringify([under.day,remaining,ids,row]);
  const pending=departure?.key===key&&Date.now()<departure.until;
  if(document.body.classList.contains('titled')||dialogs.length&&
     (!pending||dialogs.length!==1||dialogs[0]!==modal))return wait('Check Mac Prompt');
  const screen=document.querySelector('#screen-underground.active');
  if(!screen){
    if(pending)return wait('Start Requested');
    const b=oneButton(document,'#tabs [data-screen="underground"]');
    return b?{step:'open',b}:wait('Open Underground on Mac');
  }
  const root=screen.querySelector('#ug-root .ug');
  if(root?.matches('[data-tab="geo"],[data-tab="shop"]')&&!pending){
    const b=eventButton(root,'button[data-ug-tab="exp"]',['ugTab']);
    return b?{step:'exp',b}:wait('Open Expeditions on Mac');
  }
  const matches=findAll(root,'.ug-bay[data-bay="'+i+'"]');
  const bay=matches[0];
  if(!root?.matches('[data-tab="exp"]')||matches.length!==1||!bay.matches('.idle')||!visible(bay))return wait('Check Bay on Mac');
  const picks=findAll(bay,'select[data-ug-from]');
  const floorMatches=picks.length===0?row.start===1:
    picks.length===1&&picks[0].dataset.ugFrom===String(i)&&picks[0].value===String(row.start);
  if(row.pick||!floorMatches)return wait('Check Starting Floor');
  // SeaL verifies the selected copies with Applied. Also match the game's
  // visible party, including form, shiny, level and rank, before each press.
  const slots='.ug-slots button.ug-slot.full[data-ug-slot]';
  const team=row.team.map(m=>m.replace(' · Lv.',' Lv.'));
  if(!eventPortraits(bay,slots,team)||!findAll(bay,slots).every((slot,k)=>{
    const lv=/\bLv\.(\d+)/.exec(team[k])?.[1],rank=/ · Rank ([IV]+)\b/.exec(team[k])?.[1]||'';
    return slot.dataset.ugSlot===i+'.'+k&&label(slot.querySelector('.lvl')).replace(/\s/g,'')==='Lv.'+lv&&
      label(slot.querySelector('.rk-n'))===rank;
  }))return wait('Check Applied Team');
  if(pending){
    if(!modal)return wait('Start Requested');
    if(departure.modal!==modal)return wait('Check Mac Prompt');
    return partyPrompt(modal,row.team)||wait('Check Mac Prompt');
  }
  const b=eventButton(bay,'.ug-btn button.mp-go[data-ug-go="'+i+'"]',['ugGo']);
  return b&&label(b)==='Start'?{step:'start',b,key}:wait('Start Unavailable');
}
// Read only SeaL's Teams section. Ignore loot, later rounds, trainer names
// and any unrelated Underground controls. Rebind each command on delivery.
let planStamp='',planToken='';
function readMiningPlan(panel,raw,targets){
  const jobs=findAll(panel,'.cc-sec > .cc-label > button[data-ug]').filter(visible);
  if(jobs.length!==1)return null;
  const btn=jobs[0],section=btn.closest('.cc-sec');
  const command=btn.dataset.ug==='stop'?'stop':label(btn)==='Again'?'again':'plan';
  if(!['plan','stop'].includes(btn.dataset.ug)||!btn.matches('button.cc-radd')||
     !({plan:/^Work it out$/i,again:/^Again$/,stop:/^Stop$/})[command].test(label(btn)))return null;
  const day=parisDate.format(new Date()),old=raw.under?.day&&raw.under.day!==day;
  const notice=label(section.querySelector(':scope > .cc-empty'));
  const progress=/^Working it out (\d{1,2})%$/.exec(notice);
  const redo=!!section.querySelector('.cc-ugredo');
  const remaining=label(panel.querySelector('.cc-ugbay')?.closest('.cc-sec')?.querySelector('.cc-label .cc-meta'));
  const state=command==='stop'?(progress?'Running · '+progress[1]+'%':notice.startsWith('On hold')?'Waiting · Open Adventure on Mac':'Running'):
    old?'Waiting for Today’s Bays':/^No expeditions left today/.test(notice)?'Done Today':
    /^Fewer than 3/.test(notice)?'Fewer Than 3 Available':/^No bay/.test(notice)?'Waiting for a Tunnel':
    /^Could not/.test(notice)?'Calculation Failed':redo?'Plan Changed · Tap Again':'';
  const locked=!!document.querySelector('#evt-pick.open')||btn.matches(':disabled,[aria-disabled=true]')||
    !!old&&command!=='stop'||!!btn.closest('[hidden],[inert]');
  const rows=[],apply=new Map(),steps=new Map(),seen=new Set();
  const plan={command,state,remaining:/^\d+ of \d+ left$/.test(remaining)?remaining:'',rows};
  for(const row of findAll(section,':scope > .cc-ugs > .cc-uga')){
    if(row.parentElement.querySelector('.cc-uglater')?.compareDocumentPosition(row)&Node.DOCUMENT_POSITION_FOLLOWING)break;
    const head=row.querySelector('.cc-ughd'),title=bayLabel(head?.querySelector(':scope > b:first-child'));
    const bay=Number(/(?:^|· )Bay (10|[1-9]) · /.exec(title)?.[1]);
    if(!bay)continue;
    if(seen.has(bay))return null;
    seen.add(bay);
    const members=findAll(row,'.cc-ugmems .cc-ugmem');
    const team=members.map(m=>{
      const stats=/ · stat total (\d{1,6})(?: · |$)/.exec(m.title)?.[1];
      return (picLabel(m)+(stats?' · stat total '+stats:'')).slice(0,72);
    });
    if(team.length!==3||team.some(m=>!m||!m.includes(' · Lv.')))continue;
    // Mirror the current team's visible range. Keep SeaL's ≈ marker distinct
    // from an ordered plan and discard projections once a replan is needed.
    const range=head.querySelector(':scope > .cc-ugd');
    const reach=range&&visible(range)&&/^(\d{1,5})\s*→\s*(≈)?\s*(\d{1,5})$/.exec(label(range));
    const start=Number(reach?.[1])||0;
    const projected=start&&!old&&!redo?Number(reach[3]):0;
    const estimate=reach?.[2]?projected:0,end=estimate?0:projected;
    const buttons=findAll(row,'.cc-ugact button[data-ug-apply]');
    const b=buttons[0],applied=!!row.querySelector('.cc-ugact .cc-done');
    const waiting=!!row.querySelector('.cc-ugout')||label(head.querySelector('.cc-pill'))==='Once back';
    const pick=applied&&label(row.querySelector('.cc-ugn'))==='Start floor '+start+' is picked once you open the Underground screen';
    const entry={bay,title,team,start,estimate,end,applied,waiting,pick};
    rows.push(entry);
    if(!locked&&!redo&&!waiting&&applied&&start&&command==='again'&&buttons.length===0){
      const next=miningStep(panel,raw,entry,plan.remaining);
      if(next.note)entry.note=next.note;
      if(next.step){entry.step=next.step;steps.set(bay,next)}
    }
    if(!locked&&!redo&&!waiting&&!applied&&start&&command==='again'&&buttons.length===1&&
       b.dataset.ugApply===String(bay-1)&&label(b)==='Apply'&&visible(b)&&!b.matches(':disabled,[aria-disabled=true]')&&
       findAll(panel,'button[data-ug-apply="'+(bay-1)+'"]').length===1)
      apply.set(bay,b);
  }
  const stamp=JSON.stringify([day,command,locked,redo,plan.remaining,rows,[...apply.keys()],raw.under?.used,
    rows.map(r=>raw.eventTeams?.['under:'+(r.bay-1)])]);
  if(stamp!==planStamp){planStamp=stamp;planToken=crypto.randomUUID()}
  const offer=(key,b,binding)=>{
    const action='dig:'+planToken+':'+key;
    targets.set(action,{b,id:key,binding});
    return action;
  };
  if(!locked)plan.action=offer(command,btn);
  for(const r of rows)if(apply.has(r.bay))r.action=offer('apply:'+r.bay,apply.get(r.bay));
  for(const r of rows)if(steps.has(r.bay)){
    const next=steps.get(r.bay);
    r.action=offer(next.step+':'+r.bay,next.b,next.key);
    if(next.cancel)r.cancel=offer('cancel:'+r.bay,next.cancel);
  }
  return plan;
}
function mining(raw,mons,msg){
  const u=raw.under;
  const today=u?.day===parisDate.format(new Date())&&u.used&&typeof u.used==='object'&&!Array.isArray(u.used);
  const used=today?mons.filter(m=>Object.hasOwn(u.used,m.key)&&u.used[m.key]).map(copyKey):null;
  const info={used,buttons:[],editor:null};
  const screen=document.querySelector('#screen-underground.active');
  const modal=document.querySelector('#evt-pick.open');
  const targets=new Map();
  const offer=(id,b)=>{if(b&&!b.disabled&&visible(b))targets.set(id,b)};
  if(!modal)picker=null;
  if(msg.view==='mine'&&!modal){
    if(!screen)offer('open',document.querySelector('#tabs [data-screen="underground"]'));
    else for(const slot of findAll(screen,'button[data-ug-slot]')){
      const match=/^([0-9])\.0$/.exec(slot.dataset.ugSlot);
      if(match)offer(String(+match[1]+1),slot);
    }
  }
  if(msg.view==='mine'&&screen&&modal&&picker?.root===modal&&picker.head===modal.querySelector('.ug-leg + h2')?.textContent){
    const items=new Map(mons.map(m=>[String(m.key),m]));
    const team=findAll(modal,'#evt-team .slot[data-uid]');
    const keys=team.map(b=>items.get(b.dataset.uid)).map(m=>m?copyKey(m):null);
    offer('close',modal.querySelector('button[data-evt-close]'));
    if(keys.every(Boolean)&&keys.length<=3&&findAll(modal,'#evt-team .slot').length===3){
      const options=[];
      for(const b of [...team,...findAll(modal,'#evt-pc .pc-cell[data-uid]')]){
        const m=items.get(b.dataset.uid);
        if(!m||!m.home||!visible(b)||b.matches('.evt-lock,.ug-out'))continue;
        const k=copyKey(m);
        if(!team.includes(b)&&(keys.length>=3||keys.includes(k)||used?.includes(k)))continue;
        targets.set(k,b);options.push(k);
      }
      info.editor={bay:picker.bay,team:keys,options};
    }
  }
  const stamp=JSON.stringify([info,[...targets.keys()],picker?.head,
    info.editor?.options.map(k=>targets.get(k).title)]);
  if(stamp!==ugStamp){ugStamp=stamp;ugToken=crypto.randomUUID()}
  ugTargets=new Map();
  for(const [id,b] of targets){
    if(typeof id==='number')ugTargets.set('pick:'+ugToken+':'+id,{b,id});
    else{
      const action='bay:'+ugToken+':'+id;
      info.buttons.push({id,action});ugTargets.set(action,{b,id});
    }
  }
  if(info.editor)info.editor.token=ugToken;
  if(msg.view==='mine')info.plan=readMiningPlan(document.querySelector('#cc-panel'),raw,ugTargets);
  if(!info.plan)planStamp='';
  return info;
}
function editMining(action){
  const state=summary().mining;
  const target=state&&ugTargets.get(action);
  if(!target||!visible(target.b)||target.b.disabled)return false;
  const {b,id}=target;
  ugStamp='';ugTargets.clear();
  if(action.startsWith('dig:')){
    planStamp='';
    if(!b.isConnected||b.matches(':disabled,[aria-disabled=true]'))return false;
    if(id.startsWith('start:')){
      const request=departure={key:target.binding,until:Date.now()+15000};
      b.click();
      // The native dialog opens in a microtask. Never accept it here.
      setTimeout(()=>{
        if(departure!==request)return;
        const modal=document.querySelector('#modal-root.open > .modal');
        if(modal){request.modal=modal;request.until=Date.now()+90000}
        send();
      },0);
      return true;
    }
    if(/^(send|cancel):/.test(id))departure=null;
    b.click();
    return true;
  }
  if(typeof id==='number'){
    // One phone tap maps to one normal selection or removal. Never press Go.
    const uid=b.dataset.uid,removed=state.editor.team.includes(id);
    const root=picker.root;
    for(const type of ['pointerdown','pointerup'])
      b.dispatchEvent(new PointerEvent(type,{bubbles:true,pointerType:'mouse',pointerId:7301,button:0}));
    return findAll(root,'#evt-team .slot[data-uid]').some(x=>x.dataset.uid===uid)!==removed;
  }
  b.click();
  if(id==='open')return !!document.querySelector('#screen-underground.active');
  if(id==='close'){picker=null;return !document.querySelector('#evt-pick.open')}
  const root=document.querySelector('#evt-pick.open');
  const head=root?.querySelector('.ug-leg + h2')?.textContent;
  if(!head||!head.match(/\d+/g)?.includes(id))return false;
  picker={root,head,bay:+id};
  new MutationObserver((_,observer)=>{
    observer.disconnect();
    if(picker?.root===root)picker=null;
  }).observe(root,{attributes:true,attributeFilter:['class']});
  return true;
}
// A newer dashboard can keep using this bridge until its capabilities change.
// Never send the save, activity details or keyboard input to the updater.
let interaction=Date.now();
for(const event of ['pointerdown','keydown','wheel','touchstart'])
  document.addEventListener(event,()=>{interaction=Date.now()},{capture:true,passive:true});
function reloadGuard(){
  try{
    if(Date.now()-interaction<120000||ticket||applied||picker||calculation&&!calculation.done)return 'Busy';
    const save=JSON.parse(localStorage.getItem('gachamon-save-v1'));
    const a=save?.adv;
    if(!a||typeof a!=='object'||Array.isArray(a)||!Array.isArray(save.team)||!save.team.length)return 'Unknown';
    if(a.zone||a.tower||a.league||a.event||a.raid||a.battle||save.tower?.run||save.candyRun?.run)return 'Busy';
    if(document.body.classList.contains('titled')||!document.querySelector('#screen-map.active')||
       document.querySelector('#cc-panel.cc-open,.cl-wiped,.cl-modal,#screen-trade.active')||
       findAll(document,'.modal,dialog[open],[role="dialog"],[aria-modal="true"],#evt-pick.open,.ot-pickdlg,input[type="password"]').some(visible))return 'Busy';
    const state=document.querySelector('#cc-panel .cc-statebar')?.dataset.state;
    return state==='off'||state==='paused'?'Ready':'Unknown';
  }catch{return 'Unknown'}
}
// Timers use the same expedition deadlines as SeaL and only eggs already
// in the incubator. Keep egg numbers, UIDs and the underlying save on the Mac.
const tunnels={flooded:'Flooded',volcanic:'Volcanic',crystal:'Crystal',dark:'Shadowy',
  ancient:'Ancient',galleries:'Tunnels',lush:'Overgrown',industrial:'Industrial',
  frozen:'Frozen',ossuary:'Boneyard',hideout:'Hideout',meteor:'Meteorite'};
function remaining(at,now){
  return Number.isSafeInteger(at)&&at>=1e12&&at<=now+7*86400000?Math.max(0,at-now):null;
}
function bayTimers(under,bays,now){
  const shown=new Map();
  for(const b of bays){
    const match=/^Bay ([1-4])(?: · (.+))?$/.exec(b.title);
    if(match)shown.set(+match[1]-1,{name:match[2],state:b.state});
  }
  const slots=under?.slots;
  const valid=Array.isArray(slots)&&slots.length<=4&&slots.every(s=>count(s?.bay)!==null&&s.bay<4)&&
    new Set(slots.map(s=>s.bay)).size===slots.length;
  const extra=count(under?.extra??0);
  const size=Math.max(valid&&extra!==null&&extra<=3?1+extra:0,
    ...array(slots).slice(0,4).map(s=>count(s?.bay)!==null&&s.bay<4?s.bay+1:0),...Array.from(shown.keys(),i=>i+1));
  if(!size)return null;
  return Array.from({length:size},(_,i)=>{
    const s=valid&&slots.find(s=>s.bay===i),panel=shown.get(i);
    const name=Object.hasOwn(tunnels,s?.theme)?tunnels[s.theme]:panel?.name||'';
    let left=remaining(s?.end,now);
    // SeaL rounds up to minutes. Keep the precise deadline when they agree.
    const m=/^Back in (?:(\d+) h )?(\d+) min$/.exec(panel?.state?.replace(/\s+/g,' '));
    if(remaining(s?.recalled,now)===0||panel?.state==='Back, ready to collect')left=0;
    else if(m){
      const minutes=Number(m[1]||0)*60+Number(m[2]);
      if(minutes>0&&minutes<=10080&&Math.ceil(left/60000)!==minutes)left=minutes*60000;
    }
    return {name,free:left===null&&!s&&(valid&&!panel||panel?.state==='Free'),left};
  });
}
// Tracker's table is for Sinnoh and later. XP uses the furthest unlocked
// chapter (or the source region while linked), not the current farming map.
function xpRegion(save){
  if(save.link?.side==='from'){
    const from=save.link.from;
    return from==='kanto'?1:['johto','hoenn'].includes(from)?1.25:1.35;
  }
  const ch=count(save.adv?.unlocked);
  return ch===null||ch>=48?1.35:ch>=14?1.25:1;
}
function xpLeft(m,xp,region){
  if(count(xp)===null)return null;
  let left=-xp;
  for(let l=m.l;l<CANDY_AT[m.r];l++){
    // Apply the region and rank before rounding each level. Use Tracker
    // as the reference if the curve ever diverges from the checked table.
    const base=Math.floor(.8*l**2.4+10)*40**(Math.max(0,l-10)/104)*3;
    const unit=Math.floor(base*1.35)===LEVEL_XP[l-1]?base:LEVEL_XP[l-1]/1.35;
    left+=Math.floor(unit*region*1.5**m.r);
    if(left<=0)return null;
  }
  return left;
}
// Keep a short, per-copy history in this tab only. Use actual XP gains,
// including across level changes. No XP rate is shared between teammates.
let training=new Map();
function trainingTimers(save,team,now){
  const xp=new Map(),next=new Map(),region=xpRegion(save);
  const keys=new Set(team.map(m=>m.key));
  for(const row of array(save.mons??save.mz?.m)){
    const key=Array.isArray(row)?row[0]:row?.uid;
    if(keys.has(key))xp.set(key,Array.isArray(row)?row[3]:row.xp);
  }
  const result=team.map(m=>{
    if(m.l>=CANDY_AT[m.r])return null;
    const left=xpLeft(m,xp.get(m.key),region);
    if(left===null)return null;
    const identity=[m.n,m.s,m.r,region,save.adv?.ch].join('|');
    let h=training.get(m.key);
    if(!h||h.identity!==identity||left>h.left||now<h.seen||now-h.seen>90000||
       (left<h.left&&now-h.gain>=120000)){
      h={identity,left,gain:now,points:[{at:now,left}]};
    }
    h.seen=now;next.set(m.key,h);
    if(left<h.left){
      h.left=left;h.gain=now;
      h.points.push({at:now,left});
    }
    while(h.points.length>1&&now-h.points[0].at>300000)h.points.shift();
    if(now-h.gain>=120000)return 'paused';
    const start=h.points[0],elapsed=h.gain-start.at;
    if(h.points.length<3||elapsed<30000)return 'measuring';
    return Math.ceil(left*elapsed/(start.left-left));
  });
  training=next;
  return result;
}
// A single verified Day Care action per accepted local report. The Mac host
// owns the switch. Losing the host, tab or session cannot leave a click loop.
const careKeys={belue:'belue-berry',oran:'berry-oran',pecha:'berry-pecha'};
let careRun=null,careTimer=null,careLast=null;
function careBag(save){
  const p=save?.pension;
  if(!Array.isArray(p?.eggs)||p.eggs.length>4||!save.items||typeof save.items!=='object'||Array.isArray(save.items))return null;
  const stock={charges:p.bx??0};
  for(const [name,id] of Object.entries(careKeys))stock[name]=save.items[id]??0;
  if(stock.charges>4||Object.values(stock).some(n=>!Number.isSafeInteger(n)||n<0||n>1e9))return null;
  return stock;
}
function careReport(save){
  const bag=careBag(save);
  if(!bag)return null;
  const c=careRun||careLast;
  return {...bag,run:careRun?.id??null,phase:c?.phase??'off',hatched:c?.hatched??0,fed:c?.fed??0};
}
function carePress(b){
  if(!b||b.disabled||b.matches(':disabled,[aria-disabled="true"]')||!visible(b))return false;
  b.scrollIntoView({block:'nearest',inline:'nearest'});
  const r=b.getBoundingClientRect();
  if(!b.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)))return false;
  b.click();return true;
}
function careStep(c,save){
  const bag=careBag(save),now=Date.now();
  if(!bag)return 'error';
  if(document.body.classList.contains('titled'))return 'error';
  if(document.hidden)return 'hidden';
  if(document.querySelector('.cl-wiped,.cl-modal,#screen-trade.active')||
     findAll(document,'.modal,dialog[open],[role="dialog"],[aria-modal="true"],#evt-pick.open,.ot-pickdlg,input[type="password"]').some(visible))return 'prompt';
  const page=document.querySelector('#screen-pension.active');
  if(!page){
    if(c.entered)return 'away';
    if(c.opened)return now-c.opened>10000?'error':'opening';
    const toggle=oneButton(document,'#tabs .nav-grp-h[aria-controls="nav-grp-activities"][aria-expanded="false"]');
    if(toggle&&!c.expanded){
      if(!carePress(toggle))return 'prompt';
      c.expanded=true;return 'opening';
    }
    const tab=oneButton(document,'#tabs button[data-screen="pension"]:not(.locked)');
    if(!carePress(tab))return 'prompt';
    c.opened=now;return 'opening';
  }
  c.entered=true;
  const nests=page.querySelector('#pen-eggs');
  if(!nests||!visible(nests)){
    if(c.selected)return 'away';
    if(!carePress(oneButton(page,'#pen-tabs button[data-pen-tab="egg"]:not(.on)')))return 'prompt';
    c.selected=true;return 'opening';
  }
  const eggs=save.pension.eggs;
  const ids=eggs.map(e=>e?.uid);
  if(ids.some(k=>!(typeof k==='string'&&k.length||Number.isSafeInteger(k)))||
     new Set(ids.map(String)).size!==ids.length)return 'error';
  const pending=c.pending;
  if(pending){
    const hatch=pending.what==='hatch';
    const confirmed=hatch?!ids.some(id=>String(id)===String(pending.key)):bag[pending.what]===pending.before-1&&
      (pending.what!=='belue'||bag.charges>0||eggs.length>pending.eggs);
    if(!confirmed)return now-pending.at>20000?'error':'checking';
    if(hatch){
      c.hatched++;
      // v0.6.421 removes the egg before its animation finishes. The next
      // ready button can already appear while the game ignores hatch clicks.
      c.nextHatch=now+14500;
    }else c.fed++;
    c.pending=null;
  }
  // Match only current, visible nest controls. Ignore contents and future rolls.
  const cells=findAll(nests,':scope > .pen-nest[data-egg]');
  if(cells.length!==ids.length||cells.some((el,i)=>el.dataset.egg!==String(ids[i])))return 'sync';
  const index=cells.findIndex(el=>el.matches('button.ready')&&visible(el));
  if(index>=0){
    if(now<c.nextHatch)return 'hatch';
    const e=eggs[index];
    if(!Number.isSafeInteger(e.hatchAt)||e.hatchAt>now)return 'sync';
    if(!carePress(cells[index]))return 'prompt';
    c.pending={what:'hatch',key:e.uid,at:now};
    return 'hatch';
  }
  if(!nests.querySelector(':scope > .pen-nest.next')||cells.length>=4){
    return nests.querySelector(':scope > .pen-nest.free')?'setup':'full';
  }
  const what=bag.charges===0&&bag.belue>0?'belue':bag.oran>0?'oran':bag.pecha>0?'pecha':null;
  if(!what)return 'empty';
  const b=oneButton(page,'#pen-berries button[data-berry="'+careKeys[what]+'"]');
  if(!b)return 'setup';
  const qty=b.querySelector('.bag-qty')?.textContent.trim();
  if(qty!=='×'+bag[what])return 'sync';
  if(!carePress(b))return 'prompt';
  c.pending={what,before:bag[what],eggs:eggs.length,at:now};
  return what;
}
function carePulse(run){
  if(!run){
    clearTimeout(careTimer);
    if(careRun)careLast={phase:careRun.phase==='error'?'error':'off',hatched:careRun.hatched,fed:careRun.fed};
    careRun=null;return;
  }
  if(careRun?.id!==run)careRun={id:run,phase:'opening',hatched:0,fed:0};
  const c=careRun;
  if(c.phase==='error')return;
  if(c.next>Date.now())return;
  clearTimeout(careTimer);
  try{c.phase=careStep(c,JSON.parse(localStorage.getItem('gachamon-save-v1')))}
  catch{c.phase='error'}
  // No timer performs an action. A new report must be accepted before each step.
  if(['opening','hatch','checking','belue','oran','pecha','error'].includes(c.phase)){
    const delay=c.phase==='hatch'?1800:600;
    c.next=Date.now()+delay;
    careTimer=setTimeout(send,delay);
  }
}
// Mirror held quantities (including the linked wallet) separately from spending.
// No profile, history, hidden outcomes or currency transactions are forwarded.
function inventoryReport(raw){
  const record=v=>v&&typeof v==='object'&&!Array.isArray(v);
  if(!record(raw.items))return null;
  const other=raw.link?.stash,items=new Map(),rows=[];
  const tiers=['Common','Uncommon','Rare','Legendary','Supreme'];
  const title=s=>s.split('-').map(t=>t.charAt(0).toUpperCase()+t.slice(1)).join(' ');
  const add=(group,name,n,key)=>{
    const linked=key&&count(other?.items?.[key]);
    if(name&&count(n)!==null&&n>0)rows.push({group,name,count:n,...(linked?{linked}:{})});
  };
  for(const bag of [raw.items,other?.items])if(record(bag))for(const [k,v] of Object.entries(bag)){
    if(!/^[a-z][a-z0-9-]{0,46}$/.test(k)||count(v)===null||!v)continue;
    items.set(k,(items.get(k)||0)+v);
  }
  add('Currency','Pokédollars',raw.money);
  add('Currency','Linked Pokédollars',other?.money);
  add('Currency','Coins',items.get('coin'),'coin');
  add('Currency','Battle Points',raw.tower?.bp);
  add('Currency','Shards',items.get('event-shard'),'event-shard');
  const names={'poke-ball':'Poké Ball','mystery-candy':'Rainbow Pokéblock','kings-rock':'King’s Rock',
    'dna-splicers':'DNA Splicers','up-grade':'Up-Grade','soul':'Souls','zygarde-cell':'Zygarde Cells'};
  const colors={spicy:'Red',sour:'Yellow',dry:'Blue',bitter:'Green',sweet:'Pink'};
  for(const [k,n] of items){
    if(k==='coin'||k==='event-shard')continue;
    let group='Items',name=Object.hasOwn(names,k)?names[k]:title(k);
    if(k==='mystery-candy'||k.startsWith('taste-')){
      group='Pokéblocks';
      if(k.startsWith('taste-'))name=(colors[k.slice(6)]||title(k.slice(6)))+' Pokéblock';
    }else if(k==='rare-candy'||k.startsWith('exp-candy-')){
      group='Candies';
      if(k!=='rare-candy')name='Exp. Candy '+(k==='exp-candy-big'?'Big':k.slice(10).toUpperCase());
    }else if(k.startsWith('berry-')||k.endsWith('-berry')){
      group='Berries';name=title(k.replace(/^berry-|-berry$/g,''))+' Berry';
    }else if(k.endsWith('-ball'))group='Balls';
    else if(k.endsWith('-fossil')||k==='old-amber')group='Fossils';
    else if(k.endsWith('-stone')||['link-cable','soothe-bell','kings-rock','metal-coat','dragon-scale','up-grade',
      'prism-scale','deep-sea-tooth','deep-sea-scale','shed-shell','protector','electirizer','magmarizer',
      'reaper-cloth','razor-claw','razor-fang','sachet','whipped-dream'].includes(k))group='Evolution';
    add(group,name,n,k);
  }
  // The game keeps the unequipped Arceus Plates outside the ordinary Bag.
  const plates={fire:'Flame',water:'Splash',grass:'Meadow',electric:'Zap',ice:'Icicle',
    fighting:'Fist',poison:'Toxic',ground:'Earth',flying:'Sky',psychic:'Mind',bug:'Insect',
    rock:'Stone',ghost:'Spooky',dragon:'Draco',dark:'Dread',steel:'Iron',fairy:'Pixie'};
  for(const [type,name] of Object.entries(plates)){
    const held=raw.under?.plates?.[type];
    if(held===1||held===true)add('Plates',name+' Plate',1);
  }
  tiers.forEach((t,i)=>add('Geodes',t+' Geode',raw.under?.geodes?.[i]));
  for(const [k,n] of Object.entries(raw.under?.gems||{})){
    const match=/^([a-z]{2,10}):([0-4])$/.exec(k);
    if(match)add('Gems',tiers[+match[2]]+' '+title(match[1])+' Gem',n);
  }
  for(const type of ['g','s'])for(const [k,pair] of Object.entries(raw.mega?.[type]||{})){
    if(Array.isArray(pair)&&/^[a-z][a-z0-9-]{0,35}$/.test(k))
      add('Mega Stones',title(k)+(type==='s'?' ✦':''),pair[0]);
  }
  return rows;
}

// Training only uses the game's visible Team, PC, candy and gem controls.
// Preferences live separately on this Mac. Save UIDs never leave the tab.
const trainer=(()=>{
  const storeKey='mega-remote-training-v1',kinds=['exp-candy-s','exp-candy-m','exp-candy-xl','exp-candy-big','rare-candy'];
  const carriers=new Set(/* INSERT CARRIERS */[]);
  const priority=new Map();
  function include(list,accept){
    for(const entry of list.entries)if(accept(entry))for(const name of qualifies(entry.n))
      if(!priority.has(name))priority.set(name,priority.size);
  }
  // Keep destryyy's published order within each list. No invented tiers.
  const guides=lists.filter(l=>l.t.by==='destryyy');
  for(const l of guides)include(l,e=>['S','A','B'].includes(e.tier));
  for(const l of guides)include(l,e=>e.tier.startsWith('#'));
  for(const l of guides)include(l,()=>true);
  const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
  const saveNow=()=>JSON.parse(localStorage.getItem('gachamon-save-v1'));
  let rotation=null,rotationSet=null,departed=null,dialog=null,stamp='',token='',notice='',blocked=null;
  const empty=()=>Array(5).fill(null);
  function settings(){
    try{return JSON.parse(localStorage.getItem(storeKey))||{}}catch{return {}}
  }
  function pins(team,stored){
    return stored.lead===team[0]&&Array.isArray(stored.pins)&&stored.pins.length===5?stored.pins:empty();
  }
  function persist(team,p,backup=settings().backup){
    // Only the Mac knows the real copy IDs. Remember the order, never the
    // permission to run. A reload always requires enabling Auto Rotate again.
    localStorage.setItem(storeKey,JSON.stringify({lead:team[0],tail:team.slice(1),pins:p,backup}));
  }
  const firstTeam=raw=>raw.teamSets?.on===0&&Array.isArray(raw.teamSets.list?.[0]);
  // Compute a maximum spend for this copy, including current partial XP.
  // All six regions in 0.6.421 have the same ace curve. Only REGION_XP differs.
  function plan(m,xp,region,bag){
    if(!bag||m.l>=100)return null;
    const threshold=CANDY_AT[m.r],use=[0,0,0,0,0];
    let level=m.l;
    if(level<threshold){
      if(!region||count(xp)===null)return null;
      let debt=xpLeft(m,xp,region);
      if(debt===null)return null;
      let credit=xp;
      const unit=l=>Math.floor(Math.floor(.8*l**2.4+10)*40**(Math.max(0,l-10)/104)*3*region*1.5**m.r);
      if(xp>=unit(level))return null;
      for(const [i,base] of [600,9000,150000,600000].entries()){
        if(debt<=0)break;
        const amount=Math.round(base*region);
        use[i]=Math.min(bag[i],Math.ceil(debt/amount));
        debt-=use[i]*amount;credit+=use[i]*amount;
      }
      while(level<100&&credit>=unit(level)){credit-=unit(level);level++}
    }
    if(level>=threshold)use[4]=Math.min(bag[4],100-level);
    return {use,afterExp:level,to:level+use[4]};
  }
  const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
  const base=m=>simForms[m.id]??m.id;
  function clash(a,b){
    const pair=[a.id,b.id];
    return base(a)===base(b)||a.n===b.n||
      [a,b].every(m=>/^(Mega |Primal )/.test(m.n))||
      pair.includes(643)&&pair.includes(64602)||pair.includes(644)&&pair.includes(64601);
  }
  const specialBattle=(raw,allowZone=false)=>{
    const a=raw.adv;
    return !a||(!allowZone&&a.zone)||a.event||a.raid||a.league||a.tower||raw.tower?.run||raw.candyRun?.run||raw.candy?.run;
  };
  // v0.6.421 stores Unova Chapter 18 at index 83 and saved Team 1 at index 0.
  // SeaL 6.18.5 marks a queue looping the current chapter as "warn" even
  // though it is running. Do not mistake a live hunt for a chapter loop.
  const expeditions=()=>!!document.querySelector('#screen-underground.active #ug-root .ug[data-tab="exp"]');
  function farmState(raw,recovering=false,spending=false,owned=null){
    const panel=document.querySelector('#cc-panel'),bar=panel?.querySelector('.cc-statebar');
    if(!panel||['paused','off'].includes(bar?.dataset.state))return '';
    const run=bar?.querySelector('button[data-run]'),owner=run?.dataset.owner;
    const a=raw.adv;
    if(document.hidden||document.body.classList.contains('titled'))return 'Mac Game Tab';
    if(prompt().some(el=>el!==owned))return 'Open Prompt';
    if(spending&&panel.querySelector('[data-risk]:not([hidden])'))return 'SeaL Rules';
    if(spending&&run?.hasAttribute('data-notice'))return 'SeaL Notice';
    if(!run||run.hasAttribute('data-notice')||panel.querySelector('[data-risk]:not([hidden])')||
       !bar.querySelector('button[data-power]')?.dataset.label?.startsWith('true:'))return 'SeaL';
    const replay=owner==='chapter'&&bar.dataset.state==='good';
    const loop=owner==='queue'&&['good','warn'].includes(bar.dataset.state)&&
      run.querySelector('.cc-stat')?.textContent.trim().endsWith('looping this chapter')&&
      Array.isArray(a?.loops)&&a.loops.includes(83);
    // User-confirmed spending can follow any ordinary Chapter, including
    // active Hunt Queue farming. Roster changes retain the narrower rules.
    const ordinary=spending&&['chapter','queue','shiny'].includes(owner)&&['good','warn'].includes(bar.dataset.state);
    if(!ordinary&&!replay&&!loop)return spending?'SeaL Mode':'SeaL';
    if(spending&&count(a?.chapter)===null)return 'Chapter Battle';
    // Team presets refresh when Team opens. After an Underground departure
    // the preset can still show the old lead until then.
    if(!spending&&(!firstTeam(raw)||!recovering&&raw.teamSets.list[0][0]!==raw.team[0]))return 'Team 1';
    if(!spending&&a?.chapter!==83)return 'Giant Chasm';
    const z=a?.zone,b=a?.battle;
    if(specialBattle(raw,spending)||b?.event||b?.raid||b?.league||b?.tower)
      return spending?'Special Battle':'Chapter Battle';
    if(a.paused)return spending?'Game Paused':'Chapter Battle';
    if(b?.boss)return spending?'Boss Battle':'Chapter Battle';
    if(z||b?.zone){
      // A Legend Zone can have ordinary encounters before its static target.
      // Only manual spending is eligible. Never swap a zone party.
      if(!spending||!Number.isSafeInteger(z?.id)||!Number.isSafeInteger(z.foe)||
         z.riddle||z.mch||a.pending||b&&(!Array.isArray(b.allies)||
         (b.kind==='static'?b.zone!==z.id:b.zone||!['wild','trainer'].includes(b.kind))))return 'Zone Battle';
    }else if(b&&(!Array.isArray(b.allies)||!['wild','trainer'].includes(b.kind)))return 'Chapter Battle';
    if(document.querySelector('#screen-team.active')){
      const selected=findAll(document,'#team-sets button.on');
      if(spending){
        if(raw.teamSets?.on!=null&&(selected.length!==1||selected[0].dataset.set!==String(raw.teamSets.on)))return 'Team Selection';
      }else if(selected.length!==1||selected[0].dataset.set!=='0')return 'Team 1';
    }else if(document.querySelector('#screen-adventure.active')){
      if(!spending&&!['Giant Chasm','Grotte Cyclopéenne'].includes(label(document.querySelector('#chapter-btn .ac-nm b'))))
        return 'Giant Chasm';
    }else if(!document.querySelector('#screen-map.active')&&!(recovering&&expeditions()))return 'Adventure';
    return 'Ready';
  }
  let scope='',scopeToken='';
  function spendScope(raw,owned,status=farmState(raw,false,true,owned)){
    if(!status)return '';
    if(status!=='Ready')return null;
    const z=raw.adv.zone;
    return JSON.stringify([raw.adv.chapter,raw.teamSets?.on,raw.link?.side,
      z?[z.id,z.foe,z.elite,z.chroma,raw.adv.node]:null,
      document.querySelector('#cc-panel .cc-statebar button[data-run]')?.dataset.owner]);
  }
  const battling=(raw,i)=>raw.team[i]!=null&&array(raw.adv?.battle?.allies).includes(raw.team[i]);
  function read(raw=saveNow(),mons=collection(raw).mons){
    const team=raw.team;
    if(!Array.isArray(team)||team.length>6||new Set(team).size!==team.length)return null;
    const rows=new Map();
    for(const v of array(raw.mons??raw.mz?.m)){
      if(!v)continue;
      const m=Array.isArray(v)?{...v[7],uid:v[0],id:v[1],xp:v[3]}:v;
      if(rows.has(m.uid))return null;
      rows.set(m.uid,m);
    }
    const all=new Map();
    for(const m of mons){
      if(m.key==null||m.key==='')continue;
      const row=rows.get(m.key);
      all.set(m.key,{...m,id:row?.id,copy:copyKey(m)});
    }
    const active=team.map(k=>all.get(k));
    if(active.some(m=>!m||m.at!=='Team'||!m.id))return null;
    const stored=settings(),first=firstTeam(raw);
    // Underground splices out the lead. Recognize only that exact change,
    // including every trainee in order. A raid normally leaves the party intact.
    const prior=all.get(stored.lead);
    const gap=first&&prior&&same(team,stored.tail)&&team.length<6;
    // Saved raid lineups outlive the event. Only an observed departure
    // counts. Remember it if the carrier returns to the PC before a backup.
    if(!gap)departed=null;
    else if(prior.at==='Underground'||raw.adv?.event?.raid&&Object.entries(raw.eventTeams||{}).some(
      ([id,lineup])=>id.startsWith('raid:')&&array(lineup).includes(prior.key)))departed=prior.key;
    const away=gap&&departed===prior.key&&['Underground','PC'].includes(prior.at);
    if(!team.length&&!away)return null;
    const expected=away?[stored.lead,...team]:team;
    const locked=pins(expected,stored);
    let cleaned=false;
    locked.forEach((k,i)=>{
      const m=all.get(k);
      if(k!=null&&m?.l===100&&m.r===5){locked[i]=null;cleaned=true}
    });
    if(cleaned)persist(expected,locked,stored.backup);
    if(rotation&&!same(rotation,expected)){rotation=null;notice='Team Changed · Rotation Paused'}
    const knownRegion=raw.link?.side==='from'
      ?['kanto','johto','hoenn','sinnoh','unova','kalos'].includes(raw.link.from)
      :count(raw.adv?.unlocked)!==null;
    const region=knownRegion?xpRegion(raw):null;
    const counts=kinds.map(k=>raw.items?count(raw.items[k]??0):null);
    const bag=counts.some(n=>n===null)?null:counts;
    const top=m=>priority.get(m.n)??Infinity;
    const free=[...all.values()].filter(m=>m.at==='PC'&&m.id&&!locked.includes(m.key));
    const trainees=away?active:active.slice(1);
    const choices=first?free.filter(m=>(!away||m!==prior)&&m.s&&m.r===5&&carriers.has(m.id)&&!trainees.some(o=>clash(o,m)))
      .sort((a,b)=>b.l-a.l||top(a)-top(b)||a.copy-b.copy):[];
    const mode=stored.backup?.mode==='pick'?'pick':stored.backup?.mode==='any'?'any':'wait';
    const chosen=mode==='pick'?all.get(stored.backup.uid):null;
    const carrier=mode==='any'?choices[0]:choices.find(m=>m===chosen);
    const backup=first?{mode,key:chosen?.copy??null,choices:choices.map(m=>m.copy),
      next:carrier?.copy??null,away:away?prior.copy:null}:null;
    const available=free.filter(m=>m.l<100&&(!first||!chosen||!clash(m,chosen)));
    available.sort((a,b)=>top(a)-top(b)||tierCopyOrder(a,b)||a.copy-b.copy);
    const fits=(m,i)=>!away&&m?.at==='PC'&&m.id&&m.l<100&&(!first||m!==chosen)&&!active.some((o,j)=>j!==i&&clash(o,m));
    // Reserve each proposed cover once, including across simultaneous completions.
    const reserved=[];
    const slots=Array.from({length:6},(_,i)=>{
      const m=active[away?i-1:i],lock=i&&locked[i-1]!=null?all.get(locked[i-1]):null;
      const back=lock&&fits(lock,i);
      const next=away||!i||i>team.length?null:back?lock:!m||m.l===100?available.find(a=>fits(a,i)&&!reserved.some(o=>clash(o,a))):null;
      if(next)reserved.push(next);
      return {key:m?.copy??null,lock:lock?.copy??null,next:next?.copy??null,
        listed:!!next&&priority.has(next.n),plan:!away&&i&&m?plan(m,rows.get(m.key).xp,region,bag):null};
    });
    if(dialog&&(!dialog.el.isConnected||!visible(dialog.el)||!same(team,dialog.team)))dialog=null;
    const offer=dialog?{key:dialog.key,need:dialog.need,gems:dialog.gems,warning:dialog.warning}:null;
    const status=farmState(raw,false,true,dialog?.el);
    const context=spendScope(raw,dialog?.el,status);
    if(offer)offer.blocked=dialog.context!==context||!same(dialog.keys.map(k=>raw.under?.gems?.[k]),dialog.gems.map(g=>g.have));
    if(context!==scope){scope=context;scopeToken=context?crypto.randomUUID():''}
    const spend=context&&(!dialog||dialog.context===context)?{token:scopeToken,zone:!!raw.adv.zone,
      fighters:active.filter(m=>array(raw.adv.battle?.allies).includes(m.key)).map(m=>m.copy)}:null;
    const state={slots,bag,offer,backup,spend,auto:!!rotation,notice:away&&rotation?'':notice};
    const signature=JSON.stringify([state,active.map(m=>[m.id,m.r,m.l,m.s]),locked.map(k=>all.get(k)?.r),
      choices.map(m=>[m.id,m.l])]);
    if(stamp!==signature){stamp=signature;token=crypto.randomUUID()}
    let farm=farmState(raw,away);
    if(farm==='Ready'&&rotation&&slots.some(s=>s.next!=null)&&
        slots.every((s,i)=>s.next==null||battling(raw,i)))farm='Trainee in Battle';
    return {state:{...state,token,farm,spendWait:context===null?status:''},active,all,team,rows,raw,locked,fits,region,expected,carrier,context};
  }
  const single=(root,q)=>{const found=findAll(root,q).filter(visible);return found.length===1?found[0]:null};
  const prompt=()=>findAll(document,'.modal,dialog[open],[role="dialog"],[aria-modal="true"],.cl-modal,.cl-wiped,#evt-pick.open,input[type=password]').filter(visible);
  function obstacle(farming=false){
    if(document.hidden)return 'Keep the game tab visible on Mac';
    if(document.body.classList.contains('titled'))return 'Continue the game on Mac';
    if(careRun)return 'Pause Auto Hatch';
    if(!farming&&document.querySelector('#cc-panel .cc-statebar:not([data-state=off]):not([data-state=paused])'))
      return 'Pause SeaL and try again';
    if(document.querySelector('.mon-sorting,#screen-trade.active'))return 'Finish sorting or trading on Mac';
    return '';
  }
  function canSpend(c,m,raw,owned){
    if(c.context===null||obstacle(!!c.context)||!same(c.team,raw.team)||
      spendScope(raw,owned)!==c.context||prompt().some(el=>el!==owned))return false;
    if(c.context&&array(raw.adv.battle?.allies).includes(m.key))return false;
    const row=array(raw.mons??raw.mz?.m).find(v=>(Array.isArray(v)?v[0]:v?.uid)===m.key);
    const copy=Array.isArray(row)?{...row[7],id:row[1]}:row;
    return copy?.id===m.id&&!copy.lent&&!!copy.shiny===m.s&&(copy.rank??0)===m.r&&
      (m.l!==100||(Array.isArray(row)?row[2]:row.level)===100);
  }
  function stop(reason){notice=reason;return false}
  async function until(find,ms=1900){
    const end=Date.now()+ms;
    do{const value=find();if(value)return value;await wait(65)}while(Date.now()<end);
    return null;
  }
  const pick=(root,selector,m)=>{
    const nodes=findAll(root,selector).filter(e=>visible(e)&&e.dataset.uid===String(m.key));
    return nodes.length===1?nodes[0]:null;
  };
  async function withTeam(c,m,fn,farmCheck=null){
    const blockedBy=()=>obstacle(!!farmCheck)||(prompt().length?'Close the open prompt on Mac':'')||farmCheck?.();
    const reason=blockedBy();
    if(reason)return stop(reason);
    const screen=()=>single(document,'#screen-team.active');
    if(!screen()&&!carePress(single(document,'#tabs [data-screen="team"]:not(.locked)')))return stop('Open Team on Mac and try again');
    const root=await until(screen);
    if(!root)return stop('Team did not open on Mac');
    const source=()=>m.at==='Team'?pick(root,'#team-slots .slot.filled',m):pick(root,'#pc-grid .pc-cell:not(.away):not(.ug-out)',m);
    const query=root.querySelector('#pc-search'),previous=query?.value;
    const search=value=>{query.value=value;query.dispatchEvent(new Event('input',{bubbles:true}))};
    let typed;
    try{
      if(!source()&&m.at==='PC'){
        // The PC mounts a window of rows. Its numeric search also works for forms
        // and translated names. Only the exact copy can become the drag source.
        if(!query)return stop('Open the PC on Mac and try again');
        typed=String(m.id);
        search(typed);
      }
      const origin=await until(source);
      const blocker=blockedBy();
      if(blocker)return stop(blocker);
      if(!origin)return stop(m.at==='PC'?'Check availability and clear PC filters on Mac':'Check the team on Mac');
      if(!screen()||!same(saveNow().team,c.team)||typed!==undefined&&query.value!==typed)
        return stop('Team or PC changed · Try again');
      return await fn(root,origin);
    }finally{
      if(typed!==undefined&&query.isConnected&&query.value===typed)search(previous);
    }
  }
  const teamBar=root=>document.querySelector('#team-mini.show')||root.querySelector('#team-slots');
  async function move(root,origin,i,before,changed,check){
    // When scrolled, the game switches its drop targets to a bar under body.
    const strip=teamBar(root);
    const target=strip?.children[i];
    if(!origin||!origin.isConnected||!target||!visible(target)||strip.children.length!==6||strip.querySelector(".drop-over")||
      !before.every((key,j)=>strip.children[j].dataset.uid===String(key)))return stop('Check the team bar on Mac');
    if(!same(saveNow().team,before)||check?.())return stop('Team changed · Check Team on Mac');
    const a=origin.getBoundingClientRect(),b=target.getBoundingClientRect();
    if(!a.width||!b.width||!b.height)return stop('Check the team bar on Mac');
    const fire=(el,type,r)=>el.dispatchEvent(new PointerEvent(type,{bubbles:true,pointerId:71,pointerType:'mouse',
      button:0,buttons:type==='pointerup'?0:1,clientX:r.left+r.width/2,clientY:r.top+r.height/2}));
    fire(origin,'pointerdown',a);fire(document,'pointermove',b);
    // The game redirects a conflicting copy to its existing slot. Never release over a different slot.
    const interrupted=check?.();
    if(interrupted||!target.classList.contains('drop-over')||strip.querySelectorAll('.drop-over').length!==1){
      const outside={left:-100,top:-100,width:0,height:0};
      fire(document,'pointermove',outside);fire(document,'pointerup',outside);
      return stop(interrupted||'Game did not accept this slot · Check team restrictions');
    }
    fire(document,'pointerup',b);
    return !!await until(()=>same(saveNow().team,changed))||stop('Move not confirmed · Check Team on Mac');
  }
  function returnTo(back,farming){
    if(back&&!document.hidden&&!prompt().length&&document.querySelector('#screen-team.active')&&
       (!farming||farmState(saveNow())==='Ready')){
      // The wide layout replaces the Adventure tab with the sidebar chapter button.
      const tab=single(document,'#tabs [data-screen="'+back+'"]');
      carePress(tab||(back==='adventure'&&single(document,'#side-chapter')));
    }
  }
  async function restoreCarrier(c,farming){
    const m=c.carrier;
    let before=c.team;
    const check=()=>{
      const raw=saveNow();
      if(document.hidden||prompt().length||specialBattle(raw)||!firstTeam(raw)||!same(raw.team,before)||
        farmState(raw,true)!==c.state.farm)return 'Carrier or Farm Changed';
      return '';
    };
    const back=expeditions()?(farming?'adventure':'underground'):
      document.querySelector('#screen-adventure.active')?'adventure':
      document.querySelector('#screen-map.active')?'map':null;
    const ok=await withTeam(c,m,async(root,origin)=>{
      const latest=read();
      if(!rotation||latest?.carrier?.key!==m.key||latest.state.backup?.away!==c.state.backup.away||
        !same(latest.locked,c.locked)||latest.carrier.id!==m.id)return false;
      // Inserting directly over Slot 1 would send the first trainee to the PC.
      // Fill the empty slot, then swap the last Pokémon into each successive
      // position. Every intermediate roster retains the entire trainee team.
      const last=before.length;
      let after=[...before,m.key];
      if(!await move(root,origin,last,before,after,check))return false;
      for(let i=0;i<last;i++){
        before=after;
        after=before.slice();
        [after[i],after[last]]=[after[last],after[i]];
        const source=await until(()=>{
          const strip=teamBar(root);
          if(strip&&before.every((id,j)=>strip.children[j]?.dataset.uid===String(id)))return strip.children[last];
        });
        if(!source||obstacle(farming)||!root.matches('.active')||
          !await move(root,source,i,before,after,check))return false;
      }
      if(!same(after,[m.key,...c.team]))return false;
      persist(after,c.locked);
      rotation=after;
      notice='Slot 1 · '+m.n+' ✦ Ready';
      return true;
    },check);
    returnTo(back,farming);
    return ok;
  }
  async function replace(c,i,m,pin){
    if(i<1||i>5||i>c.team.length||!c.fits(m,i)||c.locked.some((u,j)=>j!==i-1&&u===m.key))
      return stop('This Pokémon cannot join that slot · Check team and locks');
    const farming=c.state.farm==='Ready'||c.state.farm==='Trainee in Battle';
    if(c.state.farm&&!farming)return stop('Pause SeaL and try again');
    const farmCheck=farming?()=>{
      const raw=saveNow();
      if(farmState(raw)!=='Ready'||!same(raw.team,c.team))return 'Farming changed · Check Team 1';
      return battling(raw,i)?'Waiting · Trainee in Battle':'';
    }:null;
    const back=farming&&document.querySelector('#screen-adventure.active')?'adventure':
      (!pin||farming)&&document.querySelector('#screen-map.active')?'map':null;
    const changed=c.team.slice();changed[i]=m.key;
    const ok=await withTeam(c,m,async(root,origin)=>{
      const latest=read(),copy=latest?.all.get(m.key);
      if(!latest||!same(latest.team,c.team)||!same(latest.locked,c.locked)||!latest.fits(copy,i)||
        copy.id!==m.id||copy.s!==m.s||copy.r!==m.r||copy.l!==m.l)return stop('Team or trainee changed · Try again');
      return move(root,origin,i,c.team,changed,farmCheck);
    },farmCheck);
    returnTo(back,farming);
    if(ok){
      if(pin)c.locked[i-1]=m.key;
      if(pin||rotation&&c.state.backup)persist(changed,c.locked);
      if(rotation)rotation=changed;
      notice='Slot '+(i+1)+' · '+m.n+(m.s?' ✦':'')+' Ready';
    }
    return ok;
  }
  const cardSelector='#modal-root.open .mon-modal .mon-card';
  // The detail heading also strips Mega and Primal forms, unlike the simulator.
  // Only use this map for card titles, never for roster identity or eligibility.
  const cardBases=/* INSERT CARD BASES */{};
  function matching(card,m){
    if(!card||!card.isConnected||!visible(card))return false;
    const name=label(card.querySelector('.dc-head h2')),level=label(card.querySelector('.lvl'));
    // Form cards title the base species. Opening the card still requires the exact copy.
    return (name===m.n||name===NAMES.get(String(cardBases[m.id]??base(m))))&&Number(level.match(/\d+$/)?.[0])===m.l;
  }
  function closeCard(card){
    if(card?.isConnected)carePress(single(card,'.dc-head button.dc-x'));
  }
  async function openCard(c,m,action){
    const back=c.context&&(document.querySelector('#screen-adventure.active')?'adventure':
      document.querySelector('#screen-map.active')?'map':null);
    const check=()=>canSpend(c,m,saveNow(),null)?'':'Waiting · Check Battle and Team';
    const ok=await withTeam(c,m,async(root,origin)=>{
      if(!carePress(origin))return stop('Could not open '+m.n+' · Check the Team screen');
      const card=await until(()=>single(document,cardSelector));
      if(!card)return stop('No Pokémon card opened · Check the Mac');
      try{
        if(!matching(card,m))return stop('Card name or level changed · Review '+m.n);
        if(!canSpend(c,m,saveNow(),card.closest('.modal')))return stop('Battle or team changed · Review '+m.n);
        const ok=await action(card);
        if(!ok&&!notice)return stop('Could not confirm changes for '+m.n+' · Check Lv and Bag');
        return ok;
      }finally{closeCard(card)}
    },check);
    if(dialog)dialog.back=back;
    else if(back&&spendScope(saveNow(),null)===c.context)returnTo(back,false);
    return ok;
  }
  const imageName=button=>(button.querySelector('img')?.getAttribute('src')||'').split('?')[0].split('/').pop();
  async function candies(c,m,i,card){
    const plan=c.state.slots[i].plan;
    if(!plan?.use.some(Boolean)||!c.state.bag)return false;
    const latest=read();
    if(!latest||!same(latest.state.slots[i].plan,plan)||!same(latest.team,c.team))return false;
    const buttons=findAll(card,'.dc-candies button.dc-candy:not(.dc-candy-max)');
    if(buttons.length!==5||buttons.some((b,j)=>imageName(b)!==kinds[j]+'.png'))return false;
    // The game's Max keeps using Exp beyond the guide line. Use the individual
    // controls instead, never more than the per-item quantities confirmed.
    const untilTime=Date.now()+11000,stock=c.state.bag.slice();
    let done=0,expectedLevel=m.l,expectedXP=latest.rows.get(m.key)?.xp;
    for(let j=0;j<5;j++){
      const b=buttons[j];
      for(let n=0;n<plan.use[j];n++){
        const now=saveNow(),v=array(now.mons??now.mz?.m).find(v=>(Array.isArray(v)?v[0]:v?.uid)===m.key);
        const level=Array.isArray(v)?v[2]:v?.level,r=Array.isArray(v)?v[7]?.rank:v?.rank;
        if(Date.now()>untilTime||!canSpend(c,m,now,card.closest('.modal'))||!card.isConnected||
           !visible(card)||!card.contains(b)||!v||(r??0)!==m.r||level!==expectedLevel||
           (Array.isArray(v)?v[3]:v.xp)!==expectedXP||
           !kinds.every((k,p)=>(now.items?.[k]??0)===stock[p]))return false;
        if(level>=100||j!==4&&level>=CANDY_AT[m.r])break;
        if(j===4&&level<CANDY_AT[m.r])return false;
        if(!carePress(b))return done?false:stop('Candy unavailable · Check the Bag and Pokémon card');
        const after=saveNow(),item=array(after.mons??after.mz?.m).find(v=>(Array.isArray(v)?v[0]:v?.uid)===m.key);
        stock[j]--;
        if(!item||(after.items?.[kinds[j]]??0)!==stock[j])return false;
        expectedLevel=Array.isArray(item)?item[2]:item.level;
        if(expectedLevel<level||expectedLevel>100||j===4&&expectedLevel!==level+1)return false;
        expectedXP=Array.isArray(item)?item[3]:item.xp;
        done++;
        notice='Stopped · '+done+' of '+plan.use.reduce((a,b)=>a+b,0)+' Candies Used · Check Lv and Bag';
        if(done%6===0)await wait(60);
      }
    }
    notice=m.n+' · Lv '+expectedLevel+' · '+done+(done===1?' Candy Used':' Candies Used');
    return done>0;
  }
  async function rankOffer(c,m,card){
    const rank=single(card,'button.rk-btn');
    if(!rank||rank.disabled){notice='Rank Up Unavailable · Check Gems';return false}
    if(!carePress(rank))return false;
    const el=await until(()=>single(document,'#modal-root.open .rk-modal'));
    if(!el||label(el.querySelector('.rk-q b'))!==m.n||label(el.querySelector('.rk-say')).replace(/^rank\s+/i,'')!==ranks[m.r+1])return false;
    const rows=findAll(el,'.rk-gems .rk-g'),keys=rows.map(row=>row.dataset.k);
    if(!rows.length||rows.length>2||new Set(keys).size!==keys.length)return false;
    const gems=rows.map((row,i)=>({name:label(row.querySelector('.rk-gn b')),have:count(c.raw.under?.gems?.[keys[i]])}));
    if(gems.some(g=>!g.name||!g.have))return false;
    dialog={el,rows,keys,gems,context:c.context,id:m.id,shiny:m.s,key:m.copy,uid:m.key,need:m.r+1,team:c.team,warning:!!el.querySelector('.ot-warn'),at:Date.now()};
    notice='Choose Gems';return true;
  }
  async function finishRank(c,m,split){
    const d=dialog;
    if(!d||m.key!==d.uid||!visible(d.el)||!same(c.team,d.team))return false;
    const valid=()=>{
      const raw=saveNow();
      return d.context===c.context&&m.id===d.id&&m.s===d.shiny&&canSpend(c,m,raw,d.el)&&
        same(d.keys.map(k=>raw.under?.gems?.[k]),d.gems.map(g=>g.have));
    };
    if(split){
      if(!valid()||Date.now()-d.at>120000||m.l!==100||m.r+1!==d.need||
         split.length!==d.rows.length||split.some((v,j)=>count(v)===null||v>d.gems[j].have)||
         split.reduce((a,b)=>a+b,0)!==d.need)return false;
      for(const [j,row] of d.rows.entries()){
        if(!d.el.contains(row)||row.dataset.k!==d.keys[j])return false;
        const value=()=>label(row.querySelector('.rk-cnt'));
        if(d.rows.length>1){
          if(value()!=='0')return false;
          for(let n=0;n<split[j];n++){
            if(!carePress(single(row,'button[data-d="1"]'))||value()!==String(n+1))return false;
          }
        }
        if(value()!==String(split[j]))return false;
      }
    }
    const target=single(d.el,split?'.modal-actions button.gold':'.modal-actions button.ghost');
    if(split&&!valid()||!carePress(target))return false;
    dialog=null;
    const card=await until(()=>single(document,cardSelector),6500);
    if(card&&matching(card,{...m,l:split?5:m.l}))closeCard(card);
    if(d.back&&spendScope(saveNow(),null)===d.context)returnTo(d.back,false);
    if(!split){notice='Rank Up Canceled';return true}
    const newer=read()?.all.get(m.key);
    if(newer?.r!==d.need)return false;
    notice=m.n+' · Rank '+ranks[d.need];return true;
  }
  async function command(q){
    // Once authorized, a stop must still work if a level changed in transit.
    if(q?.op==='pause'){rotation=null;notice='';return true}
    const c=read();
    if(!c||!q||q.token!==c.state.token)return stop('Training changed · Try again');
    const i=q.slot,m=[...c.all.values()].find(x=>x.copy===q.key);
    notice='';
    if(dialog){
      if(!m||!['rank','cancel'].includes(q.op))return false;
      return finishRank(c,m,q.op==='rank'?q.split:null);
    }
    const b=c.state.backup;
    if(q.op==='backup'){
      if(!b||!['wait','any','pick'].includes(q.mode)||q.mode==='pick'&&(!m||!b.choices.includes(m.copy)))return false;
      persist(c.expected,c.locked,{mode:q.mode,uid:q.mode==='pick'?m.key:null});
      blocked=null;return true;
    }
    if(q.op==='start'){
      if(b)persist(c.expected,c.locked);
      rotationSet=c.raw.teamSets?.on;rotation=c.expected.slice();blocked=null;return true;
    }
    if(b?.away)return false;
    if(!Number.isInteger(i)||i<1||i>5)return false;
    if(q.op==='unlock'){c.locked[i-1]=null;persist(c.team,c.locked);return true}
    if(!m||!m.home||c.team[0]===m.key)return false;
    if(q.op==='choose')return replace(c,i,m,true);
    if(m.key!==c.team[i]&&m.key!==c.locked[i-1])return false;
    if(q.op==='lock'&&m.key===c.team[i]&&!(m.r===5&&m.l===100)){
      if(c.locked.includes(m.key))return false;
      c.locked[i-1]=m.key;persist(c.team,c.locked);return true;
    }
    if(q.op==='review'&&m.l===100&&m.r<5)return openCard(c,m,card=>rankOffer(c,m,card));
    if(q.op==='level'&&m.key===c.team[i]&&m.l<100)return openCard(c,m,card=>candies(c,m,i,card));
    return false;
  }
  async function rotate(){
    if(!rotation||dialog||prompt().length)return false;
    const c=read();
    if(!c||!rotation||rotationSet!==c.raw.teamSets?.on||blocked===c.state.token||specialBattle(c.raw))return false;
    const farming=c.state.farm==='Ready';
    if(obstacle(farming))return false;
    if(!farming&&(c.state.farm||!document.querySelector('#screen-map.active,#screen-team.active')&&
      !(c.state.backup?.away&&expeditions())))return false;
    if(c.state.backup?.away){
      if(!c.carrier)return false;
      if(!await restoreCarrier(c,farming)){
        // Never replay a partial series of swaps against a new lineup.
        if(same(saveNow().team,c.team)&&(document.hidden||prompt().length||farmState(saveNow(),true)!==c.state.farm))return false;
        rotation=null;notice='Rotation Paused · Check Carrier and Team on Mac';
      }
      return true;
    }
    // Give returning locked copies precedence over a new temporary assignment.
    const eligible=(s,i)=>s.next!=null&&(!farming||!battling(c.raw,i));
    const returning=c.state.slots.findIndex((s,i)=>eligible(s,i)&&s.next===s.lock);
    const slot=returning>=0?returning:c.state.slots.findIndex(eligible);
    if(slot<1)return false;
    const target=[...c.all.values()].find(m=>m.copy===c.state.slots[slot].next);
    blocked=c.state.token;
    if(!await replace(c,slot,target,false)){
      if(farming&&rotation){
        const raw=saveNow();
        if(same(raw.team,c.team)&&(farmState(raw)!=='Ready'||battling(raw,slot)||prompt().length||document.hidden)){
          blocked=null;notice='';return false;
        }
      }
      rotation=null;notice='Rotation Paused · Check Team or PC Filters';
    }
    return true;
  }
  return {read,plan,command,rotate,enabled:()=>!!rotation,
    pause:()=>{rotation=null},fail:()=>{rotation=null;notice='Check Team on Mac'}};
})();

// SeaL 6.18.5, eggView / eggTwin. A twin is nested under the first
// egg and shares its species and deadline, but has its own shiny result.
// Only look at the Incubator card, never the next egg or later forecasts.
function visibleIncubator(panel){
  const byNumber=new Map();
  const tab=panel?.querySelector('.cc-body [data-shview="eggs"].cc-sel');
  if(!tab||!visible(tab))return byNumber;
  for(const li of findAll(panel,'.cc-body .cc-sec > ol.cc-q > li.cc-ri')){
    if(!li.querySelector(':scope > .cc-bar')||!visible(li))continue;
    const no=label(li.querySelector('.cc-qn small')).match(/^#(\d+)\s*·/);
    if(!no)continue;
    const k=Number(no[1]),pill=li.querySelector(':scope > .cc-pill');
    const result={name:label(li.querySelector('.cc-qn b')),
      shiny:!pill?false:pill.classList.contains('cc-shiny')?true:null};
    byNumber.set(k,byNumber.has(k)?null:result);
  }
  return byNumber;
}
function incubator(eggs,panel){
  const shown=visibleIncubator(panel);
  return eggs.map(e=>{
    if(!Number.isSafeInteger(e?.id)||!NAMES.has(String(e.id)))return null;
    function shiny(part){
      // A gift may have a fixed result. Never borrow the first egg's so for its twin.
      if(e.id!==490&&(part.so===0||part.so===1))return part.so===1;
      if(typeof part.shiny==='boolean')return part.shiny;
      if(typeof e.shiny==='boolean')return e.shiny;
      if(e.id===490)return false; // Manaphy is shiny-locked except for fixed gifts.
      const match=Number.isSafeInteger(part.k)&&shown.get(part.k);
      return match?.name===NAMES.get(String(e.id))?match.shiny:null;
    }
    const results=[shiny(e)];
    if(e.two&&typeof e.two==='object'&&!Array.isArray(e.two))results.push(shiny(e.two));
    return {id:e.id,shiny:results};
  });
}
function timers(save,team,bays,eggPanel){
  const now=Date.now(),eggs=save.pension?.eggs;
  const result={bays:bayTimers(save.under,bays,now),
    eggs:Array.isArray(eggs)&&eggs.length<=4?eggs.map(e=>remaining(e?.hatchAt,now)):null,
    training:trainingTimers(save,team,now)};
  if(result.eggs?.length){
    try{result.incubator=incubator(eggs,eggPanel)}catch{} // Keep timers if the panel changes.
  }
  return result;
}
function summary(){
  const panel=document.querySelector('#cc-panel');
  const open=!!panel?.classList.contains('cc-open');
  const mega=panel?.hasAttribute('data-planning');
  const view=!panel?'absent':!open?'closed':mega?
    panel.querySelector('#mega-planner')?.shadowRoot?.querySelector('[data-tab][aria-pressed=true]')?.dataset.tab:
    panel.querySelector('.cc-tabs .cc-sel')?.dataset.tab;
  const {menu,bays}=panelData(panel,view);
  const msg={v:2,queue:huntQueue(panel,view)?.data,level:17,guard:reloadGuard(),build:"0.8.6",client,ack,resume:ticket?.id,entry,portraits,menu:menu.map(({btn,...info})=>info),bays,view:view||'unknown',state:panel?.querySelector('.cc-statebar')?.dataset.state||'unknown',report:null};
  if(calculation&&view==='battle'){
    const entry=menu.find(i=>i.action===calculation.action);
    const running=findAll(panel,'.cc-bth button[data-bt-stop]').some(b=>
      label(b.closest('.cc-bth').querySelector('.cc-btname b'))===calculation.name);
    if(running)calculation.started=true;
    if(entry?.scores.length&&!entry.disabled&&(scoreKey(entry)!==calculation.before||calculation.started))
      calculation.done=true;
    msg.calculation={name:calculation.name,state:calculation.done?'Done':running?'Running':'Waiting'};
  }else calculation=null;
  try{
    const raw=JSON.parse(localStorage.getItem('gachamon-save-v1'));
    const data=collection(raw);
    // Unidentifiable copies cannot safely be tracked between polls.
    data.mons=data.mons.filter(m=>{
      if(typeof m.key==='string'&&m.key.length||Number.isSafeInteger(m.key))return true;
      data.skipped++;return false;
    });
    try{msg.sim=simReport(raw,data.mons)}catch{}
    try{msg.mining=mining(raw,data.mons,msg)}catch{}
    const index=m=>array(raw.team).indexOf(m.key);
    const current=data.mons.filter(m=>m.at==='Team').sort((a,b)=>index(a)-index(b));
    const away=data.mons.filter(m=>['Day Care','Underground'].includes(m.at));
    const simple=({n,l,r,s,at})=>({n,l,r,s,at});
    msg.report={roster:data.mons.map(m=>({...simple(m),key:copyKey(m)})),team:current.map(simple),away:away.map(simple),total:data.mons.length,
      shiny:data.mons.filter(m=>m.s).length,rare:data.rare,big:data.big,skipped:data.skipped,
      candy:candyPlan(data,new Set()).filter(x=>x.m.at==='Team').map(({m,need,kind,threshold})=>({...simple(m),need,kind,threshold}))};
    try{msg.bag=inventoryReport(raw)}catch{}
    try{msg.training=trainer.read(raw,data.mons)?.state}catch{}
    try{msg.care=careReport(raw)}catch{}
    try{msg.timers=timers(raw,current,bays,view==='shiny'?panel:null)}catch{training.clear()}
  }catch{training.clear()} // Do not retain a stale collection or XP history.
  return msg;
}
// Re-resolve the currently displayed control. No arbitrary DOM selectors or game controls.
function navigate(view,id){
  if(view==='reload-idle'&&reloadGuard()!=='Ready')return false;
  if(view==='reload-game'||view==='reload-idle'){
    const until=Date.now()+90000;
    setTimeout(()=>{
      if(Date.now()>=until||view==='reload-idle'&&reloadGuard()!=='Ready')return;
      try{sessionStorage.setItem(reloadKey,JSON.stringify({id,until}))}catch{if(view==='reload-idle')return}
      location.reload();
    },500);
    return true;
  }
  if(view==='continue-title'){
    if(!ticket||ticket.id!==id)return false;
    const {until}=ticket;ticket=null;
    continueTitle(until);
    return true;
  }
  if(!permitted(view))return false;
  calculation=null;
  if(/^(bay|pick|dig):/.test(view))return editMining(view);
  if(view==='refresh')return true;
  const panel=document.querySelector('#cc-panel');
  if(!panel)return false;
  if(['mine','battle','dex','queue'].includes(view)){
    if(!panel.classList.contains('cc-open'))document.querySelector('#cc-btn')?.click();
    if(!panel.classList.contains('cc-open'))return false;
    if(panel.hasAttribute('data-planning'))panel.querySelector('#mega-view')?.click();
    panel.querySelector('.cc-tabs button[data-tab="'+view+'"]')?.click();
    return summary().view===view;
  }
  if(view.startsWith('queue:'))return summary().view==='queue'&&editQueue(panel,view);
  if(summary().view!=='battle')return false;
  const menu=panelData(panel,'battle').menu;
  const item=menu.find(x=>x.action===view);
  if(!item||item.disabled)return false;
  if(view.startsWith('current:')){
    const f=currentTeams.get(item);
    if(!f)return false;
    if(f.event!=='raid')trainer.pause();
    offers.clear();
    applied=f;
    return true; // No Apply, save or game click.
  }
  if(view.startsWith('hunt:')){
    if(item.selected||!visible(item.btn)||item.btn.getAttribute('aria-pressed')!=='false'||
       panel.querySelector('.cc-statebar')?.dataset.state!=='off')return false;
    offers.clear();
    item.btn.click();
    return true; // Membership is confirmed only by the next SeaL panel report.
  }
  if(view.startsWith('fight:')||view.startsWith('map:')){
    if(!applied||!item.btn||!item.btn.isConnected||!visible(item.btn))return false;
    if(view.startsWith('fight:'))applied=null;
    else applied.stage=null;
    item.btn.click();
    return true;
  }
  if(view.startsWith('apply:')){
    if(!item.parent?.startsWith('calc:raid:'))trainer.pause();
    applied=null;
    const card=item.btn.closest('.cc-bt'),end=item.btn.parentElement;
    const row=findAll(card,'.cc-btg > .cc-bte').indexOf(end);
    if(row<0)return false;
    offers.clear();
    item.btn.click();
    const live=panelData(panel,'battle').menu.find(x=>x.action===item.parent);
    const after=findAll(live?.btn.closest('.cc-bt'),'.cc-btg > .cc-bte')[row];
    if(!after?.querySelector('.cc-done,button[data-bt-which="back"]'))return false;
    rememberFight(item.parent,item.row,menu);
    return true;
  }
  if(view.startsWith('calc:'))calculation={name:item.title,action:view,before:scoreKey(item)};
  item.btn.click();
  if(view==='event:open')return !!document.querySelector('#screen-raid.active #raid-root');
  if(view==='event:raids')return !!document.querySelector('#screen-raid.active #raid-root .rh-pn');
  if(view.startsWith('step:')){
    // A step change also changes the card key. Verify the newly selected step.
    const [,kind,boss,week]=view.split(':');
    return panelData(panel,'battle').menu.some(m=>m.selected&&m.action.startsWith('step:'+kind+':'+boss+':'+week+':')&&m.action.endsWith(view.slice(-2)));
  }
  if(view.startsWith('sim:')||view.startsWith('calc:'))return true; // Request dispatched, result is reported separately.
  return panelData(panel,'battle').menu.some(x=>x.action===view&&x.selected);
}
function send(){
  if(active)return;
  active=true;
  const sentAt=Date.now();
  const finish=()=>{active=false};
  try{
    GM_xmlhttpRequest({method:'POST',url,timeout:6000,anonymous:true,redirect:'error',
      headers:{'Content-Type':'application/json','X-Mega-Bridge':'1'},data:JSON.stringify(summary()),
      async onload(res){
        finish();
        if(res.status!==200)return;
        const cmd=JSON.parse(res.responseText);
        if(cmd?.view==='training'&&cmd.id!==ack?.id){
          active=true;
          let ok=false;
          try{
            if(Date.now()-sentAt<4000)ok=await trainer.command(cmd.training);
          }catch{trainer.fail()}
          ack={id:cmd.id,ok};finish();send();return;
        }
        if(!cmd&&trainer.enabled()&&Date.now()-sentAt<4000){
          active=true;
          try{await trainer.rotate()}catch{trainer.fail()}finally{finish()}
          return;
        }
        // Browsing Mining or a raid need not disarm the backup. Keep the
        // normal screen, prompt, battle and exact party checks on every move.
        const view=cmd?.view;
        if(cmd?.careRun||view&&!['refresh','training','mine','battle','group:raid','event:open','event:raids'].includes(view)&&
          !/^(bay|pick|dig|apply|current|calc:raid):/.test(view)&&
          !(/^(fight|map):/.test(view)&&applied?.event==='raid'))trainer.pause();
        if(cmd?.careRun){
          if(Date.now()>=sentAt&&Date.now()-sentAt<4000)carePulse(cmd.careRun);
          return;
        }
        if(careRun&&cmd?.view!=='refresh')carePulse(null);
        if(cmd&&cmd.id!==ack?.id){
          let ok=false;
          try{ok=navigate(cmd.view,cmd.id)}catch{}
          ack={id:cmd.id,ok};
          send();
        }
      },onerror:finish,ontimeout:finish,onabort:finish});
  }catch{finish()}
}
send();
setInterval(send,5000);
document.addEventListener('visibilitychange',send);
})();
