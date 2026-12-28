// Only visible labels and current team summaries. Never copy raw page markup.
const findAll=(root,q)=>Array.from(root?.querySelectorAll?.(q)||[]);
const label=el=>(el?.textContent||'').trim().slice(0,70);
const pics=(root,q)=>findAll(root,q).slice(0,6).map(p=>p.title.split(' · ').filter((s,i)=>!i||/^(Lv\.? ?\d+|Shiny|Rank [IV]+)$/i.test(s)).join(' · ').slice(0,70));
let offers=new Map();
function panelData(panel,view){
  portraits={};portraitSize=0;
  const next=new Map();
  const menu=[];
  const add=(type,btn,value)=>{
    const action=type+':'+value;
    if(!permitted(action))return;
    const item={action,title:label(btn),selected:btn.classList.contains('cc-sel'),disabled:btn.disabled,btn};
    if(type==='calc'){
      const card=btn.closest('.cc-bt');
      const name=card?.querySelector('.cc-btname');
      if(!name)return;
      item.title=label(name.querySelector('b'));
      item.subtitle=label(name.querySelector('small'));
      item.scores=findAll(card,'.cc-btg .cc-btk').filter(k=>k.querySelector('.cc-btpct')).slice(0,4).map(k=>({
        title:label(k.querySelector('.cc-btl')),score:label(k.querySelector('.cc-btpct')),
        wins:label(k.querySelector('.cc-btof')),time:label(k.querySelector('.cc-btt')),
        icons:findAll(k.nextElementSibling,'.cc-pic[title]').slice(0,6).map(portrait),
        team:pics(k.nextElementSibling,'.cc-pic[title]')
      }));
    }
    menu.push(item);
    if(type==='calc'){
      const card=btn.closest('.cc-bt');
      if(card.querySelector('.cc-btc.cc-btlo'))return;
      // SeaL toggles queue membership. Only expose the add direction for a
      // matching Elite shiny catch card, never a generic Dex or run control.
      const catchId=/^elite:([1-9]\d*):c2$/.exec(value)?.[1];
      if(catchId&&item.title){
        const header=btn.closest('.cc-bth');
        const adds=findAll(header,':scope > button.cc-qadd[data-cx-add]');
        const plus=adds[0],pressed=plus?.getAttribute('aria-pressed');
        if(adds.length===1&&plus.dataset.cxAdd===catchId&&visible(plus)&&
           ['true','false'].includes(pressed)&&plus.classList.contains('cc-in')===(pressed==='true')&&
           findAll(panel,'button[data-cx-add="'+catchId+'"]').length===1){
          const selected=pressed==='true';
          const disabled=selected||plus.disabled||panel.querySelector('.cc-statebar')?.dataset.state!=='off';
          const stamp=JSON.stringify(['hunt',action,item.title,item.subtitle,selected,disabled]);
          const token=offers.get(stamp)||'hunt:'+crypto.randomUUID();
          next.set(stamp,token);
          menu.push({action:token,title:'Hunt',parent:action,selected,disabled,btn:plus});
        }
      }
      // Only the ordinary Best row. Exclude move bans, trained teams and restore.
      const picks=findAll(card,'.cc-btg > .cc-bte > button[data-bt-apply]:not([data-bt-which]):not([data-bt-bans])');
      const pick=picks[0],team=pick?.parentElement.previousElementSibling;
      if(picks.length!==1||pick.disabled||btn.disabled||pick.dataset.btApply!==value||
        !team?.matches('.cc-ugsp')||!team.previousElementSibling?.matches('.cc-btk'))return;
      const row=findAll(card,'.cc-btg .cc-btk').filter(k=>k.querySelector('.cc-btpct')).indexOf(team.previousElementSibling);
      if(!item.scores[row]?.team.length)return;
      const borrowed=Array.from(team.querySelectorAll('.cc-pic[title]')).some(p=>/lent|borrow/i.test(p.title)||p.querySelector('.cc-lentb'));
      const stamp=JSON.stringify([value,item.title,item.subtitle,item.scores.map(s=>[s.team,s.score]),row,borrowed]);
      const token=offers.get(stamp)||'apply:'+crypto.randomUUID();
      next.set(stamp,token);
      menu.push({action:token,title:'Apply',borrowed,parent:action,row,disabled:false,btn:pick});
    }
  };
  if(view==='battle'){
    for(const b of findAll(panel,'button[data-bt-view]'))add('group',b,b.dataset.btView);
    for(const b of findAll(panel,'button[data-bt-reg]'))add('region',b,b.dataset.btReg);
    for(const b of findAll(panel,'.cc-bth button[data-bt-calc]'))add('calc',b,b.dataset.btCalc);
  }
  fightOffer(menu);
  addSimulation(view==="battle"?panel:null,menu);
  const bays=[];
  if(view==='mine')for(const bay of findAll(panel,'.cc-ugbay')){
    const team=pics(bay,'.cc-ugmem[title]');
    if(team.length||label(bay.querySelector('.cc-ugd'))==='Free')bays.push({title:label(bay.querySelector('.cc-ughd > b:first-child')),
      state:label(bay.querySelector('.cc-ugd')),team});
  }
  offers=next;
  return {menu,bays};
}

// Keep SeaL's Pokémon IDs on the Mac. Invalidate all old targets if the
// selected fight, slot, options, or picker order changes between reports.
let simSignature='',simGeneration=0;
function addSimulation(panel,menu){
  const controls=[];
  for(const toggle of findAll(panel,'.cc-bt .cc-try button[data-try-open]')){
    const key=toggle.dataset.tryOpen;
    if(!calculable(key)||! /^(elite|zone|league):/.test(key))continue;
    const root=toggle.closest('.cc-try');
    const expanded=toggle.getAttribute('aria-expanded')==='true';
    const parent='calc:'+key;
    const title=label(toggle.closest('.cc-bt').querySelector('.cc-btname b'));
    const add=(btn,kind,caption,selected)=>controls.push({
      btn,parent,kind,title:caption.slice(0,70),selected,disabled:btn.disabled,
      subtitle:kind==='open'?title:''
    });
    add(toggle,'open','Custom Simulation',expanded);
    if(!expanded)continue;
    const first=controls.at(-1);
    first.stats=findAll(root,'.cc-tryfigs > div').slice(0,4).map(d=>
      findAll(d,'small,b').map(label).filter(Boolean).join(' · ').slice(0,70));
    first.note=label(root.querySelector('.cc-tryed > small'));
    first.running=!!root.querySelector('.cc-bar:not([hidden])');
    first.training=findAll(root,'.cc-tryfinds li').slice(0,16).map(li=>
      findAll(li,'.cc-btname b,.cc-btname small,.cc-btk b,.cc-btt,.cc-tryc').map(label).filter(Boolean).join(' · ').slice(0,150));
    first.progress=label(root.querySelector('.cc-tryact .cc-btc'));
    for(const b of findAll(root,'button[data-try]')){
      const kind=b.dataset.try;
      if(!['slot','take','pick','drop','undo','back','page','rank','up','dn','full','shiny','reset','box','find','stop','have','clear','use'].includes(kind))continue;
      const caption=['slot','take'].includes(kind)?b.title:label(b)||b.getAttribute('aria-label');
      if(!caption)continue;
      add(b,kind,caption,b.getAttribute('aria-pressed')==='true');
      const c=controls.at(-1);
      if(kind==='slot'||kind==='take')c.icon=portrait(b);
      if(kind==='slot'){
        const stats=findAll(root,'.cc-trydoes > div')[Number(b.dataset.tv)];
        c.subtitle=findAll(stats,'b,small').map(label).join(' · ').slice(0,70);
      }
      if(kind==='use')c.trainingIndex=findAll(root,'.cc-tryfinds li').indexOf(b.closest('li'));
      if(kind==='use')c.subtitle=label(b.closest('li')?.querySelector('.cc-btname b'));
    }
  }
  const sig=JSON.stringify(controls.map(c=>[c.parent,c.kind,c.btn.dataset.tv,c.title,c.selected,c.disabled,c.note,c.kind==='use'?c.subtitle:null,c.training]));
  if(sig!==simSignature){simSignature=sig;simGeneration++}
  controls.forEach((c,i)=>menu.push({...c,action:'sim:'+simGeneration+':'+i}));
}

// Mirror only already-rendered SeaL Pokémon images. No sprite URLs leave Chrome.
const thumbs=new WeakMap();
let portraits={},portraitSize=0;
function portrait(pic){
  const img=pic?.querySelector('img[data-spr]');
  const match=/^assets\/pokemon\/(shiny\/)?(\d{1,8})\.png$/.exec(img?.dataset.spr||'');
  if(!match||!img.complete||!img.naturalWidth||!img.naturalHeight)return '';
  const key=(match[1]?'s':'p')+match[2];
  if(portraits[key])return key;
  if(portraitSize>230000)return '';
  try{
    let entry=thumbs.get(img);
    if(!entry||entry.key!==key||entry.src!==img.currentSrc){
      const c=document.createElement('canvas');c.width=c.height=64;
      const ctx=c.getContext('2d'),scale=60/Math.max(img.naturalWidth,img.naturalHeight);
      const w=Math.round(img.naturalWidth*scale),h=Math.round(img.naturalHeight*scale);
      ctx.imageSmoothingEnabled=scale<1;
      ctx.drawImage(img,Math.floor((64-w)/2),Math.floor((64-h)/2),w,h);
      entry={key,src:img.currentSrc,data:c.toDataURL('image/png')};
      thumbs.set(img,entry);
    }
    if(entry.data.length>25000)return '';
    portraits[key]=entry.data;portraitSize+=entry.data.length;
    return key;
  }catch{return ''}
}
