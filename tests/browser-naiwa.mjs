// Run against the dedicated QA Chrome on :9224 and game on :4174.
// Create a disposable context so even shared wardrobe preferences stay isolated.
import assert from 'node:assert/strict';
import {mkdir, writeFile} from 'node:fs/promises';
import {setTimeout as wait} from 'node:timers/promises';
import {createState, serialize} from '../dist/engine.js';
import {processGearDrops} from '../dist/gear.js';

const game = 'http://127.0.0.1:4174/?tutorial=1';
const {webSocketDebuggerUrl} = await (await fetch('http://127.0.0.1:9224/json/version')).json();
assert.equal(new URL(webSocketDebuggerUrl).host, '127.0.0.1:9224');
const socket = new WebSocket(webSocketDebuggerUrl);
await new Promise((resolve,reject)=>{socket.onopen=resolve;socket.onerror=reject});
let sequence=0, context, session;
const pending=new Map(), errors=[];
socket.onmessage=event=>{
  const message=JSON.parse(event.data);
  if(message.method==='Runtime.exceptionThrown' && message.sessionId===session)errors.push(message.params.exceptionDetails);
  if(message.id)pending.get(message.id)?.(message);
};
function request(method,params={},sessionId){
  return new Promise((resolve,reject)=>{
    const id=++sequence;
    const timer=setTimeout(()=>{pending.delete(id);reject(Error('Timeout in '+method))},15000);
    pending.set(id,({result,error})=>{
      clearTimeout(timer);pending.delete(id);
      if(error)reject(Error(method+' '+error.message));else resolve(result);
    });
    socket.send(JSON.stringify({id,method,params,sessionId}));
  });
}
const call=(method,params)=>request(method,params,session);
async function ev(expression){
  const response=await call('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true,userGesture:true});
  assert(!response.exceptionDetails,JSON.stringify(response.exceptionDetails));
  return response.result.value;
}
async function until(expression,timeout=3600){
  const deadline=Date.now()+timeout;
  do {
    if(await ev(expression))return;
    await wait(45);
  } while(Date.now()<deadline);
  assert.fail('No match for '+expression+' '+JSON.stringify(errors));
}
const dimensions=async(width,height)=>{
  await call('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:width<600});
  await wait(280);
};
const click=selector=>ev(`document.querySelector(${JSON.stringify(selector)}).click()`);
const pose=()=>ev(`[...document.querySelectorAll('#skin-naiwa [transform],#skin-naiwa path')].map(n=>[n.getAttribute('transform'),n.getAttribute('d')])`);
const look=()=>ev(`JSON.parse(localStorage.getItem('sisyphus.preferences.v1')).appearance`);
const laugh=(yes,pet=false)=>until(`document.querySelector('#${pet?'pet-':''}skin-naiwa')?.dataset.laughing==='${yes}'`);
async function tapCharacter(pet=false){
  // Use a physical click, including hit-testing over the pet stage's return button.
  const {x,y}=await ev(pet
    ? `new DOMPoint(-62,-50).matrixTransform(document.querySelector('#pet-slope-rig').getScreenCTM()).toJSON()`
    : `(()=>{const r=document.querySelector('#character-interact').getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+r.height/2}})()`);
  assert(x>0&&y>0, 'Character has no on-screen hit target');
  for(const type of ['mousePressed','mouseReleased']){
    await call('Input.dispatchMouseEvent',{type,x,y,button:'left',clickCount:1});
  }
  await laugh(true,pet);
  assert(await ev(`!document.body.dataset.openPanel && !document.querySelector('#modal').open`),'Laugh opened a panel');
  if(pet)assert(await ev(`document.body.classList.contains('pet-mode')`),'Tap exited the pet');
}
async function snapshot(name){
  if(!process.argv.includes('--shots'))return;
  const out=new URL('../preview/',import.meta.url);
  await mkdir(out,{recursive:true});
  const {data}=await call('Page.captureScreenshot',{format:'png'});
  await writeFile(new URL('naiwa-'+name+'.png',out),Buffer.from(data,'base64'));
}

let generation=0;
async function load(state){
  // A new document token prevents checks against the pre-reload DOM.
  const token=++generation;
  const source=[`window.qaLoad=${token};`];
  if(state){
    source.push(`localStorage.setItem('sisyphus.tutorial-preview.v4',${JSON.stringify(serialize(state,Date.now()))});`);
    source.push(`const preferences=JSON.parse(localStorage.getItem('sisyphus.preferences.v1')||'{}');
      preferences.unlockGuides={'sisyphus.tutorial-preview.v4':{version:1,completed:['begin','auto','training','assistant','gear','routes','letters','gods','upgrade:arms']}};
      localStorage.setItem('sisyphus.preferences.v1',JSON.stringify(preferences));`);
  }
  const {identifier}=await call('Page.addScriptToEvaluateOnNewDocument',{source:'(()=>{'+source.join('\n')+'})()'});
  if(token===1)await call('Page.navigate',{url:game});else await call('Page.reload',{ignoreCache:true});
  await wait(200);
  await until(`window.qaLoad===${token} && document.documentElement.dataset.gameReady==='true'`,10000);
  await call('Page.removeScriptToEvaluateOnNewDocument',{identifier});
  await ev('document.fonts.ready.then(()=>true)');
}
const angle=async(pet=false)=>{
  const transform=await ev(`document.querySelector('#${pet?'pet-':''}boulder').getAttribute('transform')`);
  const degrees=Number(transform?.match(/rotate\(\s*([-+.\d]+)/)?.[1]);
  assert(Number.isFinite(degrees),'Invalid rock rotation '+transform);
  return degrees;
};
const turn=(a,b)=>(b-a+360)%360;
async function rotating(pet=false){
  const from=await angle(pet);
  await wait(1050);
  const delta=turn(from,await angle(pet));
  assert(delta>10 && delta<180, 'Expected visible forward roll, got '+delta+'°');
  return delta;
}
async function still(pet=false){
  const initial=await angle(pet);
  await wait(350);
  assert.equal(await angle(pet),initial,'Rock kept turning at rest');
}

try{
  context=(await request('Target.createBrowserContext',{disposeOnDetach:true})).browserContextId;
  const {targetId}=await request('Target.createTarget',{url:'about:blank',browserContextId:context});
  session=(await request('Target.attachToTarget',{targetId,flatten:true})).sessionId;
  await call('Runtime.enable');await call('Page.enable');await call('Page.bringToFront');
  await call('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'no-preference'}]});
  await dimensions(1280,800);
  await load(createState(Date.now()));
  await click('#appearance-launch');
  await click('button[data-character=naiwa]');
  await click('[data-match-stone]');
  assert.deepEqual(await look(),{character:'naiwa',stone:'amber'});
  await click('button[data-stone=moonstone]');
  assert.deepEqual(await look(),{character:'naiwa',stone:'moonstone'});
  await snapshot('wardrobe');
  await click('#appearance-done');
  await load();
  assert(await ev(`document.querySelector('#actor').dataset.character==='naiwa' && document.querySelector('#actor').dataset.stone==='moonstone'`));
  assert(await ev(`document.querySelector('#training-launch').hidden`));
  await wait(320);await snapshot('ready');
  // Render the same synth offline so this test neither changes the system
  // volume nor plays audio in the user's session.
  const audio=await ev(`(async()=>{
    const ctx=new OfflineAudioContext(1,48000*2,48000);
    const {playChuckle}=await import('./naiwa-audio.js');
    playChuckle(ctx,ctx.destination);
    const samples=(await ctx.startRendering()).getChannelData(0);
    const peak=part=>part.reduce((m,v)=>Math.max(m,Math.abs(v)),0);
    return {level:peak(samples),tail:peak(samples.slice(48000*1.6))};
  })()`);
  assert(audio.level>.001&&audio.level<1&&audio.tail<.001,JSON.stringify(audio));
  const idle=await pose(), start=await angle();
  await tapCharacter();await wait(425);
  assert.notDeepEqual(await pose(),idle,'No visible laugh response');
  await snapshot('laugh');
  await tapCharacter();await laugh(false);
  assert.equal(await angle(),start,'Laugh moved the stone');
  assert.equal(await ev('Number(document.querySelector("#height").textContent)'),0);
  await click('#push');
  await wait(850);
  const advance=turn(start,await angle());
  assert(advance>10 && advance<180,'First tap rotated '+advance+'°');
  await still();
  console.log('PASS wardrobe persistence, pre-training laughter and repeated click, manual roll',advance);

  const state=createState(Date.now());
  state.height=state.totalWork=150;state.paused=true;
  processGearDrops(state,0,.5);
  await load(state);
  await click('#training-launch');
  await until(`document.body.dataset.openPanel==='training'`);
  await click('#drawer-close');
  await click('#equipment-launch');
  await until(`document.body.dataset.openPanel==='gear' && document.querySelectorAll('[data-orbit-slot]').length===4`);
  assert(await ev(`!!document.querySelector('#equipment-portrait[data-character=naiwa] #wardrobe-skin-naiwa')`));
  await wait(320);await snapshot('equipment');
  await click('#drawer-close');await wait(280);
  await tapCharacter();await still();await laugh(false);
  await click('#pause');
  const feet=()=>ev(`['back','front'].map(side=>document.querySelector('#skin-'+side+'-foot').getAttribute('transform'))`);
  const before=await feet();
  const autoTurn=await rotating();
  const after=await feet();
  assert(before.every((item,i)=>after[i]&&item!==after[i]),'Both feet should step');
  await tapCharacter();await laugh(false);
  await click('#pause');await still();
  console.log('PASS training, equipment, both feet, automatic rolling and pause',autoTurn);

  await ev(`void Object.defineProperty(window,'documentPictureInPicture',{value:undefined,configurable:true})`);
  await click('#pet-launch');await wait(230);
  await tapCharacter(true);await wait(430);await snapshot('pet');await laugh(false,true);
  await click('.pet-pause');
  const petTurn=await rotating(true);
  assert(await ev(`document.querySelector('#pet-boulder').getAttribute('transform')===document.querySelector('#boulder').getAttribute('transform')`));
  await click('.pet-pause');await still(true);await click('.pet-full');
  assert(await ev(`!document.body.classList.contains('pet-mode')`));
  console.log('PASS inline pet tap, mirrored rotation, pause and return',petTurn);

  await call('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
  await tapCharacter();await wait(100);
  const held=await pose();
  await wait(370);
  assert.deepEqual(await pose(),held,'Reduced motion should hold a still expression');
  await laugh(false);
  await call('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'no-preference'}]});
  for(const [width,height] of [[320,700],[375,812],[844,390]]){
    await dimensions(width,height);await click('#appearance-launch');await wait(150);
    assert(await ev(`document.documentElement.scrollWidth<=innerWidth &&
      ['#modal','#appearance-dialog'].every(s=>{const n=document.querySelector(s);return n.scrollWidth<=n.clientWidth+1})`),'Wardrobe overflow at '+width);
    assert(await ev(`[...document.querySelectorAll('button[data-character]')].every(b=>{const r=b.getBoundingClientRect();return r.width>=44&&r.left>=0&&r.right<=innerWidth})`));
    if(width===375)await snapshot('mobile-wardrobe');
    await click('#appearance-done');await wait(160);await tapCharacter();
    if(width===375){await wait(435);await snapshot('mobile-laugh');}
    await laugh(false);
  }
  await dimensions(1280,800);
  await ev(`(()=>{const k='sisyphus.preferences.v1',p=JSON.parse(localStorage.getItem(k));p.unlockGuides['sisyphus.tutorial-preview.v4'].completed=['begin','auto'];localStorage.setItem(k,JSON.stringify(p))})()`);
  await load();
  await until(`document.querySelector('#training-launch').classList.contains('unlock-target')`);
  await tapCharacter();await wait(120);
  assert.equal(await ev(`document.querySelector('#unlock-guide').dataset.step`),'0');
  await click('#training-launch');
  await until(`document.querySelector('#unlock-guide').dataset.step==='1' && document.body.dataset.openPanel==='training'`);
  await click('.unlock-skip');await click('#drawer-close');await laugh(false);
  await load(state);
  await tapCharacter();
  await click('#appearance-launch');await click('button[data-character=sisyphus]');await click('#appearance-done');
  await wait(1900);
  assert(await ev(`!document.querySelector('#skin-naiwa') && getComputedStyle(document.querySelector('#person')).display!=='none'`));
  await click('#character-interact');await until(`document.body.dataset.openPanel==='training'`);
  assert.equal(errors.length,0,JSON.stringify(errors));
  console.log('PASS three mobile sizes, mid-laugh switch, original training action, no runtime errors');
}finally{
  try{if(context)await request('Target.disposeBrowserContext',{browserContextId:context})}
  finally{socket.close()}
}
