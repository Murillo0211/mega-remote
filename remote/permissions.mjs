// Shared, closed set of panel navigation and simulator commands.
const groups=['zone','elite','gym','league'];
const regions=['kanto','johto','hoenn','sinnoh','unova','kalos'];
const calculable=key=>typeof key==='string'&&/^(?:zone|elite|gym|league):[a-z0-9:_-]{1,60}$/i.test(key);
const permitted=v=>typeof v==='string'&&(['queue','refresh','dex','mine','battle'].includes(v)||
  /^queue:[a-f0-9-]{36}:(play|pause|(up|down):\d{1,3})$/.test(v)||
  /^bay:[a-f0-9-]{36}:(open|close|[1-9]|10)$/.test(v)||/^pick:[a-f0-9-]{36}:[1-9][0-9]{0,8}$/.test(v)||
  /^(apply|map|fight|hunt):[a-f0-9-]{36}$/.test(v)||/^sim:[0-9]+:[0-9]+$/.test(v)||groups.some(g=>v==='group:'+g)||regions.some(r=>v==='region:'+r)||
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
export {queuePermitted};
