// ==UserScript==
// @name         Mega Remote · Mac Bridge
// @namespace    Murillo0211.mega-remote
// @version      0.1.0
// @description  Share local team and candy summaries with Mega Remote on this Mac. View controls only.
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
let ack=null,active=false;
function summary(){
  const panel=document.querySelector('#cc-panel');
  const open=!!panel?.classList.contains('cc-open');
  const mega=panel?.hasAttribute('data-planning');
  const view=!panel?'absent':!open?'closed':mega?
    panel.querySelector('#mega-planner')?.shadowRoot?.querySelector('[data-tab][aria-pressed=true]')?.dataset.tab:
    panel.querySelector('.cc-tabs .cc-sel')?.dataset.tab;
  const msg={v:1,client,ack,view:view||'unknown',state:panel?.querySelector('.cc-statebar')?.dataset.state||'unknown',report:null};
  try{
    const raw=JSON.parse(localStorage.getItem('gachamon-save-v1'));
    const data=collection(raw);
    const index=m=>array(raw.team).indexOf(m.key);
    const current=data.mons.filter(m=>m.at==='Team').sort((a,b)=>index(a)-index(b));
    const away=data.mons.filter(m=>['Day Care','Underground'].includes(m.at));
    const simple=({n,l,r,s,at})=>({n,l,r,s,at});
    msg.report={team:current.map(simple),away:away.map(simple),total:data.mons.length,
      shiny:data.mons.filter(m=>m.s).length,rare:data.rare,big:data.big,skipped:data.skipped,
      candy:candyPlan(data,new Set()).filter(x=>x.m.at==='Team').map(({m,need,kind,threshold})=>({...simple(m),need,kind,threshold}))};
  }catch{} // Send an unavailable state instead of retaining a stale collection.
  return msg;
}
// Only existing display controls. No arbitrary selectors or gameplay actions.
function navigate(view){
  if(view==='refresh')return true;
  const panel=document.querySelector('#cc-panel.cc-open');
  if(!panel)return false;
  const toggle=panel.querySelector('#mega-view');
  if(['candy','rank','shiny','tiers'].includes(view)){
    const root=panel.querySelector('#mega-planner')?.shadowRoot;
    if(!root||!toggle)return false;
    if(!panel.hasAttribute('data-planning'))toggle.click();
    root.querySelector('#refresh')?.click();
    root.querySelector('nav button[data-tab="'+view+'"]')?.click();
  }else if(view==='dex'){
    if(panel.hasAttribute('data-planning'))toggle?.click();
    panel.querySelector('.cc-tabs button[data-tab="dex"]')?.click();
  }else return false;
  return summary().view===view;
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
