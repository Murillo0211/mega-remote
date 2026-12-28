import {test} from 'node:test';
import assert from 'node:assert/strict';
import {agent,ready} from './repair-startup.mjs';
const tick=async()=>{};
test('startup paths support spaces and XML escaping',()=>{
  const xml=agent('/usr/local/bin/node','/Users/A & B/Mega Remote/start.mjs');
  assert(xml.includes('<key>WorkingDirectory</key><string>/Users/A &amp; B/Mega Remote</string>'));
  assert(xml.includes('/opt/homebrew/bin:/usr/local/bin:/usr/bin'));
  assert(xml.includes('<key>StandardErrorPath</key>'));
});
test('registration or repeated failure alone does not count as readiness',async()=>{
  assert.equal(await ready(()=>'',async()=>true,tick),false);
  assert.equal(await ready(()=> 'state = spawn scheduled\nlast exit code = 1',async()=>true,tick),false);
  assert.equal(await ready(()=> 'pid = 9',async url=>url.startsWith('47321'),tick),false);
});
test('requires both endpoints across five samples with the same process',async()=>{
  let i=0;
  assert(await ready(()=> 'pid = '+(++i<5?20:21),async()=>true,tick));
  assert.equal(i,9);
});
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const start=readFileSync(new URL('./start.mjs',import.meta.url),'utf8');
async function launch(execFileSync){
  const calls=[];
  const code=start.slice(start.indexOf('async function start'),start.indexOf('start().catch'));
  const context={execFileSync,process:{platform:'darwin',env:{},once(){}},existsSync:()=>true,
    managed:async()=>({collector:{listen(){},close(){}},dashboard:{listen(){},close(){}}}),
    join:()=>'',homedir:()=>'',once:async()=>[0],spawn:(cmd,args,opt)=>{calls.push(opt);return {kill(){}}}};
  await runInNewContext(code+';start()',context);
  return calls;
}
test('login uses CLI mode for status, Serve status and Serve',async()=>{
  const calls=await launch((file,args,{env})=>{
    assert.equal(env.TAILSCALE_BE_CLI,'1');
    return args[0]==='serve'?'{}':JSON.stringify({Self:{DNSName:'mac.test.ts.net',UserID:1},User:{1:{LoginName:'test'}},BackendState:'Running'});
  });
  assert.equal(calls[1].env.TAILSCALE_BE_CLI,'1');
  assert.match(agent('/node','/start.mjs'),/TAILSCALE_BE_CLI<\/key><string>1/);
});
test('login distinguishes the two Tailscale checks without exposing private output',async()=>{
  await assert.rejects(launch(()=>''),/Tailscale status returned no output/);
  await assert.rejects(launch((_,args)=>args[0]==='serve'?'private data':'{}'),/^Error: Tailscale serve status returned invalid JSON\.$/);
});
