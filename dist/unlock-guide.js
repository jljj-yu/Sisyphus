import {travelFeatures} from './routes.js';
import {getMountain,getFeatures,getUpgradeInfo,UPGRADES} from './engine.js';

// Lessons are derived from the same read-only discovery rules as the game UI.
// A new lesson never grants a feature, spends resources, or pauses the simulation.
export function unlockedGuideLessons(state) {
  const f=getFeatures(state),ids=['begin'];
  for(const id of ['auto','training'])if(f[id])ids.push(id);
  if(f.training)ids.push('assistant');
  const travel=travelFeatures(state,getMountain(state));
  if(travel.routes)ids.push('routes');
  if(travel.letters)ids.push('letters');
  for(const id of ['gear','gods','journey','eternal','terrain','batch'])if(f[id])ids.push(id);
  for(const upgrade of UPGRADES)if(upgrade.id!=='legs'&&getUpgradeInfo(state,upgrade.id)?.unlocked)ids.push('upgrade:'+upgrade.id);
  return ids;
}
const lessonTitles={routes:'山路分岔',letters:'山间来信',begin:'把故事向前推一步',auto:'学会自己前行',training:'身体锤炼',assistant:'独立的挂机助手',gear:'穿戴沿途拾遗',gods:'神谕与任务',journey:'展开完整山河图',eternal:'留下永久的力量',terrain:'读懂这段山坡',batch:'一次锤炼许多级'};
const esc=value=>String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const step=(target,title,copy,extras={})=>({target,title,copy,...extras});
function lessonSteps(id) {
  const close=step('#drawer-close','把手册收起来','点这里收纳面板，山路就会重新完整展开。以后点人物或相应图标，随时可以再次打开。',{action:'close',watch:'#drawer-close',label:'收起手册'});
  if(id.startsWith('upgrade:')){
    const upgrade=UPGRADES.find(u=>u.id===id.slice(8));if(!upgrade)return [];
    return [step('#character-interact','又一种力量被唤醒',`${upgrade.name}现在可以锤炼。点击人物，打开下方的升级栏。`,{action:'training',watch:'#character-interact',label:'找到新能力'}),step(`[data-buy="${upgrade.id}"]`,upgrade.name,`${upgrade.description} 花费按钮上标明的毅力即可升级，购买后立即生效。`),close];
  }
  return ({
    begin:[step('#push','推一把。故事从这里开始。','点击「推一把」或按空格，亲手把巨石推上山。新的能力会随着你的脚步逐一出现。',{watch:'#push',label:'我来试试'})],
    auto:[step('#pause','旅人学会了自己前行','走过最初的 20 步后，不点击也会慢慢向上。这里可以暂停或继续；手动「推一把」仍然有效。',{label:'知道暂停在哪里了'})],
    training:[step('#character-interact','点人物，打开身体锤炼','已走过 60 步，身体记住了这些努力。点击山路上的人物，升级栏会从画面下方展开。',{action:'training',watch:'#character-interact',label:'展开升级栏'}),step('[data-buy="legs"]','先让双腿更有力量','毅力来自推石与自动前行。花费按钮上的毅力升级腿部，自动推行会更快；买不起时，继续走一会儿即可。'),close],
    assistant:[step('#assistant-launch','挂机助手有自己的位置','从这里打开独立的挂机助手。它与身体锤炼分开，收起升级栏也能管理挂机设置。',{action:'assistant',watch:'#assistant-launch',label:'看看挂机设置'}),step('#assistant-panel','由你决定如何挂机','开启「自动升级」后，助手只购买已解锁的身体能力。可以选择策略、保留毅力；暂停游戏时会停止购买。',{fallback:'[data-auto-setting="enabled"]'}),step('#assistant-close','把助手收起来','这个按钮只收起助手面板，不会关闭已经开启的自动升级。以后仍从原来的助手图标打开。',{action:'close',watch:'#assistant-close',label:'收起助手'})],
    routes:[step('#route-launch','下一段，走哪条路？','点路牌查看三条随机支路，选中即出发。这一段随时能换路，点右上角关闭可沿原路继续。到下一个路口，支路加成结束。',{watch:'#route-launch',label:'知道了'})],
    letters:[step('#letters-launch','把眼前的山寄给朋友','点信封写张明信片，把分享码发给朋友。对方在「收信」里粘贴，就能看见这座山并回信。点右上角关闭，随时回到山路。',{watch:'#letters-launch',label:'知道了'})],
    gear:[step('#equipment-launch','装备回到身体周围','拾到的装备会保留在行囊中。点击装备图标，人物周围会显示衣物、护甲、手套和鞋履的对应位置。',{action:'gear',watch:'#equipment-launch',label:'看看装备位置'}),step('#equipment-orbit','按部位查看与穿戴','点击人物周围的部位，查看该位置的装备。选择「穿戴」立即获得属性提升；换下的装备仍在行囊里。',{fallback:'#growth-panel'}),close],
    gods:[step('#oracle-launch','右侧是神明留下的神谕','遇到神明并交谈后，任务会记在这里。点击右侧神谕查看进度，完成后还需要领取，祝福才会生效。',{action:'gods',watch:'#oracle-launch',label:'查看神谕与任务'}),step('#growth-panel','完成嘱托，再领取祝福','按任务要求攀登或锤炼。任务完成会出现「领取祝福」按钮；领取首级祝福后，才可继续用毅力祈愿。'),close],
    journey:[step('#map-launch','把远方展开成一幅地图','地图有独立入口。点击这里，从中国山岳一路查看世界、星球与更远的想象之山。',{action:'map',watch:'#map-launch',label:'展开完整地图'}),step('#atlas-map','现在与远方，都在图上','点选地点查看山峰故事，用地图内的范围标签与缩放控件浏览。预览未来地点不会跳过当前关卡。',{map:true}),step('#close-modal','合上地图，回到山路','右上角关闭按钮会收起整幅地图。下次再点地图图标，就能重新展开。',{action:'close',watch:'#close-modal',label:'合上地图',map:true})],
    eternal:[step('#eternal-launch','石头落下，成长留下','轮回得到的星火可以永久加点。点击这里查看永恒成长，它会跨越山峰和轮回继续生效。',{action:'eternal',watch:'#eternal-launch',label:'查看永久成长'}),step('#growth-panel','用星火铭刻力量','每项铭刻的效果和星火价格都写在卡片上。身体锤炼消耗毅力，永久成长消耗星火；由你选择何时分配。'),close],
    terrain:[step('#slope-badge','山路有高低，也有陡缓','这里显示本段坡度。坡越陡，推进越费力；护甲可以减轻额外坡阻。坡面详情可以随时打开查看。',{label:'看懂坡度了'})],
    batch:[step('#character-interact','锤炼可以成批进行','现在可以一次购买多级能力。点击人物打开升级栏，选择需要的购买数量。',{action:'training',watch:'#character-interact',label:'查看批量锤炼'}),step('.batch-controls','选择 1、10、100 或最大','「最大」只购买当前毅力能承担且未超等级上限的数量。选好数量后，再点对应能力的升级按钮。'),close],
  })[id]||[];
}

// Reveal a control inside the drawer, never scroll the mountain/document itself.
// Equivalent to nearest scrollIntoView on each local scroll container; explicit
// containers also work in WebKit versions that ignore scrollIntoView.container.
function revealInLocalScrollContainers(target) {
  for(let parent=target.parentElement;parent&&parent!==document.body&&parent!==document.documentElement;parent=parent.parentElement){
    const style=getComputedStyle(parent),r=target.getBoundingClientRect(),p=parent.getBoundingClientRect();
    const top=p.top+parent.clientTop,bottom=top+parent.clientHeight,left=p.left+parent.clientLeft,right=left+parent.clientWidth;
    if(/auto|scroll|overlay/.test(style.overflowY)&&parent.scrollHeight>parent.clientHeight){
      const delta=r.height>parent.clientHeight?r.top-top:r.top<top+6?r.top-top-6:r.bottom>bottom-6?r.bottom-bottom+6:0;
      if(delta)parent.scrollTop+=delta;
    }
    if(/auto|scroll|overlay/.test(style.overflowX)&&parent.scrollWidth>parent.clientWidth){
      const delta=r.width>parent.clientWidth?r.left-left:r.left<left+6?r.left-left-6:r.right>right-6?r.right-right+6:0;
      if(delta)parent.scrollLeft+=delta;
    }
  }
}
function clippedTargetRect(target) {
  const source=target.getBoundingClientRect();let left=Math.max(0,source.left),top=Math.max(0,source.top),right=Math.min(innerWidth,source.right),bottom=Math.min(innerHeight,source.bottom);
  for(let parent=target.parentElement;parent&&parent!==document.body;parent=parent.parentElement){
    const style=getComputedStyle(parent),r=parent.getBoundingClientRect();
    if(/auto|scroll|overlay|hidden|clip/.test(style.overflowX)){left=Math.max(left,r.left+parent.clientLeft);right=Math.min(right,r.left+parent.clientLeft+parent.clientWidth);}
    if(/auto|scroll|overlay|hidden|clip/.test(style.overflowY)){top=Math.max(top,r.top+parent.clientTop);bottom=Math.min(bottom,r.top+parent.clientTop+parent.clientHeight);}
  }
  return {left,top,right,bottom,width:Math.max(0,right-left),height:Math.max(0,bottom-top)};
}

/** Non-blocking, scoped progressive tutorial. update() may be called on every HUD tick. */
export function createUnlockGuide({getState,getPreferences,savePreferences,openPanel,closePanel,isBusy=()=>false,scope='main'}) {
  let active=null,index=0,completed=new Set(),queue=[],started=false,disposed=false,transitioning=false,ownedMap=false,lastTarget=null,focusOrigin=null,frame=0,revealedTarget=null,revealedKey='';
  const root=document.createElement('div');root.id='unlock-guide';root.className='unlock-guide';root.hidden=true;
  root.innerHTML='<div class="unlock-focus" aria-hidden="true"></div><section class="unlock-note" role="region" aria-label="功能位置指引"><div class="unlock-note-top"><span class="unlock-stamp"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m12 3 2.4 6.6L21 12l-6.6 2.4L12 21l-2.4-6.6L3 12l6.6-2.4Z"/></svg><span class="unlock-kind"></span></span><button type="button" class="unlock-dismiss" aria-label="跳过本项指引"><svg aria-hidden="true" viewBox="0 0 24 24"><use href="#i-close"/></svg></button></div><p class="unlock-course"></p><h3 class="unlock-title"></h3><p class="unlock-copy"></p><div class="unlock-note-actions"><button type="button" class="unlock-skip">稍后自己探索</button><button type="button" class="unlock-next">下一步</button></div></section><span class="unlock-announcement" role="status" aria-live="polite"></span>';
  document.body.append(root);
  const q=s=>root.querySelector(s),note=q('.unlock-note'),ring=q('.unlock-focus');
  const stored=()=>{const p=getPreferences();if(!p.unlockGuides||typeof p.unlockGuides!=='object'||Array.isArray(p.unlockGuides))p.unlockGuides={};const value=p.unlockGuides[scope];return value&&typeof value==='object'&&!Array.isArray(value)?value:{};};
  completed=new Set(Array.isArray(stored().completed)?stored().completed.filter(v=>typeof v==='string'):[]);
  const persist=()=>{stored();getPreferences().unlockGuides[scope]={version:1,completed:[...completed]};savePreferences();};
  function currentStep(){
    const s=active?lessonSteps(active)[index]:null;
    if(!s||getPreferences().appearance?.character!=='naiwa')return s;
    if(s.target==='#character-interact'){
      const copy=active==='training'?'点奶娃会逗它笑。要升级身体，点「锤炼」图标。':s.copy.replace('点击人物','点击「锤炼」');
      return {...s,target:'#training-launch',watch:'#training-launch',title:active==='training'?'点「锤炼」，升级身体':s.title,copy};
    }
    return s.action==='close'?{...s,copy:s.copy.replace('点人物或相应图标','点相应图标')}:s;
  }
  const mapDialog=()=>document.querySelector('#modal[open] #atlas-map')?.closest('dialog');
  const busy=()=>Boolean(isBusy())&&!(ownedMap&&currentStep()?.map&&mapDialog());
  const visible=element=>Boolean(element&&element.getClientRects().length&&!element.closest('[hidden]'));
  function targetFor(s){const main=document.querySelector(s.target);return visible(main)?main:s.fallback?document.querySelector(s.fallback):null;}
  function resetTarget(){lastTarget?.classList.remove('unlock-target');lastTarget=null;}
  function hide(){root.hidden=true;resetTarget();if(root.parentElement!==document.body)document.body.append(root);}
  function position(){
    if(root.hidden||!active)return;
    const s=currentStep(),target=targetFor(s);if(!visible(target)){hide();return;}ring.hidden=false;
    if(target!==lastTarget){resetTarget();lastTarget=target;target.classList.add('unlock-target');}
    const r=clippedTargetRect(target);if(!r.width||!r.height){hide();return;}
    const margin=12,gap=16,w=window.innerWidth,h=window.innerHeight;
    const x=Math.max(4,r.left-5),y=Math.max(4,r.top-5),rw=Math.max(0,Math.min(w-4,r.right+5)-x),rh=Math.max(0,Math.min(h-4,r.bottom+5)-y);
    Object.assign(ring.style,{left:x+'px',top:y+'px',width:rw+'px',height:rh+'px'});
    note.style.width=Math.min(344,w-2*margin)+'px';
    const nw=note.offsetWidth,nh=note.offsetHeight;
    let nx,ny;
    if(r.right+gap+nw<w-margin){nx=r.right+gap;ny=r.top+(r.height-nh)/2;}
    else if(r.left-gap-nw>margin){nx=r.left-gap-nw;ny=r.top+(r.height-nh)/2;}
    else if(r.top-gap-nh>margin){nx=(r.left+r.right-nw)/2;ny=r.top-gap-nh;}
    else if(r.bottom+gap+nh<h-margin){nx=(r.left+r.right-nw)/2;ny=r.bottom+gap;}
    else {nx=margin;ny=r.top>h/2?margin:h-nh-margin;}
    note.style.left=Math.max(margin,Math.min(w-nw-margin,nx))+'px';
    note.style.top=Math.max(margin,Math.min(h-nh-margin,ny))+'px';
  }
  function draw(){
    const s=currentStep();if(!s)return;
    if(busy()){hide();return;}
    const dialog=ownedMap&&s.map?mapDialog():null;
    if(dialog&&root.parentElement!==dialog)dialog.append(root);else if(!dialog&&root.parentElement!==document.body)document.body.append(root);
    const target=targetFor(s);if(!visible(target)){hide();return;}
    root.hidden=false;root.dataset.lesson=active;root.dataset.step=String(index);
    const title=active.startsWith('upgrade:')?UPGRADES.find(u=>u.id===active.slice(8))?.name:lessonTitles[active];
    q('.unlock-kind').textContent=active==='begin'?'山路初见':index===0?'新功能已解锁':'位置与操作';
    q('.unlock-course').textContent=`${title} · ${index+1} / ${lessonSteps(active).length}`;
    q('.unlock-title').textContent=s.title;q('.unlock-copy').textContent=s.copy;
    q('.unlock-next').textContent=s.label||(index===lessonSteps(active).length-1?'知道了':'下一步');
    q('.unlock-announcement').textContent=s.title+'。'+s.copy;
    note.classList.remove('unlock-enter');void note.offsetWidth;note.classList.add('unlock-enter');
    const key=active+':'+index;
    if(revealedKey!==key||revealedTarget!==target){revealInLocalScrollContainers(target);revealedKey=key;revealedTarget=target;}
    position();
  }
  function finish(){
    if(!active)return;completed.add(active);persist();active=null;index=0;ownedMap=false;hide();
    if(focusOrigin?.isConnected&&document.activeElement&&root.contains(document.activeElement))focusOrigin.focus({preventScroll:true});focusOrigin=null;
    // Give the player a moment of unobstructed mountain between discoveries.
    transitioning=true;window.setTimeout(()=>{transitioning=false;if(!disposed)update();},500);
  }
  function next({observed=false}={}){
    if(!active||disposed)return;
    const s=currentStep();
    if(!observed&&s.action){
      if(s.action==='close'){if(ownedMap)document.querySelector('#modal')?.close();closePanel?.();}
      else{if(s.action==='map')ownedMap=true;openPanel?.(s.action);}
    }else if(observed&&s.action==='map')ownedMap=true;
    index++;if(index>=lessonSteps(active).length){finish();return;}
    // Panel renderers can replace their content during the original click event.
    window.setTimeout(()=>{if(!disposed)draw();},0);
  }
  function update(){
    if(disposed)return;
    const ids=unlockedGuideLessons(getState());
    if(!started){started=true;if(getFeatures(getState()).auto&&!completed.has('begin')){completed.add('begin');persist();}}
    // Import and reset can take the player back before a lesson was available.
    if(active&&!ids.includes(active)){
      active=null;index=0;ownedMap=false;focusOrigin=null;hide();
    }
    queue=ids.filter(id=>!completed.has(id)&&id!==active);
    if(active){
      if(busy()){hide();return;}
      // A player can close a drawer or the atlas directly during its tour.
      // Release that lesson so the next unlocked feature still gets a turn.
      if(index>0&&!visible(targetFor(currentStep()))){finish();return;}
      if(root.hidden)draw();else position();
      return;
    }
    if(transitioning||busy()||!queue.length)return;
    active=queue.shift();index=0;focusOrigin=document.activeElement;draw();
  }
  function replay(){
    completed.clear();persist();active=null;index=0;ownedMap=false;transitioning=false;started=true;hide();update();
  }
  function observed(event){
    if(root.hidden||!active||root.contains(event.target))return;
    const s=currentStep();if(!s.watch||!event.target.closest?.(s.watch))return;
    const lesson=active,stepIndex=index;
    window.setTimeout(()=>{if(!disposed&&active===lesson&&index===stepIndex)next({observed:true});},0);
  }
  const resize=()=>{cancelAnimationFrame(frame);frame=requestAnimationFrame(position);};
  const key=event=>{if(event.key==='Escape'&&!root.hidden){event.preventDefault();event.stopPropagation();finish();}};
  q('.unlock-next').addEventListener('click',()=>next());q('.unlock-skip').addEventListener('click',finish);q('.unlock-dismiss').addEventListener('click',finish);
  document.addEventListener('click',observed,true);document.addEventListener('keydown',key,true);window.addEventListener('resize',resize);document.addEventListener('scroll',resize,true);
  return {update,replay,destroy(){disposed=true;cancelAnimationFrame(frame);resetTarget();document.removeEventListener('click',observed,true);document.removeEventListener('keydown',key,true);window.removeEventListener('resize',resize);document.removeEventListener('scroll',resize,true);root.remove();},get active(){return active;}};
}
