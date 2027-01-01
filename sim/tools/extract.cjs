const fs=require('fs'),{parseExpressionAt}=require('acorn');
const {join}=require('node:path');
const s=fs.readFileSync(process.argv[2],'utf8');
const hash=require('node:crypto').createHash('sha256').update(s).digest('hex');
const current=hash==='b24eef46296f786b553799317c35bab96ca95d9cb3f69efde312d363ecf2bde9';
if(!current)throw Error('Expected app.b24eef4629.js');
function ast(marker,start=0) {
 const i=s.indexOf(marker,start);if(i<0)throw Error(marker);
 let p=parseExpressionAt(s,i+marker.length,{ecmaVersion:'latest'});
 return p.type==='SequenceExpression'?p.expressions[0]:p;
}
function literal(n) {
 if(!n)return;
 if(n.type==='Literal')return n.value;
 if(n.type==='UnaryExpression'&&n.operator==='!')return !literal(n.argument);
 if(n.type==='UnaryExpression'&&n.operator==='-')return -literal(n.argument);
 if(n.type==='BinaryExpression'&&n.operator==='/')return literal(n.left)/literal(n.right);
 if(n.type==='ArrayExpression')return n.elements.map(literal).filter(v=>v!==undefined);
 if(n.type==='ObjectExpression')return Object.fromEntries(n.properties.filter(p=>p.type==='Property'&&p.kind==='init').map(p=>[p.key.name??p.key.value,literal(p.value)]));
}
const read=(...args)=>literal(ast(...args));
const D=read('.POKEDEX='),M=read('.MOVES='),E=read('.EVOLUTIONS='),K=read('.KALOS='),F=read(',te=',725900),C=read('.CONFIG='),T=read('.TYPE_CHART='),S=read('.STATUS=function(){const n='),Z=read(',se=',1474450);
Z.push(...read(',$e=',1491700));
{
 for(const [id,changes] of Object.entries(C.BASE_STATS))Object.assign(D.find(d=>d.id===+id).stats,changes);
 for(const [k,changes] of Object.entries(C.MOVE_DATA))Object.assign(M[k],changes);
}
const names=Object.fromEntries(fs.readFileSync(join(__dirname,'../../tracker/mega-tracker.user.js'),'utf8').match(/new Map\("1:Bulbasaur[^"]+/)[0].slice(9).split('|').map(x=>x.split(':')));
const formsStart=s.indexOf('.FORMS=function()');
const additions=read('const S=',formsStart),specialLearn=read(',R=',formsStart);
const extra=read('.SPECIALS=function(){const n=');
for(let j=1;j<=27;j++)F.push({id:20100+j,base:201});
for(const [j,type] of 'fire water grass electric ice fighting poison ground flying psychic bug rock ghost dragon dark steel fairy'.split(' ').entries())F.push({base:493,id:49301+j,plate:type,types:[type]});
for(const [j,type] of ['water','electric','fire','ice'].entries())F.push({base:649,id:64901+j,techno:type});
for(let j=0;j<3;j++){
 F.push({base:585,id:58501+j,evo:[{to:58601+j,level:34}]},{base:586,id:58601+j});
}
for(const [j,type] of ['fire','water','ice','flying','grass'].entries())F.push({base:479,id:47901+j,types:['electric',type],move:['overheat','hydro-pump','blizzard','air-slash','leaf-storm'][j],stats:{hp:50,atk:65,def:107,spa:105,spd:107,spe:86}});
const dex=Object.fromEntries(D.map(x=>[x.id,x]));
for(const f of [...extra,...F,...K.forms,...K.megas.map(x=>({...x,mega:true}))]){
 const b=dex[f.base];if(!b)throw Error('base '+f.base);
 const d=dex[f.id]={...b,...f,types:f.types||b.types,stats:f.stats||b.stats,learn:f.learn||b.learn};
 if(f.evo) E[f.id]=f.evo;
 if(f.plate||f.techno){
   const key=f.plate?'judgment':'techno-blast',type=f.plate||f.techno;
   M[key+'-'+type]={...M[key],type};
   d.learn=b.learn.map(([lv,k])=>[lv,k===key?key+'-'+type:k]);
 }
 if(specialLearn[f.id])d.learn=specialLearn[f.id];
 const moves=[f.move,...f.moves||[]].filter(k=>M[k]).map(k=>[50,k]);
 d.learn=[...d.learn,...moves,...(f.mega?additions[f.id]||[]:[])];
}
const vals=Object.values(dex);
const bonus={360:[[1,'confusion']],202:[[1,'confusion'],[40,'psychic']],235:[[1,'tackle'],[30,'body-slam']]};
for(const d of vals){
 const id=d.base||d.id;
 if(id===671)d.learn=d.learn.filter(x=>x[1]!=='moonblast');
 if(id===669)d.learn=d.learn.concat([[36,'giga-drain'],[54,'energy-ball']]);
 if(bonus[d.id])d.learn=d.learn.concat(bonus[d.id]);
}
const parent={};
for(const [id,evos] of Object.entries(E))for(const e of evos)parent[e.to]??={from:+id,level:e.level};
parent[233]={from:137};parent[474]={from:233}; delete E[137];delete E[233];
const base=d=>d.base||d.id;
const prev=d=>parent[d.id]||(!d.mega&&parent[base(d)]);
const evoLevel=d=>!prev(d)?0:prev(d).level>1?prev(d).level:Math.max(20,evoLevel(dex[prev(d).from])+10);
const roots={};
for(const d of vals){
 let root=base(d);while(parent[root])root=parent[root].from;
 for(const [,k] of d.learn)(roots[k]??=new Set()).add(root);
}
function power(k){
 const p=M[k]?.power||0,h=C.MULTI_HIT[k];
 return C.MOVE_POWER_OVERRIDES[k]??(Array.isArray(h)?h.reduce((a,b)=>a+b,0):p*(h==='2-5'?C.MULTI_HIT_ODDS.reduce((a,b,i)=>a+b*(i+2),0):h??1));
}
const ordering=x=>power(x.k)>0&&!C.MOVE_BLACKLIST.includes(x.k)&&C.MOVE_POWER_OVERRIDES[x.k]==null;
const floor=k=>power(k)>=C.MOVE_FLOOR_FROM?C.MOVE_LEVELS.find(([p])=>power(k)<=p)[1]:0;
const keep={379:'iron-head',480:'mystical-power',481:'mystical-power',482:'mystical-power',475:'psycho-cut'};
const fixed={389:{'leaf-storm':70,'wood-hammer':75},475:{'brick-break':46,'leaf-blade':50,'zen-headbutt':54},579:{'future-sight':60,'hammer-arm':68},503:{megahorn:75},99:{'hammer-arm':52},468:{'aura-sphere':40},110:{'heat-wave':55},491:{'dark-void':28}};
const omit={475:['feint','fury-cutter','false-swipe'],491:['hypnosis']};
function learn(d){
 const score=x=>power(x.k)*(M[x.k].cat==='phys'?d.stats.atk:d.stats.spa);
 const moves=[],seen=new Set(d.learn.map(x=>x[1]));
 function add([at,k],id){if(!C.MOVE_RECHARGE.includes(k))moves.push({k,id,at,lv:at?Math.max(at,floor(k)):0})}
 for(const x of d.learn)if(!omit[d.id]?.includes(x[1]))add(x,d.id);
 let id=d.mega||(!parent[d.id]&&!specialLearn[d.id])?base(d):d.id;
 while(parent[id]&&d.id!==475){
   id=parent[id].from;
   for(const x of dex[id].learn)if(!seen.has(x[1])){seen.add(x[1]);add(x,id)}
 }
 const groups={};
 for(const m of moves.filter(ordering))(groups[M[m.k].type]??=[]).push(m);
 const byLevel=(a,b)=>a.lv-b.lv||score(a)-score(b);
 for(const group of Object.values(groups)){
   const ordered=[];
   let high=0;
   for(const m of group.filter(m=>m.lv).sort(byLevel)){
     if(score(m)>high)high=score(m);
     else if(roots[m.k].size>1&&keep[d.id]!==m.k){m.skip=true;continue}
     else {
       const tail=ordered.slice(ordered.findIndex(v=>score(v)>score(m))).concat(m);
       const levels=tail.map(v=>v.lv).sort((a,b)=>a-b);
       const sorted=tail.slice().sort((a,b)=>score(a)-score(b)).map(({k,id})=>({k,id}));
       tail.forEach((v,i)=>Object.assign(v,sorted[i],{lv:levels[i]}));
     }
     ordered.push(m);
   }
   for(const m of group.filter(m=>!m.lv).sort(byLevel)){
     let i=ordered.findIndex(v=>score(v)>score(m));if(i<0)i=ordered.length;
     const left=ordered[i-1]?.lv,right=ordered[i]?.lv;
     m.lv=left&&right?Math.round((left+right)/2):left?Math.min(100,left+5):right?Math.max(1,right-5):evoLevel(dex[m.id]);
     ordered.splice(i,0,m);
   }
 }
 const list=moves.filter(x=>!x.skip);
 for(const m of list)m.lv=Math.max(m.lv||evoLevel(dex[m.id]),floor(m.k));
 const active=list.filter(m=>!C.MOVE_BLACKLIST.includes(m.k)&&(power(m.k)>0||S[m.k]));
 const damage=active.filter(m=>power(m.k)>0);
 let last=0;
 for(const x of damage.slice().sort((a,b)=>a.lv-b.lv||a.at-b.at||score(a)-score(b))){
   if(last)x.lv=Math.min(x.lv,last+C.MOVE_GAP_MAX);last=x.lv;
 }
 for(const type of Object.keys(groups)){
   const rows=damage.filter(x=>ordering(x)&&M[x.k].type===type);
   const levels=rows.map(x=>x.lv).sort((a,b)=>a-b);
   rows.sort((a,b)=>score(a)-score(b)||a.lv-b.lv).forEach((x,i)=>x.lv=levels[i]);
 }
 active.sort((a,b)=>a.lv-b.lv||Number(power(b.k)>0)-Number(power(a.k)>0)||score(a)-score(b));
 const [low,high]=C.MOVE_STEP;
 for(let gap=low+1;gap>=1;gap--){
   let p=-Infinity;
   for(const [i,x] of active.entries()){
     const step=gap>low?low+(Math.imul(d.id*64+i,2654435761)>>>16)%(high-low+1):gap;
     p=x.unlock=Math.max(x.lv,p+step);
   }
   if(p<=100)break;
 }
 last=0;
 for(const [i,x] of active.entries()){
   x.lv=x.unlock;
   if(power(x.k)>0){
     if(last&&x.lv>last+C.MOVE_GAP_MAX)x.lv=Math.max(active[i-1].lv+Math.min(low,x.lv-active[i-1].lv),last+C.MOVE_GAP_MAX);
     last=x.lv;
   }
 }
 if(d.id===475)for(const [lv,k] of learn(dex[parent[475].from]))if(!list.some(m=>m.k===k))list.push({lv,k});
 for(const [k,lv] of Object.entries(fixed[d.id]||d.mega&&fixed[d.base]||{})){
   const x=list.find(m=>m.k===k);if(!x)list.push({k,lv});else if(!d.mega)x.lv=lv;
 }
 return list.filter(x=>x.lv<=100&&(power(x.k)>0||S[x.k])).sort((a,b)=>a.lv-b.lv).map(x=>[x.lv,x.k]);
}
const pick=(o,keys)=>Object.fromEntries(keys.split(' ').map(k=>[k,o[k]]));
const cards=vals.map(d=>({id:d.id,name:names[d.id],base:base(d),legend:!!(d.legendary||d.mythical),mega:!!d.mega,types:d.types,stats:d.stats,learn:learn(d),wild:!d.legendary&&!d.mythical&&!d.baby&&!d.unique&&!C.PENSION.ONE_ONLY.includes(d.id),evolves:E[d.id]?.map(x=>x.to)||[]}));
const rules=pick(C,'MAX_LEVEL TEAM_SIZE TEAM_APART SHINY_DEX TYPE_EFF_MIN TYPE_EFF_MAX LEVEL_GAP CRIT_CHANCE CRIT_MULT MULTI_HIT_ODDS STATUS_FX BOSS_STATUS THAW_CHANCE FULL_PARA_CHANCE CONFUSION_SELF_HIT STATUS_MOVE_CHANCE STATUS_RESIST STALL_ROUNDS MAX_ROUNDS LEGEND_ZONE BOSS_ZONE_TOTAL NIGHT_SLEEP XP_ACTIVE_BONUS BUDDY_XP_MULT HP_LEVEL_SCALE HP_LEVEL_MAX HP_BOOST ENEMY_HP_PER_ALLY ENEMY_DAMAGE NIGHT_DAMAGE ACC_CURVE MOVE_POWER_OVERRIDES SIGNATURE_POWER MULTI_HIT DRAIN MOVE_BLACKLIST');
rules.TASTES=pick(C.TASTES,'MAX CAP LIN DIS0 RAISED');
rules.UG=pick(C.UNDERGROUND,'RANK_MAX RANK_STAT TEAM LV0 STEP FLOORS CAMP GUARD_EVERY GUARD_MULT GUARD_POOL FOE_RANKS EXTRA_FIGHTS START_FLOORS');
rules.weather=Object.fromEntries(Object.entries(C.WEATHER.TYPES).map(([k,v])=>[k,v.damage||{}]));
const moves=Object.fromEntries(Object.entries(M).map(([k,v])=>[k,pick(v,'type cat power acc')]));
const zones=Z.map(v=>pick(v,'id level hp power weather when moon night burst counter formKnobs elite chromaOf region mega noElite weatherDamage wb'));
rules.ELITE=pick(C.ELITE,'LEGENDS OVER HURT RESIST BASE HP POWER');
rules.adjust=read(',h=',1496800);
rules.chroma=read(',D=',1503270);
rules.foeBonus=C.SHINY_STAT_BONUS;
rules.quest=C.ONLINE_TRADE.QUEST;
Object.assign(rules,pick(C,'POWER_IF POWER_HP POWER_HP_MEAN ACTION_MS SPEEDS SPEED_PACE'));
if(cards.length!==910||cards.some(d=>!d.name)||zones.length!==57||!rules.adjust[144])throw Error('Unexpected snapshot');
const themes=C.UNDERGROUND.THEMES.map(t=>t.types);
const pack={version:'0.6.41',build:hash.slice(0,10),rules,types:T,status:S,moves,cards,zones,themes};
fs.writeFileSync(join(__dirname,'../data.mjs'),'// Numeric battle facts, app.'+pack.build+'.js. English labels from Tracker. See README.md.\nexport const data = '+JSON.stringify(pack).replaceAll('},{"id":','},\n{"id":')+';\n');
