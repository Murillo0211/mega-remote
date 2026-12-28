const el=q=>document.querySelector(q);
const ranks=['Unranked','I','II','III','IV','V'];
const views={absent:'Tools Missing',closed:'Panel Closed',battle:'Battles',mine:'Mining',chapter:'Chapter',queue:'Hunt',slots:'Casino',dex:'Pokédex',rank:'Rank Up',shiny:'Shiny',candy:'Leveling',tiers:'Tiers'};
const states={off:'Off',paused:'Paused',bad:'Check Mac',good:'Running',warn:'Notice'};
let current=null,tab='team',offline=false,posting=false,error='',busy=false;
function node(tag,value){
  const e=document.createElement(tag);e.textContent=value;return e;
}
function display(){
  const last=current?.last,age=current?.age,r=last?.report;
  const fresh=!offline&&last&&age<=90000;
  el('#live').textContent=offline?'Offline':fresh?'Connected':age!=null?'Stale':'Waiting';
  el('#live').dataset.up=String(!!fresh);
  el('#age').textContent=offline?'Mac unreachable · Check VPN':age==null?'Waiting for Mac Bridge':'Last report · '+(age<60000?Math.floor(age/1000)+' s':Math.floor(age/60000)+' min')+' ago';
  el('#mac').textContent=last?(views[last.view]||'Unknown View')+' · '+(states[last.state]||'Status Unknown'):'No recent report';
  el('#result').textContent=error||current?.result||'';
  for(const b of document.querySelectorAll('[data-view]'))b.disabled=!fresh||posting||current.result==='Waiting';
  for(const b of document.querySelectorAll('[data-tab]'))b.setAttribute('aria-pressed',b.dataset.tab===tab);
  const main=el('main');main.replaceChildren();
  if(!fresh){main.append(node('p','Keep the Mac awake with the game open in Chrome.'));return}
  if(!r){main.append(node('p','Chrome connected. Local Pokémon list unavailable.'));return}
  const title={team:r.total+' Pokémon · '+r.shiny+' shiny',away:'Underground & Day Care',candy:'Rare Candy '+(r.rare??'?')+' · Exp. Candy Big '+(r.big??'?')};
  main.append(node('h2',title[tab]));
  if(r.skipped)main.append(node('p',r.skipped+' unreadable entries'));
  for(const m of r[tab]){
    const row=node('div','');row.className='row';
    const left=node('div',m.n+(m.s?' ✦':''));
    const detail='Lv '+m.l+' · '+ranks[m.r];
    if(tab!=='team')left.append(document.createElement('br'),node('small',detail));
    const step=m.kind==='rare'?m.need+' Rare':'≤ '+m.need+' Big → Lv '+m.threshold;
    row.append(left,node('span',tab==='team'?detail:tab==='away'?m.at:step));main.append(row);
  }
  if(!r[tab].length)main.append(node('p','None listed'));
  if(tab==='candy')main.append(node('p','Team only. Big estimates exclude partial XP. Counts are per Pokémon.'));
}
async function check(){
  if(busy)return;busy=true;
  try{
    const res=await fetch('/state',{signal:AbortSignal.timeout(8000)});
    if(!res.ok)throw Error();
    current=await res.json();offline=false;
  }catch{offline=true;current=null}
  busy=false;display();
}
el('nav').onclick=e=>{if(e.target.dataset.tab){tab=e.target.dataset.tab;display()}};
el('#controls').onclick=async e=>{
  const view=e.target.dataset.view;if(!view||posting)return;
  posting=true;error='';display();
  try{
    const res=await fetch('/view',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({view}),signal:AbortSignal.timeout(8000)});
    if(!res.ok)throw Error();
  }catch{error='Request failed. Check the Mac.'}
  await check();posting=false;display();
};
el('#check').onclick=check;
document.addEventListener('visibilitychange',()=>{if(!document.hidden)check()});
setInterval(()=>{if(!document.hidden)check()},5000);
check();
