// Isolated simulations with shared, artificial randomness. No game state or network.
import {data} from './data.mjs';
import {dex,stats,profile,rules,weather,fighter,checkTeam} from './pokemon.mjs';
import {btCore} from './vendor/battle.mjs';
// Independent repeatable samples, never derived from an account or game state.
export function samples(n, seed=42) {
  if (!Number.isInteger(n) || n<1 || n>1000000) throw RangeError('Invalid trial count');
  const words = new Int32Array(4*n);
  for(let i=0;i<words.length;i++) {
    seed=(seed+0x9e3779b9)|0;
    let x=Math.imul(seed^(seed>>>16),0x21f0aaad);
    x=Math.imul(x^(x>>>15),0x735a2d97);
    words[i]=x^(x>>>15);
  }
  return words;
}
const C=data.rules;
export const zones=data.zones.flatMap(z=>[z,...Object.entries(z.formKnobs||{}).map(([id,v])=>({...z,...v,parent:z.id,id:+id}))]);
const common={steps:1,draws:0,sky:0,hard:false,passes:false,foeSlots:1,sweeps:false};
export function encounter(team,bossID,mode=0,cache=new Map()){
  checkTeam(team.map(p=>p.at==="Underground"?{...p,at:"PC"}:p));
  const zone=zones.find(z=>z.id===bossID);
  if(!zone)throw Error('Unsupported encounter');
  if(!Number.isInteger(mode)||mode<0||mode>6)throw Error('Invalid difficulty');
  const tier=Math.min(mode,5),shiny=mode===6,E=C.ELITE;
  if(tier&&team.filter(p=>dex.get(p.id).legend).length>E.LEGENDS)throw Error('Choose one Legendary or Mythical for Elite and shiny fights');
  const allies=team.map(p=>cache.get(p)??fighter(p,{tier}));
  const enemy=fighter(profile(zone.id,{rank:tier,level:tier?100:zone.level,shiny,bonus:Math.round(C.foeBonus*C.SHINY_DEX.STEPS/C.SHINY_DEX.MAX)}),{zone});
  let {hp,power:damage}=zone;
  if(tier){
    const modifiers=table=>table[zone.id]||table[zone.parent]||table[zone.chromaOf];
    const [h,p]=modifiers(C.adjust)?.[tier-1]||[1,1];
    const [sh,sp]=shiny&&modifiers(C.chroma)||[1,1];
    const fixed=zone.elite?.[zone.id]?.[tier]||zone.elite?.[tier];
    hp=fixed?.hp??E.BASE.hp*h*sh*E.HP[tier];
    damage=fixed?.power??E.BASE.power*p*sp*E.POWER[tier];
    enemy.er=E.RESIST[tier];enemy.hurt=E.HURT[tier];
  }
  const aura=tier?1:(allies.reduce((sum,m)=>sum+m.up,0)/team.length)**C.LEGEND_ZONE.AURA;
  const width=1+C.ENEMY_HP_PER_ALLY*(C.TEAM_SIZE-1);
  enemy.hp=Math.floor(enemy.hpBase*(width*(hp*aura)));
  const power=C.ENEMY_DAMAGE.static*(damage*aura**2);
  const stage={...common,hard:!!tier,at:0,foes:[enemy],slots:C.TEAM_SIZE,boss:false,rages:true,mid:!zone.counter,
    power,back:power};
  return {team:allies,course:{stages:[stage],nodes:1,ko:0,skies:[weather(zone)]},aura};
}

export const targets=zones.map(z=>({id:z.id,n:dex.get(z.id).name,region:z.region,mega:!!z.mega}));
const labels={atk:'Atk',def:'Def',spa:'SpA',spd:'SpD',spe:'Spe'};
const roman=['Unranked','I','II','III','IV','V'];
const options=p=>({key:p.key,level:p.level,rank:p.rank,up:p.up,down:p.down});
const view=p=>({...options(p),n:dex.get(p.id).name,s:p.shiny,at:p.loan?'Borrowed':p.at});
const finalCount=500;
const rolls=samples(finalCount,206);
const early=samples(80,3588);

// Fight averages only victories. Per Win also counts time spent on defeats.
export function timing(wins,wonSteps,totalSteps,speed){
  const seconds=C.ACTION_MS/(C.SPEED_PACE[speed]??speed)/1000;
  return {fight:wins?seconds*wonSteps/wins:null,perWin:wins?seconds*totalSteps/wins:null};
}

function tryTraining(team,run,baseline,pool,target,mode){
  const shortlist=[],ref=run(team,48,early);
  const pace=x=>x.perWin??Infinity;
  function trial(i,p,title){
    const next=team.slice();
    next[i]=p;
    if(!fits(next,mode))return;
    const probe=run(next,48,early);
    shortlist.push({i,title,next,probe});
  }
  const rankTop=Math.min(mode||5,5);
  team.forEach((p,i)=>{
    if(p.loan)return;
    if(p.level<100)trial(i,{...p,level:100},'Lv 100');
    for(const rank of new Set([p.rank+1,rankTop])){
      if(rank>p.rank&&rank<=5)trial(i,{...p,level:100,rank},(p.level<100?'Lv 100 · ':'')+'Rank '+roman[rank]);
    }
    for(const k of stats){
      if(k===p.down)continue;
      if(p.down&&!p.up[k])trial(i,{...p,down:k},'Dislike '+labels[k]);
      if(p.up[k]===C.TASTES.MAX)continue;
      const down=p.down||(['atk','spa','spe'].find(x=>x!==k));
      trial(i,{...p,up:{[k]:C.TASTES.MAX},down},labels[k]+' +20% · '+labels[down]+' −20%');
    }
  });
  // Test reserves at their projected stats, so a low-rank copy can beat a
  // stronger current team member. Preserve the actual form and shiny state.
  const reserves=pool.filter(p=>!p.loan&&!team.some(x=>x.key===p.key)).map(p=>{
    const rank=Math.max(rankTop,p.rank);
    const trained={...p,level:100,rank};
    return {p,trained,value:merit(fighter(trained,{tier:Math.min(mode,5)}),target).value};
  }).sort((a,b)=>b.value-a.value);
  const seen=new Set();
  for(const {p,trained} of reserves){
    if(seen.has(p.id))continue;
    seen.add(p.id);
    const title=[p.level<100?'Lv 100':'',p.rank<trained.rank?'Rank '+roman[p.rank]+' → '+roman[trained.rank]:''].filter(Boolean).join(' · ');
    team.forEach((slot,i)=>{if(!slot.loan)trial(i,trained,title||'As Is')});
    if(seen.size===12)break;
  }
  const compare=(a,b)=>b.probe.wins-a.probe.wins||pace(a.probe)-pace(b.probe)||b.probe.score-a.probe.score;
  const ideas=[],used=new Set();
  for(const candidate of shortlist.sort(compare)){
    const {next,i,title,probe}=candidate,p=next[i];
    if(used.has(p.key))continue;
    if(probe.wins<ref.wins-3)continue;
    const {wins,record,fight,perWin}=run(next,finalCount,rolls);
    const gain=wins-baseline.wins;
    const changed=record.reduce((n,w,k)=>n+(w!==baseline.record[k]),0);
    const faster=gain>=0&&wins>=20&&baseline.wins>=20&&perWin<baseline.perWin*0.97;
    if(gain>1.96*Math.sqrt(changed)||faster){
      ideas.push({i,title,wins,gain,fight,perWin,edit:view(p)});
      used.add(p.key);
    }
    if(ideas.length>=5)break;
  }
  return ideas.sort((a,b)=>b.gain-a.gain||a.perWin-b.perWin);
}

function editsFor(rows,pool,loan){
  if(!Array.isArray(rows)||rows.length!==6||new Set(rows.map(x=>x.key)).size!==6)
    throw Error('Choose six distinct Pokémon.');
  const slots=rows.map(row=>{
    const p=pool.find(x=>x.key===row.key);
    if(!p)throw Error('Pokémon unavailable. Run Calc again.');
    if(p.loan)return p;
    const {rank,level,up,down}=row;
    if(!Number.isInteger(rank)||rank<0||rank>5||!Number.isInteger(level)||level>100||
      (level!==p.level&&level!==100)||!up||Array.isArray(up)||typeof up!=='object'||
      Object.keys(up).some(k=>!stats.includes(k))||down!==null&&!stats.includes(down))throw Error('Invalid custom edit.');
    if(level<p.level||!up||!Object.values(up).every(x=>x>0)||down===undefined)throw Error('Check Lv and tastes.');
    return {...p,rank,level,up,down};
  });
  if(loan&&!slots.includes(loan))throw Error('Check the selected loan.');
  return slots;
}

function merit(f,target){
  const boss=dex.get(target.id);

  const power=Math.max(1,...f.moves.slice(0,f.n).map(m=>{
    const type=Object.keys(data.types)[m.t];
    const hit=boss.types.reduce((x,t)=>x*(data.types[type]?.[t]??1),1);
    return (m.ph?f.atk:f.spa)*m.p*m.st*m.acc/100*hit;
  }));
  const bulk=Math.sqrt(f.hp*(f.def+f.spd));
  return {value:power*bulk*(1+f.spe/1000),stat:f.hp+f.def+f.spd+f.atk+f.spa+f.spe};
}

function fits(team,mode){
  if(mode&&team.filter(x=>dex.get(x.id).legend).length>C.ELITE.LEGENDS)return false;
  const ids=team.map(x=>x.id),cards=ids.map(id=>dex.get(id));
  return cards.filter(x=>x.mega).length<=1&&new Set(cards.map(x=>x.mega?'mega':x.base)).size===team.length&&
    !C.TEAM_APART.some(([a,b])=>ids.includes(a)&&b.some(x=>ids.includes(x)));
}

// Screen legal lineups, then give the finalists more runs. Never use final
// scoring trials to choose swaps or to stop the search.
function search(pool,loan,run,prepared,target,mode){
  const sorted=pool.map(p=>({p,...merit(prepared.get(p),target)}));
  const ranked=field=>sorted.slice().sort((a,b)=>b[field]-a[field]||Number(a.p.at==='Underground')-Number(b.p.at==='Underground')).map(x=>x.p);
  const attack=ranked('value'),strong=ranked('stat');
  function fill(order){
    const team=loan?[loan]:[];
    for(const p of order){
      if(team.length===6)break;
      if(p!==loan&&fits([...team,p],mode))team.push(p);
    }
    return team;
  }
  const seen=new Set(),short=[];
  function screen(team){
    const key=team.map(x=>x.key).join(',');
    if(team.length!==6||seen.has(key)||!fits(team,mode))return;
    seen.add(key);
    short.push({team,score:run(team,10,early).score,away:team.filter(p=>p.at==='Underground').length});
  }
  const compare=(a,b)=>b.score-a.score||a.away-b.away;
  for(const order of [attack,strong,attack.filter(x=>x.at!=='Underground'),attack.filter(x=>x.at==='Team').concat(attack)])screen(fill(order));
  if(!short.length)throw Error('Need six eligible Pokémon. Check the loan and Underground settings.');
  const distinct=list=>[...new Map(list.slice().reverse().map(x=>[x.id,x])).values()].reverse().slice(0,14);
  const candidates=[...new Set([...distinct(attack),...distinct(strong)])];
  for(let round=0;round<3;round++){
    const best=short.sort(compare)[0].team;
    for(let i=0;i<6;i++){
      if(best[i]===loan)continue;
      for(const x of candidates){
        if(best.includes(x))continue;
        const trial=best.slice();trial[i]=x;screen(trial);
      }
    }
    if(short.sort(compare)[0].team===best)break;
  }
  const finals=short.slice(0,7);
  for(const item of finals)item.score=run(item.team,80,early).score;
  return finals.sort(compare)[0].team;
}

export function solve(snapshot,request){
  const {id,mode,loan:loanKey,home,action}=request;
  const target=targets.find(t=>t.id===id);
  if(!target||!Number.isInteger(mode)||mode<(target.mega?1:0)||mode>6||typeof home!=='boolean'||
    !['calc','custom','train'].includes(action))throw Error('Check the fight settings.');
  const loan=loanKey==null?null:snapshot.loans.find(p=>p.key===loanKey);
  if(loanKey!=null&&!loan)throw Error('Loan unavailable.');
  const pool=[],prepared=new Map(),tier=Math.min(mode,5);
  let skipped=snapshot.skipped;
  for(const p of loan?[...snapshot.mons,loan]:snapshot.mons){
    if(home&&p.at==='Underground')continue;
    try{prepared.set(p,fighter(p,{tier}));pool.push(p)}catch{skipped++}
  }
  if(loan&&!prepared.has(loan))throw Error('Loan unsupported.');
  const engine=btCore(rules(snapshot.auto));
  function run(team,n,words){
    const scene=encounter(team,id,mode,prepared);
    const out=new Float64Array(5*n),record=new Uint8Array(n);
    engine.runs(scene.team,scene.course,words,n,out);
    if(!out.every(Number.isFinite))throw Error('Could not model this fight.');
    let score=0,wins=0,wonSteps=0,totalSteps=0;
    for(let i=0;i<n;i++){
      const steps=out[i*5+2];
      totalSteps+=steps;
      if(out[i*5]){wins++;wonSteps+=steps;score+=1;record[i]=1}
      else score+=0.5*out[i*5+1];
    }
    if(wins===n)score+=0.01/(1+wonSteps);
    return {score,wins,record,...timing(wins,wonSteps,totalSteps,snapshot.speed??1)};
  }
  const team=action==='calc'?search(pool,loan,run,prepared,target,mode):editsFor(request.team,pool,loan);
  const result=run(team,finalCount,rolls);
  return {team:team.map(view),wins:result.wins,n:finalCount,skipped,
    speed:snapshot.speed??null,fight:result.fight,perWin:result.perWin,
    assumed:team.some(p=>p.assumed),auto:snapshot.auto,
    ideas:action==='train'?tryTraining(team,run,result,pool,target,mode):null};
}
