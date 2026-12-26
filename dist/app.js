import {createWildlife} from './living-trail.js';
import {sceneArtwork} from './scenery.js';
import {createMountainArt} from './mountain-art.js';
import {createAtmosphere} from './atmosphere.js';
import {createExpedition} from './expedition.js';
import {travelFeatures} from './routes.js';
import {createWorldUI} from './world-ui.js';
import {createUnlockGuide} from './unlock-guide.js';
import {getGuideHTML} from './guide.js';
import {MOUNTAINS,UPGRADES,GODS,createState,getFeatures,getRates,getMountain,getSlopeInfo,push,tick,ascend,loadState,serialize,drainEvents} from './engine.js';
import {RARITIES,getGearBonuses} from './gear.js';
import {getGodStatus} from './encounters.js';
import {createPanels} from './panels.js';
import {createJourneyMap} from './journey-map.js';
import {createPet} from './pet.js';
import {createCrags} from './crags.js';
import {cragsOpen} from './crag-hunt.js';
import {playChuckle} from './naiwa-audio.js';
import {createAppearance} from './appearance.js';
import {normalizeAppearance} from './appearance-data.js';
import {cameraPose} from './camera.js';
import {roadSVGPath,roadPalette,sampleRoad,supportPose} from './terrain.js';
import {STONE} from './push-motion.js';
import {strideTurn,addPush,releasePush,fallingStone} from './stone-motion.js';
import {sampleFallTiming} from './fall-timing.js';
import {normalizeAutomationPreferences,runAutoTraining} from './automation.js';

import {startTrialUI} from './trial-ui.js';

// A separate entry point keeps run combat, clocks and unlocks out of the desktop save.
const webClient=!window.webkit?.messageHandlers?.sisyphus;
if(webClient&&new URLSearchParams(location.search).get('trial')==='1')startTrialUI();
else startIdle();
function startIdle(){
const $ = id => document.getElementById(id);
const icon = name => `<svg aria-hidden="true"><use href="#i-${name}"/></svg>`;
const tutorialPreview = new URLSearchParams(location.search).get('tutorial') === '1';
const SAVE_KEY = tutorialPreview ? 'sisyphus.tutorial-preview.v4' : 'sisyphus.eternal-ascent.v1';
const PREF_KEY = 'sisyphus.preferences.v1';
let storageOK = true;
function readLocal(key) { try { return localStorage.getItem(key); } catch { storageOK = false; return null; } }
const rawSaved=readLocal(SAVE_KEY);
if(webClient&&!tutorialPreview){
  const launch=$('trial-launch');
  launch.hidden=false;
  const url=new URL(location.href);
  url.searchParams.set('trial','1');
  launch.href=url.href;
}
let migratedSave=false;try{migratedSave=[1,2,3].includes(JSON.parse(rawSaved)?.version);}catch{}
let saved = loadState(rawSaved, Date.now());
let state = saved.state;
let preferences = {};
try { preferences = JSON.parse(readLocal(PREF_KEY)) || {}; } catch {}
if(typeof preferences!=='object'||Array.isArray(preferences))preferences={};
preferences.automation=normalizeAutomationPreferences(preferences.automation);
preferences.appearance=normalizeAppearance(preferences.appearance);
document.body.classList.toggle('reduce-motion', !!preferences.reducedMotion);
let fallPhase='none',fallDue=0,pendingDialogues=[];
let worldUI,unlockGuide;
let activeTab = 'training', lastFrame = Date.now(), lastPaint = 0, lastSave = Date.now(), fallActive = false, fallTimer, closeFallTimer, toastTimer, rotation = 0, oldHeight = state.height, hiddenSnapshot = null, gaitPhase=0;
let audioContext, audioBus, soundEnabled = false;
let gearVisualStamp='',journeyMessages=[],lastSceneWidth=0,lastSceneHeight=0,resizeTimer,manualMotionUntil=0,manualStepStart=0,manualStepFrom=0,manualStepTo=0,manualStepQueued=false,motionHeight=state.height,motionCycle=state.cycle,roadPose=null;
const fmt = (value, digits=0) => new Intl.NumberFormat('zh-CN', {maximumFractionDigits:digits,minimumFractionDigits:digits}).format(Number.isFinite(value)?value:0);
const compact = value => value >= 1e12 ? value.toExponential(2) : value >= 1e8 ? `${fmt(value/1e8,1)}亿` : value >= 1e5 ? `${fmt(value/1e4,1)}万` : fmt(value, value < 10 ? 1 : 0);
const metric = (value,digits=1) => value>=100000?compact(value):fmt(value,digits);
const heightText = value => value >= 1e8 ? `${compact(value/1000)} km` : value >= 100000 ? `${fmt(value/1000,1)} km` : `${fmt(value)} m`;
const rarityInfo=id=>RARITIES.find(r=>r.id===id)||RARITIES[0];
const mountainUnit = mountain => mountain.unit||'m';
const chapters = () => [...new Map(MOUNTAINS.map(m=>[m.chapterId||'journey',{id:m.chapterId||'journey',name:m.chapterName||'群山之旅'}])).values()];

function toast(text) { $('toast').textContent=text; $('toast').classList.add('show'); clearTimeout(toastTimer); toastTimer=setTimeout(()=>$('toast').classList.remove('show'),3200); }
function save() {
  try { localStorage.setItem(SAVE_KEY,document.hidden&&hiddenSnapshot&&!backgroundRunning()?hiddenSnapshot:serialize(state,Date.now())); storageOK=true; $('save-status').innerHTML=`${icon('check')}进度自动保存在此浏览器`; }
  catch { storageOK=false; $('save-status').textContent='浏览器存储不可用，请在设置中导出进度'; }
  lastSave=Date.now();
}
function savePrefs() { try { localStorage.setItem(PREF_KEY,JSON.stringify(preferences)); } catch {} }

const panels=createPanels({getState:()=>state,isBlocked:()=>state.awaitingAscension||fallActive,onChanged:()=>{updateUI();save();},onNotice:message=>{toast(message);chime(440);},getAutomation:()=>preferences.automation,onAutomation:value=>{preferences.automation=value;savePrefs();updateUI();},onTalk:openGodDialogue,onBlessing:showBlessing,onTab:tab=>{activeTab=tab;$('growth-title').textContent=({training:'锤炼身体',gear:'整理行囊',gods:'神明的嘱托',eternal:'永久成长'})[tab];}});
function renderCards(){panels.render();}
function updateCards(){panels.update();}
function switchTab(tab){if(worldUI)worldUI.openPanel(tab);else panels.setTab(tab);}

const journeyMap=createJourneyMap({mount:$('journey-map'),getState:()=>state});
let modalMap=null,lastAutoTraining=Date.now();
const appearance=createAppearance({getPreferences:()=>preferences,savePreferences:savePrefs,openModal,closeModal:()=>$('modal').close(),onChange:()=>updateUI(),onNotice:toast});
$('appearance-launch').addEventListener('click',()=>appearance.open());
function onLaugh(){
  if(fallActive||$('modal').open||!appearance.laugh())return;
  appearance.tickLaugh(motionReduced());
  pet.syncAnimation();
  if(soundEnabled&&audioContext)playChuckle(audioContext,audioBus);
}
const pet=createPet({onLaugh,onPush:doPush,motionReduced,getPhase:()=>fallActive?fallPhase:"none",selectedPath:()=>expedition.selectedPath(),onFrame:()=>advanceFrame(),getState:()=>state,getPreferences:()=>preferences,savePreferences:savePrefs,onChanged:()=>{updateUI();save();if(state.awaitingAscension&&state.autoAscend&&fallActive)serviceFall(Date.now());},onNotice:toast,onOpen:target=>{if(target==='crags'){hunt.journal();return;}if(target==='appearance'){appearance.open();return;}if(target){switchTab(target);requestAnimationFrame(()=>$('growth-panel').scrollIntoView({block:'start',behavior:preferences.reducedMotion?'auto':'smooth'}));}},onModeChange:active=>{if(!active&&document.hidden){hiddenSnapshot=serialize(state,Date.now());clearTimeout(fallTimer);clearTimeout(closeFallTimer);save();}}});
$('pet-launch').addEventListener('click',()=>pet.active?pet.exit():pet.enter());
const hunt=createCrags({getState:()=>state,getPet:()=>pet,openModal,save,onPush:doPush,blocked:()=>fallActive,reduced:motionReduced,onChime:chime});

worldUI=createWorldUI({onLaugh,getState:()=>state,getPreferences:()=>preferences,savePreferences:savePrefs,onTab:tab=>panels.setTab(tab),onMap:openAtlas,onAppearance:()=>appearance.open()});
const mountainArt=createMountainArt();
const wildlife=createWildlife();
const atmosphere=createAtmosphere();
const expedition=createExpedition({
  getState:()=>state,getPreferences:()=>preferences, savePreferences:savePrefs,
  openModal, toast, onChoose:()=>{save();updateUI();chime(392,.24);},
  closePanel:()=>worldUI.closePanel({focus:false}),
});
unlockGuide=createUnlockGuide({getState:()=>state,getPreferences:()=>preferences,savePreferences:savePrefs,openPanel:kind=>worldUI.openPanel(kind),closePanel:()=>worldUI.closePanel(),scope:SAVE_KEY,isBusy:()=>pet.active||fallActive||$('modal').open||!!(worldUI?.active&&!unlockGuide?.active)});
$('slope-badge').addEventListener('click',()=>$('terrain-help').click());

let shownCycle=-1;
function updateDiscovery() {
  const features=getFeatures(state);
  document.querySelectorAll('[data-feature]').forEach(element=>{element.hidden=!element.dataset.feature.split(' ').some(key=>features[key]);});
  const hasGrowth=features.training||features.gear||features.gods||features.eternal;
  $('game-grid').classList.toggle('focused',!hasGrowth);
  document.body.classList.toggle('intro-stage',!features.training);
  document.body.classList.toggle('first-ascent',!features.eternal);
  $('trail-divider').hidden=!(features.terrain&&(features.gear||features.gods));
  document.querySelector('.trail-actions').classList.toggle('single-action',!(features.gear&&features.gods));
  $('push-title').textContent=features.auto?'走累了，就让旅人慢慢推':'把这块石头，推上去';
  $('push-hint').textContent=!features.auto?(state.totalClicks?'继续推，慢慢找到前行的节奏。':'点击推一把，让石头向上。'):!features.training?'已经学会自己前行。再推几步，感受身体的变化。':'放着也在前进，点击再推一把。';
}
function updateUI() {
  appearance.apply();
  updateDiscovery();
  const mountain=getMountain(state), rates=getRates(state), progress=Math.min(state.height/mountain.height,1);
  $('power').textContent=compact(state.power); $('sparks').textContent=fmt(state.sparks); $('power-rate').textContent=`+${compact(rates.powerPerSecond)} / 秒`;
  $('cycle').textContent=`第 ${(state.rebirths??state.cycle)+1} 次攀登`; $('height').textContent=metric(state.height); $('target').textContent=metric(mountain.height,0); $('height-unit').textContent=mountainUnit(mountain); $('speed').textContent=metric(rates.workSpeed??rates.speed); $('click-gain').textContent=`+${metric(rates.click)} ${mountainUnit(mountain)}`;
  document.querySelector('.speed').title=`实际推力按每关尺度折算；此关每秒推进 ${metric(rates.speed)} ${mountainUnit(mountain)}。永久成长可查看下方倍率。`;
  $('total-height').textContent=`${compact(state.totalWork??state.totalHeight)} 步`; $('multiplier').textContent=`×${metric(rates.multiplier,2)}`; $('resets').textContent=`${state.rebirths??state.cycle} 次`;
  $('total-height').title=state.totalWorkEstimated?'旧版历史推进按迁移时的山峰尺度估算；新版推进按实际步数累计。':'所有旅程累计的实际推进步数。';
  $('progress-fill').style.width=`${progress*100}%`;
  $('climb-status').textContent=state.awaitingAscension?'命运正在轮回':state.paused?'停下来，歇一会':'正在自动攀登';
  $('scene').classList.toggle('paused',state.paused||state.awaitingAscension||!getFeatures(state).auto);
  $('pause').innerHTML=icon(state.paused?'play':'pause'); $('pause').setAttribute('aria-label',state.paused?'继续攀登':'暂停攀登'); $('pause').title=state.paused?'继续攀登':'暂停攀登';
  $('push').disabled=state.paused||state.awaitingAscension||fallActive;
  const routeKind=expedition.update(mountain);
  const sceneWidth=$('scene-art').clientWidth,sceneHeight=$('scene-art').clientHeight;
  if(sceneWidth!==lastSceneWidth||sceneHeight!==lastSceneHeight){$('actor').style.transition='none';lastSceneWidth=sceneWidth;lastSceneHeight=sceneHeight;clearTimeout(resizeTimer);resizeTimer=setTimeout(()=>$('actor').style.transition='',120);}
  const pose=sceneWidth>0&&sceneHeight>0?cameraPose(mountain.theme,progress,sceneWidth,sceneHeight):null;
  appearance.setGround(mountain.theme,pet.active?null:pose,state.paused||!getFeatures(state).auto);
  if(pose){
    // Opening a book never changes the camera. Panels arrange themselves around it.
    const {x,y,angle,startX,endX,rigScale}=pose;
    expedition.placeMarker(startX,endX,progress,rigScale,mountain.theme);
    roadPose=pose;
    $('slope-rig').setAttribute('transform',`rotate(${angle}) scale(${rigScale})`);
    $('actor').setAttribute('transform',`translate(${x} ${y})`);
  }
  oldHeight=state.height;
  $('altitude-label').textContent=`${metric(state.height,0)} ${mountainUnit(mountain)}`;
  if(shownCycle!==state.cycle) {
    shownCycle=state.cycle;
    $('mountain-name').textContent=mountain.name;
    $('mountain-name').classList.toggle('long-name',mountain.name.length>7);
    $('chapter').textContent=state.cycle===0?'序章 · 凡人的起点':`${mountain.chapterName?.split(' · ')[0]||'群山之旅'} · ${mountain.location||'更远的远方'}`;
    $('mountain-subtitle').textContent=state.cycle===0?'故事从一块石头开始。':mountain.description;
    $('summit-label').textContent=`${mountain.fictional?'目标':'峰顶'} ${metric(mountain.height,0)} ${mountainUnit(mountain)}`;
    const theme=mountain.theme||'hill';
    document.body.style.setProperty('--scene-artwork','url("'+sceneArtwork(theme)+'")');
    $('scene').dataset.theme=theme;const roadPaths=roadSVGPath(theme,'main');$('rolling-road-body').setAttribute('d',roadPaths.body);const paint=roadPalette(theme);$('rolling-road-body').setAttribute('fill',paint.earth);$('rolling-road-surface').setAttribute('stroke',paint.light);$('rolling-road-surface').setAttribute('d',roadPaths.surface);$('rolling-road-strata').setAttribute('d',roadPaths.strata);
    const landscape=document.querySelector('.landscape');landscape.onerror=()=>{landscape.onerror=null;landscape.src='scenes/'+theme+'.svg';document.querySelector('.slope-ink').hidden=true;};landscape.src=sceneArtwork(theme);document.querySelector('.slope-ink').hidden=true;landscape.alt=`${mountain.name}：${mountain.description} 原创场景插画。`;
    const next=MOUNTAINS[state.cycle+1];if(next?.theme&&next.theme!==theme){const preload=new Image();preload.src=sceneArtwork(next.theme);}
    const words=['不必急着抵达。<br>推石头的人，已经在路上。','石头记不得来路。<br>但你的双腿记得。','那些看似徒劳的日子，<br>也在悄悄塑造你。','总有一座更高的山。<br>也总有一个更强的你。'];
    $('reflection').innerHTML=words[(state.rebirths??state.cycle)%words.length];
  }
  updateTrail();updateCards();journeyMap.update();modalMap?.update();pet.update();worldUI?.update();
  hunt.update();
  const stopped=state.paused||fallActive||state.awaitingAscension;
  mountainArt.update(mountain.theme,stopped);
  atmosphere.update(mountain.theme,routeKind,stopped||pet.active);
  wildlife.update(mountain.theme,pose,stopped||pet.active);
  unlockGuide?.update();
}
function updateTrail() {
  const slope=getSlopeInfo(state),peak=getMountain(state),ratio=state.height/peak.height,gear=state.gear;
  $('slope-angle').textContent=`坡度 ${fmt(slope.angle)}°`;
  $('terrain-name').textContent=slope.angle<22?'缓坡 · 稳稳前行':slope.angle<35?'山腰 · 步步用力':slope.angle<48?'陡坡 · 蓄力向上':'险坡 · 意志与装备的考验';
  $('terrain-resistance').textContent=`坡度阻力 ×${fmt(slope.resistance,2)}`;
  const bonus=getGearBonuses(gear);$('terrain-relief').textContent=bonus.slopeReduction?`护甲减轻 ${fmt(bonus.slopeReduction*100)}% 额外阻力`:'';
  const rise=Math.min(46,Math.tan(slope.angle*Math.PI/180)*60);$('slope-line').setAttribute('d',`M8 52L80 ${52-rise}`);$('slope-area').setAttribute('d',`M8 52L80 ${52-rise}V52Z`);
  const drops=(state.rebirths===0&&state.cycle===0?[.4,.7,.9]:[.15,.4,.7,.9]);const next=drops.find(n=>n>ratio+1e-8);$('next-drop').textContent=next?`下一处拾遗 · ${fmt(next*100)}%`:'本段拾遗已走过';
  $('gear-count').textContent=gear.inventory.length;$('bag-tab-count').textContent=gear.inventory.length;
  const statuses=GODS.map(g=>getGodStatus(state,g.id)),ready=statuses.filter(s=>s.status==='ready').length,active=statuses.filter(s=>s.status==='active').length,unlocked=statuses.filter(s=>s.unlocked).length;
  $('quest-summary').textContent=ready?`${ready} 项试炼已完成，待领取`:active?`${active} 项试炼正在进行`:`${unlocked} 位神明已结缘`;
  $('quest-count').textContent=ready||active;$('god-tab-count').textContent=ready||active||unlocked;$('open-quests').classList.toggle('has-reward',ready>0);
  const appearance=JSON.stringify(gear.equipped)+JSON.stringify(gear.inventory.filter(i=>Object.values(gear.equipped).includes(i.id)).map(i=>[i.id,i.slot,i.rarity,i.enhancement]));
  if(appearance!==gearVisualStamp){gearVisualStamp=appearance;const color=(slot,fallback)=>{const item=gear.inventory.find(i=>i.id===gear.equipped[slot]);return item?rarityInfo(item.rarity).color:fallback;};for(const id of ['rig-front-foot','rig-back-foot'])$(id).style.stroke=color('boots','#493c30');document.querySelector('#rig-torso path').style.fill=color('garment','#aa4934');$('rig-front-hand').style.fill=color('gloves','#cba170');$('rig-back-hand').style.fill=color('gloves','#ad825c');document.querySelector('#rig-torso path:nth-child(3)').style.fill=color('armor','#744536');}
  const events=drainEvents(state);
  for(const event of events){
    if(event.type==='crag-hit'){hunt.hit(event);continue;}
    let message='',target='';
    if(event.type==='gear'){message=`拾得${rarityInfo(event.item.rarity).name}装备「${event.item.name}」${event.action==='equipped'?'，已自动穿戴':event.action==='salvaged'?'，已回收为碎片':''}`;target='gear';}
    else if(event.type==='god-encounter'){message=`路遇${event.god?.name||GODS.find(g=>g.id===event.godId)?.name}，一场新的试炼开始了。`;target='gods';}
    else if(event.type==='god-blessing'){message=`任务完成，你已获得${event.god?.name||GODS.find(g=>g.id===event.godId)?.name}的祝福！`;target='gods';}
    else if(event.type==='god-quest-ready'){message=`${event.god?.name||GODS.find(g=>g.id===event.godId)?.name}的试炼已完成，可以领取祈愿资格。`;target='gods';}
    else if(event.type==='upgrade-unlocked'){message=`新的锤炼已解锁：${event.name||UPGRADES.find(u=>u.id===(event.id||event.upgradeId))?.name||'继续成长'}。`;target='training';}
    else if(event.type==='feature-unlocked'){const id=event.feature||event.id;message=({auto:'走过最初的山路，旅人学会了自己向前。自动推进已开启。',training:'身体记住了这些脚步。现在可以锤炼腿部力量。'})[id]||'';}
    if(event.type==='god-encounter')pendingDialogues.push(event.godId);

    if(message){pet.notify({type:event.type,message,target});journeyMessages.unshift({message,target});journeyMessages=journeyMessages.slice(0,12);$('journey-event').textContent=message;toast(message);}
  }
}
$('open-gear').addEventListener('click',()=>{switchTab('gear');if(innerWidth<=720)$('growth-panel').scrollIntoView({behavior:preferences.reducedMotion?'auto':'smooth',block:'start'});});
$('open-quests').addEventListener('click',()=>{switchTab('gods');if(innerWidth<=720)$('growth-panel').scrollIntoView({behavior:preferences.reducedMotion?'auto':'smooth',block:'start'});});
$('terrain-help').addEventListener('click',()=>{const slope=getSlopeInfo(state),mountain=getMountain(state);openModal(`<span class="eyebrow">THE WEIGHT OF THE SLOPE</span><h2>山不只有高度。</h2><p>${mountain.name}的路线坡度为 <strong>${fmt(slope.angle)}°</strong>，当前坡度阻力 <strong>×${fmt(slope.resistance,2)}</strong>。</p><div class="terrain-facts"><div><span>本关目标</span><strong>${metric(mountain.height,0)} ${mountainUnit(mountain)}</strong></div><div><span>按坡度估算的路长</span><strong>${metric(slope.pathLength,0)} ${mountainUnit(mountain)}</strong></div></div><p>相同锤炼和装备下，坡度越陡，推进所需时间越长。护甲与部分神明祝福可以减轻额外坡阻；核心锤炼提高整体推力，鞋履提高自动推进能力。</p><p>山高决定场景标尺，路途难度与坡度共同决定攀登时间。“步 / 秒”表示当前实际推进能力。</p><p class="modal-subtitle">这里的坡度是游戏路线设计值，并非真实山峰的平均坡度；计算用于游戏平衡，不是完整的物理模拟。</p>`);});
let press=0,pressVelocity=0;
function startManualStep(now) {
  manualStepStart=now;manualMotionUntil=now+560;
  manualStepFrom=gaitPhase;manualStepTo=(Math.floor((gaitPhase+1e-7)*2)+1)/2;
}
function doPush() {
  if(state.paused||state.awaitingAscension||fallActive||$('modal').open)return;
  const gained=push(state); if(!gained)return;
  if(!motionReduced()){
    if(getFeatures(state).auto||manualStepQueued)rollPending=addPush(rollPending);
    else if(manualMotionUntil)manualStepQueued=true;
    else startManualStep(performance.now());
    pressVelocity=Math.min(19,pressVelocity+18);
  }
  mountainArt.push();
  chime(130+Math.random()*35,.045);
  const gainLabel=`+${metric(gained)} ${mountainUnit(getMountain(state))}`;
  if(!pet.active){
    const label=document.createElement('span');label.className='floating-gain';label.textContent=gainLabel;
    label.style.left=$('height-pin').style.left;label.style.top=$('height-pin').style.top;$('scene-art').append(label);setTimeout(()=>label.remove(),1300);
  }
  updateUI();save();checkFall();return gainLabel;
}
$('push').addEventListener('click',doPush);
window.addEventListener('keydown',event=>{
  if(event.defaultPrevented||event.code!=='Space'||event.repeat||event.isComposing||event.ctrlKey||event.altKey||event.metaKey||$('modal').open)return;
  if(/^(INPUT|TEXTAREA|SELECT|BUTTON|A)$/.test(event.target.tagName))return;
  if(pet.active&&!pet.floatingWindow)return;
  event.preventDefault();doPush();
});
$('pause').addEventListener('click',()=>{if(state.awaitingAscension||fallActive)return;state.paused=!state.paused;updateUI();save();});

function completeAscension() {
  const result=ascend(state);if(!result)return;
  save();rotation=0;oldHeight=0;alignRig();
  $('fall-description').textContent=`获得 ${result.sparks} 星火 · 下一站：${result.nextMountain.name}`;
  $('continue').textContent='带着星火，继续攀登';
  chime(523,.6);
  toast(`获得 ${result.sparks} 星火，可以在「永恒回响」中永久加点。`);
  updateUI();
}
function closeFall() {clearTimeout(closeFallTimer);clearTimeout(fallTimer);if(state.awaitingAscension)completeAscension();$('fall-overlay').hidden=true;fallActive=false;fallPhase='none';fallDue=0;$('scene').classList.remove('falling');updateUI();save();}
function checkFall(now=Date.now()) {
  if(!state.awaitingAscension||fallActive)return;
  worldUI?.closePanel({focus:false});
  fallActive=true;fallPhase='rolling';fallDue=now+1600;$('scene').classList.add('falling');updateCards();pet.notify({type:'summit',message:state.autoAscend?'巨石滚落，带着星火前往下一座山。':'抵达山巅，点击返回并收下星火。',target:'eternal'});
}
function serviceFall(now,frameStart){
  if(!fallActive)return frameStart;
  if(fallPhase==='rolling'&&!motionReduced()){
    const mountain=getMountain(state),theme=mountain.theme;
    const pose=pet.active
      ?{...supportPose(sampleRoad(state.height/mountain.height,theme,'pet').x,theme,1.08,'pet'),rigScale:1.08}
      :roadPose;
    if(pose){
      const progress=Math.min(1,Math.max(0,1-(fallDue-now)/1600));
      appearance.react(progress,theme,pet.active,pose);
      placeStone(fallingStone(progress,rotation,theme,pet.active,pose));
    }
  }else if(fallPhase==='rolling'&&motionReduced()){
    appearance.resetReaction();
    placeStone({...STONE,angle:rotation});
  }
  const timing=sampleFallTiming({phase:fallPhase,due:fallDue,now,frameStart,autoAscend:state.autoAscend,pet:pet.active});
  if(timing.landed){fallPhase='waiting';$('fall-overlay').hidden=false;$('fall-description').textContent='收下这次攀登的星火，向更高的山出发。';$('continue').textContent='收下星火，重新出发';}
  if(timing.leave){completeAscension();fallPhase='departing';fallDue=timing.until;}
  if(timing.finished)closeFall();
  return timing.activeFrom;
}
$('continue').addEventListener('click',()=>{lastFrame=Date.now();closeFall();});

const safeText=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function conversationPortrait(g){return ['zeus','hermes','demeter','athena'].includes(g.id)?`<span class="god-portrait god-portrait--${g.id}" role="img" aria-label="${g.name}"></span>`:icon('star');}
function openGodDialogue(id){
  const god=GODS.find(g=>g.id===id);if(!god||!getGodStatus(state,id).met)return;
  pendingDialogues=pendingDialogues.filter(value=>value!==id);
  let page=0;const lines=god.dialogue||[god.encounter];
  function draw(){const last=page>=lines.length-1,status=getGodStatus(state,id);openModal(`<section class="god-conversation"><div class="conversation-person">${conversationPortrait(god)}<div><h2>${god.name}</h2><span>${safeText(god.epithet)}</span></div></div><span class="conversation-step">山路上的相逢 · ${page+1} / ${lines.length}</span><blockquote>${safeText(lines[page])}</blockquote>${last?`<div class="conversation-task"><h3>${safeText(god.quest.title)}</h3><p>${safeText(god.quest.description)}</p><p>${safeText(status.progressText)}</p><p>完成后可领取：首级祝福 + ${god.quest.rewardPower} 毅力。</p><small>嘱托已记入旅程，挂机推进也会累积。</small></div>`:''}<button class="primary" id="conversation-next">${last?'查看我的任务':'继续交谈 →'}</button></section>`);$('conversation-next').onclick=()=>{if(!last){page++;draw();}else{$('modal').close();switchTab('gods');$('growth-panel').scrollIntoView({block:'start',behavior:preferences.reducedMotion?'auto':'smooth'});}};}
  draw();
}
function showBlessing(god){openModal(`<section class="god-conversation"><div class="conversation-person">${conversationPortrait(god)}<div><span>任务完成</span><h2>你已获得${god.name}的祝福</h2></div></div><blockquote>${safeText(god.completionDialogue||'这份力量，将陪你继续向上。')}</blockquote><div class="blessing-received"><strong>${god.epithet} · Lv.1</strong>${safeText(god.description)}</div><p>祝福已立即生效。后续可消耗毅力继续祈愿提升；结缘资格永久保留，每次轮回重新祈愿。</p><button class="primary" id="blessing-continue">带着祝福，继续向上</button></section>`);$('blessing-continue').onclick=()=>$('modal').close();}
function openModal(content) { modalMap?.destroy();modalMap=null; $('modal-content').innerHTML=content;if(!$('modal').open)$('modal').showModal(); }
$('close-modal').addEventListener('click',()=>$('modal').close());
$('modal').addEventListener('click',event=>{if(event.target===$('modal')){const r=$('modal').getBoundingClientRect();if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)$('modal').close();}});
$('help').addEventListener('click',()=>{openModal(getGuideHTML({crags:cragsOpen(state),...getFeatures(state),...travelFeatures(state,getMountain(state))})+'<button class="primary" id="replay-guide">重新查看位置与收纳指引</button>');$('replay-guide').onclick=()=>{$('modal').close();unlockGuide.replay();};});

function openAtlas() {
  openModal('<h2>把远方，一点点展开。</h2><p class="modal-subtitle">点选山峰与星辰，查看沿途的故事。</p><div id="atlas-map"></div>');
  modalMap=createJourneyMap({mount:$('atlas-map'),getState:()=>state});
}
$('atlas').addEventListener('click',openAtlas);

function settings() {
  const features=getFeatures(state);
  openModal(`<span class="eyebrow">MAKE YOURSELF AT HOME</span><h2>按自己的节奏。</h2>${features.eternal?`<div class="setting-row"><span>自动轮回<small>抵达 98% 时自动领取星火，继续下一座山。<br>关闭后，会在峰顶等待你确认。</small></span><input type="checkbox" id="setting-auto" ${state.autoAscend?'checked':''} aria-label="自动轮回"></div>`:""}<div class="setting-row"><span>减少动态效果<small>停止人物步行动画，减少界面过渡。</small></span><input type="checkbox" id="setting-motion" ${preferences.reducedMotion?'checked':''} aria-label="减少动态效果"></div><div class="setting-row"><span>轻柔环境音<small>合成音色，不使用外部音乐素材。</small></span><input type="checkbox" id="setting-sound" ${soundEnabled?'checked':''} aria-label="轻柔环境音"></div><div class="setting-actions"><button class="secondary" id="settings-appearance">更换角色与巨石</button>${features.auto?'<button class="secondary" id="settings-pet">进入桌宠模式 ↗</button>':''}${cragsOpen(state)?'<button class="secondary" id="settings-crags">山怪志 · '+(state.crags.enabled?'打怪中':'已关闭')+'</button>':''}</div><h3>保存这一段旅程</h3><p>${tutorialPreview?'这里是独立的新手体验存档，主旅程不会被覆盖。':'当前进度保存在这个浏览器中。导出存档后，可以在另一台设备继续旅程。'}</p><div class="setting-actions"><button class="secondary" id="export-save">导出存档</button><button class="secondary" id="import-save">导入存档</button><button class="danger" id="reset-save">重新开始</button></div><div class="setting-actions"><a class="secondary" href="${tutorialPreview?location.pathname:location.pathname+'?tutorial=1'}">${tutorialPreview?'返回主旅程':'体验新开局（保留原存档）'}</a></div><input id="import-file" type="file" accept="application/json,.json" hidden><p class="modal-subtitle" style="margin-top:16px">永恒之坡 · 原型 v0.10.0${features.auto?' · 离线收益上限 8 小时':''}</p>`);
  $('settings-appearance')?.addEventListener('click',()=>appearance.open());
  $('settings-pet')?.addEventListener('click',()=>pet.enter());
  $('settings-crags')?.addEventListener('click',hunt.journal);
  $('setting-auto')?.addEventListener('change',e=>{state.autoAscend=e.target.checked;save();if(state.awaitingAscension&&fallActive&&state.autoAscend)serviceFall(Date.now());});
  $('setting-motion').addEventListener('change',e=>{preferences.reducedMotion=e.target.checked;document.body.classList.toggle('reduce-motion',preferences.reducedMotion);savePrefs();});
  $('setting-sound').addEventListener('change',toggleSound);
  $('export-save').addEventListener('click',()=>{save();if(window.webkit?.messageHandlers?.sisyphus){window.webkit.messageHandlers.sisyphus.postMessage({action:'export',key:SAVE_KEY});return;}const blob=new Blob([serialize(state,Date.now())],{type:'application/json'});const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=`永恒之坡${tutorialPreview?'-新手体验':''}-${new Date().toISOString().slice(0,10)}.json`;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);toast('旅程已打包为存档。');});
  $('import-save').addEventListener('click',()=>{if(window.webkit?.messageHandlers?.sisyphus){window.webkit.messageHandlers.sisyphus.postMessage({action:'import',key:SAVE_KEY});return;}$('import-file').click();});
  $('import-file').addEventListener('change',async event=>{
    const file=event.target.files[0];if(!file)return;
    try {if(file.size>100000)throw Error();const raw=await file.text(), parsed=JSON.parse(raw);if(![1,2,3,4].includes(parsed.version)||!Number.isFinite(parsed.height)||!parsed.upgrades||!parsed.talents)throw Error();const imported=loadState(raw,Date.now());clearTimeout(fallTimer);clearTimeout(closeFallTimer);fallActive=false;$('scene').classList.remove('falling');$('fall-overlay').hidden=true;state=imported.state;pendingDialogues=[];alignRig();shownCycle=-1;oldHeight=state.height;lastFrame=Date.now();save();updateUI();$('modal').close();toast('存档已导入，欢迎继续旅程。');checkFall();}catch{toast('无法读取存档，请选择有效的永恒之坡 JSON 存档。');}
  });
  $('reset-save').addEventListener('click',()=>{openModal('<h2>重新从山脚出发？</h2><p>这会清除当前浏览器里的全部进度，包括星火与永久加点。建议先导出存档。</p><div class="setting-actions"><button class="secondary" id="cancel-reset">保留这段旅程</button><button class="danger" id="confirm-reset">清除进度，重新开始</button></div>');$('cancel-reset').addEventListener('click',settings);$('confirm-reset').addEventListener('click',()=>{clearTimeout(fallTimer);clearTimeout(closeFallTimer);state=createState(Date.now());pendingDialogues=[];rotation=0;alignRig();shownCycle=-1;oldHeight=0;fallActive=false;$('fall-overlay').hidden=true;$('scene').classList.remove('falling');lastFrame=Date.now();save();switchTab('training');updateUI();$('modal').close();toast('新的一天，新的第一步。');});});
}
$('settings').addEventListener('click',settings);
function chime(frequency,duration=.15) {if(!soundEnabled||!audioContext)return;const osc=audioContext.createOscillator(),gain=audioContext.createGain();osc.type='sine';osc.frequency.value=frequency;gain.gain.setValueAtTime(.045,audioContext.currentTime);gain.gain.exponentialRampToValueAtTime(.001,audioContext.currentTime+duration);osc.connect(gain);gain.connect(audioBus);osc.start();osc.stop(audioContext.currentTime+duration+.03);}
async function toggleSound() {
  try {
    if(!audioContext){const Context=window.AudioContext||window.webkitAudioContext;if(!Context)throw Error();audioContext=new Context();audioBus=audioContext.createGain();audioBus.gain.value=0;audioBus.connect(audioContext.destination);for(const hz of [130.81,196,261.63]){const osc=audioContext.createOscillator(),gain=audioContext.createGain();osc.type='sine';osc.frequency.value=hz;gain.gain.value=.015;osc.connect(gain);gain.connect(audioBus);osc.start();}}
    await audioContext.resume();soundEnabled=!soundEnabled;audioBus.gain.setTargetAtTime(soundEnabled?.4:0,audioContext.currentTime,.4);
    $('sound').setAttribute('aria-pressed',String(soundEnabled));$('sound').setAttribute('aria-label',soundEnabled?'关闭声音':'开启声音');$('sound').title=soundEnabled?'关闭声音':'开启声音';$('sound').querySelector('.sound-off').hidden=soundEnabled;if($('setting-sound'))$('setting-sound').checked=soundEnabled;
  }catch{toast('当前浏览器暂不支持声音，仍可正常游玩。');}
}
$('sound').addEventListener('click',toggleSound);

function showOffline(offline) {
  if(!offline||!getFeatures(state).auto)return;
  const seconds=offline.processedSeconds??offline.seconds??0;
  if(seconds<60||!(offline.work||offline.height||offline.power||offline.gearCount||offline.encounters))return;
  // A player may have switched to a chat app to fetch a postcard code.
  // Never replace an open draft, map or in-progress dialogue with a report.
  if($('modal').open){
    const message='离线 '+fmt(seconds/60)+' 分钟，已前进 '+compact(offline.work??offline.height??0)+' 步';
    $('modal').addEventListener('close',()=>toast(message),{once:true});
    return;
  }
  const features=getFeatures(state);
  const finds=[offline.cragKills?`<span>击败山怪 <b>${fmt(offline.cragKills)}</b></span><span>精英碎片 <b>${fmt(offline.cragFragments)}</b></span>`:'',features.gear?`<span>沿途装备 <b>${fmt(offline.gearCount||0)}</b></span>`:'',features.gods?`<span>神明奇遇 <b>${fmt(offline.encounters||0)}</b></span><span>完成试炼 <b>${fmt(offline.questsReady||0)}</b></span>`:''].join('');
  openModal(`<span class="eyebrow">WELCOME BACK, TRAVELER</span><h2>你离开时，脚步未停。</h2><p>为你结算了 ${fmt(seconds/60)} 分钟的离线旅程。</p><div class="welcome-gain">${compact(offline.work??offline.height??0)} <small>步 · 累计推进</small></div><p>${features.training?`当前毅力 ${compact(state.power)}`:''}${features.eternal?` · 当前星火 ${fmt(state.sparks)}`:''}<br>${getMountain(state).name}</p>${finds?`<div class="offline-finds">${finds}</div>`:''}<p class="modal-subtitle">离线结算最多 8 小时。${features.gods?'已完成的试炼需要在「奇遇」中领取。':''}</p><button class="primary" id="offline-continue">回来，继续向上</button>`);
  $('offline-continue').addEventListener('click',()=>$('modal').close());
}
document.addEventListener('visibilitychange',()=>{
  if(backgroundRunning()){hiddenSnapshot=null;save();return;}
  if(document.hidden){hiddenSnapshot=serialize(state,Date.now());clearTimeout(fallTimer);clearTimeout(closeFallTimer);save();if(audioContext&&soundEnabled)audioBus.gain.setTargetAtTime(0,audioContext.currentTime,.3);}
  else {const result=loadState(hiddenSnapshot||serialize(state,Date.now()),Date.now());hiddenSnapshot=null;clearTimeout(fallTimer);clearTimeout(closeFallTimer);fallActive=false;$('scene').classList.remove('falling');$('fall-overlay').hidden=true;state=result.state;shownCycle=-1;oldHeight=state.height;lastFrame=Date.now();alignRig();updateUI();if(audioContext&&soundEnabled)audioBus.gain.setTargetAtTime(.4,audioContext.currentTime,.3);showOffline(result.offline);checkFall();save();}
});
window.addEventListener('pagehide',save);
window.addEventListener('beforeunload',save);
let rollPending=0;
const reducedMotionQuery=window.matchMedia('(prefers-reduced-motion: reduce)');
function motionReduced(){return preferences.reducedMotion||reducedMotionQuery.matches;}
function placeStone({x,y,angle}){
  $('boulder-position').setAttribute('transform',`translate(${x.toFixed(3)} ${y.toFixed(3)})`);
  $('boulder').setAttribute('transform',`rotate(${angle.toFixed(2)})`);
  pet.syncAnimation();
}
function alignRig(){
  appearance.resetReaction();
  // Loading a save or settling offline isn't a physical step.
  motionHeight=state.height;
  motionCycle=state.cycle;
  placeStone({...STONE,angle:rotation});
  rollPending=0;press=pressVelocity=0;
  manualStepQueued=false;
  manualMotionUntil=0;
}
function animateRig(seconds) {
  if(motionCycle!==state.cycle || motionHeight>state.height){
    rollPending=0;press=pressVelocity=0;
  }
  motionHeight=state.height;motionCycle=state.cycle;
  if(pet.napping||state.paused||state.awaitingAscension||fallActive||(document.hidden&&!backgroundRunning()))return;
  if(motionReduced()){manualStepQueued=false;manualMotionUntil=rollPending=press=pressVelocity=0;return;}
  const manual=!getFeatures(state).auto,previousPhase=gaitPhase;
  if(manual&&!manualMotionUntil){press=pressVelocity=0;return;}
  const dt=Math.min(seconds,.25);
  if(manual){
    const t=Math.min(1,Math.max(0,(performance.now()-manualStepStart)/560)),ease=t*t*(3-2*t);
    gaitPhase=(manualStepFrom+(manualStepTo-manualStepFrom)*ease)%1;
    if(t===1){
      manualMotionUntil=0; // Finish on two supporting feet before the next half-step.
      if(manualStepQueued){manualStepQueued=false;startManualStep(performance.now());}
    }
  }else{manualMotionUntil=0;manualStepQueued=false;gaitPhase=(gaitPhase+dt*(appearance.value.character==='sisyphus'?.48:.36))%1;}
  const extra=releasePush(rollPending,dt,manual&&!manualMotionUntil);
  rollPending-=extra;
  rotation=(rotation+strideTurn(appearance.value.character,previousPhase,gaitPhase)+extra)%360;
  // Critically damped push pulse, integrated exactly even on a slow frame.
  const k=12,decay=Math.exp(-k*dt),v=pressVelocity+k*press;
  press=(press+v*dt)*decay;pressVelocity=(pressVelocity-v*k*dt)*decay;
  if(manual&&!manualMotionUntil)press=pressVelocity=0;
  appearance.setPhase(gaitPhase,Math.min(1,press));
  $('boulder').setAttribute('transform',`rotate(${rotation.toFixed(2)})`);
  if(!appearance.laughing)pet.syncAnimation();
}
function backgroundRunning(){return pet.backgroundActive||(preferences.automation.enabled&&getFeatures(state).training&&!state.paused);}
function advanceFrame() {
  const now=Date.now(),previousFrame=lastFrame;lastFrame=now;
  if(!document.hidden||backgroundRunning()){
    const activeFrom=serviceFall(now,previousFrame),elapsed=Math.max(0,(now-activeFrom)/1000);
    if(elapsed>60){const result=loadState(serialize(state,activeFrom),now);state=result.state;alignRig();oldHeight=state.height;shownCycle=-1;fallActive=false;fallPhase='none';$('fall-overlay').hidden=true;$('scene').classList.remove('falling');if(!pet.active)showOffline(result.offline);}
    else if(!fallActive&&elapsed>0)tick(state,elapsed);
    if(!fallActive&&now-lastAutoTraining>=2000){lastAutoTraining=now;const result=runAutoTraining(state,preferences.automation);if(result.purchased)save();}
    if(!fallActive&&state.awaitingAscension){checkFall(now);serviceFall(now);}
    animateRig(elapsed);
    if(appearance.laughing&&appearance.tickLaugh(motionReduced()))pet.syncAnimation();
    if(pet.active)pet.frame(performance.now(),gaitPhase);
    worldUI?.positionActor();
    if(now-lastPaint>=100){updateUI();lastPaint=now;}if(now-lastSave>10000)save();
    if(pendingDialogues.length&&!pet.active&&!fallActive&&!$('modal').open)openGodDialogue(pendingDialogues.shift());
  }
}
function frame(now){
  advanceFrame();
  if(!pet.active){atmosphere.frame(now);wildlife.frame(now);}
  requestAnimationFrame(frame);
}
setInterval(()=>{if(backgroundRunning()&&Date.now()-lastFrame>=200)advanceFrame();},250);
window.addEventListener('sisyphus-native-tick',()=>{if(backgroundRunning()&&Date.now()-lastFrame>=12)advanceFrame();});

renderCards();updateUI();showOffline(saved.offline);if(!storageOK)$('save-status').textContent='浏览器存储不可用，请在设置中导出进度';document.documentElement.dataset.gameReady='true';requestAnimationFrame(frame);
if(migratedSave)setTimeout(()=>toast('已升级至 v0.4，你的进度与已获得的能力已保留。'),1200);

}
