import {reference} from './reference.mjs';
import {btCore} from './vendor/battle.mjs';
import {samples} from './offline.mjs';
import {library} from './tools/load.mjs';
import {rules} from './pokemon.mjs';
import {encounter,mean,undergroundTrials} from './compare.mjs';
import assert from 'node:assert/strict';

const n=2000,dice=samples(n,206),times=[0,0],cores=[btCore,reference].filter(Boolean).map(f=>f(rules(true)));
const fights=library.list.filter(x=>!x.mining),mines=library.list.filter(x=>x.mining);
const rows=[];
for(const [i,t] of fights.entries()){
  const {team,course}=encounter(t.team,t.id,6);
  const results=[];
  for(const j of cores.length===1?[0]:i%2?[1,0]:[0,1]){
    const out=new Float64Array(5*n),tally=new Float64Array(18);
    const start=performance.now();
    cores[j].runs(team,course,dice,n,out,0,tally);
    times[j]+=performance.now()-start;
    results[j]={out,tally};
  }
  if(reference)assert.deepEqual(results[0],results[1]);
  const prediction=mean(results[0].out.filter((_,i)=>i%5===0))*100;
  rows.push({title:t.title,guide:t.win,prediction,error:prediction-t.win});
}
function report(rows){
  rows.sort((a,b)=>Math.abs(b.error)-Math.abs(a.error));
  console.table(rows.map(r=>[r.title,r.guide,+r.prediction.toFixed(2),+r.error.toFixed(2)]));
  console.log({count:rows.length,bias:mean(rows.map(r=>r.error)),mae:mean(rows.map(r=>Math.abs(r.error)))});
}
report(rows);
console.log({verified:!!reference,trials:n*fights.length,times});
for(const bonus of [5,10]){
console.log('Underground shiny bonus',2*bonus);
const start=performance.now(),runs=[];
for(const area of new Set(mines.map(x=>x.id))){
  const entries=mines.filter(t=>t.id===area);
  const results=await undergroundTrials(entries.map(t=>t.team.map(p=>({...p,bonus}))),{area,start:150,top:721,auto:true,n:128});
  results.forEach(({values},i)=>{
    const t=entries[i],prediction=mean(values);
    runs.push({title:t.title,guide:t.floor,prediction,error:prediction-t.floor});
  });
}
report(runs);
console.log('Underground ms',performance.now()-start);
}
