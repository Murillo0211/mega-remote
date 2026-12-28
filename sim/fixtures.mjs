// Synthetic loads, never game data. Numeric constants are test inputs only.
const ones = [1,1,1,1,1,1];
const rules = {
  CHART:[[1]], EFF_MIN:0, EFF_MAX:4, GAP:1.06, CRIT:1/24, CRIT_MULT:1.5,
  ODDS:[0.35,0.35,0.15,0.15], TEAM:6, WA:ones, WS:ones, WD:ones, WP:ones,
  THAW:0.2, FULL_PARA:0.25, SELF_HIT:0.33, STATUS_MOVE:0.3, PARA_TURNS:4,
  DOT_TURNS:5, BOSS_DOT:4, LOCK_MAX:2, LOCK_CD:2, PARA_BLOCK:false,
  FADE:Array(8).fill(null), RESISTED:Array(8).fill(false), RESIST_STEP:0.6,
  RESIST_FLOOR:0.25, STALL:8, ROUNDS:200, RAGE:8, RAGE_TEAM:true,
  COUNTER:0.3, BURST:1, ZONE_TOTAL:1, NIGHT_SLEEP:0, XP_ON:1, XP_BUDDY:1,
  AUTO:false, WAYS:['linear'],
};
function fighter(id,hp,spe,p,boss=false) {
  const move = {t:0,ph:true,p,acc:93,st:1.5,lo:p,hp:p,n:0,ps:null,dr:0,fs:0,fc:0,fire:false,tl:false};
  return {id,lv:100,hp,spe,atk:100,def:100,spa:100,spd:100,t:[0],moves:[move],
    n:1,struggle:0,none:0,burst:-1,counter:-1,ail:[],no:Array(8).fill(false),
    self:35,boss,er:1,hurt:40,as:null,cp:-1,up:1,xp:0,need:0,next:null,buddy:false};
}
function stage(foe,slots,heal=false) {
  return {steps:1,heal,draws:0,foes:[foe],sky:0,hard:false,passes:false,power:1,back:1,
    slots,foeSlots:1,boss:foe.boss,rages:foe.boss,mid:false,sweeps:false};
}
const party = n => Array.from({length:n},(_,i)=>fighter(i+1,300,80+i*9,70+i*3));
export function battle(hp=1700) {
  return {K:rules,team:party(6),skies:[[1]],stages:[stage(fighter(99,hp,100,92,true),6)]};
}
// One, two or three fights on a floor, with rest stops and stronger guards.
// Tests HP carry and repeated floors. No generated game draws, loot or level-ups.
export function underground(start=100,count=100) {
  const stages=[];
  for(let i=0;i<count;i++) {
    const floor=start+i;
    const add=(hp,p,heal)=>stages.push({...stage(fighter(500+stages.length,hp,99,p),1,heal),floor});
    add(55+i,24+i*0.5,i%9===0);
    if(i%5===4) add(80+i,30+i*0.5,false);
    if(i%10===9) add(200+i,55+i,true);
  }
  return {K:rules,team:party(3),skies:[[1]],stages};
}
