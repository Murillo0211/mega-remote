"""Synthetic test with real server routes and generated userscript. No external traffic.
Set MEGA_PHONE_WEBKIT=1 for a WebKit phone with the usual Chromium Mac fixture.
"""
from pathlib import Path
from base64 import b64decode
from playwright.sync_api import sync_playwright, expect
from subprocess import Popen, PIPE
from http.client import HTTPConnection
from urllib.parse import urlsplit
from json import dumps
import os, tempfile
scratch=tempfile.TemporaryDirectory()
os.chdir(Path(__file__).parent)
server = Popen(['node','--input-type=module','-e',"""
import {managed} from './managed.mjs';
import {pack} from './package.mjs';
import {createHash} from 'node:crypto';
globalThis.fetch=async()=>{throw Error('No Tailscale self connection in fixture')};
const pkg=pack(), version=pkg.version.split('.').map((v,i)=>i===2?+v+1:v).join('.');
for(const f of ['remote/server.mjs','remote/bridge.js'])pkg.files[f]=pkg.files[f].replaceAll(pkg.version,version);
pkg.version=version;
const data=Buffer.from(JSON.stringify(pkg));
const {collector,dashboard}=await managed({host:'mac.test.ts.net:8443',login:'local-test',dir:process.argv[1],auto:false,
  lookup:async()=>({version,digest:'sha256:'+createHash('sha256').update(data).digest('hex')}),fetchAsset:async()=>data});
for(const s of [collector,dashboard]){
  await new Promise(done=>s.listen(0,'127.0.0.1',done));
  console.log(s.address().port);
}
""",scratch.name],stdout=PIPE,text=True)
try:
    local,web=[int(server.stdout.readline()) for i in range(2)]
    def request(port,path,method='GET',body=None,extra=None):
        headers={'Host':'127.0.0.1:47321','X-Mega-Bridge':'1'} if port==local else {
            'Host':'mac.test.ts.net:8443','Origin':'https://mac.test.ts.net:8443','Tailscale-User-Login':'local-test'}
        conn=HTTPConnection('127.0.0.1',port,timeout=20)
        conn.request(method,path,body.encode('utf8') if body else None,{**headers,**(extra or {}),'Content-Type':'application/json'})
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
        mac.add_init_script('const realInterval=window.setInterval;window.setInterval=(fn,ms)=>realInterval(fn,ms===5000?300:ms)')
        mac.goto('https://fixture.test/')
        mac.evaluate("""()=>localStorage.setItem('gachamon-save-v1',JSON.stringify({
          team:['test'],mons:[{uid:'test',id:483,shiny:true,rank:1,level:98}],
          items:{'rare-candy':5},under:{slots:[{mons:[{uid:'away',id:382,level:100,rank:5}]}]}
        }))""")
        mac.evaluate("""()=>{
          const panel=document.querySelector('#cc-panel');
          panel.classList.remove('cc-open');
          document.querySelector('#cc-btn').onclick=()=>panel.classList.add('cc-open');
          panel.insertAdjacentHTML('beforeend','<nav class="cc-tabs"><button data-tab="mine">Mining</button><button data-tab="battle">Battles</button></nav>');
          const body=panel.querySelector('.cc-body');
          panel.querySelector('nav').onclick=e=>{
            panel.querySelectorAll('button').forEach(b=>b.classList.toggle('cc-sel',b===e.target));
            if(e.target.dataset.tab==='mine'){
              body.innerHTML='<div class="cc-ugbay"><div class="cc-ughd"><b>Bay 1 · Flooded</b><b class="cc-ugd">20 min</b></div><span class="cc-ugmem" title="Kyogre · Lv.100"></span><div class="cc-ugsub">private-future</div></div>';
            }else{
              body.innerHTML='<button data-bt-view="elite">Elite</button><button data-bt-reg="unova">Unova</button><div class="cc-bt"><div class="cc-bth"><span class="cc-btname"><b>Zekrom</b></span><button data-bt-calc="elite:644:1">Calc</button></div></div>';
              body.querySelector('button[data-bt-reg]').onclick=body.querySelector('button[data-bt-view]').onclick=e=>e.target.classList.add('cc-sel');
              body.querySelector('button[data-bt-calc]').onclick=()=>body.querySelector('.cc-bt').insertAdjacentHTML('beforeend','<div class="cc-btg"><span class="cc-btk"><span class="cc-btl">Now</span><b class="cc-btpct">11%</b></span><span class="cc-ugsp"><span class="cc-pic" title="Reshiram Lv.100 · Rank V"></span></span><span class="cc-bte"></span><span class="cc-btk"><span class="cc-btl">Best</span><small class="cc-btof">405/500</small><span class="cc-btt">72 s</span><b class="cc-btpct">81%</b></span><span class="cc-ugsp"><span class="cc-pic" title="Dialga Lv.98 · Shiny · Rank I · private-trainer"><i class="cc-lentb"></i></span></span><span class="cc-bte"><button data-bt-apply="elite:644:1">Apply</button></span></div><div class="cc-try"><button data-try-open="elite:644:1">Custom simulation</button></div>');
              body.onclick=e=>{
                const t=e.target;
                if(t.hasAttribute('data-try-open')){
                  t.setAttribute('aria-expanded','true');
                  t.insertAdjacentHTML('afterend','<div class="cc-tryfigs"><div><small>Win</small><b>81%</b></div></div><button data-try="slot" data-tv="0" title="Dialga"></button><div class="cc-trydoes"><div><b>Dmg 42%</b><small>Hits 85%</small></div></div><button data-try="have">Stock only</button><button data-try="clear">Clear</button><button data-try="find">Find what to train</button><button data-try="rank" data-tv="5">V</button><button data-try="take" data-tv="secret-copy" title="Kyogre Lv.100"></button>');
                }
                if(t.dataset.try==='find')t.insertAdjacentHTML('afterend','<ol class="cc-tryfinds"><li><span class="cc-btname"><b>Dialga</b></span><span class="cc-btk"><b>+11%</b></span><button data-try="use" data-tv="0">Use</button></li></ol>')
                if(t.dataset.try==='use')t.setAttribute('aria-pressed','true');
                if(t.dataset.try==='rank')body.querySelector('.cc-tryfigs b').textContent='92%';
                if(t.hasAttribute('data-bt-apply')){
                  const save=JSON.parse(localStorage.getItem('gachamon-save-v1'));
                  save.eventTeams={'zone:644':['test','private-b','private-c','private-d','private-e','private-f']};
                  localStorage.setItem('gachamon-save-v1',JSON.stringify(save));
                  t.outerHTML='<span class="cc-done">Applied</span>';
                }
              };
            }
          };
        }""")
        mac.evaluate("""()=>{
          const canvas=document.createElement('canvas');canvas.width=canvas.height=24;
          const ctx=canvas.getContext('2d');ctx.fillStyle='#87caf4';ctx.fillRect(4,4,16,16);
          const image=new Image();image.src=canvas.toDataURL();image.dataset.spr='assets/pokemon/shiny/483.png';
          document.querySelector('#cc-panel').addEventListener('click',e=>{
            if(!e.target.matches('[data-bt-calc]'))return;
            for(const team of document.querySelectorAll('.cc-ugsp')){
              const p=team.querySelector('.cc-pic');
              if(p.title.includes('Dialga'))p.append(image);
              for(const n of ['Volcarona','Darmanitan (Zen Mode)','Mega Venusaur','Bronzong','Magcargo']){
                const x=document.createElement('span');x.className='cc-pic';x.title=n+' Lv.100 · Shiny · Rank V';team.append(x);
              }
            }
          });
        }""")
        mac.expose_function('localReport',lambda body:request(local,'/bridge','POST',body)['body'])
        mac.add_script_tag(content='const GM_xmlhttpRequest=r=>localReport(r.data).then(responseText=>r.onload({status:200,responseText}));'+request(local,'/mega-bridge.user.js')['body'])
        phone_browser=b
        phone_options={}
        if os.getenv('MEGA_PHONE_WEBKIT')=='1':
            phone_browser=pw.webkit.launch()
            phone_options['user_agent']=pw.devices['iPhone 13']['user_agent']
        phone=phone_browser.new_page(viewport={'width':382,'height':580},is_mobile=True,has_touch=True,**phone_options)
        # Use a tiny synthetic PNG so the test never requests art outside the fixture.
        sprite=b64decode("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=")
        def respond(route):
            r=route.request
            assert urlsplit(r.url).netloc=='mac.test.ts.net:8443'
            parts=urlsplit(r.url)
            if parts.path.startswith('/sprite/'):
                assert parts.path[8:-4].isdigit() and parts.path.endswith('.png') and parts.query in ('','shiny=1')
                if parts.path=='/sprite/1.png':route.fulfill(status=404,body='')
                else:route.fulfill(content_type='image/png',body=sprite)
                return
            route.fulfill(**request(web,urlsplit(r.url).path,r.method,r.post_data,{'X-Mega-Update':r.headers.get('x-mega-update',''),'X-Mega-Sim':r.headers.get('x-mega-sim',''),'X-Mega-Care':r.headers.get('x-mega-care',''),'X-Mega-Training':r.headers.get('x-mega-training','')}))
        phone.route('**/*',respond)
        phone.on('pageerror',lambda e:print(e))
        mac.on('pageerror',lambda e:print(e))
        phone.set_default_timeout(7000)
        phone.add_init_script('const realInterval=window.setInterval;window.setInterval=(fn,ms)=>realInterval(fn,ms===5000?300:ms)')
        phone.goto('https://mac.test.ts.net:8443/')
        phone.locator('main').get_by_text('Dialga ✦',exact=True).wait_for(timeout=10000)
        portrait=phone.locator('.teamSlot img.sprite').first
        expect(portrait).to_have_attribute('src','/sprite/483.png?shiny=1')
        expect(portrait).to_have_js_property('naturalWidth',1)
        phone.evaluate("""()=>{
          const label=node('div','Bulbasaur');label.id='missingImage';
          document.body.prepend(attachSprite(label,{n:'Bulbasaur'}));
        }""")
        expect(phone.locator('#missingImage img')).to_have_count(0)
        expect(phone.locator('#missingImage')).to_have_text('Bulbasaur')
        phone.locator('#missingImage').evaluate('e=>e.remove()')
        # The main destinations stay reachable, even with a short landscape viewport.
        for w,h in [(320,568),(382,580),(430,830),(844,390)]:
            phone.set_viewport_size({'width':w,'height':h})
            buttons=phone.locator('#controls button')
            expect(buttons).to_have_count(6)
            assert buttons.evaluate_all("""items=>items.every(item=>{
                const {x,y,width,height}=item.getBoundingClientRect();
                return x>=0 && x+width<=innerWidth && y>=0 && y+height<=innerHeight &&
                    width>=44 && height>=44 && item.contains(document.elementFromPoint(x+width/2,y+height/2));
            })""")
            phone.locator('#moreTools').tap()
            sheet=phone.locator('#toolSheet')
            expect(sheet).to_be_visible()
            expect(sheet.locator('[data-view=dex]')).to_be_visible()
            assert sheet.evaluate('s=>s.scrollWidth<=s.clientWidth')
            phone.locator('#closeSheet').tap()
            expect(sheet).to_be_hidden()
        phone.set_viewport_size({'width':382,'height':580})
        # Training and Bag fixture. Data and native controls below are synthetic.
        mac.evaluate("""()=>{
          window.beforeTraining=localStorage.getItem('gachamon-save-v1');
          const root=document.createElement('div');root.id='trainFixture';document.body.prepend(root);
          root.innerHTML='<div id="screen-team" class="active"><div id="team-slots" style="display:flex;height:52px"></div><input id="pc-search"><div id="pc-grid"></div></div><div id="modal-root"></div>';
          const team=root.querySelector('#team-slots'),pc=root.querySelector('#pc-grid'),modal=root.querySelector('#modal-root');
          const query=root.querySelector('#pc-search');
          const names={'73831':'Primal Groudon','483':'Dialga','133':'Eevee','250':'Ho-Oh','55501':'Darmanitan (Zen Mode)','143':'Snorlax','445':'Garchomp','289':'Slaking','130':'Gyarados','382':'Kyogre','643':'Reshiram','306':'Aggron'};
          const mons=[[483,100,5],[445,96,0,true],[143,89,1],[133,64,3],[289,97,4],[130,92,2],[250,80,1],[250,60,0,true],[382,89,4,true],[306,69,2],[643,50,3]].map(([id,level,rank,shiny=false],i)=>({id,uid:'trainer-'+i,level,rank,shiny,xp:0}));
          const s={team:mons.slice(0,6).map(x=>x.uid),mons,items:{'rare-candy':5,'exp-candy-big':8,'exp-candy-xl':1,'exp-candy-m':1,'exp-candy-s':1,'poke-ball':49,'coin':3500,'event-shard':182,'berry-oran':16,'taste-spicy':3,'fire-stone':9},
            link:{stash:{items:{'berry-oran':17}}},tower:{bp:405},money:76587,adv:{unlocked:80},under:{plates:{fairy:1},gems:{'dragon:2':3,'ground:2':5},geodes:[1,2,3,4,5],slots:[]}};
          const put=()=>localStorage.setItem('gachamon-save-v1',JSON.stringify(s));
          window.trainLog=[];window.trainFixtureSave=s;window.putTrain=put;
          let drag;
          const close=()=>{modal.className='';modal.replaceChildren()};
          function card(m){
            modal.className='open';
            modal.innerHTML='<div class="modal mon-modal"><div class="mon-card"><div class="dc-head"><h2>'+(m.id===73831?(window.cardTitle||'Groudon'):names[m.id])+(m.shiny?'<i class="shiny-mk"></i>':'')+'</h2><button class="dc-x">Close</button></div><b class="lvl">Lv. '+m.level+'</b><div class="dc-candies"></div><button class="rk-btn">Rank Up</button></div></div>';
            modal.querySelector('.dc-x').onclick=close;
            const kinds=['exp-candy-s','exp-candy-m','exp-candy-xl','exp-candy-big','rare-candy'];
            kinds.forEach((key,i)=>{
              const b=document.createElement('button');b.className='dc-candy';b.innerHTML='<img src="/assets/items/'+key+'.png">'+key;
              b.onclick=()=>{
                if(!s.items[key])return;
                trainLog.push(key);s.items[key]--;
                if(i===4)m.level++;else{
                  m.xp+=[810,12150,202500,810000][i];
                  const threshold=m.id===73831?Math.floor(Math.floor(.8*m.level**2.4+10)*40**((m.level-10)/104)*3*1.35*1.5**m.rank):3916189;
                  if(m.xp>=threshold){m.level++;m.xp-=threshold}
                }
                put();
              };modal.querySelector('.dc-candies').append(b);
            });
            modal.querySelector('.rk-btn').onclick=()=>{
              const keys=Object.keys(s.under.gems);
              modal.innerHTML='<div class="modal rk-modal"><p class="rk-q"><b>'+names[m.id]+'</b><b class="rk-say">rank I</b></p><div class="rk-gems">'+
                keys.map(k=>'<div data-k="'+k+'" class="rk-g"><span class="rk-gn"><b>Rare '+(k==='ground:2'?'Ground':'Dragon')+' Gem</b></span><b class="rk-cnt">0</b><button data-d="1">+</button></div>').join('')+
                '</div><div class="modal-actions"><button class="btn ghost">Cancel</button><button class="btn gold">Rank I</button></div></div>';
              const gems=[...modal.querySelectorAll('.rk-g')];
              gems.forEach(el=>el.querySelector('button').onclick=()=>el.querySelector('.rk-cnt').textContent='1');
              modal.querySelector('.ghost').onclick=()=>card(m);
              modal.querySelector('.gold').onclick=()=>{
                gems.forEach(el=>s.under.gems[el.dataset.k]-=Number(el.querySelector('.rk-cnt').textContent));
                m.rank=1;m.level=5;m.xp=0;trainLog.push('rank');put();card(m);
              };
            };
          }
          function paint(){
            team.replaceChildren();pc.replaceChildren();
            for(const id of Array.from({length:6},(_,i)=>s.team[i])){
              const b=document.createElement('button');
              if(!id){b.className='slot';b.style.width='15%';team.append(b);continue}
              b.onpointerdown=()=>drag=mons.find(m=>m.uid===id);b.className='slot filled';b.dataset.uid=id;b.style.width='15%';b.innerText=id;
              b.onclick=()=>card(mons.find(m=>m.uid===id));team.append(b);
            }
            for(const m of mons.filter(x=>!s.team.includes(x.uid)&&(!query.value||String(x.id)===query.value||names[x.id]===query.value))){
              const b=document.createElement('button');b.className='pc-cell';b.dataset.uid=m.uid;b.innerText=names[m.id];
              b.onpointerdown=()=>drag=m;b.onclick=()=>card(m);pc.append(b);
            }
          }
          window.paintTrain=paint;query.oninput=()=>setTimeout(paint,150);
          const strip=()=>document.querySelector('#team-mini.show')||team;
          const move=e=>{if(!drag)return;for(const el of strip().children){
            const box=el.getBoundingClientRect();el.classList.toggle('drop-over',e.clientX>=box.left&&e.clientX<=box.right&&e.clientY>=box.top&&e.clientY<=box.bottom)
          }};
          const up=e=>{if(!drag)return;const i=[...strip().children].findIndex(el=>el.classList.contains('drop-over'));
            if(i!==-1){
              const from=s.team.indexOf(drag.uid);
              if(from>=0)s.team[from]=s.team[i];
              s.team[i]=drag.uid;
              if(s.teamSets?.on===0)s.teamSets.list[0]=s.team.slice();
              put();paint();
            }
            drag=null};
          document.addEventListener('pointermove',move);document.addEventListener('pointerup',up);
          window.endTrain=()=>{document.removeEventListener('pointermove',move);document.removeEventListener('pointerup',up);root.remove();
            localStorage.removeItem('mega-remote-training-v1');localStorage.setItem('gachamon-save-v1',beforeTraining)};
          put();paint();
        }""")
        expect(phone.locator('main')).to_contain_text('11 Pokémon')
        phone.locator('[data-tab=bag]').tap()
        for width in [306,320,382,430,844,382]:
            phone.set_viewport_size({'width':width,'height':580})
            assert phone.evaluate('document.documentElement.scrollWidth<=innerWidth')
        expect(phone.locator('.bagList')).to_contain_text('Pokédollars')
        expect(phone.locator('.bagList')).to_contain_text('Battle Points')
        phone.evaluate("""()=>{
          const save=current;
          current={...save,age:15001};display();
          if(el('.bagList')||!el('main').textContent.includes('fresh Bag'))throw Error('Stale Bag');
          current={...save,last:{...save.last,bag:null,level:10}};display();
          if(el('.bagList')||!el('main').textContent.includes('0.8.0'))throw Error('Old bridge');
          current=save;display();
        }""")
        phone.locator('.bagFilters select').select_option('Plates')
        expect(phone.locator('.bagList dt')).to_have_text('Pixie Plate')
        phone.locator('.bagFilters select').select_option('Berries')
        expect(phone.locator('.bagList')).to_contain_text('16 Here · 17 Linked')
        expect(phone.locator('.bagList dd')).to_have_text('33')
        phone.locator('.bagFilters select').select_option('')
        phone.locator('.bagFilters input').fill('rare candy')
        expect(phone.locator('.bagList dd')).to_have_text('5')
        mac.evaluate("()=>{trainFixtureSave.items['rare-candy']=6;putTrain()}")
        expect(phone.locator('.bagList dd')).to_have_text('6')
        expect(phone.locator('.bagFilters input')).to_be_focused()
        mac.evaluate("()=>{trainFixtureSave.items['rare-candy']=5;putTrain()}")
        expect(phone.locator('.bagList dd')).to_have_text('5')
        phone.get_by_text('Clear',exact=True).tap()
        phone.locator('#moreTools').tap()
        phone.locator('[data-tab=level]').tap()
        level=phone.locator('main[data-page=level]')
        expect(level).not_to_contain_text('Prep')
        expect(level.locator('select option')).to_have_text(['All Pokémon','Team Only','Rare Candy','Exp. Candy Big'])
        expect(level.locator('.row')).to_have_count(10)
        expect(level.locator('.row button')).to_have_count(0)
        expect(level.locator('.row').first).to_contain_text('Slaking')
        expect(level.locator('.row').first).to_contain_text('Ready')
        shortcut=level.get_by_role('button',name='Trainee Slots 2–6')
        for w,h in [(320,568),(382,580),(430,820),(844,390),(382,580)]:
            phone.set_viewport_size({'width':w,'height':h})
            assert phone.evaluate('document.documentElement.scrollWidth<=innerWidth')
            assert shortcut.evaluate('''b=>{const r=b.getBoundingClientRect();
                return r.height>=44 && b.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))}''')
        level.locator('select').select_option(label='Team Only')
        expect(level.locator('.row')).to_have_count(5)
        expect(level).not_to_contain_text('Ho-Oh')
        level.locator('select').select_option(label='Rare Candy')
        expect(level.locator('.row').first).to_contain_text('Slaking')
        expect(level.locator('.row').first).to_contain_text('Ready')
        expect(level.locator('.row').nth(1)).to_contain_text('Short')
        level.locator('select').select_option(label='Exp. Candy Big')
        expect(level.locator('.row').first).to_contain_text('Garchomp ✦')
        level.locator('select').select_option(label='All Pokémon')
        shortcut.tap()
        slots=phone.locator('.trainSlot')
        expect(slots).to_have_count(5)
        slots.last.get_by_text('Change',exact=True).tap()
        phone.get_by_placeholder('Search PC').fill('ho-oh')
        expect(phone.locator('main')).to_contain_text('Ho-Oh ✦')
        phone.locator('main').get_by_text('Cancel',exact=True).tap()
        assert mac.evaluate('trainFixtureSave.team')==['trainer-'+str(i) for i in range(6)]
        assert mac.evaluate('trainLog')==[]
        phone.locator('[data-tab=team]').tap()
        phone.locator('#trainLink').tap()
        first=slots.first
        expect(slots).to_have_count(5)
        expect(first).to_contain_text('1 S · 1 M · 1 XL · 5 Big · 3 Rare')
        expect(phone.locator('main')).to_contain_text('Slot 1 · Carrier · Lv 100')
        for w,h in [(320,568),(430,820),(844,390),(382,580)]:
            phone.set_viewport_size({'width':w,'height':h})
            assert phone.evaluate('document.documentElement.scrollWidth<=innerWidth')
        first.get_by_text('Lock',exact=True).tap()
        expect(first).to_contain_text('Unlock')
        phone.once('dialog',lambda d:d.dismiss())
        first.get_by_text('Level Up',exact=True).tap()
        assert mac.evaluate('trainLog')==[]
        phone.once('dialog',lambda d:d.accept())
        first.get_by_text('Level Up',exact=True).tap()
        expect(first).to_contain_text('Rank Up')
        assert mac.evaluate('trainLog')==['exp-candy-s','exp-candy-m','exp-candy-xl']+['exp-candy-big']*5+['rare-candy']*3
        phone.once('dialog',lambda d:d.accept())
        phone.get_by_text('Auto Rotate',exact=True).tap()
        expect(first).to_contain_text('Cover',timeout=8000)
        expect(first).to_contain_text('Ho-Oh ✦')
        expect(first).to_contain_text('Garchomp ✦')
        assert mac.evaluate('trainFixtureSave.team.slice(0,2)')==['trainer-0','trainer-7']
        first.get_by_text('Rank Up',exact=True).tap()
        expect(phone.locator('.trainGems')).to_contain_text('Rare Ground Gem')
        phone.locator('.trainGems button[aria-label="Add Rare Ground Gem"]').tap()
        phone.once('dialog',lambda d:d.accept())
        phone.locator('.trainTop').get_by_text('Rank Up',exact=True).tap()
        expect(first).to_contain_text('Lv 5 · Rank I',timeout=8000)
        expect(first).not_to_contain_text('Cover')
        assert mac.evaluate('trainFixtureSave.under.gems')=={'dragon:2':3,'ground:2':4}
        assert mac.evaluate('trainFixtureSave.team.slice(0,2)')==['trainer-0','trainer-1']
        phone.get_by_text('Pause Rotation',exact=True).tap()
        expect(phone.locator('main')).to_contain_text('Auto Rotate')
        # Set must survive a blocked move with the same search, then use the
        # scrolled team's separate drop bar and restore the prior Mac PC search.
        mac.evaluate("""()=>{
          const mini=document.querySelector('#team-slots').cloneNode(true);
          mini.id='team-mini';mini.className='show';mini.style.position='fixed';mini.style.bottom='0';
          document.body.append(mini);
          document.querySelector('.cc-statebar').dataset.state='good';
        }""")
        mac.locator('#pc-search').fill('Ho-Oh')
        expect(mac.locator('#pc-grid .pc-cell')).to_have_count(2)
        slots.nth(1).get_by_text('Change',exact=True).tap()
        phone.get_by_placeholder('Search PC').fill('Aggron')
        phone.once('dialog',lambda d:d.accept())
        phone.locator('main').get_by_text('Set',exact=True).tap()
        expect(phone.locator('main [role=status]')).to_contain_text('Pause SeaL')
        expect(phone.get_by_placeholder('Search PC')).to_have_value('Aggron')
        assert mac.evaluate('trainFixtureSave.team[2]')=='trainer-2'
        mac.locator('.cc-statebar').evaluate("b=>b.dataset.state='paused'")
        phone.once('dialog',lambda d:d.accept())
        phone.locator('main').get_by_text('Set',exact=True).tap()
        expect(phone.locator('main [role=status]')).to_contain_text('Setting Aggron in Slot 3')
        expect(slots.nth(1)).to_contain_text('Aggron')
        expect(slots.nth(1)).to_contain_text('Locked')
        assert mac.evaluate('trainFixtureSave.team')==['trainer-'+str(i) for i in [0,1,9,3,4,5]]
        expect(mac.locator('#pc-search')).to_have_value('Ho-Oh')
        expect(mac.locator('#pc-grid .pc-cell')).to_have_count(2)
        mac.locator('#team-mini').evaluate('b=>b.remove()')
        mac.locator('.cc-statebar').evaluate("b=>b.dataset.state='off'")
        # Two copies. Select the shiny in the last slot and verify the exact ID.
        slots.last.get_by_text('Change',exact=True).tap()
        phone.get_by_placeholder('Search PC').fill('Ho-Oh')
        phone.once('dialog',lambda d:d.accept())
        phone.locator('main .row').filter(has_text='Ho-Oh ✦').get_by_text('Set',exact=True).tap()
        expect(slots.last).to_contain_text('Ho-Oh ✦')
        expect(phone.locator('main [role=status]')).to_have_text('Slot 6 · Ho-Oh ✦ Ready')
        assert mac.evaluate('trainFixtureSave.team')==['trainer-'+str(i) for i in [0,1,9,3,4,7]]
        print('PASS: blocked Set, retry, separate compact bar, restored PC search and shiny in Slot 6')
        # SeaL's power button must never be pressed. Chapter replay and a
        # completed Hunt Queue have different indicators in its status bar.
        mac.evaluate("""()=>{
          const root=document.querySelector('#trainFixture'),team=root.querySelector('#screen-team');
          const bar=document.querySelector('.cc-statebar'),s=trainFixtureSave;
          root.insertAdjacentHTML('afterbegin','<nav id="tabs"><button data-screen="team">Team</button><button data-screen="adventure">Adventure</button></nav>'+
            '<div id="screen-adventure"><div id="chapter-btn"><div class="ac-nm"><b>Giant Chasm</b></div></div></div>');
          team.insertAdjacentHTML('beforeend','<div id="team-sets"><button data-set="0" class="on">1</button></div>');
          const adv=root.querySelector('#screen-adventure');
          root.insertAdjacentHTML('beforeend','<div id="screen-underground"><div id="ug-root"><div class="ug" data-tab="exp"></div></div></div>');
          const underground=root.querySelector('#screen-underground');
          window.trips=[];window.sealClicks=0;
          const show=window.showTrain=screen=>{
            for(const el of [team,adv,underground]){
              el.hidden=el.id!=='screen-'+screen;
              el.classList.toggle('active',!el.hidden);
            }
          };
          root.querySelector('#tabs').onclick=e=>{trips.push(e.target.dataset.screen);show(e.target.dataset.screen)};
          show('adventure');
          s.teamSets={on:0,list:[[...s.team],[...s.team]]};
          s.adv={unlocked:90,chapter:83,loops:[83],battle:{kind:'wild',allies:[s.team[0]]}};
          bar.innerHTML='<button data-run data-owner="chapter"><b data-state-title>Replay chapter</b><small class="cc-stat"></small></button>'+
            '<button data-power data-label="true:Pause">Pause</button>';
          bar.onclick=()=>sealClicks++;
          bar.dataset.state='good';
          window.queueStatus=detail=>{
            bar.dataset.state='warn';
            bar.querySelector('[data-run]').dataset.owner='queue';
            bar.querySelector('[data-state-title]').textContent='Hunt queue';
            bar.querySelector('.cc-stat').textContent=detail;
          };
          putTrain();
        }""")
        main=phone.locator('main')
        expect(main).to_contain_text('Team 1 · Giant Chasm · Ready')
        phone.once('dialog',lambda d:d.accept())
        phone.get_by_text('Auto Rotate',exact=True).tap()
        expect(main).to_contain_text('Team 1 · Giant Chasm · Running')
        expect(first.get_by_text('Level Up',exact=True)).to_be_enabled()
        for width in [320,430,382]:
            phone.set_viewport_size({'width':width,'height':580})
            assert phone.evaluate('document.documentElement.scrollWidth<=innerWidth')
        before=mac.evaluate('trainFixtureSave.team')
        stock=mac.evaluate('trainFixtureSave.items')
        # Neither a different saved team (even with the same carrier and
        # members) nor a special battle grants permission to change slots.
        for change,reason in [
            ('s.mons[1].level=100;s.teamSets.on=1','Team 1'),
            ('s.teamSets.on=0;s.adv.chapter=82','Giant Chasm'),
            ('s.adv.chapter=83;s.adv.event={raid:true}','Chapter Battle'),
            ('delete s.adv.event;s.adv.battle.allies.push(s.team[1])','Trainee in Battle')]:
            mac.evaluate('()=>{const s=trainFixtureSave;'+change+';putTrain()}')
            phone.wait_for_function('reason=>current.last.training.farm===reason',arg=reason)
            expect(main).to_contain_text('Rotation Waiting' if reason in ['Team 1','Giant Chasm'] else 'Waiting · '+reason)
            assert mac.evaluate('trainFixtureSave.team')==before
        assert mac.evaluate('trips')==[]
        # While the PC is being filtered, SeaL leaves the replay. The
        # current transfer must stop without touching the game or SeaL.
        mac.evaluate("""()=>{
          document.querySelector('#pc-search').addEventListener('input',()=>queueStatus('Hunting Zekrom'),{once:true});
          trainFixtureSave.adv.battle.allies.pop();putTrain();
        }""")
        phone.wait_for_function("()=>current.last.training.farm==='SeaL'")
        expect(main).to_contain_text('Rotation Waiting')
        assert mac.evaluate('trainFixtureSave.team')==before
        mac.evaluate("""()=>{
          document.querySelector('[data-screen=adventure]').click();trips.length=0;
          const side=document.createElement('button');
          side.id='side-chapter';side.innerText='Giant Chasm';
          const advTab=document.querySelector('[data-screen=adventure]');advTab.hidden=true;
          side.onclick=()=>advTab.click();
          document.querySelector('#trainFixture').prepend(side);
          const bar=document.querySelector('.cc-statebar');
          bar.dataset.state='good';bar.querySelector('[data-run]').dataset.owner='chapter';
          bar.querySelector('[data-state-title]').textContent='Replay chapter';
          bar.querySelector('.cc-stat').textContent='';
        }""")
        expect(first).to_contain_text('Cover',timeout=8000)
        assert mac.evaluate('trips')==['team','adventure']
        after=mac.evaluate('trainFixtureSave.team')
        assert after[1]!=before[1] and after[:1]+after[2:]==before[:1]+before[2:]
        assert mac.evaluate('sealClicks')==0
        # An already ranked-up locked copy gets its original spot back.
        mac.evaluate("""()=>{
          queueStatus('Queue done, looping this chapter');
          trainFixtureSave.mons[1].level=5;trainFixtureSave.mons[1].rank=2;
          putTrain();
        }""")
        expect(first).not_to_contain_text('Cover',timeout=8000)
        expect(first).to_contain_text('Lv 5 · Rank II')
        assert mac.evaluate('trainFixtureSave.team')==before
        assert mac.evaluate('trips')==['team','adventure']*2
        assert mac.evaluate('trainFixtureSave.items')==stock
        assert mac.evaluate('sealClicks')==0
        # Only a loop on the current chapter qualifies. A stale status label
        # must not permit a transfer when the game loop was turned off.
        mac.evaluate("()=>{trainFixtureSave.adv.loops=[];putTrain()}")
        phone.wait_for_function("()=>current.last.training.farm==='SeaL'")
        expect(main).to_contain_text('Rotation Waiting')
        mac.evaluate("()=>{trainFixtureSave.adv.loops=[83];putTrain()}")
        expect(main).to_contain_text('Team 1 · Giant Chasm · Running')
        # A chosen Rank V backup is exact, even if another eligible Pokémon
        # is available. A raid with an unchanged party leaves Slot 1 alone.
        mac.evaluate("""()=>{
          const s=trainFixtureSave;
          Object.assign(s.mons[8],{rank:5,level:100});
          Object.assign(s.mons[10],{rank:5,level:100,shiny:true});
          s.adv.event={raid:true};paintTrain();putTrain();
        }""")
        backup=phone.get_by_label('Backup Carrier',exact=True)
        expect(backup.locator('option')).to_have_count(4)
        expect(backup).to_have_value('wait')
        backup.select_option(label='Kyogre ✦ · Lv 100 · V')
        expect(main).to_contain_text('Next · Kyogre ✦ · Lv 100')
        assert mac.evaluate('trainFixtureSave.team')==before
        pins=mac.evaluate("JSON.parse(localStorage.getItem('mega-remote-training-v1')).pins")
        mac.evaluate("""()=>{
          const s=trainFixtureSave;
          delete s.adv.event;s.team.shift();showTrain("underground");
          s.under.slots=[{mons:[s.mons[0]]},{mons:[s.mons[8]]}];
          paintTrain();putTrain();
        }""")
        expect(main).to_contain_text('Waiting · Underground')
        expect(main).to_contain_text('Trainees Waiting')
        expect(main.get_by_text('Change',exact=True)).to_have_count(0)
        assert mac.evaluate('trainFixtureSave.team')==before[1:]
        for width in [320,430,382]:
            phone.set_viewport_size({'width':width,'height':580})
            assert phone.evaluate('document.documentElement.scrollWidth<=innerWidth')
        mac.evaluate("()=>{trainFixtureSave.under.slots.pop();paintTrain();putTrain()}")
        expect(main).to_contain_text('In Slot 1',timeout=8000)
        expect(first).to_contain_text('Locked')
        assert mac.evaluate('trainFixtureSave.team')==['trainer-8']+before[1:]
        assert mac.evaluate("JSON.parse(localStorage.getItem('mega-remote-training-v1')).pins")==pins
        # Returning original stays free. Explicit Any Eligible permits the other carrier.
        mac.evaluate("()=>{trainFixtureSave.under.slots=[];putTrain()}")
        backup.select_option('any')
        expect(main).to_contain_text('Next · Reshiram ✦ · Lv 100')
        assert mac.evaluate('trainFixtureSave.team')==['trainer-8']+before[1:]
        mac.evaluate("""()=>{
          const s=trainFixtureSave;s.team.shift();s.under.slots=[{mons:[s.mons[8]]}];
          paintTrain();putTrain();
        }""")
        expect(main).to_contain_text('Slot 1 · Reshiram ✦ Ready',timeout=8000)
        assert mac.evaluate('trainFixtureSave.team')==['trainer-10']+before[1:]
        assert mac.evaluate('trainFixtureSave.items')==stock
        assert mac.evaluate('sealClicks')==0
        # An actual departure for a raid waits until the battle ends. Once the
        # event closes, the original lead is still off limits even in the PC.
        mac.evaluate("""()=>{
          const s=trainFixtureSave;s.under.slots=[];
          s.adv.event={raid:true};s.eventTeams={'raid:unova':[s.team.shift()]};
          paintTrain();putTrain();
        }""")
        expect(main).to_contain_text('Waiting · Chapter Battle')
        expect(main).to_contain_text('Trainees Waiting')
        assert mac.evaluate('trainFixtureSave.team')==before[1:]
        mac.evaluate("()=>{delete trainFixtureSave.adv.event;putTrain()}")
        expect(main).to_contain_text('Slot 1 · Kyogre ✦ Ready',timeout=8000)
        assert mac.evaluate('trainFixtureSave.team')==['trainer-8']+before[1:]
        assert mac.evaluate("JSON.parse(localStorage.getItem('mega-remote-training-v1')).pins")==pins
        print('PASS: selected backup, busy copy, raid, five trainees, locks, Any Eligible and no recall')
        phone.get_by_text('Pause Rotation',exact=True).tap()
        expect(main).to_contain_text('Auto Rotate')
        # Confirmed spending on Team 2 in another Chapter, under an active Hunt Queue.
        mac.evaluate("""()=>{
          const s=trainFixtureSave;
          s.teamSets.on=1;s.adv.chapter=11;s.adv.loops=[];
          document.querySelector('#team-sets button').dataset.set='1';
          queueStatus('Hunting Zekrom');
          s.adv.battle.allies=[s.team[1]];
          Object.assign(s.mons[1],{rank:0,level:97,xp:0});
          s.items['rare-candy']=3;putTrain();
        }""")
        level=first.get_by_text('Level Up',exact=True)
        expect(first).to_contain_text('Waiting · In Battle')
        expect(level).to_be_disabled()
        mac.evaluate("()=>{const s=trainFixtureSave;s.adv.battle.allies=[s.team[0]];putTrain()}")
        expect(level).to_be_enabled()
        expect(main).to_contain_text('Chapter Farming · Training Ready')
        phone.once('dialog',lambda d:d.accept())
        level.tap()
        rank=first.get_by_text('Rank Up',exact=True)
        expect(rank).to_be_enabled()
        assert mac.evaluate('trainLog.slice(-3)')==['rare-candy']*3
        assert mac.evaluate('trainFixtureSave.items["rare-candy"]')==0
        picker=phone.locator('.trainGems')
        finish=phone.locator('.trainTop').get_by_text('Rank Up',exact=True)
        rank.tap()
        expect(picker).to_be_visible()
        picker.locator('[aria-label="Add Rare Ground Gem"]').tap()
        expect(finish).to_be_enabled()
        mac.evaluate("()=>{trainFixtureSave.adv.event={raid:true};putTrain()}")
        expect(main).to_contain_text('Battle or Gems Changed')
        expect(finish).to_be_disabled()
        phone.locator('.trainTop').get_by_text('Cancel',exact=True).tap()
        expect(picker).not_to_be_visible()
        assert mac.evaluate('trainFixtureSave.under.gems["ground:2"]')==4
        mac.evaluate("""()=>{
          const s=trainFixtureSave;delete s.adv.event;showTrain('adventure');
          const bar=document.querySelector('.cc-statebar');
          bar.dataset.state='good';bar.querySelector('[data-run]').dataset.owner='chapter';putTrain();
        }""")
        expect(rank).to_be_enabled()
        rank.tap()
        picker.locator('[aria-label="Add Rare Ground Gem"]').tap()
        phone.once('dialog',lambda d:d.accept())
        finish.tap()
        expect(first).to_contain_text('Lv 5 · Rank I')
        assert mac.evaluate('trainFixtureSave.under.gems["ground:2"]')==3
        assert mac.evaluate('sealClicks')==0
        assert mac.evaluate("!!document.querySelector('#screen-adventure.active')")
        # A change after one confirmed press must stop the remaining batch.
        mac.evaluate('''()=>{
          const s=trainFixtureSave;
          s.mons[1].level=97;s.items['rare-candy']=3;putTrain();
          const root=document.querySelector('#modal-root');
          root.addEventListener('click',function interrupt(e){
            if(!e.target.matches('.dc-candy'))return;
            root.removeEventListener('click',interrupt);
            s.adv.chapter++;putTrain();
          });
        }''')
        expect(first).to_contain_text('3 Rare')
        phone.once('dialog',lambda d:d.accept())
        level.tap()
        expect(main).to_contain_text('Stopped · 1 of 3 Candies Used')
        assert mac.evaluate('trainFixtureSave.items["rare-candy"]')==2
        assert mac.evaluate('trainFixtureSave.mons[1].level')==98
        assert mac.evaluate('sealClicks')==0
        mac.evaluate("""()=>{
          const s=trainFixtureSave;
          Object.assign(s.mons[1],{id:73831,level:68,rank:1,shiny:true,xp:0});
          s.items['exp-candy-s']=3;
          queueStatus('Hunting');
          const bar=document.querySelector('.cc-statebar');
          bar.dataset.state='good';bar.querySelector('[data-run]').dataset.owner='shiny';
          s.adv.zone={id:1};putTrain();
        }""")
        expect(first).to_contain_text('Primal Groudon')
        expect(main).to_contain_text('Training Waiting · Zone Battle')
        expect(level).to_be_disabled()
        mac.evaluate("()=>{delete trainFixtureSave.adv.zone;showTrain('adventure');putTrain()}")
        expect(level).to_be_enabled()
        expect(main).to_contain_text('Chapter Farming · Training Ready')
        mac.evaluate("window.cardTitle='Kyogre'")
        phone.once('dialog',lambda d:d.accept())
        level.tap()
        expect(main).to_contain_text('Card name or level changed · Review Primal Groudon')
        assert mac.evaluate('trainFixtureSave.items["exp-candy-s"]')==3
        mac.evaluate("window.cardTitle=''")
        expect(level).to_be_enabled()
        phone.once('dialog',lambda d:d.accept())
        level.tap()
        expect(main).to_contain_text('Primal Groudon · Lv 70 · 6 Candies Used')
        assert mac.evaluate('trainFixtureSave.items["exp-candy-s"]')==0
        assert mac.evaluate('sealClicks')==0
        # A zone target can be active while Slot 2 is on the bench.
        mac.evaluate("""()=>{
          const s=trainFixtureSave;
          Object.assign(s.mons[1],{level:68,xp:950000}); // Cross Lv 69 after two small candies.
          queueStatus('Hunting Rayquaza');
          s.adv.zone={id:384,foe:384,elite:5,back:12};
          s.adv.battle={kind:'static',zone:384,allies:[s.team[1]]};
          s.items['exp-candy-s']=3;putTrain();
        }""")
        expect(main).to_contain_text('Zone Hunt · Training Ready')
        expect(first).to_contain_text('Waiting · In Battle')
        expect(level).to_be_disabled()
        mac.evaluate("()=>{const s=trainFixtureSave;s.adv.battle.allies=[s.team[0]];s.adv.battle.zone=644;putTrain()}")
        expect(main).to_contain_text('Training Waiting · Zone Battle')
        expect(level).to_be_disabled()
        mac.evaluate("""()=>{
          const s=trainFixtureSave;s.adv.battle.zone=384;putTrain();
          const root=document.querySelector('#modal-root');
          root.addEventListener('click',function interrupt(e){
            if(!e.target.matches('.dc-candy'))return;
            root.removeEventListener('click',interrupt);
            s.adv.zone.id=s.adv.zone.foe=s.adv.battle.zone=644;putTrain();
          });
        }""")
        expect(level).to_be_enabled()
        phone.once('dialog',lambda d:d.accept())
        level.tap()
        expect(main).to_contain_text('Stopped · 1 of 3 Candies Used')
        assert mac.evaluate('trainFixtureSave.items["exp-candy-s"]')==2
        mac.evaluate("()=>{trainFixtureSave.adv.battle=null;showTrain('adventure');putTrain()}")
        expect(first).to_contain_text('2 S')
        expect(level).to_be_enabled()
        phone.once('dialog',lambda d:d.accept())
        level.tap()
        expect(main).to_contain_text('Primal Groudon · Lv 69 · 2 Candies Used')
        assert mac.evaluate('trainFixtureSave.mons[1].level')==69
        assert mac.evaluate('trainFixtureSave.items["exp-candy-s"]')==0
        assert mac.evaluate('sealClicks')==0
        mac.evaluate("""()=>{
          const s=trainFixtureSave;
          Object.assign(s.mons[1],{id:445,level:100,rank:0,xp:0});
          s.adv.battle={kind:'wild',allies:[s.team[0]]};putTrain();
        }""")
        expect(rank).to_be_enabled()
        rank.tap()
        expect(picker).to_be_visible()
        picker.locator('[aria-label="Add Rare Ground Gem"]').tap()
        expect(finish).to_be_enabled()
        phone.once('dialog',lambda d:d.accept())
        finish.tap()
        expect(first).to_contain_text('Lv 5 · Rank I')
        assert mac.evaluate('trainFixtureSave.under.gems["ground:2"]')==2
        assert mac.evaluate('sealClicks')==0
        print('PASS: zone Rank Up with chosen gem')
        print('PASS: active zone fighter, mismatched zone, target change mid-batch and between fights')
        print('PASS: shiny Primal Groudon and active shiny monitoring')
        print('PASS: any Chapter, Team 2, live Hunt and replay, field wait, candies, raid interruption, cancel, gems and return')
        mac.evaluate("""()=>{
          const bar=document.querySelector('.cc-statebar');
          bar.onclick=null;bar.replaceChildren();bar.dataset.state='off';
        }""")
        print('PASS: Team 1 Giant Chasm, live fighter wait, interrupted search, chapter replay, idle queue and exact return')
        phone.locator('[data-tab=team]').tap()
        mac.evaluate('endTrain()')
        expect(phone.locator('main')).to_contain_text('2 Pokémon')
        print('PASS: Bag, smallest-first candies, locked trainee, automatic tier cover, selected gem and exact slot return')
        # End training fixture
        # Calc has no dependency on SeaL, even with an active game battle.
        mac.evaluate("""()=>{
          window.oldSimSave=localStorage.getItem('gachamon-save-v1');
          window.oldPanel=[document.querySelector('#cc-btn'),document.querySelector('#cc-panel')];
          oldPanel.forEach(e=>e.remove());
          const mons=[382,134,350,130,395,693].map((id,i)=>({id,uid:'private-'+i,level:100,rank:3}));
          const save={under:{slots:[{mons:[mons.shift()]}]},adv:{speed:4,battle:{active:true}},
            team:mons.map(m=>m.uid),mons,autoSwitch:true,fl:{copies:{private:{id:9,uid:'secret-loan',level:100,rank:2,lent:'private-name'}}}};
          window.simSave=JSON.stringify(save);
          localStorage.setItem('gachamon-save-v1',simSave);
        }""")
        expect(phone.locator('main')).to_contain_text('6 Pokémon')
        phone.locator('#showSim').tap()
        sim=phone.locator('#megaSim')
        expect(sim).to_contain_text('Include Underground · 1')
        sim.get_by_text('Mega Raid',exact=True).tap()
        sim.get_by_label('Opponent').select_option('73831')
        sim.get_by_text('Calc',exact=True).tap()
        expect(sim).to_contain_text('Waiting for Underground')
        expect(sim.locator('.msAway')).to_contain_text('Kyogre')
        assert 'private-' not in dumps(request(web,'/sim'))
        sim.get_by_text('Custom Simulation',exact=True).tap()
        sim.get_by_text('Find What to Train',exact=True).tap()
        expect(sim.get_by_text('Try',exact=True).first).to_be_visible(timeout=15000)
        expected=phone.evaluate('simScreen.answer.ideas[0]')
        for w in [320,382,430,844]:
            phone.set_viewport_size({'width':w,'height':390 if w==844 else 580})
            assert phone.evaluate('document.documentElement.scrollWidth<=innerWidth')
        phone.set_viewport_size({'width':382,'height':580})
        if os.environ.get('SIM_SCREENSHOT'):
            phone.evaluate('window.scrollTo(0,0)')
            phone.screenshot(path=os.environ['SIM_SCREENSHOT'],full_page=True)
        sim.get_by_text('Try',exact=True).first.tap()
        expect(sim.locator('.msFind')).to_be_enabled()
        assert phone.evaluate('[simScreen.answer.wins,simScreen.answer.perWin]')==[expected['wins'],expected['perWin']]
        sim.locator('.msEdit').first.get_by_text('V',exact=True).tap()
        expect(sim.locator('.msFind')).to_be_enabled()
        assert phone.evaluate('simScreen.answer.team[simScreen.active].rank')==5
        sim.locator('.msEdit').nth(1).get_by_text('Spe',exact=True).tap()
        expect(sim.locator('.msFind')).to_be_enabled()
        sim.locator('.msEdit').nth(2).get_by_text('SpD',exact=True).tap()
        expect(sim.locator('.msFind')).to_be_enabled()
        assert phone.evaluate("simScreen.answer.team[simScreen.active].down==='spd'")
        sim.get_by_text('Ready Now',exact=True).tap()
        sim.get_by_text('Calc',exact=True).tap()
        expect(sim).to_contain_text('Need six')
        sim.get_by_label('Borrowed Pokémon').select_option('-1')
        sim.get_by_text('Calc',exact=True).tap()
        expect(sim.locator('.msTeam')).to_contain_text('Borrowed')
        assert not sim.locator('.msAway').count()
        assert mac.evaluate("localStorage.getItem('gachamon-save-v1')===simSave")
        assert not sim.locator('[data-view]').count()
        phone.locator('#home').tap()
        mac.evaluate("""()=>{
          document.querySelector('#app').append(...oldPanel);
          localStorage.setItem('gachamon-save-v1',oldSimSave);
        }""")
        expect(phone.locator('main')).to_contain_text('2 Pokémon')
        print('PASS: independent Sim, Underground, Try, rank, likes, dislikes, loan and unchanged save')
        # END SIM CHECK
        # Timing comes from the Mac even while SeaL is closed.
        mac.evaluate("""()=>{
          window.beforeTimers=localStorage.getItem('gachamon-save-v1');
          window.clock=Date.now;
          const now=Date.now(), at=min=>now+min*60000;
          const save={team:['a','b','c','d'],mons:[
            {uid:'a',id:483,level:100,rank:5},
            {uid:'b',id:289,level:76,rank:3,shiny:true,xp:1000},
            {uid:'c',id:250,level:84,rank:2,shiny:true,xp:3000},
            {uid:'d',id:289,level:69,rank:4,xp:400}],
            under:{extra:3,slots:[{bay:2,end:at(-1),theme:'hideout'},
              {bay:0,end:at(29),theme:'crystal'},{bay:1,end:at(125),theme:'lush'}]},
            pension:{eggs:[{hatchAt:at(16)},{hatchAt:at(89)}]}};
          window.sample=t=>{
            Date.now=()=>now+t*1000;
            save.mons[1].xp=1000+1800*t;
            save.mons[3].xp=400+4900*t;
            localStorage.setItem('gachamon-save-v1',JSON.stringify(save));
          };
          sample(0);
        }""")
        phone.locator('#showTimers').tap()
        times=phone.locator('#times')
        expect(times.locator('.timer')).to_have_count(9)
        expect(times).to_contain_text('Measuring')
        expect(times).not_to_contain_text('Dialga')
        expect(times.locator('.ready')).to_have_count(2)
        expect(times).to_contain_text('Bay 1 · Crystal')
        expect(times).to_contain_text('All Back')
        expect(times).to_contain_text('2 h 5 min')
        expect(times).to_contain_text('16 Rare')
        expect(times).to_contain_text('Lv 76 → 78')
        mac.evaluate('sample(15)')
        phone.wait_for_timeout(700)
        mac.evaluate('sample(35)')
        expect(times.locator('.timer').filter(has_text='≈')).to_have_count(2)
        for w in [320,382,430,844]:
            phone.set_viewport_size({'width':w,'height':390 if w==844 else 580})
            assert phone.evaluate('document.documentElement.scrollWidth<=innerWidth')
        phone.set_viewport_size({'width':382,'height':580})
        assert not mac.locator('#cc-panel.cc-open').count()
        phone.evaluate("""()=>{
          const save=current;
          current={...save,age:20000};display();
          if(!el('#times').textContent.includes('fresh'))throw Error('Stale ETA');
          current={...save,last:{...save.last,level:8}};display();
          if(!el('#times').textContent.includes('0.6.2'))throw Error('Old bridge');
          current=save;display();
        }""")
        phone.locator('#showTimers').tap()
        mac.evaluate("""()=>{Date.now=clock;localStorage.setItem('gachamon-save-v1',beforeTimers)}""")
        expect(phone.locator('main')).to_contain_text('2 Pokémon')
        print('PASS: four bays, eggs, XP estimates, candy, stale reports and old bridge')
        # END TIMER CHECK
        # Incubator check with SeaL 6.18.5's card structure and no game service.
        mac.evaluate("""()=>{
          window.beforeEggs=localStorage.getItem('gachamon-save-v1');
          const save=JSON.parse(beforeEggs),at=m=>Date.now()+60000*m;
          save.items={'belue-berry':8,'berry-oran':44,'berry-pecha':22};
          save.pension={bx:1,eggs:[
            {id:17201,uid:'private-one',k:81,hatchAt:at(6)},
            {id:133,uid:'private-two',k:82,two:{uid:'private-twin',k:83},hatchAt:at(13)},
            {id:447,uid:'private-three',k:84,hatchAt:at(28)},
            {id:66903,uid:'private-four',k:85,hatchAt:at(52)}]};
          window.eggSave=JSON.stringify(save);
          localStorage.setItem('gachamon-save-v1',eggSave);
          window.savedPanel=document.querySelector('#cc-panel');
          const p=document.createElement('div');p.id='cc-panel';p.className='cc-open';
          const row=(k,n,s=false,inc=true)=>'<li class="cc-qi cc-ri"><span class="cc-qn"><b>'+n+
            '</b><small>#'+k+' · '+(k===83?'Twin of #82 · ':'')+'0:13</small></span>'+
            (s?'<span class="cc-pill cc-shiny">Shiny</span>':'')+
            (inc?'<div class="cc-bar"><i></i></div>':'')+'</li>';
          p.innerHTML='<div class="cc-statebar" data-state="paused"></div>'+
            '<div class="cc-tabs"><button class="cc-sel" data-tab="shiny">Shiny</button></div>'+
            '<div class="cc-body"><button class="cc-sel" data-shview="eggs">Eggs</button>'+
            '<div class="cc-sec"><ol class="cc-q">'+row(81,'Pichu (Spiky-eared)')+row(82,'Eevee')+
            row(83,'Eevee',true)+row(84,'Riolu')+row(85,'Flabébé (Blue Flower)')+'</ol></div>'+
            '<div class="cc-sec"><ol class="cc-q">'+row(84,'Riolu',true,false)+'</ol></div></div>';
          savedPanel.replaceWith(p);
        }""")
        phone.locator('#showTimers').tap()
        eggView=phone.locator('#times')
        nests=eggView.locator('.nest')
        expect(eggView).to_contain_text('4 Eggs · 5 Pokémon')
        expect(nests).to_have_count(4)
        expect(nests.nth(0)).to_contain_text('Pichu (Spiky-eared)')
        expect(nests.nth(1)).to_contain_text('Egg 2 · Twins')
        expect(nests.nth(1).locator('small > span')).to_have_text(['Eevee','Eevee ✦'])
        expect(nests.nth(1)).to_contain_text('13 min')
        expect(nests.nth(0).locator('.sprite')).to_have_attribute('src','/sprite/17201.png')
        expect(nests.nth(1).locator('.sprite').nth(0)).to_have_attribute('src','/sprite/133.png')
        expect(nests.nth(1).locator('.sprite').nth(1)).to_have_attribute('src','/sprite/133.png?shiny=1')
        expect(nests.nth(2)).to_contain_text('Riolu')
        expect(nests.nth(2)).not_to_contain_text('✦')
        expect(nests.nth(3)).to_contain_text('Flabébé (Blue Flower)')
        assert 'private-twin' not in request(web,'/state')['body']
        for w in [320,430,844,382]:
            phone.set_viewport_size({'width':w,'height':390 if w==844 else 580})
            assert phone.evaluate('document.documentElement.scrollWidth<=innerWidth')
        if os.environ.get('EGG_SCREENSHOT'):
            phone.evaluate('scrollTo(0,0)')
            phone.screenshot(path=os.environ['EGG_SCREENSHOT'],full_page=True)
        # A stale number or a different species cannot supply a shiny result.
        mac.evaluate("""()=>document.querySelectorAll('.cc-qn b')[2].textContent='Vaporeon'""")
        expect(nests.nth(1)).to_contain_text('Eevee ×2')
        mac.evaluate("""()=>{
          document.querySelector('#cc-panel').replaceWith(savedPanel);
          if(localStorage.getItem('gachamon-save-v1')!==eggSave)throw Error('save changed');
          const s=JSON.parse(eggSave);
          s.pension.eggs.shift();delete s.pension.eggs[0].two;
          localStorage.setItem('gachamon-save-v1',JSON.stringify(s));
        }""")
        expect(eggView).to_contain_text('3 Eggs · 3 Pokémon')
        expect(nests.nth(0)).to_contain_text('Eevee')
        expect(eggView).not_to_contain_text('Twins')
        phone.locator('#showTimers').tap()
        mac.evaluate("""()=>localStorage.setItem('gachamon-save-v1',beforeEggs)""")
        print('PASS: 4 nests, 5 Pokémon, independent twin results, form names, closed and stale panel')
        # END INCUBATOR CHECK
        # Day Care through the actual Mac Bridge and the private phone routes.
        # The fixture alone changes its artificial save on visible game clicks.
        mac.evaluate("""()=>{
          window.careBefore=localStorage.getItem('gachamon-save-v1');
          const save=JSON.parse(careBefore);
          save.items={'berry-oran':3,'berry-pecha':8,'berry-sitrus':9,'belue-berry':1};
          const p=save.pension={bx:0,eggs:[{uid:'private-egg',hatchAt:Date.now()-6000}]};
          const page=document.createElement('div');page.id='careFixture';
          document.body.prepend(page);
          page.innerHTML='<nav id="tabs"><button class="nav-grp-h" aria-controls="nav-grp-activities" aria-expanded="false">Activities</button><button data-screen="pension" hidden>Day Care</button></nav>'+
          '<section id="screen-pension" hidden><div id="pen-berries"></div><div id="pen-tabs"><button data-pen-tab="egg">Eggs</button></div><div id="pen-eggs" hidden></div></section>';
          const screen=page.querySelector('#screen-pension'),cells=page.querySelector('#pen-eggs');
          window.careClicks=[];
          let i=0,progress=0;
          const update=()=>{
            cells.innerHTML=p.eggs.map(e=>e.hatchAt<Date.now()?'<button class="pen-nest ready" data-egg="'+e.uid+'">Ready</button>':
              '<div class="pen-nest" data-egg="'+e.uid+'">Incubating</div>').join('')+(p.eggs.length<4?'<div class="pen-nest next">Next Egg</div>':'');
            page.querySelector('#pen-berries').innerHTML=Object.entries(save.items).map(([k,n])=>'<button data-berry="'+k+'" '+(n?'':'disabled')+'>'+k+'<span class="bag-qty">×'+n+'</span></button>').join('');
            localStorage.setItem('gachamon-save-v1',JSON.stringify(save));
          };
          page.onclick=e=>{
            const b=e.target.closest('button');
            if(!b)return;
            if(b.classList.contains('nav-grp-h')){
              b.setAttribute('aria-expanded','true');b.nextElementSibling.hidden=false;return;
            }
            if(b.dataset.screen){screen.hidden=false;screen.classList.add('active');return}
            if(b.dataset.penTab){cells.hidden=false;return}
            if(b.dataset.egg){careClicks.push('hatch');p.eggs.shift()}
            const k=b.dataset.berry;
            if(k){
              careClicks.push(k);save.items[k]--;
              if(k==='belue-berry')p.bx++;
              else if(++progress===2){
                p.eggs.push({uid:'private-laid-'+i++,hatchAt:Date.now()+600000});
                progress=0;if(p.bx)p.bx--;
              }
            }
            update();
          };
          window.newEgg=()=>{p.eggs[0].hatchAt=Date.now()-1000;update()};
          update();
        }""")
        phone.locator('#showTimers').tap()
        switch=phone.locator('#careSwitch')
        expect(switch).to_be_visible()
        phone.once('dialog',lambda d:d.dismiss())
        switch.tap()
        phone.wait_for_timeout(450)
        assert mac.evaluate('careClicks')==[]
        phone.once('dialog',lambda d:d.accept())
        switch.tap()
        expect(switch).to_have_text('Pause')
        expect(phone.locator('.careBox')).to_contain_text('Nests Full',timeout=28000)
        assert mac.evaluate('careClicks')==['hatch','belue-berry']+['berry-oran']*3+['berry-pecha']*5
        expect(phone.locator('.careBox')).to_contain_text('1 Hatched · 9 Fed')
        assert 'private-egg' not in dumps(request(web,'/state'))
        expect(phone.locator('#times').get_by_text('Egg 4',exact=True)).to_be_visible()
        phone.wait_for_timeout(1600)
        assert len(mac.evaluate('careClicks'))==10  # No more berries after all four nests fill.
        for w in [320,382,430,844]:
            phone.set_viewport_size({'width':w,'height':390 if w==844 else 580})
            assert phone.evaluate('document.documentElement.scrollWidth<=innerWidth')
        phone.set_viewport_size({'width':382,'height':580})
        if os.environ.get('CARE_SCREENSHOT'):
            phone.evaluate('scrollTo(0,0)')
            phone.screenshot(path=os.environ['CARE_SCREENSHOT'],full_page=True)
        switch.tap()
        expect(switch).to_have_text('Auto Hatch')
        mac.evaluate('newEgg()')
        phone.wait_for_timeout(1000)
        assert len(mac.evaluate('careClicks'))==10
        mac.evaluate("""()=>{document.querySelector('#careFixture').remove();
             localStorage.setItem('gachamon-save-v1',careBefore)}""")
        phone.locator('#showTimers').tap()
        print('PASS: Auto Hatch, cancel, open Day Care, Belue, Oran first, Pecha, no Sitrus, four full nests and Pause')
        # END CARE CHECK
        pages=len(phone.context.pages)
        phone.locator('#updatesLink').tap()
        assert 'Current' in phone.locator('#bridgeTitle').inner_text()
        assert phone.url.endswith('/#updates') and len(phone.context.pages)==pages
        expect(phone.locator('#dashboard')).to_be_hidden()
        phone.get_by_text('Update History',exact=True).tap()
        expect(phone.locator('#metaTime')).to_have_text('None')
        expect(phone.locator('#install')).not_to_be_checked()
        expect(phone.locator('#enter')).to_be_checked()
        phone.once('dialog',lambda d:d.dismiss())
        phone.locator('#install').tap()
        expect(phone.locator('#install')).not_to_be_checked()
        phone.locator('#enter').tap()
        expect(phone.locator('#notice')).to_have_text('Saved')
        expect(phone.locator('#guard')).to_contain_text('Continue Off')
        phone.locator('#enter').tap()
        expect(phone.locator('#guard')).not_to_contain_text('Continue Off')
        assert phone.evaluate('document.documentElement.scrollWidth<=innerWidth')
        request(local,'/mega-bridge.meta.js?t=123')
        expect(phone.locator("#metaTime")).not_to_have_text("None")
        phone.once('dialog',lambda d:d.dismiss())
        phone.locator('#reloadBridge').tap()
        phone.locator('#updatesLink').tap()
        phone.locator('[data-tab=candy]').tap()
        phone.locator('main').get_by_text('2 Rare',exact=True).wait_for()
        phone.locator('#moreTools').tap()
        phone.locator('[data-tab=away]').tap()
        expect(sheet).to_be_hidden()
        expect(phone.locator('#moreTools')).to_have_text('Away')
        phone.locator('main').get_by_text('Kyogre').wait_for()
        phone.locator('[data-tab=tiers]').tap()
        assert phone.locator('.row').filter(has_text='Dialga').locator('.checks').inner_text().count('✓')==2
        dialga=phone.locator('main .row').filter(has_text='Dialga').first
        expect(dialga.locator('.copyStats')).to_have_text('Lv 98 · Rank I')
        mac.evaluate("""()=>{
          const save=JSON.parse(beforeTimers);
          save.mons.push({id:483,uid:'regular',level:100,rank:4});
          save.mons[0].level=64;
          localStorage.setItem('gachamon-save-v1',JSON.stringify(save));
        }""")
        expect(dialga.locator('.copyStats')).to_have_text('Lv 64 · Rank I')
        expect(dialga.locator('.sprite')).to_have_attribute('src','/sprite/483.png?shiny=1')
        expect(dialga.locator('.copyStar')).to_have_count(1)
        phone.locator('#moreTools').tap()
        phone.locator('[data-tab=rank]').tap()
        expect(phone.locator('main')).not_to_contain_text('Dialga')
        mac.evaluate("""()=>{
          const save=JSON.parse(localStorage.getItem('gachamon-save-v1'));
          save.mons[0].level=100;
          localStorage.setItem('gachamon-save-v1',JSON.stringify(save));
        }""")
        expect(dialga).to_contain_text('Next Rank II')
        expect(dialga.locator('.copyStats')).to_have_text('Lv 100 · Rank I')
        expect(dialga.locator('.copyStar')).to_have_count(1)
        phone.locator('[data-tab=tiers]').tap()
        expect(dialga.locator('.completion')).to_have_count(0)
        mac.evaluate("""()=>{
          const save=JSON.parse(localStorage.getItem('gachamon-save-v1'));
          save.mons[0].rank=5;
          localStorage.setItem('gachamon-save-v1',JSON.stringify(save));
        }""")
        expect(dialga.locator('.completion strong')).to_have_text('COMPLETE')
        expect(dialga.locator('.copyStats')).to_have_text('Lv 100 · Rank V')
        assert dialga.locator('.checks').inner_text().count('✓')==2
        assert dialga.evaluate("""row=>{
          const rect=s=>row.querySelector(s).getBoundingClientRect(), badge=rect('.completion strong');
          const outer=row.getBoundingClientRect(), overlay=getComputedStyle(row.querySelector('.completion'));
          const faded=[...row.children].filter(el=>!el.matches('.completion')).every(el=>{
            const style=getComputedStyle(el);
            return style.filter.includes('blur(') && +style.opacity<.5;
          });
          return faded && overlay.filter==='none' && overlay.opacity==='1' && overlay.pointerEvents==='none' &&
            Math.abs(badge.left+badge.right-outer.left-outer.right)<2 &&
            Math.abs(badge.top+badge.bottom-outer.top-outer.bottom)<2 &&
            badge.top>outer.top && badge.bottom<outer.bottom && row.scrollWidth<=row.clientWidth;
        }""")
        mac.evaluate("localStorage.setItem('gachamon-save-v1',beforeTimers)")
        expect(dialga.locator('.copyStats')).to_have_text('Lv 98 · Rank I')
        expect(dialga.locator('.completion')).to_have_count(0)
        assert dialga.evaluate("row=>getComputedStyle(row.firstChild).filter==='none' && getComputedStyle(row.firstChild).opacity==='1'")
        print('PASS: live Tiers completion, shiny progress and Rank Up priority')
        for rarity,activity,first,both in [
            ('Rare','Underground','Metagross','Elite V #3'),
            ('Rare','Elite V','Rampardos','Underground #3'),
            ('Uncommon','Underground','Escavalier','Elite V #1'),
            ('Uncommon','Elite V','Rhyperior','Underground #8')]:
            phone.locator('main select').select_option(label=rarity+' · '+activity)
            expect(phone.locator('main')).to_contain_text('destryyy · v0.6.41')
            expect(phone.locator('main .checks')).to_have_count(8)
            expect(phone.locator('main .row').nth(1)).to_contain_text('#1 · '+first)
            expect(phone.locator('main .bothRanks')).to_contain_text(both)
            assert not phone.locator('main a').count()
            assert phone.evaluate('document.documentElement.scrollWidth<=innerWidth')
        phone.locator('main select').select_option(label='Legendaries')
        expect(phone.locator('main a')).to_contain_text('Dec 25, 2026')
        assert not mac.locator('#cc-panel.cc-open').count()
        phone.locator('#moreTools').tap()
        phone.locator('[data-tab=level]').tap()
        expect(phone.locator('main')).not_to_contain_text('Prep')
        expect(phone.locator('main')).to_contain_text('Dialga')
        phone.locator('#moreTools').tap()
        phone.locator('[data-tab=mine]').tap()
        phone.get_by_text('Add',exact=True).tap()
        assert '1 of 3' in phone.locator('main').inner_text()
        phone.locator('#updatesLink').tap()
        phone.go_back()
        expect(phone.locator('main')).to_contain_text('1 of 3')
        assert len(phone.context.pages)==pages
        phone.locator('section [data-view=mine]').tap()
        phone.locator('main').get_by_text('Bay 1 · Flooded').wait_for()
        assert 'private-future' not in dumps(request(web,'/state'))
        mac.evaluate("""()=>{
          const s=JSON.parse(localStorage.getItem('gachamon-save-v1'));
          s.under.day=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Paris'}).format(new Date());
          s.under.used={'private-used':1};
          s.mons.push({uid:'private-used',id:250,level:100,rank:5},
            {uid:'private-free',id:250,level:94,rank:4,shiny:true},
            {uid:'private-third',id:384,level:99,rank:3});
          localStorage.setItem('gachamon-save-v1',JSON.stringify(s));
          document.body.insertAdjacentHTML('beforeend','<div id="tabs"><button data-screen="underground">Underground</button></div><div id="screen-underground"><button data-ug-slot="1.0">+</button></div>');
          document.querySelector('#tabs button').onclick=()=>document.querySelector('#screen-underground').classList.add('active');
          document.querySelector('[data-ug-slot]').onclick=()=>{
            document.body.insertAdjacentHTML('beforeend','<div id="evt-pick" class="open"><span class="ug-leg"></span><h2>Team 2 · Underground</h2><div id="evt-team"></div><div id="evt-pc"></div><button data-evt-close>Close</button><button id="go">Send</button></div>');
            const root=document.querySelector('#evt-pick'), picks=[];
            root.querySelector('[data-evt-close]').onclick=()=>root.remove();
            root.querySelector('#go').onclick=()=>window.dispatched=true;
            function redraw(){
              root.querySelector('#evt-team').innerHTML=[0,1,2].map(i=>picks[i]?'<div class="slot filled" data-uid="'+picks[i]+'">Selected</div>':'<div class="slot">+</div>').join('');
              root.querySelector('#evt-pc').innerHTML=s.mons.map(m=>'<div class="pc-cell" data-uid="'+m.uid+'">PC</div>').join('');
            }
            root.onpointerup=e=>{
              const id=e.target.dataset.uid;
              if(picks.includes(id))picks.splice(picks.indexOf(id),1);
              else picks.push(id);
              redraw();
            };
            redraw();
          };
        }""")
        def mine_button(t):
            return phone.locator('main').get_by_role('button',name=t,exact=True)
        mine_button('Open Underground').tap()
        mine_button('Edit Bay 2').tap()
        phone.get_by_text('Bay 2 · 0 of 3').wait_for()
        assert 'private-used' not in dumps(request(web,'/state'))
        assert 'private-free' not in dumps(request(web,'/roster'))
        mine_button('Suggest Team').tap()
        assert '3 of 3' in phone.locator('main').inner_text()
        assert 'Ho-Oh ✦' in phone.locator('main').inner_text()
        assert 'Lv 100 · V' not in phone.locator('main').inner_text()
        for w in [320,382,430]:
            phone.set_viewport_size({'width':w,'height':580})
            assert phone.evaluate('document.documentElement.scrollWidth<=innerWidth')
        mine_button('+ Team').tap()
        assert mine_button('Add').count()==0
        phone.get_by_label('Mining Team',exact=True).select_option('0')
        phone.once('dialog',lambda d:d.dismiss())
        mine_button('Set').first.tap()
        assert not mac.locator('#evt-team .filled').count()
        for count in [1,2,3]:
            phone.once('dialog',lambda d:d.accept())
            mine_button('Set').first.tap()
            phone.get_by_text(f'Bay 2 · {count} of 3').wait_for()
        phone.once('dialog',lambda d:d.accept())
        mine_button('Remove').first.tap()
        phone.get_by_text('Bay 2 · 2 of 3').wait_for()
        mine_button('Close Picker').tap()
        mac.locator('#evt-pick').wait_for(state='detached')
        assert not mac.evaluate('!!window.dispatched')
        # SeaL Teams fixture. Only the Teams controls are eligible, never Send or loot.
        mac.evaluate("""()=>{
          const body=document.querySelector('#cc-panel .cc-body');
          window.planClicks=[];
          const label='<div class="cc-label"><span>Teams</span>';
          const job=(name,what='plan')=>label+'<button class="cc-radd" data-ug="'+what+'">'+name+'</button></div>';
          const mons=['Ho-Oh · Lv.94 · Shiny · Rank IV · private-friend','Dialga · Lv.98 · Rank I','Rayquaza · Lv.99 · Rank IV'];
          const row=(n,names,wait=false)=>'<div class="cc-uga"><div class="cc-ugw"><div class="cc-ughd"><b>Bay&nbsp;'+n+' · <span class="cc-ugth"><i>private-icon</i>'+
            ['Crystal','Overgrown','Hideout','Shadowy'][n-1]+'</span></b><span class="cc-pill">'+(wait?'Once back':'Now')+'</span><b class="cc-ugd">'+
            ['1 → 362','150 → 373','150 → 349','150 → 331'][n-1]+'</b></div>'+
            '<div class="cc-ugmems">'+names.map(x=>'<span class="cc-ugmem" title="'+x+'">P</span>').join('')+'</div>'+
            '<div class="cc-ugfoot"><div class="cc-ugloot">private-loot</div><div class="cc-ugact"><button data-ug-apply="'+(n-1)+'">Apply</button></div></div></div></div>';
          body.innerHTML='<div class="cc-sec"><div class="cc-label"><span>Today</span><span class="cc-meta">2 of 4 left</span></div>'+
            ['Crystal','Overgrown'].map((s,i)=>'<div class="cc-ugs cc-ugbay"><div class="cc-ughd"><b>Bay '+(i+1)+' · '+s+'</b><b class="cc-ugd">Free</b></div></div>').join('')+
            '</div><div class="cc-sec" id="plan">'+job('Work it out')+'</div><button data-ug-go>Send</button>';
          const plan=body.querySelector('#plan');
          window.miningResults=()=>plan.innerHTML=job('Again')+'<div class="cc-ugs">'+row(1,mons)+
            row(2,['Groudon · Lv.100 · Rank V','Arceus (Dark) · Lv.100 · Rank V','Reshiram · Lv.100 · Rank V'],true)+
            row(3,mons,true)+row(4,mons,true)+
            '<div class="cc-uglater">Once every bay is back</div>'+row(1,mons).replace('1 → 362','150 → ≈292').replace('data-ug-apply','disabled')+'</div>';
          body.onclick=e=>{
            const d=e.target.dataset;
            planClicks.push(d.ug||d.ugApply||'other');
            if(d.ug==='plan')plan.innerHTML=job('Stop','stop')+'<div class="cc-empty">Working it out 52%</div>';
            if(d.ug==='stop')plan.innerHTML=job('Work it out');
            if(d.ugApply==='0')e.target.outerHTML='<span class="cc-done">Applied</span>';
          };
        }""")
        work=mine_button('Work it out')
        expect(work).to_be_enabled()
        work.tap()
        expect(phone.locator('main')).to_contain_text('Running · 52%')
        mine_button('Stop').tap()
        work.tap()
        expect(mine_button('Stop')).to_be_visible()
        mac.evaluate('miningResults()')
        expect(mine_button('Again')).to_be_enabled()
        ranges=phone.locator('.bayPlan .row small')
        expect(ranges).to_have_text(['Floor 1 → 362','Floor 150 → 373','Floor 150 → 349','Floor 150 → 331'])
        expect(phone.locator('#result')).to_be_hidden()
        report=request(web,'/state')['body']
        assert 'private-' not in report and '"estimate":292' not in report
        assert mine_button('Apply').count()==1
        # A change to only the destination must invalidate the earlier Apply offer.
        old_range=mine_button('Apply').get_attribute('data-view')
        reach=mac.locator('#plan .cc-ugd').first
        reach.evaluate("el=>el.textContent='1 → ≈ 342'")
        expect(ranges.first).to_have_text('Floor 1 → ≈342')
        assert request(web,'/view','POST',dumps({'view':old_range}))['status']==409
        reach.evaluate("el=>el.textContent='1 → private-bad'")
        expect(mine_button('Apply')).to_have_count(0)
        expect(phone.locator('.bayPlan').first.locator('.row small')).to_have_count(0)
        reach.evaluate("el=>el.textContent='1 → 362'")
        expect(ranges.first).to_have_text('Floor 1 → 362')
        stale=mine_button('Apply').get_attribute('data-view')
        mac.locator('#plan').evaluate("p=>p.insertAdjacentHTML('beforeend','<div class=cc-ugredo>Changed</div>')")
        expect(mine_button('Apply')).to_have_count(0)
        expect(ranges.first).to_have_text('Start Floor 1')
        expect(phone.locator('.bayPlan strong')).to_have_count(0)
        assert request(web,'/view','POST',dumps({'view':stale}))['status']==409
        mac.evaluate('miningResults()')
        expect(mine_button('Apply')).to_be_enabled()
        assert stale!=mine_button('Apply').get_attribute('data-view')
        for w in [320,382,430]:
            phone.set_viewport_size({'width':w,'height':580})
            assert phone.evaluate('document.documentElement.scrollWidth<=innerWidth')
        phone.set_viewport_size({'width':382,'height':580})
        phone.once('dialog',lambda d:d.dismiss())
        mine_button('Apply').tap()
        assert mac.evaluate('planClicks')==['plan','stop','plan']
        def confirm_bay(d):
            assert 'Bay 1' in d.message and 'Ho-Oh ✦' in d.message and 'private-' not in d.message
            d.accept()
        phone.once('dialog',confirm_bay)
        mine_button('Apply').tap()
        expect(phone.locator('.bayPlan').first).to_contain_text('Applied')
        expect(ranges.first).to_have_text('Floor 1 → 362')
        # The remote must only issue one Start for the matching, applied bay.
        mac.evaluate("""()=>{
          window.beforeMining=localStorage.getItem('gachamon-save-v1');
          const save=JSON.parse(beforeMining);
          save.eventTeams={'under:0':['private-free','test','private-third']};
          localStorage.setItem('gachamon-save-v1',JSON.stringify(save));
          const screen=document.querySelector('#screen-underground');
          screen.classList.remove('active');
          const slot=(id,index,lv,rank)=>'<button class="ug-slot full" data-ug-slot="0.'+index+'"><span class="rk-n">'+rank+
            '</span><span class="sprbox"><img data-id="'+id+'" src="assets/pokemon/'+(index?'':'shiny/')+id+
            '.png"></span><span class="lvl">Lv. '+lv+'</span></button>';
          screen.insertAdjacentHTML('beforeend','<div id="ug-root"><div class="ug" data-tab="geo">'+
            '<button data-ug-tab="exp">Expeditions</button><div class="ug-bay idle" data-bay="0">'+
            '<select data-ug-from="0"><option value="150">150</option><option value="1">1</option></select>'+
            '<div class="ug-slots">'+slot(250,0,94,'IV')+slot(483,1,98,'I')+slot(384,2,99,'IV')+
            '</div><span class="ug-btn"><button class="mp-go" data-ug-go="0">Start</button></span></div></div></div>');
          screen.querySelector('[data-ug-tab]').onclick=()=>screen.querySelector('.ug').dataset.tab='exp';
          window.departures=[];
          screen.querySelector('[data-ug-go]').onclick=()=>{
            departures.push('start');
            queueMicrotask(()=>{
              document.body.insertAdjacentHTML('beforeend','<div id="modal-root" class="open"><div class="modal">'+
                '<div class="modal-body"><p><b>Dialga</b> is battling right now: it leaves your team and goes back to the PC after the expedition. Send it anyway?</p></div>'+
                '<div class="modal-actions duo"><button class="btn ghost">Cancel</button><button class="btn primary">Send anyway</button></div></div></div>');
              const dialog=document.querySelector('#modal-root');
              dialog.onclick=e=>{
                departures.push(e.target.textContent);
                if(e.target.matches('.primary'))screen.querySelector('.ug-bay').className='ug-bay run';
                dialog.remove();
              };
            });
          };
        }""")
        bay=phone.locator('.bayPlan').first
        bay.get_by_text('Open Underground',exact=True).tap()
        bay.get_by_text('Expeditions',exact=True).tap()
        expect(bay).to_contain_text('Check Starting Floor')
        start_bay=bay.get_by_role('button',name='Start',exact=True)
        expect(start_bay).to_have_count(0)
        mac.locator('[data-ug-from]').select_option('1')
        expect(start_bay).to_be_enabled()
        old_start=start_bay.get_attribute('data-view')
        go=mac.locator('#ug-root [data-ug-go]')
        go.evaluate("b=>b.disabled=true")
        expect(start_bay).to_have_count(0)
        go.evaluate("b=>b.disabled=false")
        expect(start_bay).to_be_enabled()
        mac.locator('.ug-bay .rk-n').first.evaluate("el=>el.textContent='V'")
        expect(start_bay).to_have_count(0)
        assert request(web,'/view','POST',dumps({'view':old_start}))['status']==409
        mac.locator('.ug-bay .rk-n').first.evaluate("el=>el.textContent='IV'")
        expect(start_bay).to_be_enabled()
        phone.once('dialog',lambda d:d.dismiss())
        start_bay.tap()
        assert mac.evaluate('departures')==[]
        def confirm_start(d):
            assert 'Bay 1' in d.message and 'Floor 1' in d.message and 'expedition' in d.message
            d.accept()
        phone.once('dialog',confirm_start)
        start_bay.tap()
        expect(bay.get_by_text('Send Anyway',exact=True)).to_be_enabled()
        assert mac.evaluate('departures')==['start']
        mac.locator('#modal-root .modal-body b').evaluate("el=>el.textContent='Other'")
        expect(bay).to_contain_text('Check Mac Prompt')
        expect(bay.get_by_text('Send Anyway',exact=True)).to_have_count(0)
        mac.locator('#modal-root .modal-body b').evaluate("el=>el.textContent='Dialga'")
        bay.get_by_text('Cancel',exact=True).tap()
        expect(start_bay).to_be_enabled()
        phone.once('dialog',confirm_start)
        start_bay.tap()
        send=bay.get_by_text('Send Anyway',exact=True)
        expect(send).to_be_enabled()
        phone.once('dialog',confirm_start)
        send.tap()
        expect(bay).to_contain_text('Check Bay on Mac')
        expect(start_bay).to_have_count(0)
        assert mac.evaluate('departures')==['start','Cancel','start','Send anyway']
        assert 'private-free' not in request(web,'/state')['body']
        mac.evaluate("""()=>{
            document.querySelector('#ug-root').remove();
            localStorage.setItem('gachamon-save-v1',beforeMining);
        }""")
        print('PASS: Mining floors, single-bay Start, wrong floor and rank, cancel and party prompt')
        expect(bay).to_contain_text('Check Applied Team')
        mine_button('Again').tap()
        expect(mine_button('Stop')).to_be_enabled()
        assert mac.evaluate('planClicks')==['plan','stop','plan','0','plan']
        mac.evaluate("""()=>{
          document.querySelector('.cc-label .cc-meta').textContent='0 of 10 left';
          document.querySelector('#plan').innerHTML='<div class="cc-label"><button class="cc-radd" data-ug="plan" disabled>Work it out</button></div><div class="cc-empty">No expeditions left today.</div>';
        }""")
        expect(work).to_be_disabled()
        expect(phone.locator('main')).to_contain_text('0 of 10 left · Done Today')
        phone.get_by_text('Manual Setup',exact=True).tap()
        expect(mine_button('Edit Bay 2')).to_be_visible()
        expect(phone.get_by_label('Mining Team',exact=True)).to_be_visible()
        expect(phone.locator('main')).to_contain_text('Phone Draft · 3 of 3')
        print('PASS: SeaL Mining plan, progress, Stop, Again, stale teams, unavailable bays and one confirmed Apply')
        # End SeaL Teams fixture
        phone.locator('#home').tap()
        phone.locator('[data-tab=team]').tap()
        phone.locator('[data-view=battle]').tap()
        expect(phone.locator('main')).to_be_hidden()
        expect(phone.locator('nav')).to_be_hidden()
        phone.get_by_text('Elite',exact=True).tap()
        phone.locator('[data-view="group:elite"][aria-pressed=true]').wait_for()
        phone.get_by_text('Unova',exact=True).tap()
        phone.locator('[data-view="region:unova"][aria-pressed=true]').wait_for()
        phone.get_by_text('Zekrom').wait_for()
        phone.get_by_text('Calc',exact=True).tap()
        phone.get_by_text('81%',exact=True).wait_for()
        assert 'private-trainer' not in dumps(request(web,'/state'))
        phone.get_by_text('Zekrom · Done',exact=True).wait_for()
        phone.get_by_text('405 of 500 · 72 s',exact=True).wait_for()
        assert 'Lv 98 · I' in phone.locator('#panel').inner_text()
        expect(phone.locator('.member img')).to_have_js_property('naturalWidth',64)
        assert 'data:image' not in dumps(request(web,'/state'))
        assert phone.locator('.member').count()==12
        phone.get_by_text('Expand',exact=True).tap()
        phone.locator('.fight').evaluate('e=>e.scrollIntoView()')
        for w in [320,382,430]:
            phone.set_viewport_size({'width':w,'height':580})
            assert phone.evaluate('document.querySelector("#panel").scrollWidth<=document.querySelector("#panel").clientWidth')
            assert phone.evaluate('''() => {
              const rows=[...document.querySelectorAll('.members')].map(m=>[...m.children].map(x=>x.offsetTop));
              return rows[0].every((v,i)=>v===rows[1][i]);
            }''')
        phone.set_viewport_size({'width':382,'height':580})
        phone.screenshot(path='/tmp/battle-test.png')
        phone.get_by_text('Custom Simulation',exact=True).tap()
        phone.get_by_text('V',exact=True).tap()
        phone.get_by_text('Win · 92%').wait_for()
        phone.get_by_text('Dmg 42% · Hits 85%').wait_for()
        phone.get_by_text('Stock Only',exact=True).wait_for()
        phone.get_by_text('Clear Trial',exact=True).wait_for()
        phone.get_by_text('Find What to Train',exact=True).tap()
        phone.get_by_text('Dialga · +11%').wait_for()
        phone.locator('.training').get_by_text('Try',exact=True).tap()
        phone.locator('.training').get_by_text('Selected',exact=True).wait_for()
        assert mac.locator('[data-bt-apply]').count()==1
        phone.get_by_text('Borrowed',exact=True).wait_for()
        assert 'secret-copy' not in dumps(request(web,'/state'))
        phone.once('dialog',lambda d:d.dismiss())
        phone.get_by_text('Apply',exact=True).tap()
        assert mac.locator('[data-bt-apply]').count()==1
        phone.once('dialog',lambda d:d.accept())
        phone.get_by_text('Apply',exact=True).tap()
        phone.locator('#result').get_by_text('Applied',exact=True).wait_for()
        assert mac.locator('.cc-done').count()==1
        mac.evaluate("""()=>{
          window.starts=0;
          document.querySelector('#tabs').insertAdjacentHTML('beforeend','<button data-screen="map">Adventure</button>');
          document.body.insertAdjacentHTML('beforeend','<div id="screen-map"><button class="rg open" data-rg="unova">Unova</button><button class="mp-row" data-ch="Z644">Zekrom</button><button data-lz-team="644" data-lz-tier="1"></button><button class="mp-go" data-zone="644" data-tier="2">Wrong Tier</button></div>');
          const root=document.querySelector('#screen-map');
          root.querySelector('[data-lz-team]').innerHTML=['Dialga','Volcarona','Darmanitan (Zen Mode)','Mega Venusaur','Bronzong','Magcargo'].map(n=>'<span class="lz-mon" title="'+n+'">Mon</span>').join('');
          document.querySelector('[data-screen=map]').onclick=()=>root.classList.add('active');
          root.querySelector('.rg').onclick=e=>e.target.classList.add('active');
          root.querySelector('.mp-row').onclick=e=>e.target.classList.add('sel');
          root.querySelector('.mp-go').onclick=()=>window.starts++;
        }""")
        for name in ['Open Map','Select Region','Select Opponent']:
            phone.get_by_text(name,exact=True).tap()
        phone.get_by_text('Check Mac Map',exact=True).wait_for()
        assert not mac.evaluate('window.starts')
        mac.locator('.mp-go').evaluate("b=>{b.dataset.tier='1';b.textContent='Fight'}")
        start=phone.get_by_text('Start Fight',exact=True)
        start.wait_for()
        phone.once('dialog',lambda d:d.dismiss())
        start.tap()
        assert not mac.evaluate('window.starts')
        mac.locator('.mp-go').evaluate('b=>b.disabled=true')
        start.wait_for(state='detached')
        mac.locator('.mp-go').evaluate('b=>b.disabled=false')
        start.wait_for()
        def confirm_fight(d):
            assert 'Zekrom' in d.message and 'Dialga' in d.message and 'private-trainer' not in d.message
            d.accept()
        phone.once('dialog',confirm_fight)
        start.tap()
        phone.locator('#result').get_by_text('Fight Requested',exact=True).wait_for()
        start.wait_for(state='detached')
        assert mac.evaluate('window.starts')==1
        # Elite catch is a toggle in SeaL. The phone must never remove a target.
        mac.evaluate("""()=>{
          window.huntClicks=0;
          const panel=document.querySelector('#cc-panel');
          panel.querySelector('.cc-body').insertAdjacentHTML('beforeend','<div class="cc-bt"><div class="cc-bth"><span class="cc-btname"><b>Rayquaza</b><small>Elite ✦ · 1% catch per win</small></span><button class="cc-radd cc-qadd" data-cx-add="384" aria-pressed="false">+</button><button data-bt-calc="elite:384:c2">Recalc</button></div></div>');
          panel.querySelector('[data-cx-add]').onclick=e=>{
            window.huntClicks++;
            const b=e.currentTarget;
            b.setAttribute('aria-pressed',String(b.classList.toggle('cc-in')));
          };
        }""")
        add=phone.get_by_role('button',name='Add to Hunt · Rayquaza')
        expect(add).to_be_enabled()
        assert phone.locator('.huntActions').count()==1
        for w in [320,382,430]:
            phone.set_viewport_size({'width':w,'height':580})
            assert phone.evaluate('document.querySelector("#panel").scrollWidth<=document.querySelector("#panel").clientWidth')
        phone.once('dialog',lambda d:d.dismiss())
        add.tap()
        assert mac.evaluate('window.huntClicks')==0
        mac.locator('.cc-statebar').evaluate("b=>b.dataset.state='good'")
        expect(add).to_be_disabled()
        mac.locator('.cc-statebar').evaluate("b=>b.dataset.state='off'")
        expect(add).to_be_enabled()
        mac.locator('[data-cx-add]').evaluate("b=>b.dataset.cxAdd='385'")
        expect(add).to_have_count(0)
        mac.locator('[data-cx-add]').evaluate("b=>b.dataset.cxAdd='384'")
        expect(add).to_be_enabled()
        phone.once('dialog',lambda d:d.accept())
        add.tap()
        expect(phone.get_by_role('button',name='In Hunt · Rayquaza')).to_be_disabled()
        assert mac.evaluate('window.huntClicks')==1
        assert mac.locator('.cc-statebar').get_attribute('data-state')=='off'
        print('PASS: manual Rayquaza catch queue, cancel, Auto guard, target mismatch and membership')
        # Start Events. Synthetic SeaL cards and results, no game traffic.
        mac.evaluate("""()=>{
          const body=document.querySelector('#cc-panel .cc-body');
          body.innerHTML='<button data-bt-view="raid">Events</button><button data-bt-view="elite" class="cc-sel">Elite</button><div id="events"></div>';
          const root=body.querySelector('#events'), day='2026-12-28';
          let tabs=document.querySelector('#tabs');
          if(!tabs){tabs=document.createElement('div');tabs.id='tabs';document.body.append(tabs)}
          tabs.insertAdjacentHTML('beforeend','<button data-screen="raid" class="locked">Event</button>');
          document.body.insertAdjacentHTML('beforeend','<div id="screen-raid"><div id="raid-root"><div class="rh-home">'+
            '<button data-raid-draw>Draw</button><button data-raid-go>Raid</button><button class="rh-hb" data-raid-page="chroma">Raids</button></div></div></div>');
          tabs.querySelector('[data-screen="raid"]').onclick=()=>document.querySelector('#screen-raid').classList.add('active');
          window.unwanted=0;
          document.querySelector('#raid-root').onclick=e=>{
            if(e.target.dataset.raidPage==='chroma')e.currentTarget.insertAdjacentHTML('beforeend','<div class="rh-pn">Shiny Raids</div>');
            else window.unwanted++;
          };
          const pic=(name,ally=false)=>'<span class="cc-pic'+(ally?' cc-btsep':'')+'" title="'+name+' Lv.100 · Shiny · Rank V · private-trainer">P</span>';
          const team=['Dialga','Regice','Reshiram','Dragonite','Garchomp','Groudon','Lugia','Xerneas','Darmanitan (Zen Mode)','Ho-Oh'].map(n=>pic(n));
          const row=(label,val,mons=[],key='')=>'<span class="cc-btk"><span class="cc-btl">'+label+'</span><b class="cc-btp">'+val+'</b></span>'+
            '<span class="cc-ugsp">'+mons.join('')+'</span><span class="cc-bte">'+(key?'<button data-bt-apply="'+key+'">Apply</button>':'')+'</span>';
          const scores=html=>'<div class="cc-btg">'+html+'</div>';
          const card=(key,boss,sub,html='',lock='')=>'<div class="cc-bt"><div class="cc-bth"><span class="cc-btname"><b>'+boss+'</b><small>'+sub+'</small></span>'+
            (key?'<button data-bt-calc="'+key+'" '+lock+'>Calc</button>':'')+'</div>'+html+'</div>';
          const mega='mraid:384:'+day+':7:ahead',bloc='bloc:'+day,candy='candy:'+day;
          const raid='raid:hoenn:'+day;
          window.eventApply=0;
          body.onclick=e=>{
            e.stopPropagation();
            const b=e.target,d=b.dataset;
            if(d.btView==='raid'){
              body.querySelector('.cc-sel').classList.remove('cc-sel');b.classList.add('cc-sel');
              root.innerHTML=card('','Today’s draw','private-draw','<div class="cc-draw">private-prediction</div>')+
                card('','2 raids','Open the game’s Event page to load them')+
                card(raid,'Kyogre','Hoenn raid · 2 tries today · <span class="cc-btball"><img alt="Master Ball">4/8</span>')+
                card('raid:kanto:'+day,'Articuno','Kanto raid · Caught today','','disabled')+
                card('raid:unova:'+day,'Zekrom','Unova raid','<div class="cc-btc">Open this raid in the game once</div>','disabled')+
                card(bloc,'Snorlax','Pokéblock boss · <img alt="Sweet"> · Played 1 of 2 today',scores(row('Now','Lv.95',team.slice().reverse())+row('Best','Rank IV',team,bloc)))+
                card(candy,'Candy Factory','<span class="cc-bttype" title="Water">badge</span> · Done today',scores(row('Best','Floor 74',team.slice(0,6),candy)))+
                card('tower:'+day,'Battle Tower','this run on floor 10',scores(row('This run','Floor 142')+row('Start over','Floor 155')+
                  '<span class="cc-btk"><b class="cc-btp">private-bans</b></span><span class="cc-btw"><button data-tw-ban>Set</button></span>'))+
                card('wb:8:0','Arceus','shield day 1/3 · 3 left today',scores(row('Game’s pick','123 damage',team.slice(0,2))+row('Best','235 damage',team.slice(2,5),'wb:8:0')+
                  row('Attack 2','124 damage',team.slice(5,7))+row('Attack 3','95 damage',team.slice(7)))+'<div class="cc-btc">Today’s 3 attacks: 454 damage</div>')+
                card('wbz:7','Arceus','catchable for 2 h',scores(row('Best','81%',team.slice(0,5),'wbz:7'))+'<div class="cc-btc cc-btlo">private-warning</div>')+
                card(mega,'Mega Rayquaza','Legendary Mega Raid · opens Tuesday · Capture',
                  '<div class="cc-seg"><button class="cc-sel" data-bt-mstep="384:7">Capture<svg></svg></button><button data-bt-mstep="384:1">I</button><button data-bt-mstep="384:6">✦</button><button data-bt-mstep="383:2">wrong boss</button></div>'+
                  scores(row('Best','85%',team.slice(0,5),mega))+'<div class="cc-try"><button data-try-open="'+mega+'">Custom simulation</button></div>');
            }
            if(d.btCalc===raid){
              const host=b.closest('.cc-bt');b.removeAttribute('data-bt-calc');b.setAttribute('data-bt-stop','');b.textContent='Stop';
              setTimeout(()=>{
                b.removeAttribute('data-bt-stop');b.dataset.btCalc=raid;b.textContent='Recalc';
                host.insertAdjacentHTML('beforeend',scores(row('Best','93%',[...team.slice(0,2),pic('Lugia',true),pic('Zekrom'),pic('Garchomp',true),pic('Groudon')],raid)));
              },1100);
            }
            if(d.btMstep==='384:1'){
              b.parentNode.querySelector('.cc-sel').classList.remove('cc-sel');b.classList.add('cc-sel');
              b.closest('.cc-bt').querySelector('[data-bt-calc]').dataset.btCalc=mega.replace(':7:',':1:');
            }
            if(d.btApply){window.eventApply++;b.outerHTML='<span class="cc-done">Applied</span>'}
          };
        }""")
        phone.locator('[data-view="group:raid"]').tap()
        events=phone.locator('#panel')
        expect(events).to_contain_text('Open the game’s Event page to load them')
        assert not events.locator('[data-view^="event:"]').count()
        mac.locator('#tabs button[data-screen=raid]').evaluate("b=>b.classList.remove('locked')")
        events.get_by_text('Open Events on Mac',exact=True).tap()
        open_raids=events.get_by_text('Open Shiny Raids',exact=True)
        expect(open_raids).to_be_enabled()
        mac.locator('[data-raid-page]').evaluate("b=>b.setAttribute('data-raid-reroll','')")
        expect(open_raids).to_have_count(0)
        mac.locator('[data-raid-page]').evaluate("b=>b.removeAttribute('data-raid-reroll')")
        open_raids.tap()
        expect(mac.locator('#screen-raid.active .rh-pn')).to_have_count(1)
        expect(open_raids).to_have_count(0)
        assert mac.evaluate('window.unwanted')==0
        expect(events).to_contain_text('Hoenn raid · 2 tries today · Master Ball 4/8')
        expect(events).to_contain_text('Open this raid in the game once')
        expect(events.locator('[data-view^="calc:raid:kanto"]')).to_be_disabled()
        events.locator('[data-view^="calc:raid:hoenn"]').tap()
        expect(events).to_contain_text('Running')
        raid=events.locator('.event').filter(has_text='Kyogre')
        expect(raid).to_contain_text('93%')
        expect(raid.locator('.role')).to_have_text(['Yours','Allies'])
        assert raid.locator('.member').count()==6
        dividers=mac.locator('.cc-pic.cc-btsep')
        dividers.evaluate_all("nodes=>nodes.forEach(n=>n.classList.replace('cc-btsep','unknown-divider'))")
        expect(raid.locator('.role')).to_have_text(['Raid Team'])
        assert not raid.locator('[data-view^="apply:"]').count()
        mac.locator('.unknown-divider').evaluate_all("nodes=>nodes.forEach(n=>n.classList.replace('unknown-divider','cc-btsep'))")
        expect(raid.locator('.role')).to_have_text(['Yours','Allies'])
        bloc=events.locator('.event').filter(has_text='Snorlax')
        expect(bloc).to_contain_text('Sweet · Played 1 of 2 today')
        assert bloc.locator('.member').count()==20
        expect(bloc.locator('.member').last).to_contain_text('Ho-Oh ✦')
        expect(events).to_contain_text('Water · Done today')
        expect(events.locator('.event').filter(has_text='Candy Factory')).to_contain_text('Floor 74')
        expect(events.locator('.event').filter(has_text='Battle Tower').locator('strong')).to_have_text(['Floor 142','Floor 155'])
        expect(events.locator('.attacks strong')).to_have_text(['123 damage','235 damage','124 damage','95 damage'])
        expect(events).to_contain_text('Today’s 3 attacks: 454 damage')
        expect(events.locator('.event').filter(has_text='Preview')).to_contain_text('Custom Simulation')
        expect(events).to_contain_text('Capture ✓')
        assert 'private-' not in request(web,'/state')['body']
        assert events.locator('[data-view^="apply:"]').count()==3
        offer=bloc.locator('[data-view^="apply:"]')
        original=offer.get_attribute('data-view')
        mac.locator('[data-bt-apply^="bloc:"]').evaluate("""b=>b.closest('.cc-bt').insertAdjacentHTML('beforeend','<div class="cc-btc cc-btlo">Changed</div>')""")
        expect(offer).to_have_count(0)
        assert request(web,'/view','POST',dumps({'view':original}))['status']==409
        mac.locator('[data-bt-apply^="bloc:"]').evaluate("b=>b.closest('.cc-bt').querySelector('.cc-btc').remove()")
        expect(offer).to_have_count(1)
        assert offer.get_attribute('data-view')!=original
        assert not events.locator('[data-view^="fight:"],[data-view^="map:"]').count()
        assert events.locator('.megaSteps button').count()==3
        for w in [320,382,430]:
            phone.set_viewport_size({'width':w,'height':580})
            assert events.evaluate('e=>e.scrollWidth<=e.clientWidth')
            assert bloc.evaluate('''e=>e.querySelector('.member:last-child').getBoundingClientRect().bottom<=e.getBoundingClientRect().bottom''')
        phone.set_viewport_size({'width':382,'height':580})
        events.locator('.megaSteps button').nth(1).tap()
        expect(events.locator('.megaSteps button').nth(1)).to_have_attribute('aria-pressed','true')
        expect(phone.locator('#result')).to_have_text('Confirmed')
        phone.once('dialog',lambda d:d.dismiss())
        bloc.get_by_text('Apply',exact=True).tap()
        assert mac.evaluate('window.eventApply')==0
        def confirm_event(d):
            assert 'Ho-Oh ✦' in d.message and 'private-' not in d.message
            d.accept()
        phone.once('dialog',confirm_event)
        bloc.get_by_text('Apply',exact=True).tap()
        expect(phone.locator('#result')).to_have_text('Applied')
        assert mac.evaluate('window.eventApply')==1
        assert not events.locator('[data-view^="fight:"],[data-view^="map:"]').count()
        print('PASS: Events, raid allies, ten-member boss teams, floors, damage, preview, steps and confirmed Apply')
        # End Events
        # Event start fixture. Only the local test page has these Pokémon and buttons.
        mac.evaluate("""()=>{
          const body=document.querySelector('#cc-panel .cc-body');
          const day=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Paris'}).format(new Date());
          window.beforeEvents=localStorage.getItem('gachamon-save-v1');
          window.fightClicks=0;
          window.eventFixture=(mode,current=false)=>{
            const sample=mode==='candy'&&current;
            const week=new Date(day+'T12:00:00Z');
            week.setUTCDate(week.getUTCDate()-(week.getUTCDay()+5)%7);
            const [tab,key,saved,boss,sub,home,go]={
              candy:['candy','candy:'+day,'candy','Candy Factory','Today Water','data-raid-page="candy"','data-cr-go'],
              bloc:['bloc','bloc:'+day,'bloc','Snorlax','Pokéblock boss · Sweet','data-raid-page="bloc"','data-bb-go'],
              raid:['chroma','raid:hoenn:'+day,'raid:hoenn','Kyogre','Hoenn raid · 2 tries today','data-raid-page="chroma"','data-raid-go="hoenn"'],
              mraid:['mega','mraid:73841:'+week.toISOString().slice(0,10)+':3','zone:73841','Mega Rayquaza','Legendary Mega Raid of the week · Elite III','data-raid-drawer="mega"','data-mr-go="73841" data-mr-tier="3"'],
              wb:['wb','wb:4:2','wb','Arceus','shield day 3/3 · 2 left today','data-wb-go','data-wb-atk'],
              wbz:['wb','wbz:4','zone:493','Arceus','catchable for 1 h','data-wb-go','data-wbz-go']
            }[mode];
            const count=mode==='bloc'?10:6, own=mode==='raid'?2:count;
            const names=sample?['Reshiram','Heatran','Groudon','Ho-Oh','Mega Heracross','Arceus (Dark)']:
              ['Dialga','Regice','Reshiram','Dragonite','Garchomp','Groudon','Lugia','Xerneas','Darmanitan (Zen Mode)','Ho-Oh'];
            const species=sample?[643,485,383,250,72141,49315]:[483,378,643,149,445,383,249,716,55501,250];
            const mons=species.slice(0,count).map((id,i)=>({
              uid:'private-fighter-'+i,id,rank:sample?5:i%6,level:100,shiny:sample?i===4:i%2===0
            }));
            const ranks=['','I','II','III','IV','V'];
            const save={mons:mons.slice(0,own),adv:{},team:[mons[0].uid],eventTeams:{}};
            save.mons.push({...mons[0],uid:'private-duplicate'});
            if(current){
              save.eventTeams[saved]=mons.slice(0,own).map(m=>m.uid);
              save.fmt=2;
              save.mz={m:save.mons.map(m=>[m.uid,m.id,m.level,0,0,0,0,{rank:m.rank,shiny:m.shiny}])};
              delete save.mons;
            }
            localStorage.setItem('gachamon-save-v1',JSON.stringify(save));
            const pics=mons.map((m,i)=>'<span class="cc-pic'+(i===own?' cc-btsep':'')+'" title="'+names[i]+' Lv.100'+(m.shiny?' · Shiny':'')+(m.rank?' · Rank '+ranks[m.rank]:'')+'">P</span>').join('');
            body.innerHTML='<button data-bt-view="raid" class="cc-sel">Events</button><div class="cc-bt"><div class="cc-bth"><span class="cc-btname"><b>'+boss+'</b><small>'+sub+'</small></span>'+
              '<button data-bt-calc="'+key+'">Calc</button></div><div class="cc-btg"><span class="cc-btk"><span class="cc-btl">Best</span><b class="cc-btp">90</b></span>'+
              '<span class="cc-ugsp">'+pics+'</span><span class="cc-bte"><button data-bt-apply="'+key+'">Apply</button></span></div></div>';
            if(current){
              body.querySelector('.cc-btl').textContent='Now';
              const value=body.querySelector('.cc-btp');
              value.textContent=sample?'Floor 91':mode==='bloc'?'84,200 damage':'48%';
              if(mode==='mraid'){
                value.classList.add('cc-btpct','cc-btlo');
                body.querySelector('.cc-btg').insertAdjacentHTML('beforebegin','<div class="cc-seg">'+[7,1,2,3,4,5,6].map((n,i)=>
                  '<button data-bt-mstep="73841:'+n+'" class="'+(n===3?'cc-sel':'')+'">'+['Capture','I','II','III','IV','V','✦'][i]+(i<3?'<svg></svg>':'')+'</button>').join('')+'</div>');
              }
              body.querySelector('.cc-bte').innerHTML='<span class="cc-btc">Best</span>';
            }
            body.onclick=e=>{
              if(e.target.dataset.btApply!==key)return;
              save.eventTeams[saved]=mons.slice(0,own).map(m=>m.uid);
              if(mode==='wb')save.wb={pick:'4:2'};
              localStorage.setItem('gachamon-save-v1',JSON.stringify(save));
              e.target.outerHTML='<span class="cc-done">Applied</span>';
            };
            document.querySelector('#screen-raid')?.remove();
            if(!document.querySelector('#tabs'))document.body.insertAdjacentHTML('beforeend','<div id="tabs"></div>');
            document.querySelector('#tabs [data-screen=raid]')?.remove();
            document.querySelector('#tabs').insertAdjacentHTML('beforeend','<button data-screen="raid">Event</button>');
            const screen=document.createElement('div');screen.id='screen-raid';document.body.append(screen);
            const tag=mode==='mraid'?'div':'button';
            screen.innerHTML='<div id="raid-root"><div class="rh-home"><'+tag+' class="rh-hb wb mr tap" '+home+'>Open</'+tag+'></div></div>';
            document.querySelector('#tabs [data-screen=raid]').onclick=()=>screen.classList.add('active');
            screen.querySelector('.rh-hb').onclick=()=>{
              const slots=(cls,arr=mons,button=false)=>arr.map(m=>{
                const tag=button?'button':'span';
                return '<'+tag+' class="'+cls+'"'+(button?' data-cr-team':'')+'><div class="sprbox"><img width="16" height="16" data-id="'+m.id+'" src="assets/pokemon/'+(m.shiny?'shiny/':'')+m.id+'.png?v=1"></div></'+tag+'>';
              }).join('');
              const action='<button class="mp-go" '+go+'>Start</button>';
              const lineup=attr=>'<button class="lz-mons" '+attr+'>'+slots('lz-mon')+'</button>';
              const markup={
                candy:'<div class="cr-slots">'+slots('cr-slot',mons,true)+'</div><div class="cr-act">'+action+'</div>',
                bloc:'<div class="bb-boss"><img src="assets/pokemon/art/143.gif"></div><div class="bb-tiles">'+slots('bb-tile')+'</div><div class="bb-res">'+action+'</div>',
                raid:'<div class="rc-det" data-rc="hoenn"><div class="ttl"><h3>Kyogre</h3></div><div class="rc-team">'+
                  '<button class="rc-grp" data-raid-edit="hoenn">'+slots('rc-mon',mons.slice(0,2))+'</button>'+
                  '<button class="rc-grp" data-raid-lend="hoenn">'+slots('rc-mon',mons.slice(2))+'</button></div><div class="mp-act">'+action+'</div></div>',
                mraid:lineup('data-mr-team="73841" data-mr-tier="3"')+'<div class="mp-act">'+action+'</div>',
                wb:'<div class="wb-res"><div class="wb-atkteam">'+lineup('data-wb-pick')+'</div><div class="wb-atk"><div class="pips"><i class="on"></i><i class="on"></i></div></div>'+action+'</div>',
                wbz:'<div class="wb-capv">'+lineup('data-wbz-team')+'<div class="mp-act">'+action+'</div></div>'
              }[mode];
              screen.querySelector('#raid-root').insertAdjacentHTML('beforeend','<div class="rh-pn" data-pn="'+tab+'"><div role="dialog" aria-modal="true" class="rh-pane"><div id="'+tab+'-root" class="rh-pn-box">'+markup+'</div></div></div>');
              screen.querySelector('.mp-go').onclick=()=>window.fightClicks++;
            };
          };
        }""")
        panel=phone.locator('#panel')
        start=panel.get_by_text('Start Fight',exact=True)
        for index,(mode,nav) in enumerate([('candy','Open Candy Factory'),('bloc','Open Pokéblock Boss'),
                ('raid','Open Shiny Raids'),('mraid','Open Mega Raid'),('wb','Open World Boss'),('wbz','Open World Boss')]):
            mac.evaluate('mode=>eventFixture(mode)',mode)
            expect(panel.locator('.event')).to_have_count(1)
            panel.locator('[data-view^="calc:'+mode+':"]').wait_for()
            assert not start.count()
            phone.once('dialog',lambda d:d.accept())
            panel.get_by_text('Apply',exact=True).tap()
            panel.locator('button[data-view^="map:"]').filter(has_text='Open Events on Mac').tap()
            expect(panel.get_by_text(nav,exact=True)).to_be_enabled()
            if mode=='bloc':
                mac.evaluate("""()=>{
                  const root=document.querySelector('#raid-root');
                  root.insertAdjacentHTML('beforeend','<div class="rh-pn" data-pn="chroma"><div role="dialog" class="rh-pane"><div class="rh-pn-box" id="chroma-root"><button class="rh-pn-x" data-raid-close>Close</button></div></div></div>');
                  root.querySelector('[data-raid-close]').onclick=()=>root.querySelector('.rh-pn').remove()
                }""")
                panel.get_by_text('Back to Events',exact=True).tap()
            panel.get_by_text(nav,exact=True).tap()
            expect(start).to_be_enabled()
            assert mac.evaluate('window.fightClicks')==index
            # Every mismatch must remove the offer before a tap is delivered.
            guards={
              'candy':("p.insertAdjacentHTML('beforeend','<button data-cr-stop>Stop</button>')","p.querySelector('[data-cr-stop]').remove()"),
              'bloc':("p.querySelector('.bb-boss img').src='assets/pokemon/483.png'","p.querySelector('.bb-boss img').src='assets/pokemon/art/143.gif'"),
              'raid':("p.querySelector('.mp-go').dataset.raidGo='kanto'","p.querySelector('.mp-go').dataset.raidGo='hoenn'"),
              'mraid':("p.querySelector('.mp-go').dataset.mrTier='2'","p.querySelector('.mp-go').dataset.mrTier='3'"),
              'wb':("p.querySelector('.pips i').className=''","p.querySelector('.pips i').className='on'"),
              'wbz':("p.querySelector('.mp-go').disabled=true","p.querySelector('.mp-go').disabled=false")
            }
            native=mac.locator('.rh-pn-box')
            stale=start.get_attribute('data-view')
            native.evaluate('p=>{'+guards[mode][0]+'}')
            expect(start).to_have_count(0)
            native.evaluate('p=>{'+guards[mode][1]+'}')
            expect(start).to_be_enabled()
            assert stale!=start.get_attribute('data-view')
            assert request(web,'/view','POST',dumps({'view':stale}))['status']==409
            if mode=='candy':
                mac.locator('.cc-statebar').evaluate("b=>b.dataset.state='good'")
                expect(panel.get_by_text('Pause SeaL First',exact=True)).to_be_disabled()
                mac.locator('.cc-statebar').evaluate("b=>b.dataset.state='off'")
                expect(start).to_be_enabled()
                for mismatch,restore in [
                    ("p.insertAdjacentHTML('beforeend','<div role=dialog>Conflict</div>')","p.querySelector('[role=dialog]').remove()"),
                    ("p.querySelector('.sprbox img').src='assets/pokemon/483.png'","p.querySelector('.sprbox img').src='assets/pokemon/shiny/483.png'"),
                    ("p.querySelector('.mp-go').after(p.querySelector('.mp-go').cloneNode(true))","p.querySelector('.mp-go:last-child').remove()")]:
                    native.evaluate('p=>{'+mismatch+'}')
                    expect(start).to_have_count(0)
                    native.evaluate('p=>{'+restore+'}')
                    expect(start).to_be_enabled()
                phone.once('dialog',lambda d:d.dismiss())
                start.tap()
                assert mac.evaluate('window.fightClicks')==0
            assert 'private-fighter-' not in request(web,'/state')['body']
            def confirm_start(d):
                assert 'Dialga' in d.message and 'event attempt' in d.message
                if mode=='raid':assert 'Allies' in d.message and 'Kyogre' in d.message
                if mode=='bloc':assert 'Ho-Oh' in d.message
                d.accept()
            phone.once('dialog',confirm_start)
            start.tap()
            expect(phone.locator('#result')).to_have_text('Fight Requested')
            expect(start).to_have_count(0)
            assert mac.evaluate('window.fightClicks')==index+1
        # A different copy with the very same name and attributes invalidates Apply.
        mac.evaluate("()=>eventFixture('candy')")
        panel.locator('[data-view^="calc:candy:"]').wait_for()
        phone.once('dialog',lambda d:d.accept())
        panel.get_by_text('Apply',exact=True).tap()
        expect(panel.locator('button[data-view^="map:"]')).to_have_count(1)
        mac.evaluate("""()=>{
          const s=JSON.parse(localStorage.getItem('gachamon-save-v1'));s.eventTeams.candy[0]='private-duplicate';
          localStorage.setItem('gachamon-save-v1',JSON.stringify(s))
        }""")
        expect(panel.locator('button[data-view^="map:"]')).to_have_count(0)
        assert mac.evaluate('window.fightClicks')==6
        # A single Now row survives recalculation without a new Apply or save.
        statebar=mac.locator('#cc-panel .cc-statebar')
        previous_state=statebar.get_attribute('data-state')
        mac.evaluate("()=>{eventFixture('candy',true);document.querySelector('.cc-statebar').dataset.state='paused'}")
        panel.get_by_text('Floor 91',exact=True).wait_for()
        current=panel.get_by_text('Use Current Team',exact=True)
        expect(current).to_be_enabled()
        assert not start.count() and not panel.get_by_text('Apply',exact=True).count()
        old=current.get_attribute('data-view')
        mac.evaluate("""()=>{
          window.savedCandy=localStorage.getItem('gachamon-save-v1');
          window.setCandy=change=>{
            const s=JSON.parse(savedCandy);change(s);
            localStorage.setItem('gachamon-save-v1',JSON.stringify(s))
          };
          setCandy(s=>s.eventTeams.candy[0]='private-duplicate')
        }""")
        expect(current).not_to_have_attribute('data-view',old)
        assert request(web,'/view','POST',dumps({'view':old}))['status']==409
        for change,reason in [
          ("s.mz.m[5][1]=493",'Team Changed · Recalc'),
          ("s.mz.m[4][7].shiny=false",'Team Changed · Recalc'),
          ("s.candy={run:{floor:2}}",'Candy Factory Run in Progress'),
          ("s.eventTeams.candy=[]",'Check Saved Team on Mac')]:
            mac.evaluate('()=>setCandy(s=>{'+change+'})')
            expect(panel.get_by_text(reason,exact=True)).to_be_visible()
            assert not current.count() and not start.count()
            mac.evaluate('()=>setCandy(()=>{})')
            expect(current).to_be_enabled()
        marker=mac.locator('.cc-bte > .cc-btc')
        marker.evaluate("el=>el.textContent='No wins'")
        expect(current).to_have_count(0)
        expect(panel.get_by_text('Current Team Unverified · Recalc',exact=True)).to_be_visible()
        marker.evaluate("el=>el.textContent='Best'")
        expect(current).to_be_enabled()
        calc=mac.locator('[data-bt-calc^="candy:"]')
        key=calc.get_attribute('data-bt-calc')
        calc.evaluate("el=>el.dataset.btCalc='candy:2000-01-01'")
        expect(panel.get_by_text('Event Day Changed · Recalc',exact=True)).to_be_visible()
        assert not current.count()
        calc.evaluate("(el,key)=>el.dataset.btCalc=key",key)
        expect(current).to_be_enabled()
        sub=mac.locator('.cc-btname small')
        sub.evaluate("el=>el.textContent='Today Water · Done today'")
        expect(current).to_have_count(0)
        sub.evaluate("el=>el.textContent='Today Water'")
        expect(current).to_be_enabled()
        for width in [320,430,382]:
            phone.set_viewport_size({'width':width,'height':580})
            assert panel.evaluate('el=>el.scrollWidth<=el.clientWidth+1')
            assert current.evaluate('el=>el.scrollWidth<=el.clientWidth+1')
        assert 'private-fighter-' not in request(web,'/state')['body']
        current.tap()
        expect(phone.locator('#result')).to_have_text('Current Team Verified')
        expect(current).to_have_count(0)
        assert mac.evaluate("localStorage.getItem('gachamon-save-v1')===savedCandy && !document.querySelector('#screen-raid.active')")
        panel.locator('button[data-view^="map:"]').filter(has_text='Open Events on Mac').tap()
        panel.get_by_text('Open Candy Factory',exact=True).tap()
        expect(start).to_be_enabled()
        phone.once('dialog',lambda d:d.dismiss())
        start.tap()
        assert mac.evaluate('window.fightClicks')==6
        def confirm_candy(d):
            assert all(s in d.message for s in ['Candy Factory','event attempt','Mega Heracross ✦','Arceus (Dark)'])
            d.accept()
        phone.once('dialog',confirm_candy)
        start.tap()
        expect(phone.locator('#result')).to_have_text('Fight Requested')
        expect(start).to_have_count(0)
        assert mac.evaluate("fightClicks===7 && localStorage.getItem('gachamon-save-v1')===savedCandy")
        # Already-equipped Boss and Raid teams need no intervening Apply.
        for number,(mode,nav) in enumerate([('bloc','Open Pokéblock Boss'),('raid','Open Shiny Raids'),('mraid','Open Mega Raid')],8):
            mac.evaluate('mode=>eventFixture(mode,true)',mode)
            panel.locator('[data-view^="calc:'+mode+':"]').wait_for()
            expect(current).to_be_enabled()
            assert panel.locator('.member').count()==(10 if mode=='bloc' else 6)
            assert not start.count() and not panel.get_by_text('Apply',exact=True).count()
            if mode=='raid':
                divider=mac.locator('.cc-ugsp .cc-pic').nth(2)
                divider.evaluate("el=>el.classList.remove('cc-btsep')")
                expect(current).to_have_count(0)
                divider.evaluate("el=>el.classList.add('cc-btsep')")
                expect(current).to_be_enabled()
                expect(panel.locator('.role')).to_have_text(['Yours','Allies'])
            if mode=='mraid':
                button=mac.locator('[data-bt-calc^="mraid:"]')
                original_key=button.get_attribute('data-bt-calc')
                for wrong in [original_key+':ahead',original_key[:-1]+'2','mraid:73841:2001-01-02:3']:
                    button.evaluate('(b,k)=>b.dataset.btCalc=k',wrong)
                    expect(current).to_have_count(0)
                    button.evaluate('(b,k)=>b.dataset.btCalc=k',original_key)
                    expect(current).to_be_enabled()
            saved=mac.evaluate("localStorage.getItem('gachamon-save-v1')")
            current.tap()
            panel.locator('button[data-view^="map:"]').filter(has_text='Open Events on Mac').tap()
            panel.get_by_text(nav,exact=True).tap()
            expect(start).to_be_enabled()
            assert mac.evaluate("localStorage.getItem('gachamon-save-v1')")==saved
            assert 'private-fighter-' not in request(web,'/state')['body']
            if mode=='raid':
                ally=mac.locator('.rc-grp[data-raid-lend] img').first
                src=ally.get_attribute('src')
                ally.evaluate("el=>el.src='assets/pokemon/483.png'")
                expect(start).to_have_count(0)
                ally.evaluate('(el,s)=>el.src=s',src)
                expect(start).to_be_enabled()
            phone.once('dialog',lambda d:d.accept())
            start.tap()
            expect(phone.locator('#result')).to_have_text('Fight Requested')
            expect(start).to_have_count(0)
            assert mac.evaluate('fightClicks')==number
        print('PASS: Use Current Team for Pokéblock Boss, Shiny Raid and Mega Raid, including ally, stage and week checks')
        statebar.evaluate('(el,s)=>el.dataset.state=s',previous_state)
        print('PASS: Candy Factory Now team, no Apply, changed copies, forms, shiny, busy run and completed day')
        mac.evaluate("()=>localStorage.setItem('gachamon-save-v1',window.beforeEvents)")
        print('PASS: six event starts, explicit confirmation, matching teams, stages, attempts and duplicate copies')
        # End event start fixture
        mac.evaluate("""()=>{
          const panel=document.querySelector('#cc-panel'),nav=panel.querySelector('.cc-tabs');
          const hunt=document.createElement('button');
          hunt.dataset.tab='queue';hunt.textContent='Hunt';nav.append(hunt);
          hunt.onclick=e=>{
            e.stopPropagation();
            for(const b of nav.children)b.classList.toggle('cc-sel',b===hunt);
            panel.insertAdjacentHTML('afterbegin','<div data-risk>Rules</div>');
            const bar=panel.querySelector('.cc-statebar');
            bar.insertAdjacentHTML('beforeend','<button data-power data-label="false:Hunt queue">Play</button>');
            const body=panel.querySelector('.cc-body');
            body.innerHTML='<div class="cc-autocard"><div class="cc-mode"><button data-mode="off" class="cc-sel" aria-pressed="true">Off</button><button data-mode="queue">Queue</button></div></div><ol class="cc-q"></ol>';
            const list=body.querySelector('ol'),power=bar.querySelector('[data-power]');
            for (const [i,n] of ['Zekrom','Rayquaza'].entries())
              list.insertAdjacentHTML('beforeend','<li class="cc-qi" data-qi="'+i+'" title="private-detail"><button class="cc-grip">Move</button><span class="cc-qn"><b>shiny '+n+'</b><small>Elite · 1% catch per win</small></span><span class="cc-every"><span><b>'+(i?0:125)+'</b></span><small>Balls thrown</small></span></li>');
            list.onkeydown=e=>{
              const row=e.target.closest('li');
              if(e.key==='ArrowUp')list.insertBefore(row,row.previousElementSibling);
              else if(e.key==='ArrowDown')list.insertBefore(row.nextElementSibling,row);
              [...list.children].forEach((li,i)=>li.dataset.qi=i);
            };
            window.powerClicks=0;
            power.onclick=()=>{
              window.powerClicks++;
              const run=bar.dataset.state!=='good';
              bar.dataset.state=run?'good':'paused';
              body.querySelector('.cc-mode').classList.toggle('cc-paused',!run);
              for(const b of body.querySelectorAll('[data-mode]')){
                b.classList.toggle('cc-sel',b.dataset.mode==='queue');
                b.setAttribute('aria-pressed',String(b.dataset.mode==='queue'));
              }
              power.dataset.label=run?'true:Pause':'false:Resume';
            };
          };
        }""")
        phone.locator('[data-view=queue]').tap()
        expect(phone.locator('.queueRow').first).to_contain_text('1. Zekrom ✦')
        assert 'private-detail' not in dumps(request(web,'/state'))
        play=phone.get_by_role('button',name='Play Hunt Queue')
        assert play.count()==0
        mac.locator('[data-risk]').evaluate('e=>e.hidden=true')
        expect(play).to_be_enabled()
        phone.get_by_label('Move Rayquaza ✦ Up').tap()
        expect(phone.locator('.queueRow').first).to_contain_text('1. Rayquaza ✦')
        expect(phone.get_by_label('Move Rayquaza ✦ Up')).to_be_disabled()
        phone.get_by_label('Move Rayquaza ✦ Down').tap()
        expect(phone.locator('.queueRow').first).to_contain_text('1. Zekrom ✦')
        for w in [320,382,430]:
            phone.set_viewport_size({'width':w,'height':580})
            assert phone.evaluate('document.documentElement.scrollWidth<=innerWidth && document.querySelector("#panel").scrollWidth<=document.querySelector("#panel").clientWidth')
        phone.once('dialog',lambda d:d.dismiss())
        play.tap()
        assert mac.evaluate('window.powerClicks')==0
        for turn in range(2):
            phone.once('dialog',lambda d:d.accept())
            play.tap()
            pause=phone.get_by_role('button',name='Pause Hunt Queue')
            pause.wait_for()
            assert phone.locator('.queueMoves button').count()==0
            pause.tap()
            phone.get_by_text('Hunt Queue · Paused',exact=True).wait_for()
        assert mac.evaluate('window.powerClicks')==4
        print('PASS: Hunt queue priority, warning, cancel, play, pause and resume')

        for w in [320,382,430]:
            phone.set_viewport_size({'width':w,'height':580})
            assert phone.evaluate('document.documentElement.scrollWidth<=innerWidth')
        phone.set_viewport_size({'width':320,'height':580})
        updates='https://mac.test.ts.net:8443/updates'
        phone.goto(updates)
        phone.locator('#reload:enabled').wait_for()
        original=phone.locator('#installed').inner_text()
        assert phone.locator('#bridge').inner_text()==original
        phone.locator('#check').tap()
        phone.locator('#install').wait_for()
        assert phone.evaluate('document.documentElement.scrollWidth<=innerWidth')
        phone.once('dialog',lambda d:d.accept())
        phone.locator('#install').tap()
        phone.wait_for_url('https://mac.test.ts.net:8443/')
        phone.locator('main').get_by_text('Dialga ✦',exact=True).wait_for()
        assert 'Compatible' in phone.locator('#bridgeTitle').inner_text()
        phone.locator('#updatesLink').tap()
        assert 'No action needed' in phone.locator('#bridgeHint').inner_text()
        assert phone.evaluate('document.documentElement.scrollWidth<=innerWidth')
        phone.locator('#updateHistory summary').tap()
        phone.locator('#rollback').wait_for()
        expect(phone.locator('#serverVersion')).not_to_have_text(original)
        expect(phone.locator('#bridgeTitle')).to_contain_text(original)
        phone.once('dialog',lambda d:d.dismiss())
        phone.locator('#rollback').tap()
        expect(phone.locator('#serverVersion')).not_to_have_text(original)
        phone.once('dialog',lambda d:d.accept())
        phone.locator('#rollback').tap()
        phone.wait_for_url('https://mac.test.ts.net:8443/')
        phone.goto(updates)
        phone.locator('#rollback').wait_for()
        assert phone.locator('#installed').inner_text()==original
        print('PASS: phone update, mismatch and rollback')
        print('PASS: live synthetic bridge, dashboard, tab acknowledgement, 320/382/430px')
        phone.goto('https://mac.test.ts.net:8443/')
        phone.locator('#updatesLink').tap()
        phone.once('dialog',lambda d:d.accept())
        phone.locator('#install').tap()
        expect(phone.locator('#runUpdate')).to_have_text('Refresh Dashboard',timeout=12000)
        phone.locator('#runUpdate').tap()
        phone.locator('#updatesLink').tap()
        expect(phone.locator('#serverVersion')).not_to_have_text(original)
        phone.goto(updates)
        expect(phone.locator('#installed')).not_to_have_text(original)
        print('PASS: phone fallback after simulated Tailscale self connection failure')
        # Real location.reload, real sessionStorage and the packaged bridge.
        mac.add_init_script("""document.addEventListener('DOMContentLoaded',()=>{
          window.clicks=0;
          document.body.classList.add('titled');
          const kind=localStorage.getItem('screen');
          if(kind==='conflict')document.body.insertAdjacentHTML('beforeend','<div class="cl-modal">Two games found</div>');
          setTimeout(()=>{
            const title=document.createElement('div');title.className='title-fx';
            title.innerHTML='<div class="ti-menu"><button class="ti-go" disabled></button></div>';
            document.body.append(title);
            const b=title.querySelector('button');
            b.textContent=kind==='new'?'New Game':'Continue';
            b.onclick=()=>{window.clicks++;document.body.classList.remove('titled')};
            setTimeout(()=>b.disabled=false,300);
          },200);
        })""")
        script='const GM_xmlhttpRequest=r=>localReport(r.data).then(responseText=>r.onload({status:200,responseText}));'+request(local,'/mega-bridge.user.js')['body']
        mac.add_init_script("document.addEventListener('DOMContentLoaded',()=>{"+script+"\n})")
        phone.locator('#reload:enabled').wait_for(timeout=16000)
        for kind,expected in [('normal',1),('conflict',0),('new',0)]:
            mac.evaluate("kind=>localStorage.setItem('screen',kind)",kind)
            phone.once('dialog',lambda d:d.accept())
            with mac.expect_event('load',timeout=7500):
                phone.locator('#reload').tap()
            mac.wait_for_timeout(1700)
            assert mac.evaluate('window.clicks')==expected,kind
            assert mac.evaluate("sessionStorage.getItem('mega-remote.reload')") is None
        mac.evaluate("localStorage.setItem('screen','normal')")
        mac.reload()
        mac.wait_for_timeout(1400)
        assert mac.evaluate('window.clicks')==0
        print('PASS: one Continue after phone reload, no click on conflicts, New Game or manual reload')
        if phone_browser is not b: phone_browser.close()
        b.close()
finally:
    server.terminate()
    server.wait()
    scratch.cleanup()
