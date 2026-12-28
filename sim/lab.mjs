import {data} from './data.mjs';
import {localRoster,available,parisDay,matchRoster} from './roster.mjs';
import {dex,stats,profile,fighter} from './pokemon.mjs';
import {zones,areas,battleTrials,undergroundTrials,paired,mean} from './compare.mjs';
import {presets} from './guides.mjs';

const root=typeof labRoot==='undefined'?document:labRoot;
const $=id=>root.getElementById(id);
const library=presets(GUIDES).list;
const ranks=['Unranked','I','II','III','IV','V'];
const labels=['Attack','Defense','Sp. Atk','Sp. Def','Speed'];
const names=d=>d.id===90025?'Pikachu (Cap)':d.name;
const cards=data.cards.filter(d=>d.id!==132).sort((a,b)=>names(a).localeCompare(names(b)));
const opt=(value,label,current)=>`<option value="${value}" ${value===current?'selected':''}>${label}</option>`;
const select=(key,label,items,value)=>`<label>${label}<select data-key="${key}">${items.map(([v,t])=>opt(v,t,value)).join('')}</select></label>`;
const pairs=items=>items.map((x,i)=>[i,x]);
const steps=Array.from({length:11},(_,i)=>[i,2*i+'%']);
let roster,owned=[];
function refresh(){
  roster=null;
  try{
    roster=localRoster();
    if(!roster)return;
    const note=roster.source==='Tracker'?
      'Read '+new Date(roster.at).toLocaleString()+'. Tastes and move bans unavailable. Shiny bonuses estimated. '+(roster.daily?'Returned duplicates held out together.':'Daily list missing. Underground import paused.'):
      'Team order, tastes and disabled moves included. Check Underground use manually. '+(roster.rows.some(p=>p.shiny&&p.bonus==null)?'Missing shiny bonuses estimated.':'');
    $('info').textContent=roster.source+' · '+roster.rows.length+' Pokémon · '+roster.skipped+' skipped. '+note;
    if(typeof roster.auto==='boolean')settings.auto=+roster.auto;
  }catch{$('info').textContent='List unavailable. Open the game, then refresh.'}
  $('collection').hidden=false;
}
function adopt(p,index){
  return {...structuredClone(p),owned:index,bonus:p.bonus??settings.bonus};
}
let mining,target,choices,teams,indices;
const settings={mode:6,start:150,top:721,auto:1,n:2000,bonus:5};
function setup(ug){
  mining=ug;
  target=ug?0:718;
  settings.n=ug?64:2000;
  settings.bonus=ug?10:5;
  $('fight').setAttribute('aria-pressed',!ug);
  $('mine').setAttribute('aria-pressed',ug);
  $('settings').innerHTML=select('target',ug?'Area':'Boss',ug?pairs(areas):zones.map(z=>[z.id,dex.get(z.id).name]).sort((a,b)=>a[1].localeCompare(b[1])),target)+
    (ug?select('start','Start Floor',[1,...data.rules.UG.START_FLOORS].map(x=>[x,x]),settings.start)+
    select('top','Through Region',[151,251,386,493,649,721].map((x,i)=>[x,['Kanto','Johto','Hoenn','Sinnoh','Unova','Kalos'][i]]),settings.top)+
    select('auto','Auto Switch',pairs(['Off','On']),settings.auto):
    select('mode','Difficulty',pairs(['Normal',...ranks.slice(1).map(x=>'Elite '+x),'Shiny']),settings.mode))+
    select('n',ug?'Routes':'Battles',(ug?[32,64,128,256]:[500,2000,10000]).map(x=>[x,x.toLocaleString()]),settings.n)+
    select('bonus','Shiny Bonus · Set All',steps,settings.bonus);
  reset();
}
function load(i,index){
  indices[i]=index;
  teams[i]=structuredClone(choices[index].team);
  teams[i].forEach(p=>p.bonus=settings.bonus);
}
function reset(){
  choices=library.filter(t=>t.mining===mining).sort((a,b)=>Number(b.id===target)-Number(a.id===target));
  owned=roster?available(roster,mining):[];
  teams=[];indices=[];
  load(0,0);load(1,1);
  $('all').hidden=choices[0].id!==target;
  const active=owned.map(adopt).filter(p=>p.at==='Team').sort((a,b)=>a.order-b.order);
  if(!mining&&active.length===6){teams[0]=active;indices[0]=-1}
  $('note').textContent=target===72001?'Hoopa Unbound disagrees sharply with guide results. Avoid relying on this matchup.':
    choices[0].id!==target?'No matching guide. Edit the example teams below.':
    mining?'Check each shiny Pokémon’s regional bonus.':'Guide teams are for shiny fights. Check regional bonuses.';
  render();
}
function render(){
  $('results').hidden=true;
  $('teams').innerHTML=teams.map((team,i)=>{
    const matches=matchRoster(team,owned).filter(j=>j>=0).length;
    const src=choices[indices[i]]||{src:roster?.source==='Tracker'?'Tracker · Check Slot Order':'Game Team'};
    return `<article data-team="${i}"><div class="line"><h2>Team ${'AB'[i]}</h2>${i?'<button class="edit" id="copy">Copy A to B</button>':''}</div>
    ${select('preset','Load Lineup',[...(indices[i]===-1?[[-1,'My Team']]:[]),...pairs(choices.map(t=>t.title))],indices[i])}
    <small>${src.link?`<a target="_blank" rel="noreferrer" href="${src.link}">${src.src}</a>`:src.src} · Starting Lineup</small>
    ${owned.length?'<div><button class="edit" data-match="'+i+'">Use My Copies · '+matches+' of '+team.length+'</button><small>Unmatched slots stay as examples.</small></div>':''}
    ${team.map((p,j)=>`<details data-slot="${j}"><summary></summary><div></div></details>`).join('')}</article>`;
  }).join('');
  for(const button of $('teams').querySelectorAll('[data-match]'))button.onclick=()=>{
    const i=+button.dataset.match;
    const matches=matchRoster(teams[i],owned);
    teams[i]=teams[i].map((p,j)=>matches[j]<0?p:adopt(owned[matches[j]],matches[j]));
    render();
  };
  $('copy').onclick=()=>{teams[1]=structuredClone(teams[0]);indices[1]=indices[0];render()};
  for(const el of $('teams').querySelectorAll('details')){
    summary(el);
    el.ontoggle=()=>{if(el.open)edit(el)};
  }
}
function current(el){return teams[el.closest('article').dataset.team][el.dataset.slot]}
function summary(el){
  const p=current(el);
  el.firstChild.innerHTML=`<span>Lv ${p.level} · ${ranks[p.rank]}</span>${names(dex.get(p.id))}${p.shiny?' ✦':''}${p.owned!=null?' <small>Mine</small>':''}`;
}
function edit(el){
  const p=current(el),d=dex.get(p.id);
  const keys=Object.keys(p.up);
  const choices=[['','None'],...stats.map((k,i)=>[k,labels[i]])];
  const moves=[...new Set(d.learn.filter(([lv])=>lv<=p.level).map(x=>x[1]))];
  let details='';
  try{
    const f=fighter(p,{tier:mining?0:Math.min(settings.mode,5),underground:mining});
    details='<p>HP '+f.hp+' · '+stats.map((k,i)=>['Atk','Def','SpA','SpD','Spe'][i]+' '+f[k]).join(' · ')+'</p>';
  }catch{details='<p>Check stats and moves</p>'}
  el.lastChild.innerHTML=(owned.length?select('owned','My Pokémon',[[-1,'Choose a Copy'],...owned.map((m,i)=>[i,names(dex.get(m.id))+(m.shiny?' ✦':'')+' · Lv '+m.level+' · '+ranks[m.rank]+' · '+m.at+' #'+(i+1)]).sort((a,b)=>a[1].localeCompare(b[1]))],p.owned??-1):'')+details+select('id','Pokémon',cards.map(x=>[x.id,names(x)]),p.id)+
    `<div class="grid"><label>Lv<input type="number" min="1" max="100" data-key="level" value="${p.level}" ${mining?'disabled':''}></label>`+
    select('rank','Rank',pairs(ranks),p.rank)+select('shiny','Shiny',pairs(['No','Yes']),+p.shiny)+select('bonus','Regional Bonus',steps,p.bonus)+
    [0,1].map(i=>select('up'+i,'Boost '+(i+1),choices,keys[i]||'')+select('points'+i,'Taste Level',Array.from({length:25},(_,j)=>[j+1,j+1]),p.up[keys[i]]||25)).join('')+
    select('down','Lowered',choices,p.down||'')+'</div><p>Enabled Moves</p>'+
    moves.map(k=>`<label class="move"><input type="checkbox" data-key="move" value="${k}" ${p.ban.includes(k)?'':'checked'}>${k.replaceAll('-',' ').replace(/\b\w/g,x=>x.toUpperCase())}</label>`).join('');
}
$('inputs').onchange=({target:e})=>{
  $('results').hidden=true;
  const key=e.dataset.key,v=+e.value,slot=e.closest('[data-slot]');
  if(slot){
    const p=current(slot);
    if(key==='owned'){
      if(v>=0)teams[slot.closest('article').dataset.team][slot.dataset.slot]=adopt(owned[v],v);
      summary(slot);edit(slot);return;
    }
    delete p.owned;
    if(key==='id')teams[slot.closest('article').dataset.team][slot.dataset.slot]=profile(v,{bonus:settings.bonus});
    else if(key==='move'){p.ban=e.checked?p.ban.filter(k=>k!==e.value):[...p.ban,e.value];summary(slot);return}
    else if(key==='shiny')p.shiny=!!v;
    else if(key==='down')p.down=e.value||null;
    else if(/^(up|points)/.test(key)){
      p.up={};
      for(let i=0;i<2;i++){
        const stat=slot.querySelector('[data-key=up'+i+']').value;
        if(stat)p.up[stat]=+slot.querySelector('[data-key=points'+i+']').value;
      }
    }else{
      p[key]=v;
      if(key==='level')p.ban=p.ban.filter(k=>dex.get(p.id).learn.some(([lv,m])=>m===k&&lv<=v));
    }
    summary(slot);edit(slot);
  }else if(key==='target'){target=v;reset()}
  else if(key==='preset'){if(v>=0)load(+e.closest('article').dataset.team,v);render()}
  else{
    settings[key]=v;
    if(key==='bonus'){teams.flat().forEach(p=>{p.bonus=v;if(p.shiny)delete p.owned});render()}
    if(key==='mode')render()
  }
};
$('fight').onclick=()=>{if(mining)setup(false)};
$('mine').onclick=()=>{if(!mining)setup(true)};
function score(r,i){
  const xs=r.values.slice().sort((a,b)=>a-b),avg=mean(xs);
  const q=p=>xs[Math.floor(p*xs.length)];
  const damage=r.damage?.map((v,j)=>names(dex.get(teams[i][j].id))+' · '+Math.round(v)).join('<br>');
  return `<div>Team ${'AB'[i]}<strong>${mining?avg.toFixed(1):(100*avg).toFixed(1)+'%'}</strong><small>${mining?
    'Floors '+q(.1)+'–'+q(.9)+' · Middle 80%<br>'+r.guards+' Guard Losses':
    xs.filter(Boolean).length+' of '+xs.length+' Wins<br>'+r.bossHP+' Boss HP'}</small>
    ${damage?'<details><summary>Avg. Damage</summary><small>'+damage+'</small></details>':''}</div>`;
}
const pause=()=>new Promise(resolve=>setTimeout(resolve,0));
$('all').onclick=()=>run(true);
$('compare').onclick=()=>run(false);
async function run(all){
  const btn=$('compare'),panel=$('results');
  $('all').disabled=$('inputs').disabled=btn.disabled=true;
  btn.textContent='Running…';panel.hidden=true;
  try{
    await pause();
    const {n,start,top,auto,mode}=settings;
    if(!all&&mining&&roster?.day&&parisDay(Date.now())!==roster.day&&teams.flat().some(p=>p.owned!=null))throw Error('New day. Refresh List first.');
    const counts=teams.map(t=>t.filter(p=>p.owned!=null).length);
    const ownedNote=roster?'<p>Your copies · A '+counts[0]+' of '+teams[0].length+' · B '+counts[1]+' of '+teams[1].length+'</p>':'';
    const options=choices.filter(t=>t.id===target);
    const rosters=all?options.map(t=>t.team.map(p=>({...p,bonus:settings.bonus}))):teams;
    const begin=performance.now();
    const results=mining?await undergroundTrials(rosters,{area:target,start,top,auto:!!auto,n,progress:async i=>{btn.textContent=i+' of '+n;await pause()}}):battleTrials(rosters,target,n,206,mode);
    const ms=Math.round(performance.now()-begin);
    if(all){
      const table=results.map((r,i)=>({title:options[i].title,avg:mean(r.values)})).sort((a,b)=>b.avg-a.avg);
      panel.innerHTML='<h2>Guide Estimates</h2><p>Lv 100 · V · '+settings.bonus*2+'% shiny bonus · '+n+' trials each</p>'+
        table.map(r=>'<div class="line">'+r.title+'<b>'+(mining?r.avg.toFixed(1):(100*r.avg).toFixed(1)+'%')+'</b></div>').join('')+
        '<small>Use Compare Teams to check close results.</small>';
      return;
    }
    const {delta,margin,clear}=paired(...results.map(r=>r.values)),scale=mining?1:100;
    panel.innerHTML=`<h2>${clear?'Team '+(delta>0?'B':'A')+' Leads':'No Clear Lead'}</h2>${ownedNote}<div id="scores">${results.map(score).join('')}</div>
      <p>B − A · ${(scale*delta).toFixed(1)} ${mining?'floors':'percentage points'}<br>${margin?'Approx. 95% margin ±'+(scale*margin).toFixed(1):'No variation in paired differences'} · ${ms} ms</p>`;
  }catch(error){panel.textContent=error.message}
  finally{
    $('all').disabled=$('inputs').disabled=btn.disabled=false;btn.textContent='Compare Teams';
    panel.hidden=false;panel.scrollIntoView({block:'start'});
  }
};
$('reload').onclick=()=>{refresh();setup(mining)};
refresh();
setup(false);
