// Only visible labels and current team summaries. Never copy raw page markup.
const findAll=(root,q)=>Array.from(root?.querySelectorAll?.(q)||[]);
const label=el=>(el?.textContent||'').trim().slice(0,70);
const pics=(root,q)=>findAll(root,q).slice(0,6).map(p=>p.title.split(' · ').filter((s,i)=>!i||/^(Lv\.? ?\d+|Shiny|Rank [IV]+)$/i.test(s)).join(' · ').slice(0,70));
function panelData(panel,view){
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
        team:pics(k.nextElementSibling,'.cc-pic[title]')
      }));
    }
    menu.push(item);
  };
  if(view==='battle'){
    for(const b of findAll(panel,'button[data-bt-view]'))add('group',b,b.dataset.btView);
    for(const b of findAll(panel,'button[data-bt-reg]'))add('region',b,b.dataset.btReg);
    for(const b of findAll(panel,'.cc-bth button[data-bt-calc]'))add('calc',b,b.dataset.btCalc);
  }
  const bays=[];
  if(view==='mine')for(const bay of findAll(panel,'.cc-ugbay')){
    const team=pics(bay,'.cc-ugmem[title]');
    if(team.length)bays.push({title:label(bay.querySelector('.cc-ughd > b:first-child')),
      state:label(bay.querySelector('.cc-ugd')),team});
  }
  return {menu,bays};
}
