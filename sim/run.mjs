import {benchmark} from './benchmark.mjs';
import {battle} from './fixtures.mjs';
import {legacy} from './legacy.mjs';
import {prepare,samples} from './offline.mjs';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
const file=process.argv[2];
let reference;
if(file) {
  const original=readFileSync(file,'utf8').split('\n').slice(0,556).join('\n');
  if(createHash('sha256').update(original).digest('hex')!=='03792b1ab2890dd58b95f56746d1dc8c25bef424bc572b8538b4f94784ecd730') throw Error('Incorrect reference revision');
  ({btCore:reference}=await import('data:text/javascript;base64,'+Buffer.from(original+'\nexport {btCore};').toString('base64')));
}
console.log(process.version,benchmark(reference));
for(const hp of [1500,1600,1700,1800,1900]) {
  const fixture=battle(hp), run=legacy(fixture), n=20000;
  const {wins}=prepare(fixture)(samples(n));
  let old=0;
  for(let i=0;i<n;i++) old+=Number(run(7919+i*104729).ko);
  console.log({syntheticBossHP:hp,n,legacy:old,fast:wins,deltaPoints:(wins-old)*100/n});
}

import {routeBenchmark,routeTrial} from './routes.mjs';
import assert from 'node:assert/strict';
console.log('Fresh synthetic routes',routeBenchmark(200,reference));
if (reference) {
  const fast=routeTrial(), raw=routeTrial(reference);
  const seeds=samples(200,17),words=samples(200,91);
  for(let i=0;i<200;i++) {
    const random=words.subarray(i*4,i*4+4);
    const a=fast(seeds[i],random),b=raw(seeds[i],random);
    assert.deepEqual(a.out,b.out);
    assert.equal(a.completed,b.completed);
    assert.ok(a.out.every(Number.isFinite));
  }
  console.log('200 distinct synthetic routes match upstream battle outputs');
}
