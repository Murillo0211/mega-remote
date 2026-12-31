// Project the local list onto only what the planner needs. A copy key stays
// in memory for prep selection and is never displayed or persisted.
const ranks=['Unranked','I','II','III','IV','V'];
const array=v=>Array.isArray(v)?v:[];
const count=n=>Number.isSafeInteger(n)&&n>=0?n:null;
function collection(save){
  const list=Array.isArray(save?.mons)?save.mons:save?.fmt===2?save.mz?.m:null;
  if(!Array.isArray(list))throw Error('Unknown collection format');
  const team=new Set(array(save.team)),seen=new Set(),mons=[];
  let skipped=0;
  function add(item,place){
    if(!item)return;
    const m=Array.isArray(item)?{...item[7],uid:item[0],id:item[1],level:item[2]}:item;
    if(m.lent||m.uid!=null&&seen.has(m.uid))return;
    const n=NAMES.get(String(m.id)),r=m.rank??0,l=m.level;
    if(!n||count(r)==null||r>5||count(l)==null||l<1||l>100||
        (m.shiny!=null&&typeof m.shiny!=='boolean')){skipped++;return}
    if(m.uid!=null)seen.add(m.uid);
    const at=place||(team.has(m.uid)?'Team':'PC');
    mons.push({n,r,l,s:!!m.shiny,at,key:m.uid,home:at==='Team'||at==='PC'});
  }
  for(const x of [save.tradeOut,...array(save.worldOuts),...array(save.mktOut)])add(x?.mon,'Trade');
  for(const x of array(save.pension?.mons))add(x?.mon,'Day Care');
  for(const slot of array(save.under?.slots))for(const x of array(slot?.mons))add(x,'Underground');
  for(const x of list)add(x);
  const bag=save.items;
  const inventory=k=>bag&&typeof bag==='object'&&!Array.isArray(bag)?count(Object.hasOwn(bag,k)?bag[k]:0):null;
  return {mons,skipped,rare:inventory('rare-candy'),big:inventory('exp-candy-big')};
}
function candyPlan(snapshot,prep){
  const left={big:snapshot.big,rare:snapshot.rare};
  const rows=snapshot.mons.filter(m=>m.home&&m.l<100).map(m=>{
    const threshold=CANDY_AT[m.r],kind=m.l<threshold?'big':'rare';
    return {m,kind,threshold,need:kind==='big'?bigFor(m):rareFor(m),
      priority:prep.has(m.key)?0:m.at==='Team'?1:2};
  }).sort((a,b)=>a.priority-b.priority||a.need-b.need||a.m.n.localeCompare(b.m.n));
  for(const row of rows){
    const k=row.kind;
    row.ready=left[k]===null?null:left[k]>=row.need;
    // Only allocate whole steps. Keep a shortage visible for the next refresh.
    if(row.ready)left[k]-=row.need;
  }
  return rows;
}
const lists=TIERS.flatMap(t=>{
  const groups=[];
  if(t.tiers)groups.push({t,title:t.chip,entries:t.tiers.flatMap(([tier,label,names])=>
    names.map(n=>({n,tier,label})))});
  for(const [label,names,gems] of t.tops||[])groups.push({t,title:gems?label:t.chip+' · '+label,pool:gems?.pool,
    entries:names.map((n,i)=>({n,tier:'#'+(i+1),label,gem:gems?.details[i]}))});
  return groups;
});
const guideCredit=t=>[t.by,t.date,t.game].filter(Boolean).join(' · ');
const gemDetail=g=>g.types+' · '+g.other+' #'+g.rank;
const gemNotes=g=>'Top 8 of '+g.pool+' Pokémon. '+g.t.setup+'. '+g.t.notes.map(([k,v])=>k+' · '+v).join('. ')+'.';
const qualifies=n=>[TIER_ALIAS[n]||n].flat();
const tierCopyNote='Matching shinies come first, then higher rank, then higher level. Rank Up waits for a shiny if you own one.';
const tierDoneNote='Complete means you own a matching shiny at Lv 100 and Rank V.';
function compareList(group,mons){
  return group.entries.map(entry=>{
    const names=qualifies(entry.n);
    const copies=mons.filter(m=>names.includes(m.n)).sort(tierCopyOrder);
    const family=names[0].split(' (')[0];
    const best=copies[0];
    const alternate=!best&&names[0].includes(' (')&&mons.filter(m=>
      m.n===family||m.n.startsWith(family+' (')).sort(tierCopyOrder)[0];
    // An unavailable or still-training shiny should not direct gems to a regular copy.
    const shiny=!!best?.s;
    const ready=copies.find(m=>m.s===shiny&&m.home&&m.l===100&&m.r<5);
    // Sorting puts a maxed matching shiny first. Check one copy for both stats.
    const max=best?.r===5&&best.l===100;
    return {...entry,best,alternate,ready,max,owned:!!best,shiny,done:shiny&&max};
  });
}
function recommendations(rows,tab){
  if(tab==='tiers')return rows;
  return rows.filter(x=>!['D','F'].includes(x.tier)&&
    (tab==='shiny'?!x.shiny:x.ready&&!x.max));
}
