const el=id=>document.getElementById(id);
let state,waiting=false;
function show(s){
  state=s;
  el('installed').textContent=s.installed;
  el('available').textContent=s.available||'—';
  el('bridge').textContent=s.bridge||'No Recent Report';
  el('checked').textContent=s.checked?'Last Check · '+new Date(s.checked).toLocaleString():'Waiting for Check';
  el('install').hidden=!s.available;
  el('install').textContent='Update to '+s.available;
  el('rollback').hidden=!s.previous;
  el('rollback').textContent='Roll Back to '+s.previous;
  el('message').textContent=s.busy?'Working…':s.message;
  el('hint').textContent=!s.bridge?'Check Chrome on the Mac.':s.bridge===s.installed?'Versions match.':
    s.bridge==='Legacy'?'Install the new Mac Bridge in Chrome once.':'Different versions. Allow time for Tampermonkey to update, then reload the game.';
  for(const b of document.querySelectorAll('button'))b.disabled=s.busy;
  el('reload').disabled=s.busy||!s.bridge||s.bridge==='Legacy';
}
async function refresh(action='status'){
  if(waiting)return;
  waiting=true;
  const post=action!=='status';
  if(post){
    for(const b of document.querySelectorAll('button'))b.disabled=true;
    el('message').textContent='Working…';
  }
  try{
    const res=await fetch('/updates/'+action,{method:post?'POST':'GET',headers:{'X-Mega-Update':'1'},signal:AbortSignal.timeout(60000)});
    if(!res.ok&&res.status!==409)throw Error();
    const s=await res.json();show(s);
    if(res.ok&&action.includes('/'))location.replace('/');
  }catch{el('message').textContent='Check connection and try again.';el('check').disabled=false}
  finally{waiting=false}
}
el('check').onclick=()=>refresh('check');
for(const [action,key] of [['install','available'],['rollback','previous']]){
  el(action).onclick=()=>{
    const v=state?.[key];
    if(v&&confirm(el(action).textContent+'? The dashboard will reopen. Unsaved phone drafts may be lost.'))refresh(action+'/'+v);
  };
}
el('reload').onclick=async()=>{
  if(!confirm('Reload the game tab on the Mac? This interrupts play and may lose unsaved progress.'))return;
  try{
    const r=await fetch('/view',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({view:'reload-game'}),signal:AbortSignal.timeout(8000)});
    if(!r.ok)throw Error();
    el('hint').textContent='Reload requested. Check the active version in 20 seconds.';
  }catch{el('hint').textContent='Reload unavailable. Check the game tab.'}
};
refresh();
setInterval(()=>{if(!document.hidden)refresh()},10000);
