// A synthetic route workload, not a model of a specific live area.
// Reuse compiled opponents at the same floor and difficulty across trials.
import {routePlanner} from './vendor/route.mjs';
import {btCore} from './vendor/battle.mjs';
import {underground} from './fixtures.mjs';
import {samples} from './offline.mjs';

const pools={wild:[1,2,3,4],guard:[5,6]};
const start=100;
const plan=routePlanner({
  FLOORS:199, CAMP:0.1, GUARD_EVERY:10, GUARD_MULT:1.4, RANK_MAX:5,
  FOE_RANKS:{FROM:100,EVERY:12,AFTER:0.01},EXTRA_FIGHTS:{FROM:110,TO:190,MAX:1},
},{levelOf:()=>100});

function random(seed) {
  return () => {
    seed=Math.imul(1664525,seed)+1013904223|0;
    return (seed>>>0)/4294967296;
  };
}

export function routeTrial(engine=btCore) {
  const {K,team,skies,stages:[template]}=underground(start,1);
  const core=engine(K);
  const cache=new Map(), scope={};
  return (seed,words)=>{
    const {nodes,floorAt}=plan(pools,start,random(seed));
    const stages=[];
    let heal=false;
    for(let i=0;i<nodes.length;i++) {
      const node=nodes[i];
      if(node.type==='heal') {heal=true;continue;}
      const [id,lv,rank=0]=node.team[0];
      const key=id+":"+rank+":"+node.statMult;
      let foe=cache.get(key);
      if(!foe) {
        const mult=(1+0.12*rank)*node.statMult;
        foe={...template.foes[0],id,lv,hp:Math.round((46+id*5)*mult),atk:100*mult,spe:94+id};
        cache.set(key,foe);
      }
      stages.push({steps:1,heal,draws:0,foes:[foe],sky:0,hard:false,passes:false,
        power:1,back:1,slots:1,foeSlots:1,boss:false,rages:false,mid:false,
        sweeps:false,at:stages.length,floor:floorAt[i]});
      heal=false;
    }
    const out=new Float64Array(5), completed=new Uint32Array([0xffffffff]);
    core.runs(team,{stages,skies,nodes:stages.length,ko:0,scope},words,1,out,0,null,completed);
    // Unmodified upstream only reports fractional progress. For these
    // single-foe fixtures a loss leaves a living foe, so the integer
    // part counts completed stages. Check the reconstruction separately.
    const inferred=out[0] ? stages.length : Math.floor(out[1]*stages.length+1e-9);
    return {out,stages,completed:completed[0]===0xffffffff ? inferred : completed[0]};
  };
}

export function routeBenchmark(n=200,reference) {
  const words=samples(n,91), seeds=samples(n,17);
  const trials=[routeTrial()];
  if(reference) trials.push(routeTrial(reference));
  const times=trials.map(()=>[]);
  let sum, steps;
  for(let batch=0;batch<11;batch++) {
    for(let j=0;j<trials.length;j++) {
      const k=(j+batch)%trials.length, trial=trials[k];
      sum=steps=0;
      const t=performance.now();
      for(let i=0;i<n;i++) {
        const {out,stages,completed}=trial(seeds[i],words.subarray(i*4,i*4+4));
        sum+=completed===stages.length?stages.at(-1).floor:stages[completed].floor-1;
        steps+=out[2];
      }
      if(batch>=2) times[k].push((performance.now()-t)*1000/n);
    }
  }
  const [us,referenceUs]=times.map(values=>values.sort((a,b)=>a-b)[4]);
  return {n,meanLastCleared:sum/n,meanSteps:steps/n,us,referenceUs};
}
