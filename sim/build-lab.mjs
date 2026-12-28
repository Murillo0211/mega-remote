import {readFileSync} from 'node:fs';
const read=file=>readFileSync(new URL(file,import.meta.url),'utf8');
function bundle(file){
  const body=read(file).replace(/^import .*;$/gm,'');
  const names=[...body.matchAll(/\bexport (?:async )?(?:function|const) (\w+)/g)].map(m=>m[1]).join(',');
  return (names?'const {'+names+'}=':'')+'(()=>{\n'+body.replace(/\bexport /g,'')+'\nreturn {'+names+'};})();\n';
}
const code=read('../tracker/guides.js')+'\n'+['vendor/battle','vendor/route','offline','data','pokemon','compare','guides','roster','lab'].map(f=>bundle(f+'.mjs')).join('');
if(!process.argv.includes("--userscript"))process.stdout.write(read('lab.html').replace(/<script src=.*<\/script>/,()=>'<script type="module">'+code.replace(/<\/script/gi,'<\\/script')+'</script>'));
else{
  const page=read('lab.html');
  const html=page.slice(page.indexOf('<style>'),page.indexOf('<script')).replace('body{','.wrap{').replace('<header>','<div class="wrap"><header><button id="closeLab">Close</button>')+'</div>';
  process.stdout.write(`// ==UserScript==
// @name         Mega Team Lab (Preview)
// @version      0.1.0
// @description  Offline team comparisons. Reads a local roster when opened. No network or save writes.
// @match        https://murillo0211.github.io/mega-remote/tracker/*
// @match        https://pokecatch-online.app/*
// @run-at       document-idle
// @noframes
// @grant        GM_registerMenuCommand
// ==/UserScript==
(()=>{
'use strict';
let host;
function openLab(){
  if(host?.isConnected)return;
  host=document.createElement('div');
  const labRoot=host.attachShadow({mode:'closed'});
  labRoot.innerHTML='<style>:host{all:initial;display:block;position:fixed;inset:0;background:#0d1016;z-index:2147483647;overflow:auto;overscroll-behavior:contain;padding-top:env(safe-area-inset-top)}</style>'+ ${JSON.stringify(html)};
  labRoot.getElementById('closeLab').onclick=()=>host.remove();
  document.body.append(host);
  ${code}
}
if(typeof GM_registerMenuCommand==='function')GM_registerMenuCommand('Open Team Lab',openLab);
if(location.origin==='https://murillo0211.github.io'){
  const button=document.createElement('button');
  button.textContent='Open Team Lab';
  button.style.cssText='color:#90ddff;background:#171d28;border:0;padding:8px;font:600 15px system-ui';
  button.onclick=openLab;
  document.querySelector('.app')?.prepend(button);
}
})();
`);
}
