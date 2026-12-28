"""Synthetic test with real server routes and generated userscript. No external traffic."""
from pathlib import Path
from playwright.sync_api import sync_playwright
from subprocess import Popen, PIPE
from http.client import HTTPConnection
from urllib.parse import urlsplit
from json import dumps
import os
os.chdir(Path(__file__).parent)
server = Popen(['node','--input-type=module','-e',"""
import {services} from './server.mjs';
const {collector,dashboard}=services({host:'mac.test.ts.net:8443',login:'local-test'});
for(const s of [collector,dashboard]){
  await new Promise(done=>s.listen(0,'127.0.0.1',done));
  console.log(s.address().port);
}
"""],stdout=PIPE,text=True)
try:
    local,web=[int(server.stdout.readline()) for i in range(2)]
    def request(port,path,method='GET',body=None):
        headers={'Host':'127.0.0.1:47321','X-Mega-Bridge':'1'} if port==local else {
            'Host':'mac.test.ts.net:8443','Origin':'https://mac.test.ts.net:8443','Tailscale-User-Login':'local-test'}
        conn=HTTPConnection('127.0.0.1',port,timeout=4)
        conn.request(method,path,body,{**headers,'Content-Type':'application/json'})
        resp=conn.getresponse()
        payload=dict(status=resp.status,headers=dict(resp.getheaders()),body=resp.read().decode())
        conn.close()
        return payload
    with sync_playwright() as pw:
        b=pw.chromium.launch(executable_path='/usr/bin/chromium')
        mac=b.new_page()
        mac.route('**/*',lambda r:r.fulfill(content_type='text/html',body="""<div id="app">
        <button id="cc-btn">Tools</button><div id="cc-panel" class="cc-open">
        <div class="cc-head"><button data-x>X</button></div><div class="cc-statebar" data-state="off"></div>
        <div class="cc-body"></div></div></div>"""))
        mac.goto('https://fixture.test/')
        mac.evaluate("""()=>localStorage.setItem('gachamon-save-v1',JSON.stringify({
          team:['test'],mons:[{uid:'test',id:483,shiny:true,rank:1,level:98}],
          items:{'rare-candy':5},under:{slots:[{mons:[{uid:'away',id:382,level:100,rank:5}]}]}
        }))""")
        mac.add_script_tag(path='../dock/sea-dock.user.js')
        mac.expose_function('localReport',lambda body:request(local,'/bridge','POST',body)['body'])
        mac.add_script_tag(content='const GM_xmlhttpRequest=r=>localReport(r.data).then(responseText=>r.onload({status:200,responseText}));'+request(local,'/mega-bridge.user.js')['body'])
        phone=b.new_page(viewport={'width':382,'height':580},is_mobile=True,has_touch=True)
        def respond(route):
            r=route.request
            assert urlsplit(r.url).netloc=='mac.test.ts.net:8443'
            route.fulfill(**request(web,urlsplit(r.url).path,r.method,r.post_data))
        phone.route('**/*',respond)
        phone.goto('https://mac.test.ts.net:8443/')
        phone.get_by_text('Dialga ✦').wait_for(timeout=10000)
        phone.locator('[data-tab=candy]').tap()
        phone.get_by_text('2 Rare').wait_for()
        phone.locator('[data-tab=away]').tap()
        phone.get_by_text('Kyogre').wait_for()
        phone.locator('summary').tap()
        phone.locator('[data-view=tiers]').tap()
        phone.get_by_text('Confirmed').wait_for(timeout=16000)
        assert mac.locator('#mega-planner [data-tab=tiers]').get_attribute('aria-pressed')=='true'
        for w in [320,382,430]:
            phone.set_viewport_size({'width':w,'height':580})
            assert phone.evaluate('document.documentElement.scrollWidth<=innerWidth')
        print('PASS: live synthetic bridge, dashboard, tab acknowledgement, 320/382/430px')
        b.close()
finally:
    server.terminate()
    server.wait()
