// Integration checks use only the already-isolated QA Chrome profile at :9224.
import assert from 'node:assert/strict';
import {writeFile,mkdir} from 'node:fs/promises';
const origin='http://127.0.0.1:4174',out=new URL('../preview/',import.meta.url);
const pages=await(await fetch('http://127.0.0.1:9224/json/list')).json();
const page=pages.find(p=>p.type==='page'&&p.url.startsWith(origin));assert(page);
const ws=new WebSocket(page.webSocketDebuggerUrl);await new Promise((r,j)=>{ws.onopen=r;ws.onerror=j});
let id=0;const pending=new Map(),errors=[];
ws.onmessage=e=>{const d=JSON.parse(e.data);if(d.method==='Runtime.exceptionThrown')errors.push(d.params.exceptionDetails);if(d.id){const p=pending.get(d.id);if(!p)return;pending.delete(d.id);d.error?p.reject(d.error):p.resolve(d.result)}};
const call=(method,params={})=>new Promise((resolve,reject)=>{const next=++id;const timer=setTimeout(()=>{pending.delete(next);reject(Error('CDP timeout: '+method+' '+JSON.stringify(params).slice(0,250)))},15000);pending.set(next,{resolve:r=>{clearTimeout(timer);resolve(r)},reject:e=>{clearTimeout(timer);reject(e)}});ws.send(JSON.stringify({id:next,method,params}))});
const ev=async expression=>{const r=await call('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true,userGesture:true});assert(!r.exceptionDetails,JSON.stringify(r.exceptionDetails));return r.result.value};
const wait=ms=>new Promise(r=>setTimeout(r,ms));
async function ready(){for(let i=0;i<100;i++){if(await ev('document.documentElement.dataset.gameReady==="true"'))return;await wait(100)}throw Error('load failed '+JSON.stringify(errors))}
const click=s=>ev(`(()=>{const e=document.querySelector(${JSON.stringify(s)});if(e.click)e.click();else e.dispatchEvent(new MouseEvent("click",{bubbles:true}))})()`);
async function seed(code=''){const data=await ev(`(async()=>{const engine=await import('./engine.js'),gear=await import('./gear.js'),encounters=await import('./encounters.js');const s=engine.createState(Date.now());${code};return engine.serialize(s,s.lastSaved)})()`);const {identifier}=await call('Page.addScriptToEvaluateOnNewDocument',{source:`localStorage.setItem('sisyphus.tutorial-preview.v4',${JSON.stringify(data)});localStorage.setItem('sisyphus.preferences.v1','{}');`});await call('Page.reload',{ignoreCache:true});await wait(150);await ready();await call('Page.removeScriptToEvaluateOnNewDocument',{identifier})}
const dimensions=async(width,height=900)=>{await call('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:width<600});await wait(150)};
async function shot(name,selector){await ev('document.fonts.ready.then(()=>true)');await ev(`document.querySelector(${JSON.stringify(selector)}).scrollIntoView({block:'start'})`);await wait(200);const clip=await ev(`(()=>{const r=document.querySelector(${JSON.stringify(selector)}).getBoundingClientRect();return {x:r.left+scrollX,y:r.top+scrollY,width:r.width,height:r.height,scale:1}})()`);const r=await call('Page.captureScreenshot',{format:'png',captureBeyondViewport:true,clip});await writeFile(new URL('v080-'+name+'.png',out),Buffer.from(r.data,'base64'));console.log('Captured',name)}
try {
 await mkdir(out,{recursive:true});await call('Page.enable');await call('Runtime.enable');await call('Page.navigate',{url:origin+'/?tutorial=1'});await wait(200);await ready();await call('Page.bringToFront');await dimensions(1280,1000);
 await seed('s.height=60;s.totalWork=60;s.power=1000;s.paused=true;');
 await ev("Promise.all(['art/skins/deepseek-whale-v1.png','art/skins/gpt-dragon-v2.png'].map(src=>{const i=new Image();i.src=src;return i.decode()})).then(()=>true)");
 const before=await ev('({height:document.querySelector("#height").textContent,power:document.querySelector("#power").textContent,speed:document.querySelector("#speed").textContent})');
 await click('#appearance-launch');await shot('wardrobe-desktop','#appearance-dialog');
 assert.equal(await ev('document.querySelector("button[data-character=sisyphus]").getAttribute("aria-pressed")'),'true');
 for(const id of ['deepseek-whale','gpt-dragon']){
  await click(`button[data-character="${id}"]`);await click('[data-match-stone]');assert.equal(await ev('document.querySelector("#actor").dataset.character'),id);
  const chosen=await ev('JSON.parse(localStorage.getItem("sisyphus.preferences.v1")).appearance');assert.equal(chosen.character,id);assert.equal(chosen.stone,id==='deepseek-whale'?'tideglass':'moonstone');
  await click('#appearance-done');await wait(250);await shot('scene-'+id,'#scene-art');
  assert.equal(await ev('getComputedStyle(document.querySelector("#person")).display'),'none');assert(await ev('!!document.querySelector("#skin-viewport image")'));
  await click('#appearance-launch');
 }
 await click('button[data-stone=granite]');assert.equal(await ev('document.querySelector("#actor").dataset.character'),'gpt-dragon');assert.equal(await ev('document.querySelector("#actor").dataset.stone'),'granite');
 assert.deepEqual(await ev('({height:document.querySelector("#height").textContent,power:document.querySelector("#power").textContent,speed:document.querySelector("#speed").textContent})'),before,'cosmetic choice must not alter progression');
 await click('[data-match-stone]');await click('#appearance-done');await call('Page.reload',{ignoreCache:true});await wait(200);await ready();assert.equal(await ev('document.querySelector("#actor").dataset.character'),'gpt-dragon');assert.equal(await ev('document.querySelector("#actor").dataset.stone'),'moonstone');
 // Continuous articulated motion keeps one source image and one shared pose in the miniature.
 await click('#pause');const frames=new Set();for(let i=0;i<8;i++){await wait(150);frames.add(await ev('document.querySelector("#skin-front-foot").getAttribute("transform")'))}assert(frames.size>=7,'continuous bones should animate');assert.equal(await ev('document.querySelector("#skin-viewport").getAttribute("viewBox")'),'0 0 512 768','source frame stays fixed');
 await click('#pause');const stopped=await ev('document.querySelector("#skin-front-foot").getAttribute("transform")');await wait(500);assert.equal(await ev('document.querySelector("#skin-front-foot").getAttribute("transform")'),stopped);
 await ev("void Object.defineProperty(window,'documentPictureInPicture',{value:undefined,configurable:true})");await click('#pet-launch');assert.equal(await ev('document.querySelector("#pet-shell").dataset.character'),'gpt-dragon');
 assert.equal(await ev('document.querySelector("#pet-skin-front-foot").getAttribute("transform")'),stopped);await shot('pet-dragon','#pet-shell');
 await click('.pet-gear');await click('.pet-appearance-button');assert(await ev('document.querySelector("#modal").open'));await click('button[data-character=deepseek-whale]');await click('[data-match-stone]');await click('#appearance-done');await click('#pet-launch');assert.equal(await ev('document.querySelector("#pet-shell").dataset.character'),'deepseek-whale');assert.equal(await ev('document.querySelector("#pet-shell").dataset.stone'),'tideglass');await shot('pet-whale','#pet-shell');await click('.pet-full');
 await click('#appearance-launch');await click('button[data-character=sisyphus]');await click('[data-match-stone]');await click('#appearance-done');assert.notEqual(await ev('getComputedStyle(document.querySelector("#person")).display'),'none');assert.equal(await ev('getComputedStyle(document.querySelector("#skin-person")).display'),'none');
 for(const width of [320,375,901,1280]){await dimensions(width,900);await click('#appearance-launch');assert(await ev('document.documentElement.scrollWidth<=innerWidth'),'page overflow '+width);assert(await ev('document.querySelector("#appearance-dialog").scrollWidth<=document.querySelector("#appearance-dialog").clientWidth'),'wardrobe overflow '+width);if(width===375)await shot('wardrobe-mobile','#appearance-dialog');await click('#appearance-done');}
 // The separate browser window must preserve the chosen skin through a hidden-parent ascent.
 await dimensions(1280,1000);await seed('s.height=293.7;s.totalWork=300;s.autoAscend=true;');
 await click('#appearance-launch');await click('button[data-character=deepseek-whale]');await click('[data-match-stone]');await click('#appearance-done');
 if(await ev('!!window.documentPictureInPicture?.requestWindow')){
  await click('#pet-launch');await wait(300);assert(await ev('!!window.documentPictureInPicture.window'));
  assert(await ev('window.documentPictureInPicture.window.document.querySelector("#pet-skin-viewport image").getAttribute("href").startsWith("http://127.0.0.1:4174/")'));
  const blank=(await call('Target.createTarget',{url:'about:blank'})).targetId;
  try{await wait(3800);assert(await ev('document.hidden'));assert.equal(await ev('window.documentPictureInPicture.window.document.querySelector("#pet-shell").dataset.mountain'),'taishan');assert.equal(await ev('window.documentPictureInPicture.window.document.querySelector("#pet-shell").dataset.character'),'deepseek-whale');await ev('window.documentPictureInPicture.window.document.querySelector(".pet-full").click()');}
  finally{await call('Target.closeTarget',{targetId:blank});await call('Page.bringToFront');}
 }
 await seed();await dimensions(375,812);assert(await ev('document.querySelector("#push").getBoundingClientRect().bottom<innerHeight'),'new player must still reach push on first screen');assert.equal(await ev('!!document.querySelector(".growth-column").getClientRects().length'),false);
 for(const [width,height]of [[1180,850],[1280,720],[1440,800],[375,812],[320,700]]){await dimensions(width,height);const margin=await ev(`(()=>{const m=document.querySelector('#slope-rig').getScreenCTM(),r=document.querySelector('#scene-art').getBoundingClientRect();return Math.min(...[[-100,0],[-40,0]].map(([x,y])=>r.bottom-new DOMPoint(x,y).matrixTransform(m).y))})()`);assert(margin>=4,'rear foot must stay in view at '+width+'x'+height);}
 assert.equal(errors.length,0,JSON.stringify(errors));console.log('PASS: 3 characters/3 stones, independent choices, persistence, unchanged progression, continuous/pause bones, pet rebuilding and wardrobe return, original restored, 4 responsive widths, real PiP hidden-parent ascent, first-screen push, no runtime errors.');
}finally{ws.close()}
