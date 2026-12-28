// Uses the same checked-in tier lists and recommendation functions as Dock.
const prep=new Set(),drafts={mine:[],battle:[]};
let listIndex=0,search='',limit=30,filter='all';
const nameOf=m=>m.n+(m.s?' ✦':'');
const describe=m=>'Lv '+m.l+' · '+ranks[m.r]+' · '+m.at;
function button(title,action){
  const b=node('button',title);b.onclick=action;return b;
}
function line(title,info,action){
  const row=node('div','');row.className='row';
  const left=node('div',title);if(info)left.append(node('small',info));
  row.append(left);
  if(action)row.append(action);
  return row;
}
function choice(labels,value,change){
  const s=node('select','');s.setAttribute('aria-label','List');
  labels.forEach((x,i)=>s.add(new Option(x,String(i))));
  s.value=String(value);s.onchange=()=>{limit=30;change(+s.value);display(true)};
  return s;
}
function drawPhone(main,tab,r,roster){
  if(!roster){main.append(node('p','Install Mac Bridge 0.2.1 and reload the game to load your list.'));return}
  const snap={...r,mons:roster};
  if(tab==='level'){
    main.append(node('h2','Rare Candy '+(r.rare??'?')+' · Exp. Candy Big '+(r.big??'?')));
    const keys=['all','team','rare','big'];
    main.append(choice(['All Pokémon','Prep & Team','Rare Candy','Exp. Candy Big'],keys.indexOf(filter),i=>filter=keys[i]));
    const plan=candyPlan(snap,prep).filter(x=>filter==='all'||(filter==='team'?x.priority<2:x.kind===filter));
    main.append(node('p','Prep first, then Team, then PC. Big estimates exclude partial XP. Inventory is budgeted across all filters.'));
    for(const {m,kind,threshold,need,ready} of plan.slice(0,limit)){
      const pin=button('Prep',()=>{if(prep.has(m.key))prep.delete(m.key);else prep.add(m.key);display(true)});
      pin.setAttribute('aria-pressed',prep.has(m.key));
      const step=kind==='big'?'≤ '+need+' Big → Lv '+threshold:need+' Rare → Lv 100';
      main.append(line(nameOf(m),describe(m)+' · '+step+' · '+(ready==null?'Check Bag':ready?'Ready':'Short'),pin));
    }
    more(main,plan);return;
  }
  if(tab==='mine'||tab==='battle'){
    const draft=drafts[tab],max=tab==='mine'?3:6;
    main.append(node('h2',(tab==='mine'?'Mining':'Battle')+' Draft · '+draft.length+' of '+max),
      node('p','Phone plan only. Check daily use and activity rules in game. Apply manually.'));
    for(const key of draft){
      const m=roster.find(x=>x.key===key);
      main.append(line(m?nameOf(m):'Unavailable',m?describe(m)+(m.home?'':' · Unavailable'):'',button('Remove',()=>{draft.splice(draft.indexOf(key),1);display(true)})));
    }
    const input=node('input','');input.type='search';input.placeholder='Search Your Pokémon';input.value=search;
    const matches=node('div','');
    function options(){
      matches.replaceChildren();
      const others=draft.map(k=>roster.find(x=>x.key===k)).filter(Boolean);
      const available=roster.filter(m=>m.home&&!others.some(o=>o.n===m.n)&&
        m.n.toLowerCase().includes(search.trim().toLowerCase())).sort((a,b)=>b.r-a.r||b.l-a.l);
      for(const m of available.slice(0,limit)){
        const add=button('Add',()=>{draft.push(m.key);display(true)});
        const mega=x=>/^(Mega|Primal) /.test(x.n);
        const conflicts=[['White Kyurem','Reshiram'],['Black Kyurem','Zekrom'],['White Kyurem','Black Kyurem']];
        add.disabled=draft.length>=max||others.some(o=>mega(o)&&mega(m)||conflicts.some(pair=>pair.includes(o.n)&&pair.includes(m.n)));
        matches.append(line(nameOf(m),describe(m),add));
      }
      if(available.length>limit)matches.append(button('Show More',()=>{limit+=30;options()}));
    }
    input.oninput=()=>{search=input.value;limit=30;options()};main.append(input,matches);options();return;
  }
  const group=lists[listIndex],t=group.t;
  main.append(choice(lists.map(x=>x.title),listIndex,i=>listIndex=i));
  const link=node('a',t.by+' · '+t.date+' · '+t.game);link.href=t.link;link.target='_blank';link.rel='noreferrer';
  main.append(link);
  const rows=recommendations(compareList(group,roster),tab);
  if(tab==='tiers')main.append(line('Tier · Pokémon','',node('span','Owned   Shiny')));
  for(const x of rows.slice(0,limit)){
    const m=tab==='rank'?x.ready:x.best;
    const detail=m?describe(m):x.alternate?'Other Form · '+nameOf(x.alternate):'Missing';
    const mark=has=>has?'✓':r.skipped?'?':'–';
    const end=node('span',tab==='rank'?'Rank '+ranks[m.r+1]:tab==='shiny'?'Target':'');
    if(tab==='tiers'){
      end.className='checks';
      for(const [key,yes] of [['Owned',x.owned],['Shiny',x.shiny]]){
        const b=node('b',mark(yes));b.setAttribute('aria-label',key+' '+mark(yes));end.append(b);
      }
    }
    main.append(line(x.tier+' · '+(m?nameOf(m):qualifies(x.n).join(' / ')),detail,end));
  }
  more(main,rows);
}
function more(main,rows){
  if(rows.length>limit)main.append(button('Show More · '+limit+' of '+rows.length,()=>{limit+=30;display(true)}));
  if(!rows.length)main.append(node('p','No matches'));
}
function renderPanel(last){
  const area=el('#panel');
  const scroll=area.scrollTop;
  area.replaceChildren();
  area.classList.toggle('battles',last?.view==='battle');
  if(!last)return;
  if(last.version===1){area.append(node('p','Update Mac Bridge to 0.2.1.'));return}
  const control=(item,title)=>{
    const b=node('button',title);b.dataset.view=item.action;b.dataset.lock=String(item.disabled);
    b.setAttribute('aria-pressed',item.selected);return b;
  };
  if(last.view==='mine'){
    area.append(button('Plan Mining Team',()=>selectTab('mine')));
    for(const bay of last.bays)area.append(line(bay.title+' · '+bay.state,bay.team.join(' • ')));
    if(!last.bays.length)area.append(node('p','No active teams visible in SeaL.'));
  }
  if(last.view==='battle'){
    const actions=node('div','');actions.className='battle-actions';
    const zoom=button(area.classList.contains('expanded')?'Compact':'Expand',()=>{
      const expanded=area.classList.toggle('expanded');
      zoom.textContent=expanded?'Compact':'Expand';
      if(expanded)area.scrollIntoView({block:'start'});
    });
    actions.append(button('Plan Battle Team',()=>selectTab('battle')),zoom);area.append(actions);
    for(const type of ['group:','region:']){
      const bar=node('div','');bar.className='options';
      for(const item of last.menu.filter(i=>i.action.startsWith(type)))bar.append(control(item,item.title));
      if(bar.childElementCount)area.append(bar);
    }
    for(const item of last.menu.filter(i=>i.action.startsWith('calc:'))){
      const card=node('article','');card.className='fight';
      const scores=item.scores;
      const head=line(item.title,item.subtitle,control(item,scores.length?'Recalc':'Calc'));
      card.append(head);area.append(card);
      if(scores.length){
        const pair=node('div','');pair.className='comparison';
        for(const [index,s] of scores.entries()){
          const group=node('div','');group.className='lineup';
          const odds=node('strong',s.score);
          const pct=parseFloat(s.score);
          odds.className=pct>=90?'high':pct>=60?'mid':'low';
          const heading=node('div','');heading.className='chance';heading.append(node('b',s.title),odds);
          group.append(heading);
          const facts=[s.wins.replace(/^(\d+)\/(\d+)$/,'$1 of $2'),s.time].filter(Boolean);
          if(facts.length)group.append(node('small',facts.join(' · ')));
          const team=node('div','');team.className='members';
          for(const [i,raw] of s.team.entries()){
            const m=member(raw,s.icons?.[i]);
            const cell=node('div','');cell.className='member';
            if(m.image)cell.append(m.image);
            const who=node('div',m.name);
            if(m.shiny)who.append(node('em',' ✦'));
            who.append(node('small',m.detail));cell.append(who);team.append(cell);
          }
          group.append(team);
          const offer=last.menu.find(m=>m.parent===item.action&&m.row===index&&m.action.startsWith('apply:'));
          if(offer){
            const apply=control(offer,'Apply');
            if(offer.borrowed){
              const tag=node('small','Borrowed');tag.className='borrowed';group.append(tag);
            }
            apply.dataset.confirm=(offer.borrowed?'Includes a borrowed Pokémon.\n':'')+'Replace the live team for '+item.title+' '+item.subtitle+' and save?\n\n'+s.team.join('\n');
            group.append(apply);
          }
          pair.append(group);
        }
        card.append(pair);
      }
      drawSim(card,last.menu,item.action,control);
    }
    for(const entry of last.menu.filter(i=>i.kind==='open'&&!last.menu.some(m=>m.action===i.parent))){
      area.append(node('h2',entry.subtitle));
      drawSim(area,last.menu,entry.parent,control);
    }
    if(!last.menu.some(i=>i.action.startsWith('calc:')))area.append(node('p','Select a supported battle category or check the Mac panel.'));
  }
  area.scrollTop=scroll;
}
function member(raw,id){
  const parts=raw.split(' · ');
  const name=parts[0].replace(/\s+Lv\.?\s*\d+.*$/i,'');
  const level=raw.match(/\bLv\.?\s*(\d+)/i)?.[1];
  const rank=raw.match(/\bRank\s+([IV]+)\b/i)?.[1];
  const shiny=id?.startsWith('s')||parts.includes('Shiny');
  let image=null;
  if(id&&pictures[id]){
    image=node('img','');image.alt='';image.src=pictures[id];
  }
  const detail=[level&&'Lv '+level,rank].filter(Boolean).join(' · ');
  return {name,detail,shiny,image};
}
function drawSim(area,menu,parent,control){
  const items=menu.filter(i=>i.parent===parent&&i.action.startsWith('sim:'));
  const open=items.find(i=>i.kind==='open');
  if(!open)return;
  const box=node('div','');box.className='sim';area.append(box);
  box.append(control(open,open.title));
  if(!open.selected)return;
  box.append(node('small',open.running?'Running · Simulation Only':'Simulation Only'));
  const stats=node('div','');stats.className='trial-stats';box.append(stats);
  for(const stat of open.stats)stats.append(node('div',stat));
  const headings={slot:'Trial Team',rank:'Rank',up:'Likes',dn:'Dislikes',take:'Choose Pokémon',use:'Try Training Plan'};
  if(open.progress)box.append(node('small',open.progress));
  let group,bar;
  for(const item of items){
    if(item===open||(item.kind==='use'&&open.training[item.trainingIndex]))continue;
    const key=headings[item.kind]||'';
    if(key!==group){
      group=key;
      if(key)box.append(node('h2',key));
      bar=node('div','');bar.className='options';box.append(bar);
    }
    const b=control(item,item.kind==='use'?item.title+' · '+item.subtitle:item.title);
    if(item.kind==='slot'||item.kind==='take'){
      bar.classList.add('slots');
      const m=member(item.title,item.icon);
      b.textContent='';
      if(m.image)b.append(m.image);
      const desc=node('div',m.name+(m.shiny?' ✦':''));
      if(m.detail)desc.append(node('small',m.detail));
      b.append(desc);b.title=item.title;
      b.setAttribute('aria-label',item.title);
      if(item.selected&&open.note)box.append(node('small',m.name+' · '+open.note));
      if(item.subtitle)b.append(node('small',item.subtitle));
    }
    if(item.kind==='rank'&&item.title==='0')b.textContent='—';
    if(item.kind==='full')b.textContent='Lv 100';
    if(item.kind==='find')b.textContent='Find What to Train';
    if(item.kind==='drop')b.textContent='Take Out';
    if(item.kind==='clear')b.textContent='Clear Trial';
    if(item.kind==='have')b.textContent='Stock Only';
    bar.append(b);
  }
  if(open.training.length)box.append(node('h2','Training Suggestions'));
  for(const [i,result] of open.training.entries()){
    const option=items.find(x=>x.kind==='use'&&x.trainingIndex===i);
    const row=line(result,'',option?control(option,option.selected?'Selected':'Try'):null);
    row.classList.add('training');
    box.append(row);
  }

}
