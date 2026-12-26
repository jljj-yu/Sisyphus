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
async function shot(name,selector){await ev('document.fonts.ready.then(()=>true)');await ev(`document.querySelector(${JSON.stringify(selector)}).scrollIntoView({block:'start'})`);await wait(200);const clip=await ev(`(()=>{const r=document.querySelector(${JSON.stringify(selector)}).getBoundingClientRect();return {x:r.left+scrollX,y:r.top+scrollY,width:r.width,height:r.height,scale:1}})()`);const r=await call('Page.captureScreenshot',{format:'png',captureBeyondViewport:true,clip});await writeFile(new URL('v061-'+name+'.png',out),Buffer.from(r.data,'base64'));console.log('Captured',name)}
try {
 await mkdir(out,{recursive:true});await call('Page.enable');await call('Runtime.enable');await call('Page.navigate',{url:origin+'/?tutorial=1'});await wait(200);await ready();await call('Page.bringToFront');await dimensions(1280,1000);
 await seed('s.cycle=1;s.rebirths=1;s.height=600;s.totalWork=2000;s.power=1000;s.paused=true;');
 for(const layer of ['china','asia','world','solar','imagination','cosmos']){
   await click(`#journey-map [data-map-scale="${layer}"]`);assert.equal(await ev('document.querySelector("#journey-map").dataset.mapLayer'),layer);
   assert.equal(await ev('document.querySelector("#mountain-name").textContent'),'泰山');
   await shot('map-'+layer,'#journey-map');
 }
 await click('#journey-map [data-map-scale="world"]');
 assert.equal(await ev('document.querySelectorAll("#journey-map .jm-route-line.untravelled").length'),0);
 await click('#journey-map [data-map-routes]');assert(await ev('document.querySelectorAll("#journey-map .jm-route-line.untravelled").length>0'));
 await click('#journey-map [data-map-node="denali"]');assert.match(await ev('document.querySelector("#journey-map .jm-destination").textContent'),/迪纳利山/);
 await click('#journey-map [data-map-zoom="in"]');assert.equal(await ev('document.querySelector("#journey-map .jm-zoom output").textContent'),'125%');
 assert(await ev('document.querySelector("#journey-map .jm-viewport").scrollWidth>document.querySelector("#journey-map .jm-viewport").clientWidth'));
 await click('#journey-map [data-map-locate]');assert.equal(await ev('document.querySelector("#journey-map .jm-node.selected").dataset.mapNode'),'taishan');assert.equal(await ev('document.querySelector("#journey-map .jm-zoom output").textContent'),'100%');
 await click('#journey-map [data-map-next]');assert.match(await ev('document.querySelector("#journey-map .jm-destination").textContent'),/黄山/);
 await ev('document.querySelector("#journey-map [data-map-node=huashan]").dispatchEvent(new KeyboardEvent("keydown",{key:"Enter",bubbles:true}))');await wait(100);assert.equal(await ev('document.activeElement.dataset.mapNode'),'huashan');
 await click('#atlas');assert(await ev('document.querySelector("#modal").getBoundingClientRect().width>900'));
 await click('#atlas-map [data-map-scale="cosmos"]');assert.equal(await ev('document.querySelector("#journey-map").dataset.mapLayer'),'china');
 const ids=await ev('[...document.querySelectorAll("#atlas-map [id], #journey-map [id]")].map(x=>x.id)');assert.equal(ids.length,new Set(ids).size,'SVG ids must be distinct between map instances');await click('#close-modal');
 for(const width of [320,375,901,1280]){await dimensions(width,1000);await click('#journey-map [data-map-scale="china"]');await click('#journey-map [data-map-locate]');assert(await ev('document.documentElement.scrollWidth<=innerWidth'),'overflow '+width);assert(await ev('(()=>{const n=document.querySelector("#journey-map .jm-node.selected").getBoundingClientRect(),v=document.querySelector("#journey-map .jm-viewport").getBoundingClientRect();return n.left<v.right && n.right>v.left && n.top<v.bottom && n.bottom>v.top})()'),'selected node visible '+width);if(width<400)await shot('map-mobile-'+width,'#journey-map');}
 await seed('s.cycle=24;s.rebirths=24;s.height=100;s.totalWork=100000;s.paused=true;');assert.equal(await ev('document.querySelector("#journey-map").dataset.mapLayer'),'cosmos');assert.match(await ev('document.querySelector("#journey-map .jm-node.current").dataset.mapNode'),/^beyond-/);
 assert.equal(errors.length,0,JSON.stringify(errors));await seed();console.log('PASS: six refined maps; read-only previews; route toggle; zoom/locate; keyboard focus; expanded atlas; unique SVG ids; 4 widths; infinite-stage mapping; no runtime errors.');
}finally{ws.close()}
