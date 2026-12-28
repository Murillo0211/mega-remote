import {prepare, samples} from './offline.mjs';
import {battle, underground} from './fixtures.mjs';
import {legacy} from './legacy.mjs';

// Interleave timings so warmup or CPU scheduling doesn't always favor the same model.
export function compare(name,fixture,n,reference) {
  const words=samples(n);
  const mega=prepare(fixture);
  const methods={mega:()=>mega(words)};
  if(reference) {
    const core=reference(fixture.K);
    const course={skies:fixture.skies,stages:fixture.stages.map((s,at)=>({...s,at})),nodes:fixture.stages.length,ko:0};
    methods.reference=()=>core.runs(fixture.team,course,words,n,new Float64Array(5*n));
  }
  if(name==='battle') {
    const run=legacy(fixture);
    methods.legacy=()=>{
      let wins=0;
      for(let i=0;i<n;i++) wins+=Number(run(7919+i*104729).ko);
      return wins;
    };
  }
  const keys=Object.keys(methods), times={}, values={};
  for (const k of keys) times[k]=[];
  for(let r=0;r<11;r++) {
    for(let j=0;j<keys.length;j++) {
      const k=keys[(j+r)%keys.length];
      const t=performance.now();
      values[k]=methods[k]();
      if(r>=2) times[k].push((performance.now()-t)*1000/n);
    }
  }
  for(const k of keys) times[k]=+times[k].sort((a,b)=>a-b)[4].toFixed(3);
  const {wins,outcomes,steps,ties,meanLastCleared}=values.mega;
  if(!outcomes.every(Number.isFinite)) throw Error('Non-finite result');
  if(reference && !outcomes.every((x,i)=>x===values.reference[i])) throw Error('Reference mismatch');
  return {name,n,medianMicroseconds:times,matchedTrials:reference?n:undefined,wins,legacyWins:values.legacy,
    meanSteps:steps/n,ties,meanLastCleared};
}
export function benchmark(reference) {
  return [compare('battle',battle(),10000,reference),compare('underground',underground(),2000,reference)];
}
