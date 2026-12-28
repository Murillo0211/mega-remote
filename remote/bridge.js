// ==UserScript==
// @name         Mega Remote · Mac Bridge
// @namespace    Murillo0211.mega-remote
// @version      0.3.1
// @updateURL    http://127.0.0.1:47321/mega-bridge.user.js
// @downloadURL  http://127.0.0.1:47321/mega-bridge.user.js
// @description  Share a local Pokémon list with your private Mega Remote dashboard. Navigate SeaL and request battle simulations.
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
let ack=null,active=false,calculation=null;
function scoreKey(item){
  return JSON.stringify(item.scores.map(({score,wins,team,time})=>[score,wins,team,time]));
}
const keys=new Map();
function copyKey(m){
  if(!keys.has(m.key))keys.set(m.key,keys.size+1);
  return keys.get(m.key);
}
function summary(){
  const panel=document.querySelector('#cc-panel');
  const open=!!panel?.classList.contains('cc-open');
  const mega=panel?.hasAttribute('data-planning');
  const view=!panel?'absent':!open?'closed':mega?
    panel.querySelector('#mega-planner')?.shadowRoot?.querySelector('[data-tab][aria-pressed=true]')?.dataset.tab:
    panel.querySelector('.cc-tabs .cc-sel')?.dataset.tab;
  const {menu,bays}=panelData(panel,view);
  const msg={v:2,build:"0.3.1",client,ack,portraits,menu:menu.map(({btn,...info})=>info),bays,view:view||'unknown',state:panel?.querySelector('.cc-statebar')?.dataset.state||'unknown',report:null};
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
    const index=m=>array(raw.team).indexOf(m.key);
    const current=data.mons.filter(m=>m.at==='Team').sort((a,b)=>index(a)-index(b));
    const away=data.mons.filter(m=>['Day Care','Underground'].includes(m.at));
    const simple=({n,l,r,s,at})=>({n,l,r,s,at});
    msg.report={roster:data.mons.map(m=>({...simple(m),key:copyKey(m)})),team:current.map(simple),away:away.map(simple),total:data.mons.length,
      shiny:data.mons.filter(m=>m.s).length,rare:data.rare,big:data.big,skipped:data.skipped,
      candy:candyPlan(data,new Set()).filter(x=>x.m.at==='Team').map(({m,need,kind,threshold})=>({...simple(m),need,kind,threshold}))};
  }catch{} // Send an unavailable state instead of retaining a stale collection.
  return msg;
}
// Re-resolve the currently displayed control. No arbitrary DOM selectors or game controls.
function navigate(view){
  if(view==="reload-game"){setTimeout(()=>location.reload(),500);return true}
  if(!permitted(view))return false;
  calculation=null;
  if(view==='refresh')return true;
  const panel=document.querySelector('#cc-panel');
  if(!panel)return false;
  if(['mine','battle','dex'].includes(view)){
    if(!panel.classList.contains('cc-open'))document.querySelector('#cc-btn')?.click();
    if(!panel.classList.contains('cc-open'))return false;
    if(panel.hasAttribute('data-planning'))panel.querySelector('#mega-view')?.click();
    panel.querySelector('.cc-tabs button[data-tab="'+view+'"]')?.click();
    return summary().view===view;
  }
  if(summary().view!=='battle')return false;
  const item=panelData(panel,'battle').menu.find(x=>x.action===view);
  if(!item||item.disabled)return false;
  if(view.startsWith('apply:')){
    const card=item.btn.closest('.cc-bt'),end=item.btn.parentElement;
    const row=findAll(card,'.cc-btg > .cc-bte').indexOf(end);
    if(row<0)return false;
    offers.clear();
    item.btn.click();
    const after=findAll(card,'.cc-btg > .cc-bte')[row];
    return card.isConnected&&!!after?.querySelector('.cc-done,button[data-bt-which="back"]');
  }
  if(view.startsWith('calc:'))calculation={name:item.title,action:view,before:scoreKey(item)};
  item.btn.click();
  if(view.startsWith('sim:')||view.startsWith('calc:'))return true; // Request dispatched, result is reported separately.
  return panelData(panel,'battle').menu.some(x=>x.action===view&&x.selected);
}
function send(){
  if(active)return;
  active=true;
  const finish=()=>{active=false};
  try{
    GM_xmlhttpRequest({method:'POST',url,timeout:6000,anonymous:true,redirect:'error',
      headers:{'Content-Type':'application/json','X-Mega-Bridge':'1'},data:JSON.stringify(summary()),
      onload(res){
        finish();
        if(res.status!==200)return;
        const cmd=JSON.parse(res.responseText);
        if(cmd&&cmd.id!==ack?.id){
          let ok=false;
          try{ok=navigate(cmd.view)}catch{}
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
