import test from 'node:test';
import assert from 'node:assert/strict';
import {data} from './data.mjs';
import {profile,dex,byName,fighter,checkTeam,stats} from './pokemon.mjs';
import {library} from './tools/load.mjs';
import {encounter,areas,zones,paired,battleTrials,undergroundTrials,pool} from './compare.mjs';

const battle=library.list.find(t=>t.id===718).team;
const mines=library.list.filter(t=>t.mining).map(t=>t.team);
test('snapshot and usable moves at Lv 100',()=>{
  assert.equal(dex.size,910);
  for(const d of data.cards){
    if(d.id===132)continue;
    const f=fighter(profile(d.id));
    assert.ok(f.n>0&&f.hp>0&&stats.every(k=>f[k]>0),d.name);
    assert.ok(f.moves.every(m=>m.t>=0&&m.fs>=0&&m.p>0&&m.acc>0));
  }
  assert.throws(()=>byName('Pikachu'),/Ambiguous/);
  for(const [name,key] of [['Arceus (Fairy)','judgment-fairy'],['Genesect (Douse Drive)','techno-blast-water'],['Genesect (Chill Drive)','techno-blast-ice']]){
    const d=byName(name);
    assert.ok(fighter(profile(d.id)).moves.some(m=>m.key===key));
  }
});
test('rank, Lv, shiny, taste and invalid input boundaries',()=>{
  for(let rank=0;rank<=5;rank++){
    const f=fighter(profile(382,{rank}));
    assert.equal(f.hp,Math.floor(Math.floor(310*1.15**rank)*2.5));
  }
  assert.equal(fighter(profile(382,{rank:0,shiny:true,bonus:5})).hp,852);
  assert.equal(fighter(profile(382,{rank:0,up:{spa:25}})).spa,366);
  for(const changes of [{level:101},{rank:-1},{shiny:true},{bonus:11,shiny:true},{up:{atk:5},down:'atk'},{ban:['missing']},{id:132},{id:null}])
    assert.throws(()=>fighter(profile(382,changes)));
});
test('88 guide teams, Elite cap and move bans',()=>{
  assert.deepEqual(library.skipped,[]);
  assert.equal(library.list.length,88);
  for(const t of library.list.filter(t=>!t.mining))encounter(t.team,t.id,6);
  const a=encounter(battle,718,1),b=encounter(battle,718,5);
  assert.ok(a.team[0].atk<b.team[0].atk);
  assert.equal(a.course.stages[0].foes[0].er,.92);
  const p=library.list.find(t=>t.title==='Zygarde · Team A').team[0];
  assert.ok(p.ban.includes('slash'));
  assert.ok(!fighter(p).moves.some(m=>m.key==='slash'));
});
test('duplicate, away, used, conflicting and unsupported Pokémon',()=>{
  const [a,b,c]=mines[0];
  for(const p of [{...a,used:true},{...a,at:'Day Care'},{...a,level:99},b,{...b,shiny:false},profile(643)])
    assert.throws(()=>checkTeam([p,b,c],true));
  assert.throws(()=>encounter([profile(383),...battle.slice(1,5),profile(382)],718,6));
});
test('every boss runs and paired results respect team order',()=>{
  assert.equal(zones.length,52);
  for(const z of zones)for(const mode of [0,1,5,6]){
    const [a,b]=battleTrials([battle,battle],z.id,4,1,mode);
    assert.deepEqual(a,b);
    assert.ok(a.bossHP>0&&a.damage.every(Number.isFinite));
    assert.equal(paired(a.values,b.values).clear,false);
  }
});
test('matching routes across all themes, Auto Switch and roster order',async()=>{
  assert.equal(areas.length,12);
  for(let area=0;area<areas.length;area++){
    for(const top of [151,251,386,493,649,721])assert.ok(pool(area,top).wild.length);
    const opts={area,top:721,start:150,auto:!!(area%2),n:3};
    const [a,b,c]=await undergroundTrials([mines[0],mines[1],mines[0]],opts);
    const reversed=await undergroundTrials([mines[1],mines[0]],opts);
    assert.deepEqual(a,c);
    assert.deepEqual([b,a],reversed);
    assert.ok(a.values.every(v=>v>=149&&v<=1000));
  }
});

import {gameRoster,trackerRoster,available,parisDay} from './roster.mjs';
test('Tracker copy ambiguity, away locations, manual correction and Paris midnight',()=>{
  const at=Date.parse('2026-12-27T22:59:00Z'),day=parisDay(at);
  const raw={at,used:{day,n:{Dialga:1}},list:[
    ['Dialga',false,100,5,'Team'],['Dialga',false,100,2,'PC'],['Dialga',true,100,1,'PC'],
    ['Kyogre',true,100,5,'Day Care'],['Zekrom',false,99,5,'PC'],['Slaking',false,100,5,'Out on Trade'],
    ['Pikachu',false,100,5,'Team'],['Eevee',false,200,0,'PC'],null]};
  const r=trackerRoster(raw,null,at);
  assert.equal(r.skipped,3);
  assert.equal(available(r,false).length,4);
  assert.deepEqual(available(r,true).map(p=>p.shiny),[true]);
  assert.equal(available(trackerRoster(raw,{day,fix:{Dialga:{n:0,seen:1}}},at),true).length,3);
  assert.equal(available(trackerRoster(raw,null,at+60000),true).length,0);
  assert.throws(()=>trackerRoster({error:'format'}));
});
test('plain and compact saves give the same sanitized profiles',()=>{
  const extra={shiny:true,rank:5,taste:{up:{spa:25,def:0},h:'atk'},ban:['slash']};
  const save={mons:[{uid:'private',id:64602,level:100,...extra},{uid:'other',id:3,level:100,lent:true}],
    dex:Object.fromEntries(Array.from({length:721},(_,i)=>[i+1,{shiny:true}])),team:['private'],autoSwitch:false};
  const a=gameRoster(save);
  const b=gameRoster({fmt:2,mz:{dx:1,m:[['private',64602,100,0,0,0,0,extra]]},team:save.team,
    dex:Object.fromEntries(Object.keys(save.dex).map(id=>[id,[0,0,0,true]]))});
  assert.deepEqual(a.rows,b.rows);
  assert.ok(!JSON.stringify(a).includes('private'));
  assert.equal(a.rows.length,1);
  const [p]=a.rows;
  assert.deepEqual(p.up,{spa:25});
  assert.deepEqual(p.ban,['slash']);
  assert.equal(p.down,'atk');
  assert.equal(p.bonus,10);
  assert.equal(p.at,'Team');
  assert.equal(a.auto,false);
  assert.throws(()=>gameRoster({fmt:2}));
});
import {matchRoster} from './roster.mjs';
test('guide matching keeps exact drives, shiny state and separate copies',()=>{
  const p=profile(64901),s=profile(64901,{shiny:true});
  const rows=[profile(64903),{...p,rank:3},s,p];
  assert.deepEqual(matchRoster([p,s,p,p,profile(64904)],rows),[3,2,1,-1,-1]);
});
