import {source} from './build.mjs';
import {test} from 'node:test';
import assert from 'node:assert/strict';
const {collection,candyPlan,lists,compareList,recommendations,NAMES,qualifies}=
  Function(source+';return {collection,candyPlan,lists,compareList,recommendations,NAMES,qualifies}')();
const read=(mons,other={})=>collection({mons,...other});
const mon=(level,rank=0,id=483,uid='one')=>({level,rank,id,uid});
test('all guide targets resolve to game forms',()=>{
  const names=new Set(NAMES.values());
  assert.equal(lists.length,7);
  for(const group of lists)for(const {n} of group.entries)for(const k of qualifies(n))assert.ok(names.has(k),k);
});
test('six switch levels, XP estimate and Lv 100 cutoff',()=>{
  for(const [r,l] of [97,90,84,78,72,66].entries()){
    const single=level=>candyPlan(read([mon(level,r)]),new Set())[0];
    assert.equal(single(l-1).kind,'big');
    assert.equal(single(l).kind,'rare');
    assert.equal(single(l).need,100-l);
    assert.equal(single(99).need,1);
    assert.equal(single(100),undefined);
  }
  assert.equal(candyPlan(read([mon(96)]),new Set())[0].need,5);
});
test('Prep precedes Team then PC and filters share the inventory budget',()=>{
  const mons=[mon(98),mon(99,0,483,'two'),mon(97,0,483,'three'),mon(99,0,484,'four')];
  const snap=read(mons,{team:['one'],items:{'rare-candy':5}});
  const rows=candyPlan(snap,new Set(['three']));
  assert.deepEqual(rows.map(x=>x.need),[3,2,1,1]);
  assert.deepEqual(rows.map(x=>x.ready),[true,true,false,false]);
  assert.equal(snap.rare,5);
  assert.equal(candyPlan(read(mons),new Set())[0].ready,null);
});
test('save formats, missing fields, away, borrowed and duplicate uid',()=>{
  const m=mon(100),away={under:{slots:[{mons:[m]}]}};
  assert.deepEqual(collection({fmt:2,mz:{m:[['one',483,100]]}}).mons,read([m]).mons);
  const s=read([m,{...m,uid:'lent',lent:true},mon(101,0,483,'bad'),mon(95,8,483,'invalid')],away);
  assert.equal(s.mons.length,1);assert.equal(s.skipped,2);
  assert.equal(s.mons[0].home,false);
  assert.equal(recommendations(compareList(lists[0],s.mons),'rank').length,0);
  assert.throws(()=>collection(null));
});
test('correct plate and either listed drive qualify even when away',()=>{
  const targets=mons=>recommendations(compareList(lists[0],read(mons).mons),'shiny').map(x=>x.n);
  const shiny=id=>({...mon(100,0,id,id),shiny:true});
  const drive='Genesect (Douse or Chill Drive)',plate='Arceus (Pixie Plate)';
  assert.ok(targets([shiny(64903)]).includes(drive));
  for(const id of [64901,64904])assert.ok(!targets([shiny(id)]).includes(drive));
  assert.ok(targets([shiny(493)]).includes(plate));
  assert.ok(!targets([shiny(49317)]).includes(plate));
  const s=read([],{pension:{mons:[{mon:shiny(64901)}]}});
  assert.ok(!recommendations(compareList(lists[0],s.mons),'shiny').some(x=>x.n===drive));
});
test('rank follows source order, excludes max rank and low tiers, allows shiny upgrade',()=>{
  const ranked=mons=>recommendations(compareList(lists[0],read(mons).mons),'rank').map(x=>x.ready.n);
  const m=mon(100,5),a=mon(100,1,250,'a'),b=mon(100,3,483,'b');
  assert.deepEqual(ranked([b,a]),['Ho-Oh','Dialga']);
  assert.deepEqual(ranked([m,b]),[]);
  assert.deepEqual(ranked([m,{...b,shiny:true}]),['Dialga']);
  assert.deepEqual(ranked([mon(99),mon(100,1,490,'c')]),[]);
});
test('Tier checks use all qualifying copies, with shiny also counting as owned',()=>{
  const drive='Genesect (Douse or Chill Drive)';
  const status=mons=>{
    const {owned,shiny}=compareList(lists[0],read(mons).mons).find(x=>x.n===drive);
    return [owned,shiny];
  };
  const regular=mon(100,5,64901,'regular');
  const shiny={...mon(24,0,64904,'shiny'),shiny:true};
  assert.deepEqual(status([]),[false,false]);
  assert.deepEqual(status([regular]),[true,false]);
  assert.deepEqual(status([shiny]),[true,true]);
  assert.deepEqual(status([regular,shiny]),[true,true]);
  assert.deepEqual(status([regular,{...shiny,id:64903}]),[true,false]);
  assert.deepEqual(status([{...shiny,lent:true}]),[false,false]);
});
