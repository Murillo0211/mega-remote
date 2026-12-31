function installPlanner(panel,arrows){
  const head=panel.querySelector('.cc-head');
  const toggle=document.createElement('button');
  toggle.type='button';
  toggle.id='mega-view';
  toggle.textContent='Mega';
  toggle.setAttribute('aria-expanded','false');
  toggle.setAttribute('aria-controls','mega-planner');
  head.insertBefore(toggle,head.querySelector('[data-set],[data-x]'));
  const host=document.createElement('div');
  host.id='mega-planner';
  head.after(host);
  const outer=document.createElement('style');
  outer.textContent=`
    #mega-dock #cc-panel #mega-view {flex:none;padding:0 10px;height:34px;cursor:pointer;border:1px solid #556381;border-radius:6px;background:#23314a;color:#b5dcff;font:600 14px system-ui}
    #mega-dock #cc-panel #mega-view[aria-expanded=true] {background:#f6c445;color:#171307}
    #mega-dock #cc-panel #mega-planner {display:none}
    #mega-dock #cc-panel[data-planning] > :is(.cc-status,.cc-tabs,.cc-qtop,.cc-dextop,.cc-body,.cc-pop,.cc-tip) {display:none!important}
    #mega-dock #cc-panel[data-planning] > #mega-planner {display:flex;min-height:180px;flex:1;flex-direction:column}
    #mega-dock #cc-panel[data-planning] > .cc-risk:not([hidden]) {order:-1}
  `;
  document.head.append(outer);
  const root=host.attachShadow({mode:'open'});
  root.innerHTML=`<style>
    :host{font:14px/1.35 system-ui;color:#eef1f8;background:#0e121c;text-align:left}
    *{box-sizing:border-box}
    nav,.bar,.row{display:flex;align-items:center;gap:6px}
    nav{padding:6px;gap:3px;background:#121726}
    button,select{min-width:0;font:600 13px system-ui;background:#222b40;color:#cddaf1;border:1px solid #34405b;border-radius:6px;padding:6px;min-height:34px;cursor:pointer}
    nav button{flex:auto;padding:4px}
    button[aria-pressed=true]{background:#43371c;color:#ffda70;border-color:#bb943d}
    select{flex:1;font-size:16px;width:100%}
    .bar{padding:4px 8px;justify-content:space-between}
    main{min-height:0;flex:1;overflow:auto;padding:0 9px 9px;touch-action:pan-y}
    .row{padding:8px 0;border-bottom:1px solid #262e44;justify-content:space-between;overflow-wrap:anywhere}
    .row>div{min-width:0}.row button{flex:none}
    small,details,p{display:block;font:12px/1.45 system-ui;color:#b1bfd6;margin:3px 0}
    .value{max-width:46%;text-align:right;color:#97d6ff}
    i{font:700 14px system-ui;color:#f6c445;min-width:26px}
    .ok{color:#81dfaa}.warn{color:#ffd375}summary{padding:7px 0;cursor:pointer}
    a{color:#98d6ff}b{font-weight:650}.grow{flex:1}
    #gap{display:none}
    @media(max-width:1199px){#gap{display:block;font-size:14px;max-width:98px}}
    .checks{display:grid;grid-template-columns:repeat(2,46px);text-align:center;flex:none}
    .checks span{font:700 18px/24px system-ui;color:#8592a8}
    .checks .owned{color:#81dfaa}.checks .shiny{color:#ffda70}
    .bothRanks{color:#ffda70;font-weight:600}
    .copyStats{color:#a8ddff;font-weight:650;font-variant-numeric:tabular-nums;white-space:nowrap}
    .copyStar{color:#ffda70}
    .row.tierDone{display:grid;grid-template-columns:26px minmax(0,1fr) auto;gap:3px 6px}
    .row.tierDone>:not(.completion){opacity:.76}
    .completion{grid-column:1/-1;display:flex;justify-content:center;background:linear-gradient(90deg,transparent,#357858,transparent) center/100% 1px no-repeat}
    .completion strong{border:1px solid #47cc8d;border-radius:5px;background:#103629;color:#8affc1;padding:2px 12px;font:750 11px/15px system-ui;letter-spacing:1.25px}
    .tierDetails{grid-column:1/-1;display:flex;flex-wrap:wrap;gap:1px 7px;justify-content:space-between}
    .tierDetails small{font-size:12px;margin:0}
    i.singleRank{color:#b1bfd6}
    .gemChoice{position:relative;display:block;background:#222b40;border:1px solid #34405b;border-radius:6px;padding:2px 17px 2px 7px;color:#cddaf1;font:600 13px/15px system-ui}
    .gemChoice:after{content:'⌄';position:absolute;right:6px;top:7px;pointer-events:none}
    .gemChoice:focus-within{outline:2px solid #98d6ff}
    .gemChoice select{position:absolute;inset:0;height:100%;opacity:0}
    .tierHead{display:flex;justify-content:space-between;position:sticky;top:0;background:#171f30;color:#cddaf1;font:600 12px/26px system-ui}
    #more{margin-top:6px;width:100%}
    .guide,.guide label,.guide span{display:flex;align-items:center;gap:3px}
    .guide{justify-content:space-between;font:12px system-ui;color:#cddaf1;flex-wrap:wrap;margin:0 9px}
    .guide[hidden]{display:none}
    .guide label{min-height:34px;cursor:pointer;font-weight:600}
    .guide input{width:17px;height:17px;accent-color:#86ceff;margin:0 2px 0 0}
    @media(max-width:355px){nav button{font-size:12px;padding:2px}.row{font-size:13px}}
  </style>
  <nav aria-label="Mega"><button data-tab="candy">Leveling</button><button data-tab="rank">Rank Up</button><button data-tab="shiny">Shiny</button><button data-tab="tiers">Tiers</button></nav>
  <div class="bar"><div class="grow" id="filters"></div><select id="gap" aria-label="Gear Toolbar Spacing">
    <option value="off">Gear Off</option><option value="compact">Compact</option>
    <option value="normal">Gear</option><option value="extra">Extra</option>
  </select><button id="refresh">Refresh</button></div>
  <div class="guide" hidden><label><input id="arrows" type="checkbox">Arrows</label></div>
  <main></main>`;
  const get=q=>root.querySelector(q),main=get('main'),filters=get('#filters');
  const guide=get('.guide'),showArrows=get('#arrows');
  showArrows.checked=arrows.enabled;
  showArrows.onchange=()=>arrows.setEnabled(showArrows.checked);
  for(const [kind,text] of [['level','Train'],['candy','Rare Candy'],['rank','Rank Up']]){
    const item=document.createElement('span');
    item.append(arrows.icon(kind),text);guide.append(item);
  }
  // A manual override also works when Gear requests a desktop user agent.
  const gap=get('#gap'),key='mega-dock-toolbar-v1';
  const ios=/iPhone|iPod|iPad/i.test(navigator.userAgent)||
    (navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
  gap.value=ios?'normal':'off';
  try{
    const saved=localStorage.getItem(key);
    if(Array.from(gap.options).some(o=>o.value===saved))gap.value=saved;
  }catch{}
  function applyGap(){
    if(gap.value==='off')delete document.body.dataset.gearGap;
    else document.body.dataset.gearGap=gap.value;
  }
  applyGap();
  gap.onchange=()=>{
    applyGap();
    try{localStorage.setItem(key,gap.value)}catch{}
  };
  const prep=new Set();
  let tab='candy',group=0,filter='all',snapshot,limit=25,rows=[];
  const esc=v=>String(v).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
  const who=m=>esc(m.n)+(m.s?' ✦':'');
  const info=m=>'Lv '+m.l+' · '+ranks[m.r]+' · '+m.at;
  const select=(label,options,active)=>'<select aria-label="'+label+'">'+options.map(([v,n])=>
    '<option value="'+v+'" '+(v===active?'selected':'')+'>'+esc(n)+'</option>').join('')+'</select>';
  function candyRow({m,need,kind,ready,threshold},index){
    const pinned=prep.has(m.key);
    const action=kind==='big'?'≤ '+need+' Big':'Use '+need+' Rare';
    const result=kind==='big'?(ready?'Lv '+threshold+' → Rare':'Train to Lv '+threshold):'Lv 100';
    const status=ready===null?'Check Bag':ready?'Ready':'Short';
    return `<div class="row"><div class="grow"><b>${who(m)}</b><small>${info(m)}</small></div>
      <div class="value"><b>${!ready&&kind==='rare'?need+' Rare':action}</b>
      <small class="${ready?'ok':'warn'}">${status} · ${result}</small></div>
      ${m.key==null?'':`<button data-prep="${index}" aria-label="Prep ${who(m)}" aria-pressed="${pinned}">Prep</button>`}</div>`;
  }
  function check(label,has){
    const status=has?'Yes':snapshot.skipped?'Unknown':'No';
    const mark=has?'✓':snapshot.skipped?'?':'–';
    return `<span role="img" aria-label="${label} · ${status}" class="${has?label.toLowerCase():''}">${mark}</span>`;
  }
  function tierRow(x){
    const m=tab==='rank'?x.ready:x.best;
    const done=tab==='tiers'&&x.done;
    const label=esc(m?m.n:qualifies(x.n).join(' / '));
    const name=label+(m?.s?' <span class="copyStar" role="img" aria-label="Shiny">✦</span>':'');
    const extra=m?`<span class="copyStats">${tierProgress(m,ranks)}</span> · ${esc(m.at)}`:
      x.alternate?'Other Form · '+who(x.alternate):'Missing';
    const action=tab==='rank'?'Next Rank '+ranks[m.r+1]:tab==='shiny'?'Shiny Target':esc(x.label);
    const checks=tab==='tiers'&&snapshot;
    const gameNames=qualifies(x.n);
    const alias=!x.gem&&(gameNames.length>1||gameNames[0]!==x.n);
    const cross=x.gem?'<small class="'+(x.gem.both?'bothRanks':'')+'">'+esc(gemDetail(x.gem))+'</small>':'';
    const details=`<small>${extra}${checks&&!x.tier.startsWith('#')?' · '+action:''}</small>
      ${cross}${alias?'<small>Guide · '+esc(x.n)+'</small>':''}`;
    return `<div class="row${done?' tierDone':''}"><i class="${x.gem&&!x.gem.both?'singleRank':''}">${x.tier}</i>
      <div class="grow"><b>${name}</b>${done?'':details}</div>
      ${checks?'<div class="checks">'+check('Owned',x.owned)+check('Shiny',x.shiny)+'</div>':'<div class="value">'+action+'</div>'}
      ${done?'<div class="completion"><strong>COMPLETE</strong></div><div class="tierDetails">'+details+'</div>':''}</div>`;
  }
  function draw(reset=true){
    if(reset){main.scrollTop=0;limit=25}
    for(const b of root.querySelectorAll('[data-tab]'))b.setAttribute('aria-pressed',b.dataset.tab===tab);
    const candy=tab==='candy',g=lists[group],t=g.t;
    guide.hidden=!candy;
    filters.innerHTML=candy?select('Leveling Filter',[['all','All Pokémon'],['active','Prep & Team'],['rare','Rare Candy'],['big','Exp. Candy Big']],filter):
      select('Tier List',lists.map((v,i)=>[i,v.title]),group);
    if(!candy&&g.pool){
      const label=document.createElement('label');
      label.className='gemChoice';
      const [rarity,activity]=g.title.split(' · ');
      label.append(rarity,document.createElement('br'),activity,filters.firstElementChild);
      filters.append(label);
    }
    if(!snapshot&&tab!=='tiers'){
      main.innerHTML='<p class="warn">List unavailable. Open your game and tap Refresh.</p>';return;
    }
    let top='',notes='';
    if(candy){
      const plan=candyPlan(snapshot,prep);
      rows=plan.filter(x=>filter==='all'||(filter==='active'?x.priority<2:x.kind===filter));
      top=`<small>Rare Candy <b>${snapshot.rare??'?'}</b> · Exp. Candy Big <b>${snapshot.big??'?'}</b> · ${rows.length} to Level</small>`;
      notes='Tap Prep to prioritize a copy for this session. Prep first, then Team, then PC. Each group uses the fewest candies first. Ready reserves a full step in the estimate across all filters. Short means train or collect more. For leveling at Giant Chasm, Unova Chapter 18, destryyy’s Dec 9 plan uses Lv 100 Rank V Dialga with five trainees and Auto Switch Off. No items are spent. Big is an upper estimate to the switch level, ignoring partial XP. Recheck after leveling. Destryyy · Dec 18 · Tracker XP v0.6.331 · 810,000 XP per Big.';
    }else{
      rows=recommendations(compareList(g,snapshot?.mons||[]),tab);
      const credit=esc(guideCredit(t));
      const source=t.link?`<a href="${esc(t.link)}" target="_blank" rel="noreferrer">${credit}</a>`:credit;
      top=`<small>${source} · ${rows.length} listed</small>`;
      notes=g.pool?esc(gemNotes(g)):esc(t.what)+' · '+esc(t.setup)+'. Guide order preserved.';
      notes+=' '+tierCopyNote;
      notes+=' Rank Up shows available Lv 100 copies below V. Check materials in game. Shiny targets are missing recommended forms. Some require evolution or special events. Check availability in game. D and F appear only under Tiers.';
      if(!snapshot)top+='<p>Guide only · Collection unavailable</p>';
    }
    if(snapshot?.skipped)top+='<p class="warn">'+snapshot.skipped+' unreadable. Check missing forms in game.</p>';
    if(tab==='tiers'&&snapshot){
      top+='<div class="tierHead"><span>Tier · Pokémon</span><div class="checks"><b>Owned</b><b>Shiny</b></div></div>';
      notes=tierDoneNote+' Owned includes any matching copy, including shiny. Shiny requires a matching shiny copy. '+notes;
    }
    const empty=candy?'No Pokémon to level in this filter.':tab==='rank'?'No matching Lv 100 Pokémon to rank up.':'No missing shiny targets in this list.';
    main.innerHTML=top+(rows.slice(0,limit).map(candy?candyRow:tierRow).join('')||'<p>'+empty+'</p>')+
      (limit<rows.length?'<button id="more">Show More · '+limit+' of '+rows.length+'</button>':'')+
      '<details><summary>How It Works</summary>'+notes+'</details>';
    if(!snapshot)for(const el of main.querySelectorAll('.row .grow small:first-of-type'))el.remove();
  }
  function refresh(){
    snapshot=null;
    try{snapshot=collection(JSON.parse(localStorage.getItem('gachamon-save-v1')))}catch{}
    draw();
  }
  function close(){
    panel.removeAttribute('data-planning');
    toggle.textContent='Mega';toggle.setAttribute('aria-expanded','false');
    snapshot=null;rows=[];main.replaceChildren();
  }
  toggle.onclick=e=>{
    e.stopPropagation();
    if(panel.hasAttribute('data-planning'))return close();
    panel.setAttribute('data-planning','');
    toggle.textContent='SeaL';toggle.setAttribute('aria-expanded','true');
    refresh();
  };
  head.querySelector('[data-set]')?.addEventListener('click',close);
  root.addEventListener('click',e=>{
    e.stopPropagation();
    const b=e.target.closest('button');
    if(!b)return;
    if(b.dataset.tab){tab=b.dataset.tab;refresh()}
    else if(b.id==='refresh')refresh();
    else if(b.id==='more'){limit+=25;draw(false)}
    else if(b.dataset.prep!=null){
      const key=rows[+b.dataset.prep].m.key;
      if(prep.has(key))prep.delete(key);else prep.add(key);
      draw(false);
    }
  });
  filters.onchange=e=>{
    if(tab==='candy')filter=e.target.value;else group=+e.target.value;
    refresh();
  };
  return close;
}
