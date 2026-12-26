// Desktop companion choreography. Never writes the save, pause state or climb clock.
const clamp=(n,lo,hi)=>Math.min(hi,Math.max(lo,n));
const NS='http://www.w3.org/2000/svg';
const replies={
  'sisyphus':['一起推！','这一步，稳了。','再翻一座山！'],
  'deepseek-whale':['噗噜！','听见海浪了。','顺着潮水走！'],
  'gpt-dragon':['嗯？我在。','翅膀借你。','看，前面有光！'],
  'naiwa':['哈哈哈！','好痒呀！','再来一次！']
};
export function petFocus(point,pose,character) {
  // Target relative to the face, not the window centre. Convert the screen vector
  // to the current slope before constraining the neck and pupil travel.
  const rad=pose.angle*Math.PI/180,c=Math.cos(rad),s=Math.sin(rad);
  const dx=(point.x-pose.x)/1.08,dy=(point.y-pose.y)/1.08;
  const horizontal=dx*c+dy*s+(character==='sisyphus'?33:character==='naiwa'?57:42);
  const vertical=-dx*s+dy*c+74;
  return {x:Math.tanh(horizontal/83),y:Math.tanh(vertical/74)};
}
export function petStatus({paused,awaitingAscension},phase,training,napping=false) {
  if(phase==='rolling')return '巨石滚落中';
  if(phase==='departing')return '踏上新的山路';
  if(awaitingAscension)return '山巅待确认 · 点山景收下星火';
  if(paused)return '已暂停 · 点左侧继续';
  if(napping)return '眯一会儿 · 进度照常累计';
  return training?'自动推行 · 自动锤炼':'自动推行中';
}

// The crest leaves little sky above the traveller. Put the speech on the
// downhill side once the figure approaches the title and toolbar.
export function petBubble(kind,pose,human){
  if(kind==='hare')return {x:54,y:212,side:false};
  if(pose.y<124 || pose.x>230)return {x:Math.max(80,pose.x-180),y:pose.y+32,side:true};
  const x=kind==='stone'?pose.x+60:pose.x-(human?74:94);
  return {x:clamp(x,93,305),y:Math.max(115,pose.y-20),side:false};
}

// All four walk cycles overlap in double support just after each half step.
export function petCanDoze(gaitPhase){
  return gaitPhase%0.5<.15;
}

function groupAround(el,name){
  const group=el.ownerDocument.createElementNS(NS,'g');
  group.setAttribute('class',name);
  el.before(group);group.append(el);
  return group;
}
function hitArea(el,name,cx,cy,rx,ry){
  const node=el.ownerDocument.createElementNS(NS,'ellipse');
  for(const [key,value] of Object.entries({cx,cy,rx,ry,fill:'transparent',class:'pet-touch-'+name}))node.setAttribute(key,value);
  // Back the painted rig with a forgiving hit surface, including transparent gaps.
  el.prepend(node);
}
function transform(el,value){
  if(el&&el.getAttribute('transform')!==value)el.setAttribute('transform',value);
}
export function createPetInteraction({shell,enabled,phase,getPreferences,getState,onLaugh,onPush,exit,reduced}){
  const blocked=()=>phase()!=='none';
  const q=s=>shell.querySelector(s);
  const stage=q('.pet-stage'),visitor=q('.pet-visitor'),feedback=q('.pet-reply');
  const effect=q('.pet-effect'),words=q('.pet-words'),sleep=q('.pet-sleep');
  hitArea(visitor,'hare',0,-8,18,16);
  let rig,pose,point=null,reply=0,expires=0,nodAt=-Infinity,hopAt=-Infinity;
  let dx=0,dy=0,weight=0,prev=0,stamp='',nextNap=Infinity,napStart=null;
  let hover='',lastMove=null,strokes=0,lastPet=-Infinity,outside=null,press=null;
  function planNap(now) {
    napStart=null;nextNap=now+65000+Math.random()*55000;
    sleep.hidden=true;shell.classList.remove('pet-napping');
  }
  function reset(){
    point=lastMove=outside=press=null;dx=dy=weight=strokes=prev=0;nodAt=hopAt=-Infinity;
    hover='';expires=0;feedback.hidden=true;effect.hidden=true;
    planNap(performance.now());restPose();
  }
  function bind(id){
    const naiwa=id==='naiwa',human=id==='sisyphus';
    const target=human?q('#pet-rig-head'):naiwa?q('#pet-skin-face'):q('#pet-skin-body > g');
    rig={id,human,naiwa,head:groupAround(target,'pet-look-head'),
      eyes:naiwa?[0,1].map(i=>groupAround(q('#pet-skin-gaze-'+i),'pet-look-eye')):[],
      hare:q('.pet-hare'),laugh:q('#pet-skin-naiwa')};
    hitArea(q('#pet-runner'),'person',human?-54:-61,-46,human?31:38,human?44:47);
    hitArea(q('#pet-boulder-position'),'stone',0,0,44,44);
    reset();
  }
  function restPose(){
    if(!rig)return;
    for(const el of [rig.head,...rig.eyes,rig.hare])el.removeAttribute('transform');
    rig.tilt=0;stamp='';
  }
  function wake(now){
    if(napStart!=null)planNap(now);
    else nextNap=Math.max(nextNap,now+30000);
  }
  function zone(el){
    if(el.closest('.crag-foe'))return 'foe';
    if(el.closest('#pet-boulder-position'))return 'stone';
    if(el.closest('#pet-runner'))return 'person';
    if(el.closest('.pet-visitor'))return 'hare';
    return '';
  }
  function show(kind,message,now){
    const x=kind==='stone'?pose.x+14:kind==='hare'?45:pose.x-(rig.human?64:84);
    const bubble=petBubble(kind,pose,rig.human);
    if(kind==='stone'&&q('.crag-scene:not([hidden]):not(.crag-far)'))bubble.x=Math.min(232,bubble.x);
    feedback.classList.toggle('pet-aside',bubble.side);
    feedback.style.left=bubble.x/4+'%';
    feedback.style.top=bubble.y/3.32+'%';
    feedback.dataset.kind=kind;
    words.textContent=message;
    feedback.hidden=false;expires=now+1480;
    effect.style.left=clamp(x,38,360)/4+'%';
    effect.style.top=(kind==='hare'?249:kind==='stone'?pose.y+13:pose.y+26)/3.32+'%';
    effect.dataset.kind=kind;effect.hidden=reduced();
    // Restart just two bounded effects, including during a rapid succession of taps.
    for(const node of [feedback,effect])for(const animation of node.getAnimations?.({subtree:true})||[])animation.currentTime=0;
  }
  function greet(now,stroke=false){
    nodAt=now;
    if(rig.naiwa&&!stroke)onLaugh();
    const messages=replies[rig.id]||replies.sisyphus;
    show('person',stroke?'谢谢你呀！':messages[reply++%messages.length],now);
  }
  function interact(kind){
    if(!enabled()||!pose)return;
    const now=performance.now();
    wake(now);
    if(!kind){exit();return;}
    if(kind==='hare'){
      hopAt=now;show('hare','蹦！',now);return;
    }
    if(blocked()||getState().awaitingAscension){
      if(phase()==='waiting')show('stone','点山景收下星火',now);
      return;
    }
    if(kind==='person'){greet(now);return;}
    if(getState().paused){show('stone','点左下角继续',now);return;}
    const gain=onPush();
    if(gain)show('stone',gain,now);
  }
  function aim(x,y,now,external=false){
    if(!pose||!enabled()||!Number.isFinite(x+y))return;
    const rect=shell.getBoundingClientRect();
    if(!rect.width||!rect.height)return;
    const px=(x-rect.left)*400/rect.width,py=(y-rect.top)*332/rect.height-74;
    if(external){
      if(px>=0&&px<=400&&py>=-74&&py<=258)return;
      // A stationary pointer next to the window is not continuous activity.
      if(outside&&Math.hypot(px-outside.x,py-outside.y)<1.5)return;
      outside={x:px,y:py};
    }else outside=null;
    wake(now);
    if(getPreferences().petFollow!==false&&!reduced()){
      point={x:px,y:py,until:now+(external?680:2450),external};
    }
  }
  function pointer(event){
    if(!enabled())return;
    const now=performance.now();
    aim(event.clientX,event.clientY,now);
    hover=zone(event.target);
    if(event.type==='pointerdown')press={kind:hover,x:event.clientX,y:event.clientY,at:now};
    if(hover!=='person'||blocked()||event.type!=='pointermove'||event.pointerType==='touch'){
      strokes=0;lastMove=null;return;
    }
    if(lastMove&&now-lastMove.time<300)strokes+=Math.min(18,Math.hypot(event.clientX-lastMove.x,event.clientY-lastMove.y));
    else strokes=0;
    lastMove={x:event.clientX,y:event.clientY,time:now};
    if(strokes>=82&&now-lastPet>3200){lastPet=now;strokes=0;greet(now,true);}
  }
  shell.addEventListener('pointermove',pointer);
  shell.addEventListener('pointerdown',pointer);
  function leave(){
    point=lastMove=press=null;strokes=0;hover='';
  }
  shell.addEventListener('pointerleave',leave);
  shell.addEventListener('pointercancel',leave);
  window.addEventListener('sisyphus-pet-look',({detail})=>{
    if(!enabled()||getPreferences().petFollow===false||reduced())return;
    if(!detail?.active){outside=null;if(point?.external)point=null;return;}
    aim(detail.x*window.innerWidth,detail.y*window.innerHeight,performance.now(),true);
  });
  stage.addEventListener('click',event=>{
    // A moving foot can leave the cursor between down and up. Don't close
    // the pet when a click on a moving figure ends over bare mountain.
    const local=press&&event.detail&&performance.now()-press.at<1200&&
      Math.hypot(event.clientX-press.x,event.clientY-press.y)<12;
    const kind=(local&&press.kind)||zone(event.target);
    press=null;interact(kind);
  });
  function shortcut(event){
    if(!enabled()||event.defaultPrevented||event.isComposing)return;
    if(event.ctrlKey||event.altKey||event.metaKey)return;
    if(event.code==='Space'||event.key==='Enter'){
      event.preventDefault();
      if(!event.repeat)interact(event.code==='Space'?'stone':'person');
    }
  }
  stage.addEventListener('keydown',shortcut);
  function frame(now,gaitPhase){
    if(!rig||!pose)return;
    if(now>=expires&&!feedback.hidden){feedback.hidden=effect.hidden=true;}
    const prefs=getPreferences();
    const laughing=rig.laugh?.dataset.laughing==='true';
    if(!enabled()||blocked()||getState().awaitingAscension||reduced()){
      if(napStart!=null)planNap(now);
      if(stamp)restPose();
      dx=dy=weight=0;point=outside=null;
      return;
    }
    const dt=clamp((now-prev)*.001,0,.1);prev=now;
    if(point&&now>point.until)point=null;
    const look=!!point&&prefs.petFollow!==false&&!laughing;
    const to=look?petFocus(point,pose,rig.id):{x:0,y:0};
    const smooth=1-Math.exp(-dt*(look?12:5));
    dx+=(to.x-dx)*smooth;dy+=(to.y-dy)*smooth;weight+=((look?1:0)-weight)*smooth;
    const mayNap=prefs.petNaps===true&&!getState().paused&&!laughing;
    if(mayNap&&now>=nextNap&&napStart===null&&petCanDoze(gaitPhase)){
      napStart=now;shell.classList.add('pet-napping');sleep.hidden=false;
      sleep.style.left=(pose.x-(pose.y<130?155:109))/4+'%';sleep.style.top=Math.max(103,pose.y-30)/3.32+'%';
    }
    if(napStart!==null&&(!mayNap||now-napStart>3600))planNap(now);
    const nap=napStart===null?0:Math.min(1,(now-napStart)/440,(3600-now+napStart)/480);
    const t=clamp((now-nodAt)/670,0,1),nod=Math.sin(t*2*Math.PI)*Math.pow(1-t,1.35);
    const jump=clamp((now-hopAt)/760,0,1);
    const lift=Math.abs(Math.sin(jump*2*Math.PI))*(1-.5*jump);
    const signature=[dx,dy,weight,nod,nap,lift].map(x=>x.toFixed(2)).join('/')+laughing;
    if(stamp===signature)return;stamp=signature;
    if(laughing){
      for(const el of [rig.head,...rig.eyes])el.removeAttribute('transform');
    }else if(rig.naiwa){
      transform(rig.head,`translate(${(dx*2.55-weight*1.23).toFixed(2)} ${(dy*2.4+nap*2.8).toFixed(2)})`);
      for(const eye of rig.eyes)transform(eye,`translate(${(1.38*dx-.89*weight).toFixed(2)} ${(1.49*dy-.59*weight).toFixed(2)})`);
    }else{
      const degrees=(dy*.96+dx*.34)*(rig.human?13:4.5)+(nod+nap)*(rig.human?13:6.5);
      if(rig.human)rig.tilt=degrees*Math.PI/180;
      const pivot=rig.human?'-35 -62':rig.id==='gpt-dragon'?'315 346':'330 347';
      transform(rig.head,`rotate(${degrees.toFixed(2)} ${pivot})`);
    }
    transform(rig.hare,`translate(${(lift*6).toFixed(1)} ${(-lift*16).toFixed(1)}) rotate(${(-lift*13).toFixed(1)})`);
  }
  return {bind,reset,frame,shortcut,get tilt(){return rig?.tilt||0;},locate(value){pose=value;},get napping(){return napStart!==null;},get hover(){return hover;}};
}
