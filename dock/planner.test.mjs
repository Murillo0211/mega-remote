import {source} from './build.mjs';
import {test} from 'node:test';
import assert from 'node:assert/strict';
const {collection,candyPlan,lists,compareList,recommendations,NAMES,qualifies,tierProgress,ranks}=
  Function(source+';return {collection,candyPlan,lists,compareList,recommendations,NAMES,qualifies,tierProgress,ranks}')();
const read=(mons,other={})=>collection({mons,...other});
const mon=(level,rank=0,id=483,uid='one')=>({level,rank,id,uid});
test('all guide targets resolve to game forms',()=>{
  const names=new Set(NAMES.values());
  assert.equal(lists.length,9);
  for(const group of lists)for(const {n} of group.entries)for(const k of qualifies(n))assert.ok(names.has(k),k);
});
test('destryyy v0.6.41 gem lists preserve all top eights and opposite ranks',()=>{
  const groups=lists.filter(g=>g.t.id==='rare');
  assert.equal(groups[0].t.by,'destryyy');
  assert.equal(groups[0].t.game,'v0.6.41');
  assert.deepEqual(groups.map(g=>g.title),['Rare · Underground','Rare · Elite V','Uncommon · Underground','Uncommon · Elite V']);
  assert.deepEqual(groups.map(g=>g.pool),[113,113,140,140]);
  const expected=[
    ['Metagross','Garchomp','Tyranitar','Snorlax','Braviary','Scizor','Volcarona','Gyarados'],
    ['Rampardos','Tyrantrum','Tyranitar','Emboar','Aggron','Archeops','Heracross','Blaziken'],
    ['Escavalier','Darmanitan (Zen Mode)','Ferrothorn','Conkeldurr','Chandelure','Walrein','Magnezone','Rhyperior'],
    ['Rhyperior','Breloom','Weavile','Golem','Honchkrow','Toxicroak','Golurk','Sudowoodo']
  ];
  const opposite=[[51,13,3,54,36,32,24,34],[37,18,3,21,47,51,20,24],
    [24,41,106,12,16,55,90,1],[8,78,50,43,71,27,14,59]];
  for(const [i,g] of groups.entries()){
    const rows=g.entries;
    assert.deepEqual(rows.map(x=>qualifies(x.n)[0]),expected[i]);
    assert.deepEqual(rows.map(x=>x.tier),['#1','#2','#3','#4','#5','#6','#7','#8']);
    assert.deepEqual(rows.map(x=>x.gem.rank),opposite[i]);
    assert.ok(rows.every(x=>x.gem.other===(i%2?'Underground':'Elite V')));
    assert.deepEqual(rows.filter(x=>x.gem.both).map(x=>x.n),[i<2?'Tyranitar':'Rhyperior']);
  }
});
test('Gem recommendations respect forms, ranked copies and each activity’s order',()=>{
  const [ug,elite,uncommon]=lists.filter(g=>g.t.id==='rare');
  const mons=read([mon(100,1,248,'t'),mon(100,2,409,'r'),mon(100,4,376,'m'),
    {...mon(100,0,555,'plain'),shiny:true},mon(100,1,55501,'zen')]).mons;
  const rank=g=>recommendations(compareList(g,mons),'rank').map(x=>x.n);
  assert.deepEqual(rank(ug),['Metagross','Tyranitar']);
  assert.deepEqual(rank(elite),['Rampardos','Tyranitar']);
  assert.deepEqual(rank(uncommon),['Darmanitan Zen Mode']);
  const zen=compareList(uncommon,mons)[1];
  assert.equal(zen.owned,true);assert.equal(zen.shiny,false);
  assert.equal(zen.gem.types,'Fire / Psychic');
  assert.equal(recommendations([zen],'shiny').length,1);
  const other=compareList(uncommon,mons.filter(m=>m.key!=='zen'))[1];
  assert.equal(other.owned,false);assert.equal(other.alternate.n,'Darmanitan');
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
test('Tier progress belongs to the preferred matching shiny, even while away or training',()=>{
  const regular=mon(100,4,483,'regular');
  const shiny={...mon(62,2,483,'shiny'),shiny:true};
  const row=s=>compareList(lists[0],s.mons).find(x=>x.n==='Dialga');
  for(const s of [read([regular,shiny]),read([shiny,regular]),
    read([regular],{pension:{mons:[{mon:shiny}]}}),
    read([regular],{under:{slots:[{mons:[{...shiny,level:100}]}]}})]){
    const x=row(s);
    assert.equal(x.best.key,shiny.uid);
    assert.equal(tierProgress(x.best,ranks),x.best.at==='Underground'?'Lv 100 · Rank II':'Lv 62 · Rank II');
    assert.deepEqual(recommendations([x],'rank'),[]);
    assert.deepEqual(recommendations([x],'shiny'),[]);
  }
  assert.equal(row(read([regular])).ready.key,'regular');
  const max=row(read([regular,{...shiny,rank:5,level:100}]));
  assert.equal(tierProgress(max.best,ranks),'Lv 100 · Rank V');
  assert.equal(recommendations([max],'rank').length,0);
});
test('Tier duplicates break ties by rank then level and only matching forms qualify',()=>{
  const zen=(l,r,id,shiny=true)=>({...mon(l,r,55501,id),shiny});
  const group=lists.find(g=>g.title==='Uncommon · Underground');
  const get=mons=>compareList(group,read(mons).mons)[1];
  const copies=[zen(100,5,'regular',false),zen(99,1,'a'),zen(12,2,'b'),zen(42,2,'c')];
  for(const list of [copies,[...copies].reverse()]){
    const x=get(list);
    assert.equal(x.best.key,'c');assert.equal(tierProgress(x.best,ranks),'Lv 42 · Rank II');
  }
  const plainShiny={...mon(100,5,555,'plain'),shiny:true};
  const matched=get([plainShiny,zen(100,0,'zen',false)]);
  assert.equal(matched.shiny,false);assert.equal(matched.ready.key,'zen');
  assert.equal(tierProgress(matched.best,ranks),'Lv 100 · Unranked');
  const missing=get([mon(100,1,555,'other'),plainShiny]);
  assert.equal(missing.owned,false);assert.equal(missing.alternate.key,'plain');
});
test('Complete requires Lv 100 and Rank V on one owned shiny of the listed form',()=>{
  const group=lists.find(g=>g.title==='Uncommon · Underground');
  const zen=(mons,other)=>compareList(group,read(mons,other).mons)[1];
  const complete={...mon(100,5,55501,'ready'),shiny:true};
  const lvl={...complete,rank:4,uid:'level'},rank={...complete,level:99,uid:'rank'};
  const regular={...complete,shiny:false,uid:'regular'};
  for(const roster of [[],[regular],[lvl],[rank],[{...complete,lent:true}],[{...complete,id:555}],
    [regular,lvl,rank],[rank,lvl,regular],[{...complete,level:101}],[{...complete,rank:6}]]){
    assert.equal(zen(roster).done,false);
  }
  for(const entry of [zen([regular,lvl,rank,complete]),zen([complete],{team:['ready']}),
    zen([],{pension:{mons:[{mon:complete}]}}),zen([],{under:{slots:[{mons:[complete]}]}})]){
    assert.equal(entry.done,true);
    assert.equal(entry.best.key,complete.uid);
    assert.deepEqual(recommendations([entry],'tiers'),[entry]);
    assert.equal(recommendations([entry],'rank').length,0);
    assert.equal(recommendations([entry],'shiny').length,0);
  }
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
