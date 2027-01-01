import test from 'node:test';
import assert from 'node:assert/strict';
import {data} from './data.mjs';
import {fighter,profile,dex,stats} from './pokemon.mjs';
import {solve,timing,targets,encounter} from './solver.mjs';
import {snapshot} from './snapshot.mjs';

const sample=(ids=[382,134,350,130,395,693])=>({
  speed:4,auto:true,skipped:0,loans:[],
  mons:ids.map((id,i)=>profile(id,{at:i===0?'Underground':'Team',key:i+1,rank:3}))
});
const calc={id:73831,mode:1,action:'calc',home:false};
test('catalog and every difficulty have finite inputs, with Ditto explicitly unsupported',()=>{
  assert.equal(data.cards.length,910);
  for(const d of data.cards){
    if(d.id===132){assert.throws(()=>fighter(profile(d.id)));continue}
    const f=fighter(profile(d.id));
    assert.ok([f.hp,...stats.map(k=>f[k])].every(x=>Number.isFinite(x)&&x>0),d.name);
  }
  assert.equal(targets.length,60);
  assert.equal(targets.filter(t=>t.mega).length,8);
  for(const target of targets){
    for(let mode=target.mega?1:0;mode<=6;mode++){
      const stage=encounter(sample().mons,target.id,mode).course.stages[0];
      assert.ok(stage.power>0&&stage.foes[0].hp>0,target.n);
    }
  }
});
test('winning duration and retry-inclusive duration scale with game pace, no win has no ETA',()=>{
  assert.deepEqual(timing(0,0,12,1),{fight:null,perWin:null});
  assert.deepEqual(timing(2,100,150,1),{fight:140,perWin:210});
  const fast=timing(2,100,150,4);
  assert.equal(Math.round(fast.fight),56);
  assert.equal(Math.round(fast.perWin),84);
});
test('actual ranks, copies, forms, missing reports, away locations and unknown bonuses',()=>{
  const roster=[64901,64904,64901,145,145,643,49317].map((id,i)=>({
    key:i+1,l:99,r:i%6,n:dex.get(id).name,s:i%2===1,at:['Underground','PC','Team','Trade','Day Care','Team','PC'][i]}));
  const owned=snapshot(roster,null);
  assert.ok(owned.basic);
  assert.deepEqual(owned.mons.map(p=>p.id),[64901,64904,64901,643,49317]);
  assert.ok(owned.mons[1].assumed);
  assert.equal(owned.mons[1].bonus,0);
  const advanced=snapshot(roster,{speed:4,bonus:[1,2,3,4,7,8],details:roster.map((_,i)=>i?null:{id:64901,up:{spa:25},down:'atk'})});
  assert.deepEqual(advanced.mons[0].up,{spa:25});
  assert.equal(advanced.mons[1].bonus,7);
  assert.equal(advanced.mons[3].rank,5);
  assert.equal(snapshot([...roster,roster[0],{n:'Missing',at:'PC'}]).skipped,2);
});
test('Underground participates by default. Ready Now excludes just the missing copy and still uses Team',()=>{
  const s=sample(),before=structuredClone(s);
  const result=solve(s,calc);
  assert.equal(result.n,500);
  assert.ok(result.team.some(p=>p.at==='Underground'));
  assert.throws(()=>solve(s,{...calc,home:true}),/Need six/);
  assert.deepEqual(s,before);
  s.loans=[profile(9,{loan:true,at:'PC',key:-1})];
  const q={...calc,home:true,loan:-1};
  const team=solve(s,q).team;
  assert.equal(team.filter(x=>x.at==='Borrowed').length,1);
  assert.ok(!team.some(x=>x.at==='Underground'));
  assert.throws(()=>solve(s,{...q,loan:-2}),/Loan/);
  assert.throws(()=>solve(s,{...q,action:'custom',team:Array(6).fill(team[1])}),/distinct/);
  team[0].rank=0;
  assert.equal(solve(s,{...q,action:'custom',team}).team[0].rank,5);
});
test('rank, taste and replacements are simulated only. Try reproduces paired gains',()=>{
  const s=sample(),team=solve(s,calc).team;
  const training=solve(s,{...calc,action:'train',team});
  assert.ok(training.ideas.length);
  for(const idea of training.ideas){
    const trial=team.slice();trial[idea.i]=idea.edit;
    const applied=solve(s,{...calc,action:'custom',team:trial});
    assert.equal(applied.wins,training.wins+idea.gain);
    assert.equal(applied.perWin,idea.perWin);
    assert.equal(applied.fight,idea.fight);
  }
  assert.deepEqual(s.mons[0].up,{});
  team[0].up={spa:25};team[0].down='spa';
  assert.throws(()=>solve(s,{...calc,action:'custom',team}),/taste/);
  team[0].down='def';team[0].rank=6;
  assert.throws(()=>solve(s,{...calc,action:'custom',team}),/Invalid/);
  assert.throws(()=>solve(s,{...calc,mode:0}),/settings/);
});
test('Find What to Train tries a lower-rank reserve and states which slot to replace',()=>{
  const s=sample([382,134,350,130,395,693,9,171,658,138,382]);
  for(const p of s.mons.slice(6))Object.assign(p,{shiny:true,bonus:10,rank:0});
  const q={...calc,id:250,mode:0};
  const {team}=solve(s,q);
  const {ideas}=solve(s,{...q,action:'train',team});
  const idea=ideas.find(i=>!team.some(p=>p.key===i.edit.key));
  assert.ok(idea?.gain>0);
  assert.ok(idea.edit.s);
  team[idea.i]=idea.edit;
  assert.equal(solve(s,{...q,action:'custom',team}).wins,idea.wins);
});
test('speed-only suggestions at 100% and one-legend and Mega caps in a large roster',()=>{
  const s=sample(data.cards.map(d=>d.id));
  for(const p of s.mons)Object.assign(p,{rank:5,shiny:true,bonus:10});
  const q={...calc,id:384};
  const {team,wins}=solve(s,q);
  assert.equal(wins,500);
  const cards=team.map(p=>dex.get(s.mons[p.key-1].id));
  assert.ok(cards.filter(c=>c.mega).length<=1);
  assert.ok(cards.filter(c=>c.legend).length<=1);
  const t=solve(s,{...q,action:'train',team});
  assert.ok(t.ideas.some(i=>i.gain===0&&i.perWin<t.perWin));
});
