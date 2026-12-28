import {test} from 'node:test';
import assert from 'node:assert/strict';
import {prepare,samples} from './offline.mjs';
import {battle,underground} from './fixtures.mjs';
import {legacy} from './legacy.mjs';

test('synthetic battle has wins and losses and repeats across different batches',()=>{
  const x=battle(), before=structuredClone(x), run=prepare(x), words=samples(500);
  const a=run(words);
  assert.ok(a.wins>0 && a.wins<500);
  run(samples(19,42));
  assert.deepEqual(run(words),a);
  assert.deepEqual(x,before);
  assert.deepEqual(run(words.slice(4,8)).outcomes,a.outcomes.slice(5,10));
});
test('both engines agree on decisive synthetic fights',()=>{
  for(const hp of [1,100000]) {
    const x=battle(hp),run=legacy(x),expected=hp===1;
    assert.equal(prepare(x)(samples(40)).wins,expected?40:0);
    for(let i=0;i<40;i++) assert.equal(run(i).ko,expected);
  }
});
test('invalid routes, teams and random samples fail closed',()=>{
  const x=underground();
  x.stages[1].floor++;
  assert.throws(()=>prepare(x),/floor/);
  assert.throws(()=>prepare({...underground(),team:[]}),/team/);
  assert.throws(()=>prepare(battle())(new Int32Array(3)),/words/);
  assert.throws(()=>samples(0));
});
test('losing a second fight on the same floor leaves that floor uncleared',()=>{
  const x=underground(150,2);
  const [first,next]=x.stages;
  first.foes[0].hp=1;
  first.foes[0].spe=1;
  next.foes[0].hp=100000;
  next.floor=150;
  const run=prepare(x);
  assert.equal(run(samples(50)).meanLastCleared,149);
  next.floor=151;
  assert.equal(prepare(x)(samples(50)).meanLastCleared,150);
  assert.equal(run(samples(50)).meanLastCleared,149);
  x.stages.pop();
  assert.equal(prepare(x)(samples(50)).meanLastCleared,150);
});
test('check last floor against independent prefix wins for every sample',()=>{
  const x=underground(50,65), words=samples(64), r=prepare(x)(words);
  assert.ok(new Set(r.floors).size>1);
  assert.ok(r.outcomes.every(Number.isFinite));
  const expected=new Uint32Array(64).fill(49);
  for(let i=0;i<x.stages.length;i++) {
    const f=x.stages[i].floor;
    if(x.stages[i+1]?.floor===f) continue;
    const prefix=prepare({...x,stages:x.stages.slice(0,i+1)})(words);
    for(let j=0;j<64;j++) if(prefix.outcomes[5*j]) expected[j]=f;
  }
  assert.deepEqual(r.floors,expected);
});

test('one-shot knockout rate agrees with an independent probability calculation',()=>{
  // Faster attacker has one chance before a guaranteed lethal return.
  // Base = (42 * 70 / 50 + 2) * 1.5 = 91.2. Crit always clears 85 HP.
  const x=structuredClone(battle(85));
  x.team=x.team.slice(0,1);
  x.team[0].hp=1;
  x.team[0].spe=200;
  x.stages[0].slots=1;
  x.stages[0].foes[0].moves[0].acc=100;
  const expected=0.93*(1/24+23/24*(1-85/91.2)/0.15);
  const {wins,n}=prepare(x)(samples(100000));
  console.log({expected,observed:wins/n});
  assert.ok(Math.abs(wins/n-expected)<0.006);
});
test('three repeated two-hit opponents require a camp to survive',()=>{
  // Each floor costs one ally. The next one finishes the fight.
  const x=structuredClone(underground(100,3));
  x.K.CRIT=0;
  for(const a of x.team) { a.hp=1; a.spe+=50; a.moves[0].acc=100; }
  for(const s of x.stages) { s.foes[0].hp=120; s.foes[0].moves[0].acc=100; }
  assert.equal(prepare(x)(samples(20)).meanLastCleared,101);
  x.stages[2].heal=true;
  assert.equal(prepare(x)(samples(20)).meanLastCleared,102);
});

import {routeTrial} from './routes.mjs';
test('changing opponents and camps does not leak state across routes',()=>{
  const warm=routeTrial();
  const seeds=samples(32,17);
  for(let i=0;i<32;i++) {
    const words=samples(1,100+i);
    const a=warm(seeds[i],words), b=routeTrial()(seeds[i],words);
    assert.deepEqual(a.out,b.out);
    assert.equal(a.completed,b.completed);
    assert.ok(a.out.every(Number.isFinite));
  }
});
