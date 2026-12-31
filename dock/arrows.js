// Use each portrait's live level and rank. This also works between saves,
// without matching by species or reading any Pokémon from the PC.
function installArrows(app){
  const key='mega-dock-arrows-v1';
  let enabled=true,frame=0;
  try{enabled=localStorage.getItem(key)!=='off'}catch{}
  const groups=[
    {id:'team-rail',selector:'.tr-row:not(.tr-left)',lv:'.tr-lv',rail:true},
    {id:'team-slots',selector:'.slot.filled',lv:'.lv',rail:false}
  ];
  function read(box,lv){
    if(box.classList.contains('lv-capped')||!box.querySelector('.sprbox img'))return '';
    const text=box.querySelector(lv)?.textContent.trim()||'';
    const l=Number(/^(?:Lv|Nv)\.?\s*(\d{1,3})(?=\s|$)/i.exec(text)?.[1]);
    const badge=box.querySelector('.rk-n');
    const r=badge?ranks.indexOf(badge.textContent.trim()):0;
    return l>=1&&l<=100&&r>=0?stepOf({l,r}):'';
  }
  function paint({root,selector,lv,rail}){
    if(!root)return;
    // Tracker owns its separate marks layer. Skip the positions already drawn.
    const covered=new Set(Array.from(root.querySelectorAll(':scope > .mega-rail.mega-mark > svg'),
      s=>s.style.top+':'+s.style.left));
    const marks=[];
    for(const box of root.children){
      if(!box.matches(selector))continue;
      const kind=read(box,lv);
      if(!kind||!box.offsetWidth||!box.offsetHeight)continue;
      const top=box.offsetTop+Math.round(box.offsetHeight*(rail ? 0.5 : 0.64))-(rail?3:0);
      const right=box.offsetLeft+box.offsetWidth;
      if(covered.has(top+'px:'+(right-(rail?7:11))+'px'))continue;
      const size=rail?14:box.offsetWidth<130?16:22;
      marks.push([kind,top,right-size/2,size]);
    }
    const old=root.querySelector(':scope > .md-arrows');
    if(!marks.length){old?.remove();return}
    const stamp=marks.join();
    if(old?.dataset.marks===stamp)return;
    const layer=document.createElement('span');
    layer.className='md-arrows';
    layer.dataset.marks=stamp;
    for(const [kind,t,l,size] of marks){
      const icon=draw(kind,{top:t+'px',left:l+'px'},size);
      icon.dataset.arrow=kind;
      layer.append(icon);
    }
    if(old)old.replaceWith(layer);else root.append(layer);
  }
  function schedule(){
    if(enabled&&!frame)frame=requestAnimationFrame(()=>{
      frame=0;
      groups.forEach(paint);
    });
  }
  const resize=new ResizeObserver(schedule);
  const portraits=new MutationObserver(schedule);
  function bind(){
    const roots=groups.map(g=>document.getElementById(g.id));
    if(groups.every((g,i)=>g.root===roots[i]))return;
    portraits.disconnect();resize.disconnect();
    groups.forEach((g,i)=>{
      if(g.root!==roots[i])g.root?.querySelector(':scope > .md-arrows')?.remove();
      g.root=roots[i];
      if(!g.root)return;
      resize.observe(g.root);
      portraits.observe(g.root,{subtree:true,childList:true,characterData:true,attributeFilter:['class']});
    });
    schedule();
  }
  const structure=new MutationObserver(bind);
  function stop(){
    structure.disconnect();portraits.disconnect();resize.disconnect();
    cancelAnimationFrame(frame);frame=0;
    for(const g of groups){
      g.root?.querySelector(':scope > .md-arrows')?.remove();
      g.root=null;
    }
  }
  function start(){
    structure.observe(app,{subtree:true,childList:true});
    bind();
  }
  if(enabled)start();
  return {
    get enabled(){return enabled},
    icon:kind=>draw(kind,{position:'static'}),
    setEnabled(value){
      enabled=value;
      if(enabled)start();else stop();
      try{localStorage.setItem(key,enabled?'on':'off')}catch{}
    },
    destroy:stop
  };
}
