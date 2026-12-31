"""Offline layout check. Pass the public game stylesheet and SeaL src/290-style.js."""
from pathlib import Path
from sys import argv
from playwright.sync_api import sync_playwright

game = Path(argv[1]).read_text()
tool = Path(argv[2]).read_text().split('const CSS = `')[1].split('`;')[0]
tool = tool.replace('${TABS.length}', '7').replace('${PHONE}', '(max-width: 640px)')
addon = Path(__file__).with_name('sea-dock.user.js').read_text()
markup = '''<meta name="viewport" content="width=device-width,initial-scale=1">
<div id="app"><div class="topbar">Game Header</div>
<aside class="side-panel"><div class="side-nav"><button>Game Menu</button></div></aside>
<main style="min-height:1500px"><button id="play">Game Control</button></main></div>'''
controls = '''<button id="cc-btn" style="left:90px;top:180px">+</button>
<div id="cc-panel" style="left:100px;top:260px;height:800px;z-index:100001">
<button class="cc-grab"></button><div class="cc-head"><b class="cc-title">PokeCatch Tools</b>
<span class="cc-gap"></span><button class="cc-iconbtn" data-x>×</button></div>
<div class="cc-status">Ready</div><nav class="cc-tabs">''' + ''.join(
    '<button><span>Tab</span></button>' for i in range(7)) + '''</nav>
<div class="cc-body"><div style="height:900px">Panel Content</div></div>
<button class="cc-resize"></button></div>'''

def check_arrows(p):
    # Six portraits of the same species. Intentionally unrelated to the saved roster.
    p.evaluate("""()=>{
      const ranks=['','I','II','III','IV','V'],levels=[97,90,84,78,72,66];
      const slots=levels.map((l,i)=>{
        const portrait='<span class="sprbox"><img alt="Dialga"></span>'+
          (i?'<span class="rk-n">'+ranks[i]+'</span>':'');
        return '<div class="slot filled">'+portrait+'<span class="lv">Lv. '+(l-1)+' · Move</span></div>';
      }).join('');
      const rail=slots.replaceAll('slot filled','tr-row').replaceAll('class="lv"','class="tr-lv"');
      const app=document.querySelector('#app > main');
      app.insertAdjacentHTML('afterbegin','<div class="team-slots" id="team-slots">'+slots+'</div>'+
        '<div style="position:relative;height:390px"><div class="team-rail" id="team-rail">'+rail+'</div></div>'+
        '<div id="evt-team" class="team-slots">'+slots+'</div><div class="team-mini">'+slots+'</div>'+
        '<div class="pc-cell">'+slots+'</div>');
      window.setLevels=a=>document.querySelectorAll('#team-slots .lv,#team-rail .tr-lv')
        .forEach((el,i)=>el.firstChild.data='Lv '+a[i%6]);
    }""")
    def wait(kind,n):
        p.wait_for_function("([k,n])=>document.querySelectorAll('.md-arrows [data-arrow='+k+']').length===n",arg=[kind,n])
    wait('level',12)
    assert p.locator('#evt-team .md-arrows,.team-mini .md-arrows,.pc-cell .md-arrows').count()==0
    assert p.locator('.md-arrows svg').evaluate_all("all=>all.every(s=>getComputedStyle(s).pointerEvents==='none')")
    p.evaluate('setLevels([97,90,84,78,72,66])')
    wait('candy',12)
    p.evaluate("""()=>{
      const first=document.querySelector('#team-rail .md-arrows svg');
      first.parentNode.insertAdjacentHTML('afterend','<span class="mega-rail mega-mark">'+first.outerHTML+'</span>');
    }""")
    wait('candy',11)
    p.evaluate("document.querySelector('.mega-rail').remove()")
    wait('candy',12)
    p.evaluate('setLevels([100,100,100,100,100,100])')
    wait('rank',10)
    assert p.locator('.md-arrows svg').count()==10
    p.evaluate("""()=>{
      document.querySelector('#team-rail .tr-row').classList.add('lv-capped');
      document.querySelector('#team-rail .rk-n').textContent='?';
      document.querySelector('#team-slots .lv').textContent='—';
      document.querySelector('#team-slots .sprbox img').remove();
    }""")
    wait('rank',7)
    p.evaluate("""()=>{
      const rail=document.querySelector('#team-rail');
      rail.replaceWith(rail.cloneNode(true));
      setLevels([22,90,84,78,72,66]);
    }""")
    wait('candy',9)
    p.locator('#cc-btn').tap()
    p.locator('#mega-view').tap()
    p.locator('#mega-planner [data-tab=candy]').tap()
    p.locator('#arrows').uncheck()
    wait('candy',0)
    assert p.evaluate("localStorage.getItem('mega-dock-arrows-v1')")=='off'
    p.locator('#arrows').check()
    wait('candy',9)

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path='/usr/bin/chromium')
    for width, height in [(320,568),(382,580),(430,820),(844,390),(1200,700),(1440,900)]:
        p = browser.new_page(viewport=dict(width=width,height=height),is_mobile=width<1000,has_touch=True)
        if width in (320,382,430,844):
            p.add_init_script("Object.defineProperty(navigator,'userAgent',{get:()=> 'iPhone'})")
        p.set_default_timeout(3000)
        p.route('**/*', lambda route: route.abort())
        p.route("https://fixture.test/",lambda r:r.fulfill(content_type="text/html",body=markup))
        p.goto("https://fixture.test/")
        p.evaluate("""() => localStorage.setItem('gachamon-save-v1', JSON.stringify({
          mons:[{uid:'A',id:483,level:98},{uid:'B',id:250,level:100,rank:2,shiny:true},
                {uid:'C',id:484,level:99},{uid:'D',id:3,level:66,rank:3}],
          team:['A'], items:{'rare-candy':2,'exp-candy-big':3}
        }))""")
        before=p.evaluate("JSON.stringify(localStorage)")
        p.add_style_tag(content=game+'\n'+tool)
        if width == 382:
            p.add_script_tag(content=addon)
        p.evaluate("""html=>{
          document.querySelector('#app').insertAdjacentHTML('beforeend',html);
          const panel=document.querySelector('#cc-panel');
          document.querySelector('#cc-btn').onclick=()=>panel.classList.add('cc-open');
          document.querySelector('[data-x]').onclick=()=>panel.classList.remove('cc-open');
        }""",controls)
        p.add_script_tag(content=addon)
        assert p.locator('#mega-dock').count()==1
        def check(selector,wide):
            dock=p.locator(selector).bounding_box()
            gamebox=p.locator('#app > main').bounding_box()
            assert dock and dock['x']>=0 and dock['x']+dock['width']<=p.viewport_size['width']+.1,dock
            if wide:
                assert gamebox['x']+gamebox['width']<=dock['x'],(gamebox,dock)
            else:
                assert gamebox['y']>=dock['y']+dock['height'],(gamebox,dock)
            assert p.evaluate("document.documentElement.scrollWidth<=innerWidth")
        check('#cc-btn',width>=1200)
        if width<=640:
            assert p.locator('.side-nav button').bounding_box()['y']+p.locator('.side-nav button').bounding_box()['height']<=height-104
        if width==844:
            assert p.locator('#cc-btn').bounding_box()['y']>=88
        if width>=1200:
            assert p.locator('body').get_attribute('data-gear-gap') is None
        p.locator('#cc-btn').tap()
        p.locator('#mega-dock[data-open]').wait_for()
        check('#cc-panel',width>=1200)
        assert p.locator('.cc-body').evaluate('(el)=>{el.scrollTop=100;return el.scrollTop===100}')
        p.locator('#mega-view').tap()
        assert not p.locator('.cc-body').is_visible()
        assert 'Dialga' in p.locator('.row').first.inner_text()
        assert 'Short' in p.locator('.row').nth(1).inner_text()
        p.locator('[data-prep]').nth(1).tap()
        assert 'Palkia' in p.locator('.row').first.inner_text()
        assert p.locator('#mega-planner main').evaluate("e=>e.scrollWidth<=e.clientWidth")
        p.locator('#mega-planner [data-tab=rank]').tap()
        assert 'Ho-Oh' in p.locator('.row').first.inner_text()
        p.locator('#mega-planner [data-tab=shiny]').tap()
        assert 'Ho-Oh' not in p.locator('#mega-planner main').inner_text()
        p.locator('#mega-planner [data-tab=tiers]').tap()
        def marks(name):
            row=p.locator('#mega-planner .row').filter(has_text=name).first
            return row.locator('.checks span').all_text_contents()
        assert marks('Ho-Oh')==['✓','✓']
        assert marks('Dialga')==['✓','–']
        assert marks('White Kyurem')==['–','–']
        assert p.locator('.row').filter(has_text='Ho-Oh').first.locator('.copyStats').inner_text()=='Lv 100 · Rank II'
        assert p.locator('.row').filter(has_text='Dialga').first.locator('.copyStats').inner_text()=='Lv 98 · Unranked'
        # A maxed regular copy alone must not earn completion. Add and remove a matching shiny.
        p.evaluate("""()=>{
          const s=JSON.parse(localStorage.getItem('gachamon-save-v1'));
          s.mons.push({id:55501,uid:'zen',level:100,rank:5,shiny:true},
            {id:589,uid:'regular',level:100,rank:5});
          localStorage.setItem('gachamon-save-v1',JSON.stringify(s));
        }""")
        p.locator('#filters select').select_option(label='Uncommon · Underground')
        done=p.locator('#mega-planner main .tierDone')
        assert done.count()==1 and 'Darmanitan (Zen Mode)' in done.inner_text()
        assert done.locator('.completion strong').inner_text()=='COMPLETE'
        assert done.locator('.copyStats').inner_text()=='Lv 100 · Rank V'
        assert marks('Darmanitan')==['✓','✓'] and marks('Escavalier')==['✓','–']
        assert done.evaluate("""row=>{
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
        assert p.locator('#mega-planner main .row').first.evaluate("""row=>{
          const style=getComputedStyle(row.querySelector('.grow'));
          return style.opacity==='1' && style.filter==='none';
        }""")
        p.evaluate("v=>localStorage.setItem('gachamon-save-v1',JSON.parse(v)['gachamon-save-v1'])",before)
        p.locator('#refresh').tap()
        assert done.count()==0
        if width==382:
            p.evaluate("""()=>{
              const s=JSON.parse(localStorage.getItem('gachamon-save-v1'));
              s.mons.push({id:376,uid:'roy',level:100,rank:4},
                {id:376,uid:'gold',level:58,rank:1,shiny:true});
              localStorage.setItem('gachamon-save-v1',JSON.stringify(s));
            }""")
            p.locator('#filters select').select_option(label='Rare · Underground')
            meta=p.locator('.row').filter(has_text='Metagross').first
            assert marks('Metagross')==['✓','✓']
            assert meta.locator('.copyStats').inner_text()=='Lv 58 · Rank I'
            assert meta.locator('.copyStar').count()==1
            p.locator('#mega-planner [data-tab=rank]').tap()
            assert 'Metagross' not in p.locator('#mega-planner main').inner_text()
            p.evaluate("v=>localStorage.setItem('gachamon-save-v1',JSON.parse(v)['gachamon-save-v1'])",before)
            p.locator('#mega-planner [data-tab=tiers]').tap()
            assert marks('Metagross')==['–','–']
            assert meta.locator('.copyStats').count()==0
        assert p.locator('#mega-planner main').evaluate("e=>e.scrollWidth<=e.clientWidth")
        for title,first,both in [('Rare · Underground','Metagross','Elite V #3'),
                                 ('Rare · Elite V','Rampardos','Underground #3'),
                                 ('Uncommon · Underground','Escavalier','Elite V #1'),
                                 ('Uncommon · Elite V','Rhyperior','Underground #8')]:
            p.locator('#filters select').select_option(label=title)
            assert first in p.locator('#mega-planner .row').first.inner_text()
            assert 'destryyy · v0.6.41' in p.locator('#mega-planner main').inner_text()
            assert both in p.locator('#mega-planner .bothRanks').inner_text()
            assert p.locator('#mega-planner .row').count()==8
            assert not p.locator('#mega-planner main a').count()
            assert p.locator('#mega-planner main').evaluate("e=>e.scrollWidth<=e.clientWidth")
            assert p.locator('#filters').evaluate("e=>e.scrollWidth<=e.clientWidth")
        p.locator('#filters select').select_option(label='Underground · Max Out First')
        assert marks('Ho-Oh')==['✓','✓']
        assert 'Ho-Oh' in p.locator('.row').first.inner_text()
        assert p.locator('#mega-planner main').evaluate("e=>e.scrollWidth<=e.clientWidth")
        if width==382:
            gap=p.locator('#gap')
            assert gap.input_value()=='normal'
            for setting,padding in [('off',4),('compact',76),('extra',132),('normal',108)]:
                gap.select_option(setting)
                assert p.locator('.side-nav').evaluate("e=>parseInt(getComputedStyle(e).paddingBottom)")==padding
            assert p.evaluate("localStorage.getItem('mega-dock-toolbar-v1')")=='normal'
            p.evaluate("localStorage.removeItem('mega-dock-toolbar-v1')")
            p.set_viewport_size(dict(width=844,height=390))
            assert p.locator('.cc-head').bounding_box()['y']>=88
            p.set_viewport_size(dict(width=382,height=580))
        p.locator('#mega-view').tap()
        assert p.locator('.cc-body').is_visible()
        assert before==p.evaluate("JSON.stringify(localStorage)")
        p.locator('#play').tap()
        p.locator('.side-nav button').tap()
        p.evaluate('scrollTo(0,0)')
        if width==382:
            p.set_viewport_size(dict(width=1350,height=800))
            check('#cc-panel',True)
            p.set_viewport_size(dict(width=382,height=580))
            check('#cc-panel',False)
        p.locator('[data-x]').tap()
        p.locator('#cc-btn').wait_for()
        check('#cc-btn',width>=1200)
        if width in (382,1440):
            check_arrows(p)
            assert p.evaluate("v=>JSON.parse(v)['gachamon-save-v1']===localStorage.getItem('gachamon-save-v1')",before)
        p.evaluate("document.querySelector('#cc-panel').remove()")
        p.wait_for_function("!document.body.hasAttribute('data-mega-space')")
        assert p.locator('.md-arrows').count()==0
        print('PASS',width,height)
        p.close()
    browser.close()
