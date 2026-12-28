import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {mkdtempSync,rmSync,readFileSync,writeFileSync,existsSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {once} from 'node:events';
import {pack,newer,validate} from './package.mjs';
import {managed} from './managed.mjs';
import {updater,latest} from './updates.mjs';
import {agent,files} from './install.mjs';
function sample(t){
  const dir=mkdtempSync(join(tmpdir(),'mega-test-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const host='demo.test.ts.net:8443',login='tester';
  const pkg=pack(),base=pkg.version;
  const version=base.split('.').map((n,i)=>i===2?+n+1:n).join('.');
  pkg.version=version;
  for(const f of ['remote/server.mjs','remote/bridge.js'])pkg.files[f]=pkg.files[f].replaceAll(base,version);
  const data=()=>Buffer.from(JSON.stringify(pkg));
  const lookup=async()=>({version,digest:'sha256:'+createHash('sha256').update(data()).digest('hex')});
  return {base,version,pkg,options:{dir,host,login,lookup,fetchAsset:async()=>data(),auto:false}};
}
test('release discovery ignores previews, other products and older versions',async()=>{
  const entry={tag_name:'mega-remote-v0.3.10',assets:[{name:'mega-remote.json',size:10,digest:'sha256:'+'a'.repeat(64)}]};
  const r=await latest(async()=>JSON.stringify([{...entry,tag_name:'other-v9.0.0'},entry,
    {...entry,tag_name:'mega-remote-v9.0.0',prerelease:true},{...entry,tag_name:'mega-remote-v0.3.9'}]));
  assert.equal(r.version,'0.3.10');assert(newer('1.0.0','0.99.9'));
});
test('invalid checksum, path injection and broken JavaScript keep current server',async t=>{
  const {options,pkg,base,version}=sample(t);
  const u=await updater(options);await u.run('check');
  pkg.files['remote/ui.js']='invalid (';
  await assert.rejects(u.run('install',version));
  await u.run('check');await assert.rejects(u.run('install',version));
  pkg.files['../oops']='x';assert.throws(()=>validate(pkg,version));
  assert.equal(u.status().installed,base);
  assert(!existsSync(join(options.dir,'installed.json')));
});
test('install and rollback survive restart, damaged active build falls back',async t=>{
  const {options,version,base}=sample(t);
  let u=await updater(options);
  await u.run('check');
  await assert.rejects(u.run('install','9.9.9'));
  await u.run('install',version);
  u=await updater(options);assert.equal(u.status().installed,version);
  await u.run('rollback',base);assert.equal(u.status().installed,base);
  u=await updater(options);assert.equal(u.status().installed,base);
  await u.run('rollback',version);
  const file=join(options.dir,'installed.json');
  const state=JSON.parse(readFileSync(file));state.active='build-000000';
  writeFileSync(file,JSON.stringify(state));
  assert.equal((await updater(options)).status().installed,base);
});
test('login item escapes paths and contains all runtime files',()=>{
  assert.match(agent('/A&B','/a b/c'),/A&amp;B/);
  for(const f of files)assert(existsSync(new URL('../'+f,import.meta.url)));
});
test('updates require the owner, same origin and fixed actions, switch live service',async t=>{
  const {options,version,base}=sample(t);
  const {dashboard,collector}=await managed(options);
  for(const s of [dashboard,collector]){
    s.listen(0,'127.0.0.1');await once(s,'listening');t.after(()=>s.close());
  }
  const {request}=await import('node:http');
  const auth={host:options.host,'tailscale-user-login':options.login,origin:'https://'+options.host,'x-mega-update':'1'};
  const call=(path,method='GET',headers=auth,s=dashboard)=>new Promise((ok,fail)=>{
    request({host:'127.0.0.1',port:s.address().port,path,method,headers},r=>{
      let body='';r.on('data',b=>body+=b);r.on('end',()=>ok([r.statusCode,body]));
    }).on('error',fail).end();
  });
  assert.equal((await call('/updates','GET',{...auth,'tailscale-user-login':'another'}))[0],403);
  assert.equal((await call('/updates/check','POST',{...auth,origin:'https://other'}))[0],403);
  assert.equal((await call('/updates/install/anything','POST'))[0],400);
  assert.equal((await call('/updates/check','POST'))[0],200);
  assert.equal((await call('/updates/install/'+version,'POST'))[0],200);
  const bridge=async()=>(await call('/mega-bridge.user.js','GET',{host:'127.0.0.1:47321'},collector))[1];
  assert((await bridge()).includes('@version      '+version));
  assert.equal((await call('/updates/rollback/'+base,'POST'))[0],200);
  assert((await bridge()).includes('@version      '+base));
  assert.equal((await call('/'))[0],200);
});
test('pinned release sources reconstruct the identical package and reject unsafe references',async()=>{
  const {assetBytes}=await import('./updates.mjs');
  const pkg=pack(),commit='a'.repeat(40),bytes=Buffer.from(JSON.stringify(pkg));
  const digest='sha256:'+createHash('sha256').update(bytes).digest('hex');
  const release={tag_name:'mega-remote-v'+pkg.version,assets:[],body:'Mega-Remote-Source '+commit+' '+digest+'\r\n'};
  const read=()=>latest(async()=>JSON.stringify([release]));
  assert.deepEqual(await read(),{version:pkg.version,commit,digest});
  const rendered=await assetBytes(pkg.version,commit,async url=>{
    const prefix='https://raw.githubusercontent.com/Murillo0211/mega-remote/'+commit+'/';
    assert(url.startsWith(prefix));return Buffer.from(pkg.files[url.slice(prefix.length)]);
  });
  assert.deepEqual(rendered,bytes);
  release.body=release.body.replace(commit,'dev/main');
  assert.equal(await read(),null);
  await assert.rejects(assetBytes(pkg.version,'../other'));
});
test('Mining reference data stays identical to Tracker in phone-only updates',()=>{
  const ug=readFileSync(new URL('../tracker/ug.js',import.meta.url),'utf8');
  assert(pack().files['remote/phone.js'].endsWith(ug));
});

test('active Chrome report updates the running launcher without a phone page, through simulated Serve',async t=>{
  const {options,version}=sample(t);
  const {request}=await import('node:http');
  const identity={host:options.host,'tailscale-user-login':options.login};
  let dashboard,collector;
  function call(path,{server=dashboard,headers=identity,body=null}={}){
    return new Promise((resolve,reject)=>{
      const r=request({host:'127.0.0.1',port:server.address().port,path,method:body===null?'GET':'POST',
        headers:{...headers,'content-type':'application/json'}},res=>{
        let data='';res.on('data',b=>data+=b);
        res.on('end',()=>resolve({ok:res.statusCode===200,json:()=>JSON.parse(data)}));
      });
      r.on('error',reject);r.end(body);
    });
  }
  const origin='https://'+options.host,actions=[];
  // Only this test stands in for the Mac's Tailscale HTTPS endpoint.
  t.mock.method(globalThis,'fetch',async(url,opts)=>{
    const path=new URL(url).pathname;
    assert.equal(url,origin+path);
    actions.push(path);
    return call(path,{headers:{...identity,...opts.headers},body:''});
  });
  ({dashboard,collector}=await managed(options));
  for(const s of [dashboard,collector]){
    s.listen(0,'127.0.0.1');await once(s,'listening');t.after(()=>s.close());
  }
  const cfg={install:true,reload:false,enter:true};
  const set=await call('/automatic',{headers:{...identity,origin,'x-mega-update':'1'},body:JSON.stringify(cfg)});
  assert(set.ok);
  const beat=()=>call('/bridge',{server:collector,headers:{host:'127.0.0.1:47321','x-mega-bridge':'1'},
    body:JSON.stringify({client:'mac',v:2,view:'closed',build:'0.5.0',report:null,level:1})});
  assert.equal((await beat()).json(),null);
  const until=Date.now()+8000;
  while((await call('/updates/status')).json().installed!==version&&Date.now()<until)
    await new Promise(done=>setTimeout(done,25));
  assert.deepEqual(actions,['/updates/check','/updates/install/'+version]);
  assert.equal((await call('/updates/status')).json().installed,version);
});
