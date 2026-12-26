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
async function seed(code=''){const data=await ev(`(async()=>{const engine=await import('./engine.js'),gear=await import('./gear.js'),encounters=await import('./encounters.js');const s=engine.createState(Date.now());${code};return engine.serialize(s,s.lastSaved)})()`);const {identifier}=await call('Page.addScriptToEvaluateOnNewDocument',{source:`localStorage.setItem('sisyphus.tutorial-preview.v4',${JSON.stringify(data)});localStorage.setItem('sisyphus.preferences.v1','{}');`});await call('Page.reload',{ignoreCache:true});await wait(150);await ready();await call('Page.removeScriptToEvaluateOnNewDocument',{identifier})}
const dimensions=async(width,height=900)=>{await call('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:width<600});await wait(150)};
async function shot(name,selector){await ev('document.fonts.ready.then(()=>true)');await ev(`document.querySelector(${JSON.stringify(selector)}).scrollIntoView({block:'start'})`);await wait(200);const clip=await ev(`(()=>{const r=document.querySelector(${JSON.stringify(selector)}).getBoundingClientRect();return {x:r.left+scrollX,y:r.top+scrollY,width:r.width,height:r.height,scale:1}})()`);const r=await call('Page.captureScreenshot',{format:'png',captureBeyondViewport:true,clip});await writeFile(new URL('v080-'+name+'.png',out),Buffer.from(r.data,'base64'));console.log('Captured',name)}
let blank=null;
try {
 await call('Network.setCacheDisabled',{cacheDisabled:true});await call('Page.enable');await call('Runtime.enable');await call('Page.navigate',{url:origin+'/?tutorial=1'});await wait(200);await ready();await call('Page.bringToFront');await call('Emulation.setFocusEmulationEnabled',{enabled:true});await dimensions(1180,850);
 await seed();await click('#appearance-launch');await click('button[data-character=deepseek-whale]');await click('#appearance-done');
 for(let i=0;i<2;i++){await click('#push');await wait(750);assert(await ev('[...document.querySelectorAll("#skin-front-foot,#skin-back-foot")].every(e=>e.dataset.planted==="true")'),'manual push must end with both feet grounded');const stopped=await ev('document.querySelector("#skin-front-foot").getAttribute("transform")');await wait(150);assert.equal(await ev('document.querySelector("#skin-front-foot").getAttribute("transform")'),stopped);}
 await seed();await click('#appearance-launch');await click('button[data-character=deepseek-whale]');await click('#appearance-done');
 const rapid=await ev(`new Promise(resolve=>{let last=Number(document.querySelector('#skin-person').dataset.phase)||0,distance=0,pushes=0;const start=performance.now(),timer=setInterval(()=>{document.querySelector('#push').click();if(++pushes===9)clearInterval(timer)},180);function sample(){const phase=Number(document.querySelector('#skin-person').dataset.phase)||0;distance+=(phase-last+1)%1;last=phase;if(performance.now()-start<1850)requestAnimationFrame(sample);else resolve({distance,pushes})}requestAnimationFrame(sample)})`);
 assert(rapid.distance>1.2,'rapid clicking must complete steps instead of restarting the same one: '+JSON.stringify(rapid));await wait(1100);assert(await ev('[...document.querySelectorAll("#skin-front-foot,#skin-back-foot")].every(e=>e.dataset.planted==="true")'),'queued manual step must finish grounded');
 await seed('s.height=60;s.totalWork=60;s.paused=true;');await click('#appearance-launch');await click('button[data-character=gpt-dragon]');await click('#appearance-done');await click('#pause');
 const sample=`(win,ms)=>new Promise(resolve=>{let frames=0,matched=0,supported=0;const unique=new Set();const first=performance.now();function step(){const source=document.querySelector('#skin-front-foot').getAttribute('transform');unique.add(source);frames++;const replica=win.document.querySelector('#pet-skin-front-foot');if(!replica||replica.getAttribute('transform')===source)matched++;if([...document.querySelectorAll('#skin-front-foot,#skin-back-foot')].some(e=>e.dataset.planted==='true'))supported++;if(performance.now()-first<ms)win.requestAnimationFrame(step);else resolve({frames,unique:unique.size,matched,supported,elapsed:performance.now()-first});}win.requestAnimationFrame(step);})`;
 const main=await ev(`(${sample})(window,1800)`);assert(main.unique>=35,JSON.stringify(main));assert.equal(main.supported,main.frames);console.log('Main animation:',main);
 await call('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});await wait(100);const reduced=await ev('document.querySelector("#skin-front-foot").getAttribute("transform")');await wait(400);assert.equal(await ev('document.querySelector("#skin-front-foot").getAttribute("transform")'),reduced);await call('Emulation.setEmulatedMedia',{features:[]});
 if(await ev('!!window.documentPictureInPicture?.requestWindow')){
  await call('Emulation.setFocusEmulationEnabled',{enabled:false});await click('#pet-launch');await wait(200);blank=(await call('Target.createTarget',{url:'about:blank'})).targetId;
  // Headless Chrome occludes every auxiliary window on a tab switch. Emulate
  // visibility only for the PiP target; the owning game document stays hidden.
  const target=(await call('Target.getTargets')).targetInfos.find(t=>t.title==='西西弗斯 · 桌宠');
  const {sessionId}=await call('Target.attachToTarget',{targetId:target.targetId,flatten:true});
  await call('Emulation.setFocusEmulationEnabled',{enabled:true},sessionId);await wait(200);assert(await ev('document.hidden'));
  const before=await ev('Number(document.querySelector("#height").textContent)');
  const floating=await ev(`(${sample})(window.documentPictureInPicture.window,2400)`);
  const after=await ev('Number(document.querySelector("#height").textContent)');
  const speed=await ev('(async()=>{const e=await import("./engine.js"),s=e.createState(Date.now());s.height=60;s.totalWork=60;return e.getRates(s).speed})()');
  const ratio=(after-before)/(speed*floating.elapsed/1000);assert(ratio>.7&&ratio<1.3,'shared-clock progression ratio '+ratio);assert(floating.unique>=45,JSON.stringify(floating));assert(floating.matched>=floating.frames*.95,'pet must receive every pose');assert.equal(floating.supported,floating.frames);console.log('Hidden-parent PiP animation:',floating,'progression ratio:',ratio);
  await ev('window.documentPictureInPicture.window.document.querySelector(".pet-pause").click()');const paused=await ev('window.documentPictureInPicture.window.document.querySelector("#pet-skin-front-foot").getAttribute("transform")');await wait(300);assert.equal(await ev('window.documentPictureInPicture.window.document.querySelector("#pet-skin-front-foot").getAttribute("transform")'),paused);
  await ev('window.documentPictureInPicture.window.document.querySelector(".pet-full").click()');await call('Target.closeTarget',{targetId:blank});blank=null;await call('Page.bringToFront');
 }
 assert.equal(errors.length,0,JSON.stringify(errors));console.log('PASS: manual settling, continuous poses, stance support, reduced motion, hidden-parent PiP cadence and exact pose sync, no double progress, paused floating window.');
}finally{try{await call('Emulation.setFocusEmulationEnabled',{enabled:false});await ev('window.documentPictureInPicture?.window?.close()');if(blank)await call('Target.closeTarget',{targetId:blank});await call('Emulation.setEmulatedMedia',{features:[]});}catch{}ws.close()}
