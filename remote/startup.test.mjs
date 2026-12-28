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
