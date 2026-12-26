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
async function shot(name){await ev('document.fonts.ready.then(()=>true)');await wait(200);const r=await call('Page.captureScreenshot',{format:'png'});await writeFile(new URL('v091-'+name+'.png',out),Buffer.from(r.data,'base64'));console.log('Captured',name)}
async function dismiss(){for(let i=0;i<60;i++){await wait(40);if(await ev('!!document.querySelector("#unlock-guide:not([hidden])")'))await click('.unlock-skip');}}
try {
 await call('Page.enable');await call('Runtime.enable');await call('Page.navigate',{url:origin+'/?tutorial=1'});await wait(300);await ready();await dimensions(1440,900);
 const completed=['begin','auto','training','assistant','routes','letters','gear','gods','journey','eternal','terrain','batch','upgrade:arms','upgrade:stone','upgrade:breath','upgrade:core','upgrade:will'];
 async function mature(cycle){
   await seed(`s.cycle=${cycle};s.rebirths=20;s.height=100;s.totalWork=50000;s.power=100000;s.sparks=50;s.paused=true;if(s.cycle>=12)for(const u of engine.UPGRADES){s.upgrades[u.id]=10;s.upgradeMilestones[u.id]=1000;s.unlockedUpgrades[u.id]=true;}gear.processGearDrops(s,0,.95);encounters.processEncounters(s,0,.6,{chapterId:"prologue",work:300});`);
   await ev(`localStorage.setItem('sisyphus.preferences.v1',JSON.stringify({appearance:{character:'gpt-dragon',stone:'moonstone'},unlockGuides:{'sisyphus.tutorial-preview.v4':{completed:${JSON.stringify(completed)}}}}))`);
   await call('Page.reload',{ignoreCache:true});await wait(150);await ready();await ev('document.fonts.ready.then(()=>true)');
 }
 for(let c=0;c<22;c++){
   await mature(c);await click('#training-launch');await wait(350);
   const info=await ev(`(()=>{const d=document.querySelector('#world-drawer'),s=getComputedStyle(d),h=getComputedStyle(d.querySelector('h3'));return {theme:document.body.dataset.uiTheme,border:s.borderTopWidth,font:h.fontFamily,ink:h.color,surface:s.backgroundColor,scroll:document.documentElement.scrollWidth,width:innerWidth}})()`);
   assert.equal(info.border,'0px');assert(info.scroll<=info.width);console.log(info);
   if([1,8,13,17,20].includes(c))await shot('materials-'+info.theme);await click('#drawer-close');
 }
 await mature(20);
 for(const [launch,name]of [['#equipment-launch','gear'],['#assistant-launch','assistant'],['#oracle-launch','oracle'],['#eternal-launch','eternal']]){await click(launch);await shot('cosmos-'+name);await click(name==='assistant'?'#assistant-close':'#drawer-close');}
 await click('#oracle-launch');await click('.talk-button');await shot('cosmos-conversation');await click('#close-modal');await click('#drawer-close');
 await click('#slope-badge');await shot('cosmos-terrain');await click('#close-modal');
 await click('#appearance-launch');await shot('cosmos-wardrobe');await click('#appearance-done');
 await click('#map-launch');await shot('cosmos-map');await click('#close-modal');
 await mature(1);await shot('materials-world');
 for(const [w,h]of [[375,812],[844,390],[320,700]]){await dimensions(w,h);await click('#training-launch');await shot('materials-training-'+w);assert(await ev('document.documentElement.scrollWidth<=innerWidth'));await click('#drawer-close');}
 assert.equal(errors.length,0,JSON.stringify(errors));console.log('PASS themed UI: all 22 stage palettes, multi-ability training, 8 panel types, 320/375/844 layouts.');
}finally{ws.close()}
