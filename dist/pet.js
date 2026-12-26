import {copyKing} from './king.js';
import {getFeatures,getMountain} from './engine.js';
import {normalizeAutomationPreferences} from './automation.js';
import {sampleRoad,sampleRoadAt,roadPalette,roadSVGPath,supportPose} from './terrain.js';
import {normalizeAppearance,characterById} from './appearance-data.js';
import {getSceneTheme} from './scene-theme.js';
import {createPetScene} from './pet-scene.js';
import {createPetInteraction,petStatus} from './pet-interaction.js';
import {getRouteState,routePosition} from './routes.js';
import {petRouteSheet,takePetRoute} from './pet-routes.js';

const symbols={
  gear:'M3 9l2-5h14l2 5v10H3z M3 10h18M10 10v4h4v-4M6 14v5m12-5v5M8 5v5m8-5v5',
  gods:'M12 2l2.8 7.2L22 12l-7.2 2.8L12 22l-2.8-7.2L2 12l7.2-2.8Z',
  summit:'M2 20 9 5l4 8 3-6 6 13ZM6 12l2.5 1.6 2.5-2M15 3h4m-2-2v4',
  settings:'M10 3h4l.5 2.6L17 7l2.5-.9 2 3.6-2.1 1.7v2.1l1.9 1.7-2 3.5-2.6-.9-2 1.1-.6 2.4H10l-.6-2.4-2.2-1.2-2.6.9-2.1-3.5 2.1-1.7v-2L2.5 9.6l2.1-3.5L7 7l2.4-1.4Z M15.3 12a3.3 3.3 0 1 1-6.6 0 3.3 3.3 0 1 1 6.6 0Z',
  expand:'M13 4h7v7M11 20H4v-7M20 4l-6 6M4 20l6-6',
  fork:'M12 22V10M12 5V2M12 4H5L2 7l3 3h7M12 12h7l3 3-3 3h-7',
  close:'M5 5l14 14M19 5 5 19',
  pause:'M8 6v12m8-12v12', play:'M8 5l11 7-11 7Z',
  garment:'M8 4L2 8l3 5 3-2v9h8v-9l3 2 3-5-6-4q-4 5-8 0Z',
  drag:'M9 5h.1M15 5h.1M9 12h.1M15 12h.1M9 19h.1M15 19h.1'
};
const emblem=type=>`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${symbols[type]}"/></svg>`;

const hare=`<ellipse cx="0" cy="-.2" rx="10" ry="2" fill="#19242a" stroke="none" opacity=".45"/>
<g class="pet-hare" stroke="#44382f" stroke-width=".9" stroke-linejoin="round" fill="#f6e4c2">
  <circle cx="-8" cy="-3" r="2.4"/>
  <path d="M-6 1C-9-5-5-11 2-9L6-7 5-1 8 0 4 1H-6Z"/>
  <path d="M-5-1q1-6 4-3l2 3h1" fill="#d2b894" stroke="#bba080"/>
  <g class="pet-hare-head">
    <path class="pet-ears" d="M4-10Q-2-15 0-20Q3-21 6-12Q6-21 9-20Q11-17 7-10Z"/>
    <path d="M2-7Q1-14 7-13Q12-12 11-8Q10-5 5-6" />
    <circle cx="8" cy="-10" r=".6" fill="#241e1b"/>
  </g>
</g>`;

const markup=`
  <canvas class="pet-land" width="1000" height="830" aria-hidden="true"></canvas>
  <button type="button" class="pet-stage" aria-label="点旅人互动，点巨石助推，点山景返回" aria-keyshortcuts="Space Enter">
    <svg class="pet-world" viewBox="0 -74 400 332" aria-hidden="true">
      <g class="pet-motes" stroke="none" fill="#ffe7a5">${[77,112,205,292,347,330,48,244].map((x,i)=>`<circle cx="${x}" cy="${12+((i*41)%85)}" r="${.9+(i%3)*.28}" style="animation-delay:${-i*1.8}s"/>`).join('')}</g>
      <path class="pet-ridge" stroke="#fff1c6" stroke-dasharray=".4 4 1 3 4 8" stroke-width=".84" opacity=".68" fill="none"/>
      <g class="pet-visitor">${hare}</g>
      <g class="pet-figure"></g>
    </svg>
  </button>
  <span class="pet-effect" aria-hidden="true" hidden><i></i><i></i><i></i><i></i></span>
  <span class="pet-reply" role="status" aria-live="polite" hidden>
    <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 17C-4 8 4-1 10 6 16-1 24 8 10 17Z"/></svg>
    <span class="pet-words"></span>
  </span>
  <span class="pet-sleep" hidden aria-hidden="true">z <b>z</b> Z</span>
  <div class="pet-toolbar">
    <div class="pet-drag" title="拖动桌宠"><span class="pet-grip" aria-hidden="true">${emblem('drag')}</span>
      <div class="pet-caption"><strong class="pet-name">永恒之坡</strong><span class="pet-chapter"></span></div>
    </div>
    <button type="button" class="pet-fork" aria-label="选择山路" aria-controls="pet-routes" aria-expanded="false" title="选择山路" hidden>${emblem('fork')}</button>
    <button type="button" class="pet-gear" aria-label="桌宠设置" aria-controls="pet-settings" aria-expanded="false" title="桌宠设置">${emblem('settings')}</button>
    <button type="button" class="pet-full pet-return" aria-label="返回完整界面" title="返回完整界面">${emblem('expand')}</button>
  </div>
  <button type="button" class="pet-notice" hidden>
    <span class="pet-notice-icon"></span><span class="pet-notice-copy" role="status" aria-live="polite"></span><b class="pet-unread"></b>
  </button>
  <div class="pet-bottom">
    <button type="button" class="pet-pause" aria-label="暂停攀登">${emblem('pause')}</button>
    <div class="pet-progress">
      <div class="pet-metrics"><strong class="pet-altitude"></strong><span class="pet-target"></span><span class="pet-percent"></span></div>
      <span class="pet-meter" role="progressbar" aria-label="攀登进度" aria-valuemin="0" aria-valuemax="100"><i></i></span>
      <span class="pet-status"></span><span class="pet-hint" aria-hidden="true"></span>
    </div>
  </div>
  <section class="pet-routes" id="pet-routes" hidden aria-label="选择山路"></section>
  <section class="pet-settings" id="pet-settings" hidden aria-label="桌宠设置">
    <label class="pet-setting"><span>游戏声音</span><input type="checkbox" class="pet-audio"></label>
    <label class="pet-setting"><span>视线跟随</span><input type="checkbox" class="pet-follow"></label>
    <label class="pet-setting"><span>偶尔打盹</span><input type="checkbox" class="pet-naps" aria-describedby="pet-play-note"></label>
    <p id="pet-play-note">点旅人互动，点石头助推。打盹时进度照常累计。</p>
    <div class="pet-hunt-settings" hidden>
      <label class="pet-setting"><span>沿途打怪</span><input type="checkbox" class="pet-crags"></label>
      <button type="button" class="pet-journal" title="回到主界面查看山怪志">山怪志 ↗</button>
    </div>
    <label class="pet-setting"><span>自动换关</span><input type="checkbox" class="pet-ascend"></label>
    <div class="pet-training-options">
      <label class="pet-setting"><span>自动锤炼</span><input type="checkbox" class="pet-auto"></label>
      <label class="pet-setting"><span>升级策略</span><select class="pet-strategy"><option value="balanced">均衡成长</option><option value="speed">推进优先</option><option value="income">毅力优先</option></select></label>
      <label class="pet-setting"><span>保留毅力</span><select class="pet-reserve"><option value="0">不保留</option><option value="50">50</option><option value="200">200</option><option value="500">500</option></select></label>
    </div>
    <p class="pet-training-note"></p><p class="pet-platform"></p>
    <button type="button" class="pet-appearance-button">${emblem('garment')} 更换角色与巨石</button>
  </section>`;


/** One view of the running game, never a second simulation or save writer. */
export function createPet({score,getState,selectedPath=()=>null,getPreferences,savePreferences,onChanged,onOpen,onNotice,onModeChange,onFrame,onLaugh,onPush,getPhase,motionReduced}) {
  let active=false,pip=null,native=false,noticeTimer=0,unread=0,lastNotice=null,opening=false,lastMountain='',lastCycle=-1,transitionTimer=0;
  const host=document.createElement('div');host.id='pet-home';document.body.append(host);
  const shell=document.createElement('section');shell.id='pet-shell';shell.className='pet-shell';shell.hidden=true;shell.setAttribute('aria-label','西西弗斯桌宠');
  shell.innerHTML=markup;
  host.append(shell);
  const q=s=>shell.querySelector(s);
  score?.bindPet(q('.pet-audio'));
  const settingsPanel=q('.pet-settings'),forkPanel=q('.pet-routes'),forkButton=q('.pet-fork');
  const stageEnabled=()=>active&&settingsPanel.hidden&&forkPanel.hidden;
  const original=document.querySelector('#actor-layer'),pairs=[],world=q('.pet-world');
  const renderPlate=createPetScene(q('.pet-land'));
  const interaction=createPetInteraction({
    shell,getState,getPreferences,onLaugh,onPush,exit,reduced:motionReduced,
    enabled:stageEnabled,
    phase:getPhase
  });
  let visualStamp='',sourceKing=null,petKing=null;
  function syncRig(){
    const stamp=original.querySelector('#actor').dataset.appearance||'default';
    if(stamp===visualStamp)return;visualStamp=stamp;pairs.length=0;
    // Copy only the referenced definitions and moving rig, never the world decor.
    const copy=original.cloneNode(false);
    copy.append(original.querySelector('defs').cloneNode(true),original.querySelector('#actor').cloneNode(true));
    copy.querySelectorAll('[id]').forEach(el=>{const id=el.id;el.id='pet-'+id;if(!['actor','slope-rig'].includes(id)&&(el.closest('#pet-actor')||el.closest('defs')))pairs.push([original.querySelector('#'+id),el]);});
    copy.querySelectorAll('*').forEach(el=>{for(const attr of [...el.attributes])if(attr.value.includes('url(#'))el.setAttribute(attr.name,attr.value.replaceAll('url(#','url(#pet-'));});
    copy.querySelectorAll('image[href]').forEach(el=>el.setAttribute('href',new URL(el.getAttribute('href'),location.href).href));
    const defs=copy.querySelector('defs');defs.dataset.petActorDefs='true';world.querySelector('[data-pet-actor-defs]')?.remove();world.prepend(defs);
    const figure=copy.querySelector('#pet-actor');(q('#pet-actor')||q('.pet-figure')).replaceWith(figure);
    sourceKing=original.querySelector('#film-king');petKing=figure.querySelector('#pet-film-king');
    interaction.bind(original.querySelector('#actor').dataset.character);
  }
  syncRig();
  // Both views read the same live state; the miniature uses its own camera only.
  const setText=(selector,text)=>{const node=q(selector);if(node.textContent!==text)node.textContent=text;};
  const bridge=()=>window.webkit?.messageHandlers?.sisyphus;
  const post=message=>bridge()?.postMessage(message);
  let lastFollow=null;
  function syncFollow(){
    if(!native)return;
    const follow=stageEnabled()&&getPreferences().petFollow!==false&&!motionReduced();
    if(lastFollow===follow)return;
    lastFollow=follow;post({action:'petFollow',enabled:follow});
  }
  function keydown(event){
    if(active&&event.target.ownerDocument===shell.ownerDocument&&event.key==='Escape'&&(!forkPanel.hidden||!settingsPanel.hidden)){
      const button=forkPanel.hidden?q('.pet-gear'):forkButton;
      event.preventDefault();panel(null);button.focus();return;
    }
    if(event.target===shell.ownerDocument.body)interaction.shortcut(event);
  }
  window.addEventListener('keydown',keydown);
  function syncSettings(){const s=getState(),a=normalizeAutomationPreferences(getPreferences().automation);q('.pet-auto').checked=a.enabled;q('.pet-auto').disabled=!getFeatures(s).training;q('.pet-strategy').value=a.strategy;q('.pet-reserve').value=String(a.reserve);q('.pet-ascend').checked=s.autoAscend;q('.pet-platform').textContent=native?'拖动山名可移动桌宠。':pip?'关闭原网页后悬浮窗口会随之关闭。':'使用 Mac 应用可将桌宠悬浮在其他窗口上。';}
  function remember(){const p=getPreferences();p.automation=normalizeAutomationPreferences({enabled:q('.pet-auto').checked,strategy:q('.pet-strategy').value,reserve:Number(q('.pet-reserve').value)});savePreferences();update();}
  for(const s of ['.pet-auto','.pet-strategy','.pet-reserve'])q(s).addEventListener('change',remember);
  q('.pet-ascend').addEventListener('change',()=>{getState().autoAscend=q('.pet-ascend').checked;onChanged();});
  for(const [selector,preference] of [['.pet-follow','petFollow'],['.pet-naps','petNaps']]){
    q(selector).addEventListener('change',event=>{
      getPreferences()[preference]=event.target.checked;savePreferences();interaction.reset();
    });
  }
  let displayedLeg='';
  function panel(next){
    for(const [element,button,icon,label] of [[settingsPanel,q('.pet-gear'),'settings','桌宠设置'],[forkPanel,forkButton,'fork','选择山路']]){
      const open=next===element;
      if(open!==element.hidden)continue;
      element.hidden=!open;
      button.setAttribute('aria-expanded',String(open));
      button.title=open?(element===forkPanel?'收起山路':'收起设置'):label;
      button.setAttribute('aria-label',button.title);
      button.innerHTML=emblem(open?'close':icon);
      element.scrollTop=0;
    }
    shell.classList.toggle('pet-routing',next===forkPanel);
    syncFollow();
    for(const selector of ['.pet-stage','.pet-notice','.pet-bottom'])q(selector).inert=!!next;
    if(next)interaction.reset();
    displayedLeg='';
    if(next===settingsPanel){
      q('.pet-follow').checked=getPreferences().petFollow!==false;
      q('.pet-naps').checked=getPreferences().petNaps===true;
      syncSettings();
    }
  }
  function updateFork(s,m,selected){
    const leg=routePosition(s,m);
    forkButton.hidden=!leg.unlocked||leg.finished||getPhase()!=='none';
    if(forkButton.hidden){
      if(!forkPanel.hidden)panel(null);
      return;
    }
    forkButton.classList.toggle('pet-fork-offer',!selected);
    if(forkPanel.hidden){
      const title=selected?'改道 · '+selected.name+' · '+selected.effect:'选择山路 · 三条支路可选';
      if(forkButton.title!==title){forkButton.title=title;forkButton.setAttribute('aria-label',title);}
      return;
    }
    const stamp=leg.key+'|'+s.routes.seed+'|'+(selected?.id??'');
    if(displayedLeg===stamp)return;
    const refocus=forkPanel.contains(shell.ownerDocument.activeElement);
    displayedLeg=stamp;
    forkPanel.innerHTML=petRouteSheet(getRouteState(s,m));
    forkPanel.scrollTop=0;
    if(refocus)forkButton.focus();
  }
  q('.pet-gear').addEventListener('click',()=>panel(settingsPanel.hidden?settingsPanel:null));
  forkButton.addEventListener('click',event=>{
    panel(forkPanel.hidden?forkPanel:null);
    update();
    if(!event.detail&&!forkPanel.hidden){
      const selected=forkPanel.querySelector('[aria-pressed=true]');
      (selected?.dataset.petRoute?selected:forkPanel.querySelector('button'))?.focus();
    }
  });
  forkPanel.addEventListener('click',event=>{
    const button=event.target.closest('[data-pet-route]');
    if(!active||forkPanel.hidden||!button||getPhase()!=='none')return;
    const s=getState();
    if(!takePetRoute(s,getMountain(s),button.dataset.leg,button.dataset.petRoute||null)){
      displayedLeg='';update();return;
    }
    panel(null);
    onChanged();
    if(!event.detail&&!forkButton.hidden)forkButton.focus();
  });
  q('.pet-drag').addEventListener('pointerdown',event=>{if(native&&event.button===0)post({action:'drag'});});
  q('.pet-appearance-button').addEventListener('click',()=>exit('appearance'));
  q('.pet-journal').addEventListener('click',()=>exit('crags'));
  q('.pet-pause').addEventListener('click',event=>{
    const s=getState();if(s.awaitingAscension||getPhase()!=='none')return;
    s.paused=!s.paused;interaction.reset();onChanged();
    if(event.detail)event.currentTarget.blur();
  });
  q('.pet-full').addEventListener('click',()=>exit());
  q('.pet-notice').addEventListener('click',()=>{const target=lastNotice?.target;unread=0;lastNotice=null;shell.classList.remove('pet-has-notice');q('.pet-notice').hidden=true;exit(target);});
  function mode(value){
    interaction.reset();
    active=value;
    syncFollow();
    document.body.classList.toggle('pet-mode',value&&!pip);
    document.body.classList.toggle('native-pet',value&&native);
    shell.hidden=!value;
    if(!value) {
      panel(null);
      // Already back in the game. Avoid pinning an obsolete event on reentry.
      unread=0;lastNotice=null;
      q('.pet-notice').hidden=true;
      shell.classList.remove('pet-has-notice','pet-event');
      clearTimeout(noticeTimer);
    }
    onModeChange?.(value);
  }
  async function enter({inline=false}={}) {
    if(active||opening)return;
    if(!getFeatures(getState()).auto){onNotice('再推几步，学会自动前行后就可以开启桌宠。');return;}
    if(document.querySelector('#modal')?.open)document.querySelector('#modal').close();
    native=!!bridge();
    if(native){post({action:'pet'});mode(true);syncSettings();update();return;}
    if(!inline&&window.documentPictureInPicture?.requestWindow){
      opening=true;
      try{
        pip=await window.documentPictureInPicture.requestWindow({width:420,height:350});
        pip.addEventListener('keydown',keydown);
        pip.document.title='西西弗斯 · 桌宠';pip.document.documentElement.lang='zh-CN';
        for(const file of ['fonts/art-type.css','pet.css','appearance.css','typography.css','crag-art.css','crags.css']){const link=pip.document.createElement('link');link.rel='stylesheet';link.href=new URL(file,location.href).href;pip.document.head.append(link);}
        pip.document.body.className='pet-window';pip.document.body.style.backgroundColor=getSceneTheme(getMountain(getState()).theme).chrome;pip.document.body.append(shell);
        const floating=pip;
        const animate=()=>{if(pip!==floating||floating.closed)return;onFrame?.();floating.requestAnimationFrame(animate);};
        floating.requestAnimationFrame(animate);
        pip.addEventListener('pagehide',()=>{if(pip!==floating)return;pip=null;host.append(shell);mode(false);onChanged();},{once:true});
      }catch{pip=null;onNotice('此浏览器未能打开悬浮窗口，已切换到网页桌宠视图。');}finally{opening=false;}
    }
    mode(true);syncSettings();update();
  }
  function exit(target){
    if(native)post({action:'full'});
    if(pip){const w=pip;pip=null;host.append(shell);w.close();window.focus();}
    mode(false);onOpen(target);onChanged();
  }
  function notify({type,message,target}){
    if(!active||!['gear','god-encounter','god-quest-ready','god-blessing','god-blessing-granted','god-quest-claimed','blessing-granted','summit','stage'].includes(type))return;
    unread=Math.min(99,unread+1);lastNotice={type,message,target};
    shell.classList.add('pet-has-notice');q('.pet-notice').hidden=false;q('.pet-notice-icon').innerHTML=emblem(type==='gear'?'gear':['summit','stage'].includes(type)?'summit':'gods');setText('.pet-notice-copy',message);q('.pet-notice').title=message;setText('.pet-unread',unread>1?String(unread):'');
    shell.classList.remove('pet-event');void shell.offsetWidth;shell.classList.add('pet-event');clearTimeout(noticeTimer);noticeTimer=setTimeout(()=>shell.classList.remove('pet-event'),4600);
  }
  function syncAnimation(){
    if(!active)return;
    syncRig();
    if(visualStamp.startsWith('sisyphus:'))copyKing(sourceKing,petKing,interaction.tilt);
    for(const [source,target]of pairs)if(source)for(const key of ['d','transform','style','viewBox','x','y','width','height','data-planted','data-laughing','opacity']){const v=source.getAttribute(key);if(v!==null&&target.getAttribute(key)!==v)target.setAttribute(key,v);}
  }
  function update(){
    if(!active)return;
    syncFollow();
    syncRig();
    const look=normalizeAppearance(getPreferences().appearance);shell.dataset.character=look.character;shell.dataset.stone=look.stone;shell.setAttribute('aria-label',characterById(look.character).name+'桌宠');
    const s=getState(),m=getMountain(s),a=normalizeAutomationPreferences(getPreferences().automation);
    const theme=m.theme||'hill',progress=Math.min(.98,Math.max(0,s.height/m.height)),pose=supportPose(sampleRoad(progress,theme,'pet').x,theme,1.08,'pet');
    shell.dataset.cycle=String(s.cycle);shell.dataset.mountain=m.id;shell.dataset.theme=theme;
    if(m.id!==lastMountain||s.cycle!==lastCycle){
      interaction.reset();
      const changed=!!lastMountain;lastMountain=m.id;lastCycle=s.cycle;
      const material=getSceneTheme(theme);
      shell.dataset.uiTheme=material.id;shell.dataset.uiFamily=material.family;
      for(const name of ['surface','raised','ink','muted','accent','onAccent','edge','chrome','chromeInk'])shell.style.setProperty('--scene-'+name.replace(/[A-Z]/g,c=>'-'+c.toLowerCase()),material[name]);
      if(pip)pip.document.body.style.backgroundColor=material.chrome;
      const palette=roadPalette(theme);
      renderPlate(theme);
      q('.pet-ridge').setAttribute('d',roadSVGPath(theme,'pet').surface);
      const visitor=q('.pet-visitor');
      visitor.style.display=['mars','asteroid','city','babel','library','memory-archive','endless-library','cosmos','universe-spine'].includes(theme)?'none':'';
      visitor.setAttribute('transform',`translate(44 ${sampleRoadAt(44,theme,'pet').y-1})`);
      shell.dataset.chapter=palette.chapter;
      setText('.pet-target',` / ${m.height.toLocaleString('zh-CN',{maximumFractionDigits:0})} ${m.unit||'m'}`);
      q('.pet-name').title=m.name;
      shell.classList.toggle('pet-long-title', m.name.replaceAll(' ','').length>=7);
      
      if(changed){
        shell.classList.remove('pet-new-mountain');void shell.offsetWidth;shell.classList.add('pet-new-mountain');clearTimeout(transitionTimer);transitionTimer=setTimeout(()=>shell.classList.remove('pet-new-mountain'),1800);
        notify({type:'stage',message:`已抵达${m.name}，新的山路开始了。`,target:undefined});
      }
    }
    interaction.locate(pose);
    const stageLabel='点旅人或按回车互动，点石头或按空格助推，点山景返回';
    q('.pet-stage').setAttribute('aria-label',m.name+'，'+stageLabel);
    const route=selectedPath();
    updateFork(s,m,route);
    const caption=forkButton.hidden?shell.dataset.chapter:route?.name||'可选山路 ↗';
    setText('.pet-chapter',`第 ${s.rebirths+1} 程 · ${caption}`);
    q('.pet-chapter').title=route?.effect||caption;
    q('#pet-actor').setAttribute('transform',`translate(${pose.x.toFixed(2)} ${pose.y.toFixed(2)})`);
    q('#pet-slope-rig').setAttribute('transform',`rotate(${pose.angle.toFixed(3)}) scale(1.08)`);
    const features=getFeatures(s);
    shell.classList.toggle('pet-before-training',!features.training);
    setText('.pet-name',m.name);
    setText('.pet-altitude',s.height.toLocaleString('zh-CN',{maximumFractionDigits:m.height>100000?0:1}));
    const percent=(progress*100).toFixed(1);
    const meter=q('.pet-meter');
    if(meter.getAttribute('aria-valuenow')!==percent){
      meter.setAttribute('aria-valuenow',percent);
      meter.style.setProperty('--pet-progress',percent+'%');
      setText('.pet-percent',percent+'%');
    }
    const pause=q('.pet-pause');
    if(pause.dataset.paused!==String(s.paused)){
      pause.dataset.paused=String(s.paused);
      pause.title=s.paused?'继续攀登':'暂停攀登';
      pause.setAttribute('aria-label',pause.title);pause.innerHTML=emblem(s.paused?'play':'pause');
    }
    const phase=getPhase();
    pause.disabled=s.awaitingAscension||phase!=='none';
    setText('.pet-status',petStatus(s,phase,a.enabled&&features.training,interaction.napping));
    const hint={stone:'点石头助推',person:look.character==='naiwa'?'点奶娃逗笑':'摸摸头',hare:'点小兔',foe:s.crags.rest?'向上走':q('.crag-weak')?'金环 · 重击':'点怪助推'}[interaction.hover];
    setText('.pet-hint',!pause.disabled&&!s.paused&&!interaction.napping?(hint||''):'');
    shell.classList.toggle('pet-resting',s.paused||s.awaitingAscension);
    shell.classList.toggle('reduce-motion',motionReduced());
    syncAnimation();
    q('.pet-auto').disabled=!features.training;
    q('.pet-training-options').hidden=!features.training;
    q('.pet-training-note').hidden=!features.training;
    setText('.pet-training-note','自动锤炼会消耗毅力，暂停时停止。');
  }
  window.addEventListener('sisyphus-native-request',event=>{if(event.detail?.mode==='pet')enter();else exit();});
  window.addEventListener('sisyphus-native-mode',event=>{native=!!bridge();if(event.detail?.mode==='pet'){if(!getFeatures(getState()).auto){post({action:'full'});return;}if(document.querySelector('#modal')?.open)document.querySelector('#modal').close();mode(true);syncSettings();update();}else mode(false);});
  return {enter,exit,update,syncAnimation,notify,frame(now,phase){
    interaction.frame(now,phase);
    if(active){
      const state=getState();
      renderPlate.frame(now,{progress:state.height/getMountain(state).height,phase,
        paused:state.paused||state.awaitingAscension||!stageEnabled()||interaction.napping,reduced:motionReduced()});
    }
    if(active&&visualStamp.startsWith('sisyphus:'))copyKing(sourceKing,petKing,interaction.tilt);
  },get napping(){return active&&interaction.napping;},get active(){return active;},get backgroundActive(){return active&&(!!pip||native);},get floatingWindow(){return pip;}};
}
