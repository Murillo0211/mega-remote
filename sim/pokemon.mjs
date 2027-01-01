// Offline numeric adapter for SeaL773's battle core. No access to a live account.
import {data} from './data.mjs';
const {rules:C,moves,types, status}=data;
const typesList=Object.keys(types);
const statuses=['','burn','poison','paralysis','sleep','freeze','confusion','tri'];
const immune={burn:['fire'],freeze:['ice'],poison:['steel','poison'],paralysis:['electric']};
const exceptions=new Set(['spore','sacred-fire','nuzzle','zap-cannon','inferno','dynamic-punch']);
export const stats=['atk','def','spa','spd','spe'];
export const dex=new Map(data.cards.map(d=>[d.id,d]));
const names=new Map();
for(const d of data.cards) names.set(d.name,names.has(d.name)?null:d);
export function byName(name){
  const d=names.get(name);
  if(!d) throw Error((d===null?'Ambiguous form • ':'Unknown form • ')+name);
  return d;
}
const integer=(v,lo,hi)=>Number.isInteger(v)&&v>=lo&&v<=hi;
export function rules(auto) {
  if(typeof auto!=='boolean') throw Error('Select Auto Switch');
  const X=C.STATUS_FX,B=C.BOSS_STATUS,R=C.STATUS_RESIST,L=C.LEGEND_ZONE;
  const scale=k=>statuses.slice(0,6).map(s=>X.STAT[s]?.[0]===k?X.STAT[s][1]:1);
  return {
    CHART:typesList.map(a=>typesList.map(d=>types[a][d]??1)),EFF_MIN:C.TYPE_EFF_MIN,EFF_MAX:C.TYPE_EFF_MAX,
    GAP:C.LEVEL_GAP,CRIT:C.CRIT_CHANCE,CRIT_MULT:C.CRIT_MULT,ODDS:C.MULTI_HIT_ODDS,TEAM:C.TEAM_SIZE,
    WA:scale('atk'),WS:scale('spa'),WD:scale('def'),WP:scale('spd'),THAW:C.THAW_CHANCE,
    FULL_PARA:C.FULL_PARA_CHANCE,SELF_HIT:C.CONFUSION_SELF_HIT,STATUS_MOVE:C.STATUS_MOVE_CHANCE,
    PARA_TURNS:X.PARA_TURNS,DOT_TURNS:X.DOT_TURNS,BOSS_DOT:B.DOT_TURNS,LOCK_MAX:B.LOCK_MAX,
    LOCK_CD:B.LOCK_CD,PARA_BLOCK:B.PARA_BLOCK,FADE:statuses.map(s=>B.FADE[s]||null),
    RESISTED:statuses.map(s=>R.ON.includes(s)),RESIST_STEP:R.STEP,RESIST_FLOOR:R.FLOOR,
    STALL:C.STALL_ROUNDS,ROUNDS:C.MAX_ROUNDS,RAGE:L.RAGE,RAGE_TEAM:L.RAGE_TEAM,COUNTER:L.COUNTER,
    BURST:L.BURST,ZONE_TOTAL:C.BOSS_ZONE_TOTAL,NIGHT_SLEEP:C.NIGHT_SLEEP,XP_ON:C.XP_ACTIVE_BONUS,
    XP_BUDDY:C.BUDDY_XP_MULT,AUTO:auto,WAYS:['linear']
  };
}
export function weather(zone) {
  const night=zone.night||zone.when==='night'||zone.moon;
  return typesList.map(t=>(zone.weatherDamage?.[t]??C.weather[zone.weather]?.[t]??1)*(night?C.NIGHT_DAMAGE[t]??1:1));
}
export function moveInfo(key) {
  const m=moves[key];
  if(!Object.hasOwn(moves,key))throw Error('Unknown move');
  const h=C.MULTI_HIT[key],raw=m.power||0;
  const hits=h==='2-5'?C.MULTI_HIT_ODDS.reduce((a,v,i)=>a+(i+2)*v,0):h??1;
  const p=C.SIGNATURE_POWER[key]??C.MOVE_POWER_OVERRIDES[key]??(Array.isArray(h)?h.reduce((a,v)=>a+v,0):raw*hits);
  const [lo,hi,min]=C.ACC_CURVE;
  const acc=p>0?100-(100-min)*Math.min(1,Math.max(0,p-lo)/(hi-lo)):m.acc||100;
  const effect=status[key],cap=exceptions.has(key)?75:raw?30:75;
  const hp=C.POWER_HP[key],when=C.POWER_IF[key];
  const mask=list=>(list||[]).reduce((v,status)=>v|1<<statuses.indexOf(status),0);
  return {key,p,acc,variable:!!(hp||when),low:hp?.low,base:hp?p:0,
    share:!hp||hp.low?0:hp.foe?2:1,half:!!when?.half,foe:mask(when?.foe),self:mask(when?.self),
    fullAtk:!!when?.fullAtk,cure:!!when?.cure,
    lo:h==='2-5'?2*raw:p,hp:h?raw:p,n:h==='2-5'?-1:Array.isArray(h)?h.length:h||0,
    ps:Array.isArray(h)?h:null,ph:m.cat==='phys',t:typesList.indexOf(m.type),dr:C.DRAIN[key]||0,
    fire:m.type==='fire',fs:effect?statuses.indexOf(effect[0]):0,fc:effect?Math.min(cap,effect[1]):0};
}
export function profile(id,changes={}) {
  return {id,level:100,rank:5,shiny:false,ban:[],up:{},down:null,...changes};
}
export function fighter(p,{tier=0,zone=null,underground=false,mult=1,ditto=false}={}) {
  const {id,level:lv,rank,shiny,bonus,up,down,ban}=p,d=dex.get(id);
  if(!d||id===132&&!ditto) throw Error('Unsupported Pokémon or Ditto');
  if(!integer(lv,1,100)||!integer(rank,0,5)||typeof shiny!=='boolean'||!Array.isArray(ban))
    throw Error('Check Lv, rank, shiny and moves');
  if(shiny&&!integer(bonus,0,C.SHINY_DEX.STEPS))throw Error('Set the regional shiny bonus for '+d.name);
  const taste=C.TASTES;
  if(!up||typeof up!=='object'||Array.isArray(up)||Object.keys(up).length>taste.RAISED||
      Object.entries(up).some(([k,v])=>!stats.includes(k)||!Number.isFinite(v)||v<0||v>taste.MAX)||
      (down!=null&&(!stats.includes(down)||up[down]>0)))throw Error('Invalid taste');
  const effective=tier&&rank>tier?tier+(rank-tier)*C.ELITE.OVER:rank;
  const raise=C.UG.RANK_STAT**effective;
  const scale=(1+(shiny?bonus*(C.SHINY_DEX.MAX/C.SHINY_DEX.STEPS):0))*mult*raise;
  const computed={};
  for(const k of stats){
    const u=(up[k]||0)/taste.MAX;
    const modifier=1+taste.CAP*((1-taste.LIN)*(1-(1-u)**2)+taste.LIN*u)-(down===k?taste.DIS0:0);
    computed[k]=Math.floor((Math.floor(2*d.stats[k]*lv/100)+5)*scale*modifier);
  }
  const rawHP=Math.floor((Math.floor(2*d.stats.hp*lv/100)+lv+10)*scale);
  const hpBase=rawHP*Math.min(C.HP_LEVEL_MAX,1+C.HP_LEVEL_SCALE*lv/100)*(underground?C.HP_BOOST:1);
  const learned=d.learn.filter(([at])=>at<=lv).map(([,k])=>k);
  if(ban.some(k=>!learned.includes(k))) throw Error('Move unavailable at this Lv • '+d.name);
  const known=learned.filter(k=>!ban.includes(k));
  const attacks=[],ail=[];
  function add(k,tl=false){
    if(!k)return -1;
    const a=moveInfo(k);
    return attacks.push({...a,st:d.types.includes(moves[k].type)?1.5:1,tl})-1;
  }
  for(const k of known){
    const a=moveInfo(k);
    if(a.p>0&&!C.MOVE_BLACKLIST.includes(k)&&!attacks.some(x=>x.key===k))add(k);
    if(!a.p&&a.fs)ail.unshift({t:a.t,s:a.fs,c:Math.min(moves[k].acc||status[k][1],75)});
  }
  if(!attacks.length&&ban.length)throw Error('Keep a damaging move • '+d.name);
  const n=attacks.length,struggle=add('struggle',true);
  const burst=add(zone?.burst),counter=add(zone?.counter);
  const varHp=attacks.reduce((v,m)=>v|m.share|(m.half?2:m.low?1:0),0);
  const finish=varHp?Array.from({length:n},(_,i)=>i).sort((a,b)=>attacks[b].acc-attacks[a].acc||attacks[b].p-attacks[a].p):null;
  return {id,lv,varHp,finish,cures:attacks.some(m=>m.cure),...computed,hpBase,hp:Math.floor(hpBase),t:d.types.map(t=>typesList.indexOf(t)),
    moves:attacks,n,struggle,none:struggle,burst,counter,ail,
    no:statuses.map(s=>d.types.some(t=>immune[s]?.includes(t))),
    self:Math.max(1,Math.floor((2*lv/5+2)*40*computed.atk/computed.def/50+2)),
    boss:!!zone,er:1,hurt:C.BOSS_STATUS.HURT,as:null,cp:-1,up:shiny?1:Math.max(1,lv/100*raise),
    xp:0,need:0,next:null,buddy:false};
}
export function checkTeam(team,mining=false){
  if(!Array.isArray(team)||team.length!==(mining?3:6)) throw Error('Choose '+(mining?3:6)+' Pokémon');
  const list=team.map(p=>dex.get(p?.id));
  if(list.some(x=>!x))throw Error('Unknown Pokémon');
  if(new Set(list.map(x=>x.mega?'mega'+x.id:x.base)).size!==team.length)throw Error('Use distinct species');
  if(list.filter(x=>x.mega).length>1)throw Error('Choose one Mega or Primal');
  const ids=list.map(x=>x.id);
  if(C.TEAM_APART.some(([a,b])=>ids.includes(a)&&b.some(x=>ids.includes(x))))throw Error('Incompatible Kyurem pairing');
  if(team.some(x=>x.at&&!['Team','PC'].includes(x.at)||mining&&x.used))throw Error('Pokémon unavailable');
  if(mining&&team.some(x=>x.level!==100))throw Error('Underground currently requires Lv 100 to avoid unmodeled level gains');
}
