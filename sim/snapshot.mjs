// Only the Mac server sees the details. Per-tab copy numbers disambiguate identical Pokémon.
import {data} from './data.mjs';
import {dex,stats,byName,profile} from './pokemon.mjs';
const boundaries=[151,251,386,493,649,721];
const region=id=>boundaries.findIndex(hi=>id<=hi);
export const shinyRegions=boundaries.map((_,r)=>data.cards.filter(d=>region(d.id)===r&&!d.legend&&!data.rules.quest.includes(d.id)).map(d=>d.id));
export const alternateBases=Object.fromEntries(data.cards.filter(d=>d.id!==d.base&&!d.mega).map(d=>[d.id,d.base]));
const integer=(v,max)=>Number.isInteger(v)&&v>=0&&v<=max;
export function snapshot(roster,sim){
  const full=Array.isArray(sim?.details)&&sim.details.length===roster.length;
  const speed=full&&Number.isFinite(sim.speed)?Math.max(1,...data.rules.SPEEDS.filter(n=>n<=sim.speed)):null;
  const out={speed,auto:!full||sim.auto!==false,basic:!full,mons:[],loans:[],skipped:0};
  const seen=new Set();
  function project(row,item,loan=false){
    const {n,l,r,s,key,at}=row;
    const d=item?dex.get(item.id):byName(n);
    if(!d||d.name!==n||!integer(l,100)||!l||!integer(r,5)||typeof s!=='boolean'||seen.has(key))throw Error();
    const bonus=loan?item.bonus:sim?.bonus?.[region(d.base)];
    const assumed=s&&!integer(bonus,10);
    const up={};
    for(const k of stats){
      const v=item?.up?.[k];
      if(v!=null&&(!Number.isFinite(v)||v<0||v>25))throw Error();
      if(v)up[k]=v;
    }
    const down=item?.down??null;
    if(Object.keys(up).length>2||down!==null&&(!stats.includes(down)||up[down]))throw Error();
    const ban=Array.isArray(item?.ban)?d.learn.filter(([lv,k])=>lv<=l&&item.ban.includes(k)).map(x=>x[1]):[];
    seen.add(key);
    return profile(d.id,{level:l,rank:r,shiny:s,key,at,loan,up,down,ban,assumed,bonus:s&&!assumed?bonus:0});
  }
  roster.forEach((row,i)=>{
    if(!['PC','Team','Underground'].includes(row.at))return;
    try{out.mons.push(project(row,full?sim.details[i]:null))}catch{out.skipped++}
  });
  if(full&&Array.isArray(sim.loans)){
    for(const m of sim.loans.slice(0,48)){
      try{
        out.loans.push(project({key:-1-out.loans.length,n:dex.get(m.id).name,l:m.l,r:m.r,s:m.s,at:'PC'},m,true));
      }catch{out.skipped++}
    }
  }
  return out;
}
