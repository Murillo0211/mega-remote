// Read only on the page that owns the data, never from an unrelated origin.
import {data} from './data.mjs';
import {dex,byName,profile,fighter,stats} from './pokemon.mjs';
export const parisDay=now=>new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Paris'}).format(now);
const home=['PC','Team'];
const key=p=>dex.get(p.id).name+(p.shiny?'|shiny':'');
export function trackerRoster(raw,fixes,now=Date.now()){
  if(!Array.isArray(raw?.list)||!Number.isSafeInteger(raw.at)||raw.at<=0||raw.at>now+60000)throw Error('Open the game and refresh Tracker.');
  const day=parisDay(now),rows=[];
  const daily=raw.used?.day===day&&raw.used.n&&typeof raw.used.n==='object'&&!Array.isArray(raw.used.n);
  const fix=fixes?.day===day?fixes.fix:null;
  const away=new Map();
  let skipped=0;
  for(const row of raw.list){
    try{
      const [name,shiny,level,rank,at]=row;
      const p=profile(byName(name).id,{level,rank,shiny,at});
      if(![...home,'Underground','Day Care','Out on Trade'].includes(at))throw Error();
      fighter({...p,bonus:0});
      rows.push(p);
      if(at==='Underground')away.set(key(p),(away.get(key(p))||0)+1);
    }catch{skipped++}
  }
  for(const p of rows){
    const k=key(p),seen=raw.used?.n?.[k]??0,c=fix?.[k];
    const count=c?(seen>c.seen?Math.max(seen,c.n):c.n):seen;
    // The snapshot omits unique IDs. If any returned copy went, we cannot tell which one.
    p.used=!daily||!Number.isSafeInteger(count)||count<0||count>(away.get(k)||0);
  }
  return {rows,skipped,at:raw.at,auto:raw.auto,daily:!!daily,source:'Tracker',day};
}
function bonuses(save){
  if(!save.dex||typeof save.dex!=='object'||Array.isArray(save.dex))return ()=>undefined;
  const caught=new Set();
  for(const [id,d] of Object.entries(save.dex)){
    const entry=dex.get(+id);
    if(entry&&!entry.mega&&(Array.isArray(d)?save.mz?.dx===1&&d[3]:d?.shiny))caught.add(entry.base);
  }
  const caps=[151,251,386,493,649,721];
  const region=id=>caps.findIndex(x=>id<=x);
  const steps=caps.map((_,r)=>{
    const pool=data.cards.filter(d=>region(d.id)===r&&!d.legend&&!data.rules.quest.includes(d.id));
    return Math.floor(10*pool.filter(d=>caught.has(d.id)).length/pool.length);
  });
  return id=>steps[region(dex.get(id).base)];
}
export function gameRoster(save){
  const compact=save?.fmt===2;
  const all=compact?save?.mz?.m:save?.mons;
  if(!Array.isArray(all))throw Error('Unsupported local list. Use Tracker.');
  const team=Array.isArray(save.team)?save.team:[],bonus=bonuses(save),rows=[],away=new Set(),seen=new Set();
  for(const o of [save.tradeOut,...save.worldOuts||[],...save.mktOut||[],...save.pension?.mons||[]])if(o?.mon?.uid)away.add(o.mon.uid);
  for(const s of save.under?.slots||[])for(const m of s?.mons||[])if(m?.uid)away.add(m.uid);
  let skipped=0;
  for(const item of all){
    try{
      const m=compact&&Array.isArray(item)?{...item[7],uid:item[0],id:item[1],level:item[2]}:item;
      if(!m?.uid||seen.has(m.uid)||away.has(m.uid)||m.lent){skipped++;continue}
      seen.add(m.uid);
      const d=dex.get(m.id),order=team.indexOf(m.uid);
      const up=Object.fromEntries(stats.filter(k=>m.taste?.up?.[k]>0).map(k=>[k,m.taste.up[k]]));
      const ban=d.learn.filter(([lv,k])=>lv<=m.level&&Array.isArray(m.ban)&&m.ban.includes(k)).map(x=>x[1]);
      const p=profile(m.id,{shiny:m.shiny??false,level:m.level,rank:m.rank??0,bonus:bonus(m.id),up,ban,
        down:m.taste?.h??null,at:order<0?'PC':'Team',order});
      fighter({...p,bonus:p.bonus??0});
      rows.push(p);
    }catch{skipped++}
  }
  return {rows,skipped,auto:save.autoSwitch!==false,source:'Game',daily:false};
}
export function localRoster(){
  if(location.origin==='https://pokecatch-online.app')return gameRoster(JSON.parse(localStorage.getItem('gachamon-save-v1')));
  if(location.origin==='https://murillo0211.github.io'&&location.pathname.startsWith('/mega-remote/tracker/')){
    let fix;
    try{fix=JSON.parse(localStorage.getItem('mega-tracker-mine'))?.ug}catch{}
    return trackerRoster(JSON.parse(localStorage.getItem('mega-tracker-list')),fix);
  }
  return null;
}
export function available(roster,mining){
  return roster.rows.filter(p=>home.includes(p.at)&&(!mining||(!p.used&&p.level===100)));
}

// Resolve exact forms and shiny states only. A guide's preferred moves and
// tastes must never silently replace the owned copy's actual information.
export function matchRoster(team,owned){
  const used=new Set();
  return team.map(slot=>{
    const indices=owned.map((_,i)=>i).filter(i=>!used.has(i)&&owned[i].id===slot.id&&owned[i].shiny===slot.shiny);
    indices.sort((a,b)=>owned[b].rank-owned[a].rank||owned[b].level-owned[a].level);
    if(!indices.length)return -1;
    used.add(indices[0]);
    return indices[0];
  });
}
