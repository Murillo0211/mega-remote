import {byName,profile,checkTeam,fighter} from './pokemon.mjs';
import {areas,zones} from './compare.mjs';
import {dex} from './pokemon.mjs';

const key=s=>s.toLowerCase().replace(/[^a-z0-9]/g,'');
export function member(m){
  const d=byName(m.n),learn=d.learn.map(x=>x[1]);
  const only=m.only?.map(key);
  if(only?.some(k=>!learn.some(x=>key(x)===k)))throw Error('Check required moves for '+m.n);
  const ban=learn.filter(k=>only?!only.includes(key(k)):m.ban?.some(x=>key(x)===key(k)));
  return profile(d.id,{shiny:!!m.s,bonus:5,up:m.up?{[m.up]:points(m.pc)}:{},ban});
}
export function presets(guides){
  const list=[],skipped=[];
  for(const g of guides){
    const mining=!!g.ug;
    const id=mining?areas.indexOf(g.chip):zones.find(z=>dex.get(z.id).name===g.mon)?.id;
    if(id==null||id<0)continue;
    for(const t of g.teams){
      try{
        const team=t.mons.map(member);
        checkTeam(team,mining);
        team.forEach(p=>fighter(p));
        list.push({mining,id,team,title:g.chip+' · '+t.name,src:g.src,link:g.link,win:t.win,floor:t.floor,group:g.group});
      }catch(e){skipped.push([g.chip,t.name,e.message])}
    }
  }
  return {list,skipped};
}

// Closest integer training level to a guide's rounded taste percentage.
function points(pc=20){
  const difference=x=>Math.abs(20*(.6*(1-(1-x/25)**2)+.4*x/25)-pc);
  return Array.from({length:26},(_,i)=>i).reduce((a,b)=>difference(a)<=difference(b)?a:b);
}
