// Isolated simulations with shared, artificial randomness. No game state or network.
import {data} from './data.mjs';
import {dex,profile,rules,weather,fighter,checkTeam} from './pokemon.mjs';
import {btCore} from './vendor/battle.mjs';
import {routePlanner} from './vendor/route.mjs';
import {samples} from './offline.mjs';

const C=data.rules,U=C.UG;
export const zones=data.zones.flatMap(z=>[z,...Object.entries(z.formKnobs||{}).map(([id,v])=>({...z,...v,parent:z.id,id:+id}))]);
export const areas=data.themes.map((types,i)=>['Flooded','Volcanic','Crystal','Shadowy','Ancient','Tunnels'][i]||
  types.map(t=>t[0].toUpperCase()+t.slice(1)).join(' / '));
const neutral=weather({});
const common={steps:1,draws:0,sky:0,hard:false,passes:false,foeSlots:1,sweeps:false};
export function encounter(team,bossID,mode=0){
  checkTeam(team);
  const zone=zones.find(z=>z.id===bossID);
  if(!zone)throw Error('Unsupported encounter');
  if(!Number.isInteger(mode)||mode<0||mode>6)throw Error('Invalid difficulty');
  const tier=Math.min(mode,5),shiny=mode===6,E=C.ELITE;
  if(tier&&team.filter(p=>dex.get(p.id).legend).length>E.LEGENDS)throw Error('Choose one Legendary or Mythical for Elite and shiny fights');
  const allies=team.map(p=>fighter(p,{tier}));
  const enemy=fighter(profile(zone.id,{rank:tier,level:zone.level,shiny,bonus:Math.round(C.foeBonus*C.SHINY_DEX.STEPS/C.SHINY_DEX.MAX)}),{zone});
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
function count(n){
  if(!Number.isInteger(n)||n<2||n>100000)throw Error('Invalid sample size');
}
export function battleTrials(teams,bossID,n=2000,seed=206,mode=0){
  count(n);
  const words=samples(n,seed),engine=btCore(rules(true));
  return teams.map(t=>{
    const {team,course,aura}=encounter(t,bossID,mode);
    const out=new Float64Array(5*n),tally=new Float64Array(3*team.length);
    engine.runs(team,course,words,n,out,0,tally);
    const values=[],steps=[];
    let ties=0;
    for(let i=0;i<n;i++){
      values.push(out[5*i]); steps.push(out[5*i+2]); ties+=Number(out[5*i+3]>0);
    }
    if(!out.every(Number.isFinite)) throw Error('Invalid battle output');
    const damage=team.map((m,i)=>tally[3*i]/n);
    return {values,damage,steps:mean(steps),ties,aura,bossHP:course.stages[0].foes[0].hp};
  });
}
const total=d=>Object.values(d.stats).reduce((a,b)=>a+b,0);
export function pool(area,top){
  const types=data.themes[area];
  if(!types||!Number.isInteger(area)||![151,251,386,493,649,721].includes(top))throw Error('Check area and regions');
  const eligible=(lo,hi)=>data.cards.filter(d=>d.id>=lo&&d.id<=hi&&d.wild&&
    types.some(t=>d.types.includes(t))&&!d.evolves.some(id=>id<=hi&&dex.has(id)));
  const wild=eligible(1,top).map(d=>d.id);
  const guard=eligible(387,493).sort((a,b)=>total(b)-total(a)).slice(0,U.GUARD_POOL).map(d=>d.id);
  if(!wild.length||!guard.length)throw Error('Missing opponents');
  return {wild,guard};
}
function generator(seed){
  return ()=>{seed=(seed+0x6d2b79f5)|0;let v=Math.imul(seed^(seed>>>15),1|seed);
    v^=v+Math.imul(v^(v>>>7),61|v);return ((v^(v>>>14))>>>0)/4294967296};
}
const plan=routePlanner(U,{levelOf:f=>Math.min(100,Math.round(U.LV0+(f-1)*U.STEP))});
const orders=[[0,1,2],[0,2,1],[1,0,2],[1,2,0],[2,0,1],[2,1,0]];
// Each trial shares its route and entrance orders across alternatives.
// Build opponent statistics only when a team reaches that fight.
function expedition(rosters,area,start,top,auto,seed){
  if(![1,...U.START_FLOORS].includes(start))throw Error('Unsupported start floor');
  const engine=btCore(rules(auto)), pools=pool(area,top);
  const foes=new Map(), scope={};
  const teams=rosters.map(team=>{
    checkTeam(team,true);
    return team.map(p=>({...fighter(p,{underground:true}),copy:{kinds:[],by:[]}}));
  });
  let copies=0;
  function foe(node){
    const [id,level,rank=0]=node.team[0];
    const key=[id,level,rank,node.statMult].join('/');
    if(foes.has(key))return foes.get(key);
    const opts={underground:true,mult:node.statMult,ditto:true};
    const raw=fighter(profile(id,{level,rank}),opts);
    if(id===132){
      raw.cp=copies++;
      for(const team of teams)for(const ally of team){
        const target=fighter(profile(ally.id,{level,rank}),opts);
        const copy=ally.copy;
        copy.by.push([copy.kinds.push(target)-1,target.atk,target.spa]);
      }
    }
    foes.set(key,raw);
    return raw;
  }
  const random=generator(seed);
  return ()=>{
    const {nodes,floorAt}=plan(pools,start,random);
    const fights=[],heals=[],entry=[];
    let rest=false;
    for(let i=0;i<nodes.length;i++){
      if(nodes[i].type==='heal'){rest=true;continue}
      heals.push(rest);rest=false;fights.push(i);
      entry.push(orders[Math.floor(random()*orders.length)]);
    }
    const course={scope,skies:[neutral],ko:0,nodes:fights.length,stages:new Array(fights.length),
      materialize:i=>({...common,heal:heals[i],entry:entry[i],at:i,foes:[foe(nodes[fights[i]])],
        slots:1,boss:false,rages:false,mid:false,power:C.ENEMY_DAMAGE.trainer,back:1})};
    const words=samples(1,Math.floor(random()*4294967296));
    return teams.map(team=>{
      const out=new Float64Array(5),done=new Uint32Array(1);
      engine.runs(team,course,words,1,out,0,null,done);
      if(!out.every(Number.isFinite))throw Error('Invalid Underground output');
      const lost=fights[done[0]];
      return {floor:lost===undefined?U.FLOORS:floorAt[lost]-1,guard:!!nodes[lost]?.guard,tie:out[3]>0};
    });
  };
}
export async function undergroundTrials(teams,{area,start,top,auto,n=64,seed=206,progress}){
  count(n);
  const trial=expedition(teams,area,start,top,auto,seed);
  const results=teams.map(()=>({values:[],guards:0,ties:0}));
  for(let i=0;i<n;i++){
    trial().forEach((r,k)=>{
      results[k].values.push(r.floor);
      results[k].guards+=Number(r.guard);
      results[k].ties+=Number(r.tie);
    });
    if(progress && (i+1)%4===0)await progress(i+1,n);
  }
  return results;
}
export const mean=xs=>xs.reduce((a,b)=>a+b,0)/xs.length;
export function paired(a,b){
  if(!a.length||a.length!==b.length||a.length<2)throw Error('Use matched samples');
  const diff=a.map((x,i)=>b[i]-x),delta=mean(diff);
  const margin=1.96*Math.sqrt(diff.reduce((sum,x)=>sum+(x-delta)**2,0)/(diff.length*(diff.length-1)));
  return {delta,margin,clear:diff.length>=30&&Math.abs(delta)>margin&&margin>0};
}
