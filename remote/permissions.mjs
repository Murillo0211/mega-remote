// Shared, closed set of panel navigation and simulator commands.
const groups=['raid','zone','elite','gym','league'];
const regions=['kanto','johto','hoenn','sinnoh','unova','kalos'];
// SeaL's "raid" tab contains the game's Event page. Only recognize whole
// fight keys, including the day/week or World Boss edition they belong to.
function eventKind(key){
  if(typeof key!=='string'||key.length>65)return '';
  const [kind,id]=key.split(':');
  if(/^raid:[a-z]+:\d{4}-\d\d-\d\d$/.test(key)&&regions.includes(id))return kind;
  if(/^(?:bloc|candy|tower):\d{4}-\d\d-\d\d$/.test(key))return kind;
  if(/^mraid:[1-9]\d{0,7}:\d{4}-\d\d-\d\d:(?:[1-5]|7|c2)(?::ahead)?$/.test(key))return kind;
  if(/^wb:\d{1,8}:\d{1,3}$|^wbz:\d{1,8}$/.test(key))return kind;
  return '';
}
// Only live event cards with a verified game start path can reuse a team.
function currentEvent(parent){
  if(typeof parent!=='string'||!parent.startsWith('calc:')||parent.endsWith(':ahead'))return '';
  const kind=eventKind(parent.slice(5));
  return ['candy','bloc','raid','mraid'].includes(kind)?kind:'';
}
const calculable=key=>typeof key==='string'&&(/^(?:zone|elite|gym|league):[a-z0-9:_-]{1,60}$/i.test(key)||!!eventKind(key));
const permitted=v=>typeof v==='string'&&(['queue','refresh','dex','mine','battle','event:open','event:raids'].includes(v)||
  (v.startsWith('step:')&&/:[1-7]$/.test(v)&&eventKind(v.slice(5,-2))==='mraid')||
  /^queue:[a-f0-9-]{36}:(play|pause|(up|down):\d{1,3})$/.test(v)||
  /^dig:[a-f0-9-]{36}:(plan|again|stop|(?:apply|open|exp|start|send|cancel):(?:[1-9]|10))$/.test(v)||
  /^bay:[a-f0-9-]{36}:(open|close|[1-9]|10)$/.test(v)||/^pick:[a-f0-9-]{36}:[1-9][0-9]{0,8}$/.test(v)||
  /^(apply|current|map|fight|hunt):[a-f0-9-]{36}$/.test(v)||/^sim:[0-9]+:[0-9]+$/.test(v)||groups.some(g=>v==='group:'+g)||regions.some(r=>v==='region:'+r)||
  (v.startsWith('calc:')&&calculable(v.slice(5))));
function queuePermitted(q,view){
  if(!q)return false;
  const [,token,op,index]=view.split(':');
  if(token!==q.token)return false;
  if(op==='pause')return q.status==='Running'&&q.action===op;
  if(!['Off','Paused'].includes(q.status)||q.limited||!q.entries.length)return false;
  if(op==='play')return !q.warning&&q.action===op;
  return q.sortable&&+index<q.entries.length&&(op==='up'?+index>0:op==='down'&&+index+1<q.entries.length);
}
export {permitted};
export {queuePermitted,eventKind,currentEvent};
