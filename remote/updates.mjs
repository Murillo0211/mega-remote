import {createHash,randomUUID} from 'node:crypto';
import {mkdirSync,writeFileSync,readFileSync,renameSync,existsSync,mkdtempSync,rmSync} from 'node:fs';
import {join,dirname,basename} from 'node:path';
import {pathToFileURL} from 'node:url';
import {execFileSync} from 'node:child_process';
import {Script} from 'node:vm';
import {pack,validate,valid,newer,paths} from './package.mjs';

const repo='Murillo0211/mega-remote',limit=2_000_000;
async function download(url){
  const res=await fetch(url,{signal:AbortSignal.timeout(25000),redirect:'error',headers:{'User-Agent':'Mega-Remote-Updater'}});
  if(!res.ok)throw Error('Network error');
  let size=0;const chunks=[];
  for await(const chunk of res.body){
    if((size+=chunk.length)>limit)throw Error('Too large');
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}
// Only public releases in Jimmy's repository. Never follow URLs supplied by the phone.
export async function latest(get=download){
  const list=JSON.parse(await get('https://api.github.com/repos/'+repo+'/releases?per_page=30'));
  let best=null;
  for(const r of list){
    if(r.draft||r.prerelease||!r.tag_name?.startsWith('mega-remote-v'))continue;
    const version=r.tag_name.slice('mega-remote-v'.length);
    if(!valid(version)||best&&!newer(version,best.version))continue;
    const asset=r.assets.find(a=>a.name==='mega-remote.json');
    if(!asset){
      const pin=/^Mega-Remote-Source ([a-f0-9]{40}) (sha256:[a-f0-9]{64})\r?$/m.exec(r.body||'');
      if(pin)best={version,commit:pin[1],digest:pin[2]};
      continue;
    }
    if(!/^sha256:[a-f0-9]{64}$/.test(asset.digest)||asset.size>limit)throw Error('Missing checksum');
    best={version,digest:asset.digest};
  }
  return best;
}
export async function assetBytes(version,commit,get=download){
  if(commit){
    if(!/^[a-f0-9]{40}$/.test(commit))throw Error('Invalid commit');
    const files={};
    let size=0;
    for(let i=0;i<paths.length;i+=5){
      const batch=paths.slice(i,i+5);
      const bodies=await Promise.all(batch.map(p=>get('https://raw.githubusercontent.com/'+repo+'/'+commit+'/'+p)));
      for(const [index,p] of batch.entries()){
        if((size+=bodies[index].length)>limit)throw Error('Too large');
        files[p]=bodies[index].toString('utf8');
      }
    }
    return Buffer.from(JSON.stringify({format:1,version,files}));
  }
  const url='https://github.com/'+repo+'/releases/download/mega-remote-v'+version+'/mega-remote.json';
  const res=await fetch(url,{redirect:'manual',signal:AbortSignal.timeout(15000)});
  if(res.status!==302)throw Error('Unexpected download');
  const target=new URL(res.headers.get('location'));
  if(target.origin!=='https://release-assets.githubusercontent.com')throw Error('Unexpected host');
  return download(target);
}
export async function updater({dir,host,login,lookup=latest,fetchAsset=assetBytes,clock=Date.now}){
  mkdirSync(dir,{recursive:true,mode:0o700});
  const stateFile=join(dir,'installed.json');
  const base=pack();
  let state={active:'base',previous:null},current,offer=null,checked=null,busy=false,message='';
  function persist(s){
    const tmp=stateFile+'.'+randomUUID();
    writeFileSync(tmp,JSON.stringify(s),{mode:0o600,flush:true});renameSync(tmp,stateFile);state=s;
  }
  function location(id){
    if(!/^build-[a-zA-Z0-9]{6}$/.test(id))throw Error('Invalid build');
    return join(dir,id);
  }
  async function load(id){
    const url=id==='base'?new URL('./server.mjs',import.meta.url):pathToFileURL(join(location(id),'remote/server.mjs'));
    const mod=await import(url.href);
    if(!valid(mod.version))throw Error('Version missing');
    const svc=mod.services({host,login});
    if(!svc.dashboard?.listenerCount('request')||!svc.collector?.listenerCount('request')||typeof svc.health!=='function')throw Error('Invalid service');
    const {bridge,planner,ui,html}=svc.health();
    for(const script of [bridge,planner,ui])new Script(script);
    if(!html.includes('/ui.js')||!html.includes('/updates')||!bridge.includes('@version      '+mod.version+'\n'))throw Error('Incomplete dashboard');
    return {...svc,version:mod.version,id};
  }
  if(existsSync(stateFile)){
    try{state=JSON.parse(readFileSync(stateFile,'utf8'));if(!state?.active)throw Error()}
    catch{state={active:'base',previous:null};message='Recovered Original Installation'}
  }
  try{current=await load(state.active)}
  catch{
    try{current=await load(state.previous)}catch{current=await load('base')}
    persist({active:current.id,previous:null});message='Recovered Working Version';
  }
  function status(){
    return {installed:current.version,bridge:current.bridgeVersion(),previous:state.previous==='base'?base.version:state.previousVersion||null,
      available:offer&&newer(offer.version,current.version)?offer.version:null,checked,busy,message};
  }
  async function run(action,target){
    if(busy)throw Error('Busy');
    busy=true;
    let staged;
    try{
      if(action==='check'){
        offer=await lookup();checked=clock();message=status().available?'Update Available':'No New Release';return;
      }
      if(current.pending())throw Error('Pending command');
      let candidate;
      if(action==='install'&&offer&&target===status().available&&clock()-checked<86400000){
        message='Downloading';
        const bytes=await fetchAsset(target,offer.commit);
        if(bytes.length>limit||'sha256:'+createHash('sha256').update(bytes).digest('hex')!==offer.digest)throw Error('Checksum failed');
        const pkg=validate(JSON.parse(bytes),target);
        staged=mkdtempSync(join(dir,'build-'));
        for(const p of paths){
          const dest=join(staged,p);
          mkdirSync(dirname(dest),{recursive:true});writeFileSync(dest,pkg.files[p],{flag:'wx'});
          if(p.endsWith('.mjs'))execFileSync(process.execPath,['--check',dest],{timeout:5000,stdio:'ignore'});
        }
        candidate=await load(basename(staged));
      }else if(action==='rollback'&&state.previous&&target===status().previous){
        candidate=await load(state.previous);
      }else throw Error('Recheck required');
      if(candidate.version!==target||current.pending())throw Error('Cannot switch');
      const old=state.previous;
      persist({active:candidate.id,previous:current.id,previousVersion:current.version});
      current=candidate;staged=null;message=action==='install'?'Updated':'Rolled Back';
      if(old&&old!=='base'&&old!==current.id&&old!==state.previous){
        try{rmSync(location(old),{recursive:true,force:true})}catch{}
      }
    }catch{
      if(action==='check'){offer=null;message='Check Failed · Try Again'}
      else message='Update Failed · Current Version Kept';
      throw Error(message);
    }finally{
      busy=false;
      if(staged)rmSync(staged,{recursive:true,force:true});
    }
  }
  return {status,run,get current(){return current}};
}
