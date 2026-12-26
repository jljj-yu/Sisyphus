// Integration checks use only the already-isolated QA Chrome profile at :9224.
import assert from 'node:assert/strict';
import {writeFile,mkdir} from 'node:fs/promises';
const origin='http://127.0.0.1:4174',out=new URL('../preview/',import.meta.url);
const pages=await(await fetch('http://127.0.0.1:9224/json/list')).json();
const page=pages.find(p=>p.type==='page'&&p.url.startsWith(origin));assert(page);
const ws=new WebSocket(page.webSocketDebuggerUrl);await new Promise((r,j)=>{ws.onopen=r;ws.onerror=j});
let id=0;const pending=new Map(),errors=[];
ws.onmessage=e=>{const d=JSON.parse(e.data);if(d.method==='Runtime.exceptionThrown')errors.push(d.params.exceptionDetails);if(d.id){const p=pending.get(d.id);if(!p)return;pending.delete(d.id);d.error?p.reject(d.error):p.resolve(d.result)}};
const call=(method,params={},sessionId)=>new Promise((resolve,reject)=>{const next=++id;const timer=setTimeout(()=>{pending.delete(next);reject(Error('CDP timeout: '+method+' '+JSON.stringify(params).slice(0,250)))},15000);pending.set(next,{resolve:r=>{clearTimeout(timer);resolve(r)},reject:e=>{clearTimeout(timer);reject(e)}});ws.send(JSON.stringify({id:next,method,params,sessionId}))});
const ev=async expression=>{const r=await call('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true,userGesture:true});assert(!r.exceptionDetails,JSON.stringify(r.exceptionDetails));return r.result.value};
const wait=ms=>new Promise(r=>setTimeout(r,ms));
async function ready(){for(let i=0;i<100;i++){if(await ev('document.documentElement.dataset.gameReady==="true"'))return;await wait(100)}throw Error('load failed '+JSON.stringify(errors))}
const click=s=>ev(`(()=>{const e=document.querySelector(${JSON.stringify(s)});if(e.click)e.click();else e.dispatchEvent(new MouseEvent("click",{bubbles:true}))})()`);
async function seed(code=''){const data=await ev(`(async()=>{const engine=await import('./engine.js'),gear=await import('./gear.js'),encounters=await import('./encounters.js');const s=engine.createState(Date.now());${code};return engine.serialize(s,s.lastSaved)})()`);const {identifier}=await call('Page.addScriptToEvaluateOnNewDocument',{source:`localStorage.setItem('sisyphus.tutorial-preview.v4',${JSON.stringify(data)});localStorage.setItem('sisyphus.preferences.v1',JSON.stringify({unlockGuides:{'sisyphus.tutorial-preview.v4':{completed:['begin','auto','training','assistant','routes','letters','gear','gods','journey','eternal','terrain','batch','upgrade:arms','upgrade:stone','upgrade:breath','upgrade:core','upgrade:will']}}}));`});await call('Page.reload',{ignoreCache:true});await wait(150);await ready();await call('Page.removeScriptToEvaluateOnNewDocument',{identifier})}
const dimensions=async(width,height=900)=>{await call('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:width<600});await wait(150)};
async function shot(name){await ev('document.fonts.ready.then(()=>true)');await wait(200);const r=await call('Page.captureScreenshot',{format:'png'});await writeFile(new URL('v091-'+name+'.png',out),Buffer.from(r.data,'base64'));console.log('Captured',name)}
async function dismiss(){for(let i=0;i<60;i++){await wait(40);if(await ev('!!document.querySelector("#unlock-guide:not([hidden])")'))await click('.unlock-skip');}}
const stand=(cycle,fraction)=>seed(`s.cycle=s.rebirths=${cycle};s.height=engine.getMountain(s).height*${fraction};s.power=366;s.totalWork=690;s.sparks=5;s.paused=true; gear.processGearDrops(s,0,.95);encounters.processEncounters(s,0,.6,{chapterId:"prologue",work:300});`);
const coords=()=>ev(`['slope-rig','boulder-position','person'].flatMap(id=>{const m=document.getElementById(id).getScreenCTM();return [m.e,m.f,m.a,m.b]})`);
const begin=async()=>{await call('Page.navigate',{url:origin+'/?tutorial=1'});await wait(300);await ready()};
async function sheets(){
  const peaks=await ev("(async()=>{const {MOUNTAINS}=await import('./engine.js'),{sceneArtwork}=await import('./scenery.js');return MOUNTAINS.map(({theme,name})=>[theme,name,sceneArtwork(theme)])})()");
  assert.equal(new Set(peaks.map(p=>p[2])).size,22);
  await dimensions(1240,1140);
  for(const before of [true,false]){
    const images=peaks.map(([id,name,url])=>`<article><img src="${before&&url.includes('v3')?'scenes/'+id+'.svg':url}"><b>${name}</b></article>`).join('');
    const html=`<html><body style="margin:0;display:grid;grid-template-columns:repeat(4,1fr);grid-auto-rows:190px;background:#172129"><style>article{position:relative}img{width:310px;height:190px;object-fit:cover}b{position:absolute;bottom:3px;left:4px;background:#192127be;color:white;padding:3px 7px;font:13px sans-serif}</style>${images}</body></html>`;
    const sizes=await ev(`(async()=>{let el=document.querySelector('#test-grid');if(el)el.remove();el=document.createElement('iframe');el.id='test-grid';el.style.cssText='position:fixed;inset:0;z-index:99999;width:100%;height:100%;border:0';document.body.appendChild(el);await new Promise(r=>{el.onload=r;el.srcdoc=${JSON.stringify(html)}});return [...el.contentDocument.images].map(i=>i.naturalWidth)})()`);
    assert.equal(sizes.length,22);assert(sizes.every(n=>n>0),JSON.stringify(sizes));
    await shot(before?'art-before':'art-collection');
  }
}
try {
 await call('Network.setCacheDisabled',{cacheDisabled:true});await call('Page.enable');await call('Runtime.enable');await wait(80);errors.length=0;await begin();await seed();
 if(process.argv.includes('--art'))await sheets();
 else{
 const stages=await ev("import('./engine.js').then(({MOUNTAINS})=>MOUNTAINS.map(m=>m.theme))");
 let checks=0;
 if(!process.argv.includes('--levels'))for(const [w,h,idx,start] of [[1440,900,1,.05],[1280,800,3,.45],[1101,800,2,.93],[844,390,5,.21],[755,540,17,.85],[375,812,6,.30],[320,700,20,.75],[1250,760,21,.68]]){
   await dimensions(w,h);await stand(idx,start);await wait(500);
   const original=await coords();
   for(const [target,close] of [['character-interact','drawer-close'],['equipment-launch','drawer-close'],['eternal-launch','drawer-close'],['assistant-launch','assistant-close']]){
     await click('#'+target);await wait(450);assert(await ev('!!document.body.dataset.openPanel'));
     assert.deepEqual(await coords(),original,target+' changed actor '+w);
     if(w>1100&&target==='equipment-launch'){
       const boxes=await ev("Array.from(document.querySelectorAll('.orbit-slot'),el=>{const {x,y}=el.getBoundingClientRect();return [x,y]})");
       console.log('Equipment',w,boxes,await ev("[innerWidth,innerHeight,document.getElementById('equipment-orbit').style.cssText]"));
       assert(boxes.length===4&&boxes.every(([x,y])=>x>60&&y>50)&&new Set(boxes.map(JSON.stringify)).size===4);
     }
     if(w===1440||w===1101||w===844||w===375)await shot(target+'-'+w);
     await click('#'+close);await wait(200);assert.deepEqual(await coords(),original,'close changed actor '+w);checks++;
   }
 }
 console.log('PASS fixed pose in',checks,'panel cycles');
 await dimensions(1280,800);
 const themes=process.argv.includes('--all')?stages:[stages[0],stages[1],stages[20]];
 for(const theme of themes){
   const i=stages.indexOf(theme);await stand(i,.21);
   let data;
   for(let j=0;j<50;j++){
     data=await ev("(()=>{const im=document.querySelector('.landscape');return [im.complete&&im.naturalWidth,im.src,document.querySelector('#mountain-road-art').dataset.theme]})()");
     if(data[0])break;
     await wait(100);
   }
   assert(data[0]>1200&&data[1].includes('/art/oil-')&&data[2]===theme,JSON.stringify(data));
   const animal=await ev("(()=>{const g=document.getElementById('wildlife');return [g.dataset.animal,g.getAttribute('transform')]})()");
   if(animal[0])assert(animal[1]?.startsWith('translate('),theme+' needs wildlife on the ridge');
   await shot('level-'+theme);
 }
 }
 assert.equal(errors.length,0,JSON.stringify(errors));console.log('PASS scene review');
}finally{ws.close()}
