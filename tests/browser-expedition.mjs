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
const set=async(sel,v)=>ev(`(()=>{const n=document.querySelector(${JSON.stringify(sel)}); n.value=${JSON.stringify(v)};n.dispatchEvent(new Event('input',{bubbles:true}))})()`);
const seen=sel=>ev(`!!document.querySelector(${JSON.stringify(sel)})?.getClientRects().length`);
const get=sel=>ev(`document.querySelector(${JSON.stringify(sel)}).textContent`);
const saved=()=>ev("JSON.parse(localStorage.getItem('sisyphus.tutorial-preview.v4'))");
const reload=async()=>{await call('Page.reload',{ignoreCache:true});await wait(250);await ready()};
const stand=async(cycle,frac=.3)=>seed(`s.cycle=s.rebirths=${cycle};s.totalWork=20000;s.height=engine.getMountain(s).height*${frac};s.power=537;s.sparks=12;s.paused=true;gear.processGearDrops(s,0,.95);encounters.processEncounters(s,0,.6,{chapterId:"prologue",work:300});`);
async function hit(sel){
 const ok=await ev(`(()=>{const el=document.querySelector(${JSON.stringify(sel)}),r=el.getBoundingClientRect(),hit=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);return el.contains(hit)?true:[hit?.outerHTML.slice(0,60),r.toJSON()]})()`);
 assert.equal(ok,true,sel+' '+JSON.stringify(ok));
}
try {
 await call('Emulation.setFocusEmulationEnabled',{enabled:true});await call('Page.enable');await call('Runtime.enable');await call('Page.navigate',{url:origin+'/?tutorial=1'});await wait(420);await ready();await dimensions(1280,800);await seed();
 assert(!await seen('#route-launch'));assert(!await seen('#letters-launch'));assert(!await seen('#pause'));
 await shot('first-light');await click('#push');await wait(90);
 const a=await ev("document.querySelector('#boulder').getAttribute('transform')");await wait(190);
 assert.notEqual(a,await ev("document.querySelector('#boulder').getAttribute('transform')"));
 await seed('s.height=s.totalWork=99;s.paused=true');assert(!await seen('#route-launch'));
 await click('#pause');await click('#push');await click('#pause');
 assert(await seen('#route-launch'));assert(!await seen('#letters-launch'));
 await hit('#route-launch');await click('#route-launch');
 assert.equal(await ev("document.querySelectorAll('.trail-path').length"),3);
 const names=await ev("[...document.querySelectorAll('.trail-path strong')].map(e=>e.textContent)");
 await click('.trail-path');assert.equal(await get('#route-launch b'),names[0]);const s=await saved();await reload();
 assert.equal(await get('#route-launch b'),names[0]);await click('#route-launch');await click('.trail-path:nth-child(2)');
 const t=await saved();assert.equal(await get('#route-launch b'),names[1]);
 assert.equal(t.height,s.height);assert.equal(t.power,s.power);assert.equal(t.routes.history.length,1);
 await click('#route-launch');await click('#route-main');assert.equal((await saved()).routes.history.length,0);
 await seed('s.height=s.totalWork=149;s.paused=true');assert(!await seen('#letters-launch'));
 await click('#pause');await click('#push');await click('#pause');assert(await seen('#letters-launch'));
 await seed('s.height=s.totalWork=209.55;s.paused=true');await click('#pause');await click('#route-launch');
 await wait(1200);assert.equal(await get('#path-title'),'又到了一处岔路');await click('#close-modal');
 await stand(2);await wait(200);
 for(const [w,h] of [[901,799],[844,390],[644,380],[760,575],[705,720],[375,812],[320,700],[1280,800]]){
   await dimensions(w,h);await wait(200);for(const id of ['#route-launch','#letters-launch','#pause','#oracle-launch','#settings','#map-launch'])await hit(id);
   await shot('ridge-'+w);await click('#route-launch');await wait(120);
   assert(await ev("document.querySelector('#modal').scrollWidth<=document.querySelector('#modal').clientWidth+1"));
   if(w===375||w===1280||w===320)await shot('fork-'+w);await click('#close-modal');
 }
 await click('#route-launch');await click('.trail-path');const way=await get('#route-launch b');
 await click('#letters-launch');await set('#letter-name','云间');await set('#letter-message','石阶有点滑。过了这片松林，我在亭子里等你。');
 assert((await get('#letters')).includes(way));await shot('letters');await click('#letter-generate');
 const code=await ev("document.querySelector('#letter-code').value");assert(code.startsWith('SIS1.'));await click('#close-modal');
 await dimensions(375,812);await stand(5);await click('#letters-launch');await click('#letters-tab-read');await set('#letter-import',code);await click('#letter-open');assert((await get('#letters')).includes('云间'));await click('#letter-save');await shot('received');await click('#letter-reply');await set('#letter-name','花见');await set('#letter-message','好，我从火山口带了块黑石头给你。');await click('#letter-generate');
 const reply=await ev("document.querySelector('#letter-code').value");assert.notEqual(reply,code);await click('#close-modal');
 await dimensions(1280,800);
 for(const cycle of [5,13,17,20]){
   await stand(cycle,.54);await click('#route-launch');
   if(cycle===20)await shot('night-fork');
   await click('.trail-path:nth-child(2)');await click('#pause');await wait(3500);
   if(await seen('.god-conversation'))await click('#close-modal');
   await wait(250);
   assert(await ev("document.querySelector('.landscape').naturalWidth>0"));
   await shot('panorama-'+cycle);
 }
 await seed("s.height=s.totalWork=293.2;s.autoAscend=false;s.paused=true");
 await ev("document.querySelector('#pause').click();document.querySelector('#push').click()");await wait(2900);
 if(await seen('.god-conversation'))await click('#close-modal');
 assert(await seen('#fall-overlay'));await shot('return');await hit('#continue');await click('#continue');
 await wait(200);assert.equal(await get('#mountain-name'),'泰山');assert(await seen('#route-launch'));
 assert.equal(await get('#route-launch b'),'山路分岔');
 // A map closed early must not block the next lesson, even after opening a travel sheet.
 await stand(1);
 await ev("localStorage.setItem('sisyphus.preferences.v1',JSON.stringify({unlockGuides:{'sisyphus.tutorial-preview.v4':{completed:['begin','auto','training','assistant','routes','letters','gear','gods']}}}))");
 await reload();
 const lesson=()=>ev("document.querySelector('#unlock-guide:not([hidden])')?.dataset.lesson");
 assert.equal(await lesson(),'journey');
 await click('#map-launch');await wait(260);await click('#close-modal');await wait(800);
 assert.equal(await lesson(),'eternal');
 await seed('s.totalWork=s.height=160;s.paused=true');
 await ev("localStorage.setItem('sisyphus.preferences.v1',JSON.stringify({unlockGuides:{'sisyphus.tutorial-preview.v4':{completed:['begin','auto','training','assistant']}}}))");
 await reload();assert.equal(await lesson(),'routes');
 await click('#route-launch');await wait(180);await click('#close-modal');await wait(670);assert.equal(await lesson(),'letters');
 await click('#letters-launch');await wait(100);assert(await seen('#letter-message'));
 await click('#close-modal');
 // Simulate a minute out of the app with an open postcard. Only the QA page's clock changes.
 await stand(5,.22);await click('#letters-launch');await set('#letter-message','山里见');
 await ev("document.getElementById('pause').click(); window.realDateNow=Date.now; Date.now=()=>window.realDateNow()+62000");
 await wait(400);assert.equal(await ev("document.querySelector('#letter-message').value"),'山里见');
 await ev("Date.now=window.realDateNow");await click('#close-modal');
 await seed('s.height=s.totalWork=190;s.paused=true');
 await click('#route-launch');await click('.trail-path');
 const picked=await get('#route-launch b');
 await ev("void Object.defineProperty(window,'documentPictureInPicture',{configurable:true,value:undefined})");
 await click('#pet-launch');await wait(200);assert((await get('.pet-chapter')).includes(picked));
 await click('.pet-full');await wait(200);assert.equal(await get('#route-launch b'),picked);
 assert.equal(errors.length,0,JSON.stringify(errors));console.log('PASS gradual unlocks, moving boulder, persistent free reroutes, moving boundary, eight layouts, return mail, landscapes, tutorial recovery, draft continuity and selected path in pet mode');
}finally{await call('Emulation.setFocusEmulationEnabled',{enabled:false});ws.close()}
