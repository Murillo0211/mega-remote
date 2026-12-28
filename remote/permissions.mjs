// Shared, closed set of panel navigation and simulator commands.
const groups=['zone','elite','gym','league'];
const regions=['kanto','johto','hoenn','sinnoh','unova','kalos'];
const calculable=key=>typeof key==='string'&&/^(?:zone|elite|gym|league):[a-z0-9:_-]{1,60}$/i.test(key);
const permitted=v=>typeof v==='string'&&(['refresh','dex','mine','battle'].includes(v)||
  /^bay:[a-f0-9-]{36}:(open|close|[1-9]|10)$/.test(v)||/^pick:[a-f0-9-]{36}:[1-9][0-9]{0,8}$/.test(v)||
  /^(apply|map|fight|hunt):[a-f0-9-]{36}$/.test(v)||/^sim:[0-9]+:[0-9]+$/.test(v)||groups.some(g=>v==='group:'+g)||regions.some(r=>v==='region:'+r)||
  (v.startsWith('calc:')&&calculable(v.slice(5))));
export {permitted};
