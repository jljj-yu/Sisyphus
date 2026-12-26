import {getFeatures,getMountain,GODS} from './engine.js';
import {getSceneTheme} from './scene-theme.js';
import {getGodStatus} from './encounters.js';
import {GEAR_SLOTS} from './gear.js';
import {gearIcon} from './equipment-ui.js';
import {normalizeAutomationPreferences} from './automation.js';
const $=id=>document.getElementById(id),symbol=id=>`<svg aria-hidden="true"><use href="#i-${id}"/></svg>`;
export function createWorldUI({getState,getPreferences,savePreferences,onTab,onMap,onAppearance,onLaugh}){
  let active='',lastFocus=null,gearStamp='',sceneTheme='';
  const isNaiwa=()=>getPreferences().appearance?.character==='naiwa';
  const drawer=document.querySelector('.growth-column');drawer.id='world-drawer';drawer.setAttribute('aria-label','旅人成长面板');
  document.querySelector('.growth-top').insertAdjacentHTML('beforeend','<button id="drawer-close" class="fold-button" aria-label="收起成长面板">收起<svg aria-hidden="true" viewBox="0 0 24 24"><use href="#i-fold"/></svg></button>');
  const wallets=document.querySelector('.wallets');document.querySelector('.top-actions').before(wallets);
  const nav=document.createElement('nav');nav.className='world-tools';nav.setAttribute('aria-label','山路工具');
  nav.innerHTML=[['training','training','arms','锤炼'],['equipment','gear','boots','装备'],['map','journey','mountain','山河图'],['assistant','training','wing','挂机助手'],['eternal','eternal','star','星火']].map(([id,feature,icon,label])=>`<button id="${id}-launch" data-feature="${feature}" hidden data-panel-target="${feature==='journey'?'map':id==='equipment'?'gear':id}" aria-expanded="false">${symbol(icon)}<span>${label}</span></button>`).join('');
  document.body.append(nav);
  for(const button of nav.querySelectorAll('button'))button.title=button.querySelector('span').textContent;
  const oracle=document.createElement('button');oracle.id='oracle-launch';oracle.className='oracle-launch';oracle.dataset.feature='gods';oracle.hidden=true;oracle.setAttribute('aria-expanded','false');oracle.innerHTML=`${symbol('star')}<span><strong>神谕</strong><small id="oracle-summary">山巅的来信</small></span><b id="oracle-count"></b>`;document.body.append(oracle);
  const hit=document.createElement('button');hit.id='character-interact';hit.className='character-interact';hit.hidden=true;hit.setAttribute('aria-label','点击人物，展开锤炼升级');hit.innerHTML='<span>锤炼 · 点击旅人</span>';document.body.append(hit);
  const assistant=document.createElement('aside');assistant.id='assistant-panel';assistant.hidden=true;assistant.setAttribute('aria-label','独立挂机助手');assistant.innerHTML=`<header><h2>挂机助手</h2><button id="assistant-close" class="fold-button" aria-label="收起挂机助手">收起<svg aria-hidden="true" viewBox="0 0 24 24"><use href="#i-fold"/></svg></button></header><p>让旅人照料自己的脚步。</p><label class="assistant-toggle"><span>自动锤炼<small>使用毅力购买已解锁的身体升级</small></span><input type="checkbox" data-auto-setting="enabled"></label><label class="assistant-field">升级策略<select data-auto-setting="strategy"><option value="balanced">均衡成长</option><option value="speed">推进优先</option><option value="income">毅力优先</option></select></label><label class="assistant-field">保留毅力<select data-auto-setting="reserve"><option value="0">不保留</option><option value="50">50</option><option value="200">200</option><option value="500">500</option></select></label><p class="assistant-status" role="status"></p><small>暂停时停止购买。离线按离开时的能力结算；星火与神明祝福由你分配。</small>`;document.body.append(assistant);
  const orbit=document.createElement('div');orbit.id='equipment-orbit';orbit.hidden=true;orbit.setAttribute('aria-label','人物对应部位装备');document.body.append(orbit);
  function closePanel({focus=true}={}){active='';drawer.classList.remove('is-open');assistant.hidden=true;orbit.hidden=true;document.body.removeAttribute('data-open-panel');delete document.body.dataset.travellerSide;document.body.style.removeProperty('--shelf-height');for(const b of [...nav.querySelectorAll('button'),oracle,hit])if(b!==hit||!isNaiwa())b.setAttribute('aria-expanded','false');if(focus&&lastFocus?.isConnected)lastFocus.focus({preventScroll:true});}
  function openPanel(kind){
    const f=getFeatures(getState()),feature={assistant:'training',map:'journey'}[kind]||kind;if(!f[feature])return false;
    if(kind==='map'){closePanel({focus:false});onMap();return true;}
    lastFocus=document.activeElement;closePanel({focus:false});
    const focus=hit.getBoundingClientRect();
    document.body.dataset.travellerSide=focus.left+focus.width/2>innerWidth*(innerWidth<930?.45:.485)?'right':'left';
    active=kind;document.body.dataset.openPanel=kind;
    if(kind==='assistant'){assistant.hidden=false;syncAssistant();}
    else {onTab(kind);drawer.classList.add('is-open');drawer.hidden=false;drawer.dataset.panel=kind;if(kind==='gear')updateOrbit();}
    const launcher=$(({gear:'equipment',gods:'oracle'}[kind]||kind)+'-launch');launcher?.setAttribute('aria-expanded','true');if(kind==='training'&&!isNaiwa())hit.setAttribute('aria-expanded','true');
    window.dispatchEvent(new Event('resize'));return true;
  }
  const toggle=kind=>active===kind?closePanel():openPanel(kind);
  nav.addEventListener('click',e=>{const b=e.target.closest('[data-panel-target]');if(b)toggle(b.dataset.panelTarget)});
  oracle.onclick=()=>toggle('gods');hit.onclick=()=>isNaiwa()?onLaugh():toggle('training');$('drawer-close').onclick=()=>closePanel();$('assistant-close').onclick=()=>closePanel();
  assistant.addEventListener('change',e=>{const key=e.target.dataset.autoSetting;if(!key)return;getPreferences().automation=normalizeAutomationPreferences({...getPreferences().automation,[key]:key==='enabled'?e.target.checked:key==='reserve'?Number(e.target.value):e.target.value});savePreferences();syncAssistant();});
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('modal').open&&active){closePanel();e.preventDefault();}});
  function syncAssistant(){const a=normalizeAutomationPreferences(getPreferences().automation);for(const el of assistant.querySelectorAll('[data-auto-setting]')){const key=el.dataset.autoSetting;if(key==='enabled')el.checked=a.enabled;else el.value=String(a[key]);}assistant.querySelector('.assistant-status').textContent=getState().paused?'已暂停 · 恢复攀登后继续':a.enabled?'自动锤炼中 · 按策略使用毅力':'等待开启 · 当前由你手动升级';}
  function updateOrbit(){
    if(active!=='gear'){orbit.hidden=true;return;}const s=getState(),stamp=JSON.stringify([s.gear.equipped,s.gear.inventory]);orbit.hidden=false;
    if(stamp!==gearStamp){gearStamp=stamp;orbit.innerHTML=GEAR_SLOTS.map(slot=>{const item=s.gear.inventory.find(i=>i.id===s.gear.equipped[slot.id]);return `<button class="orbit-slot orbit-${slot.id}" data-orbit-slot="${slot.id}" title="${item?.name||'此部位尚未穿戴'}">${gearIcon(slot.id,item?.rarity,{empty:!item})}<span>${slot.name}</span><small>${item?'已穿戴':'空位'}</small></button>`}).join('');}
    const portrait=document.querySelector('#equipment-portrait');if(portrait&&portrait.dataset.character!==(getPreferences().appearance?.character||'sisyphus')){portrait.replaceChildren();portrait.dataset.character=getPreferences().appearance?.character||'sisyphus';
      const source=$('skin-person').style.display==='none'?$('person'):$('skin-person'),copy=source.cloneNode(true);copy.removeAttribute('style');
      for(const el of [copy,...copy.querySelectorAll('[id]')])if(el.id)el.id='wardrobe-'+el.id;
      copy.querySelectorAll('*').forEach(el=>{for(const a of [...el.attributes])if(a.value.includes('url(#'))el.setAttribute(a.name,a.value.replaceAll('url(#','url(#wardrobe-'));});
      portrait.append(copy);
    }
  }
  orbit.onclick=e=>{const b=e.target.closest('[data-orbit-slot]');if(b){document.querySelector(`#growth-panel [data-filter="${b.dataset.orbitSlot}"]`)?.click();document.querySelector('.eq-inventory')?.scrollIntoView({block:'nearest'});}};
  function update(){
    const theme=getMountain(getState()).theme;
    if(theme!==sceneTheme){
      sceneTheme=theme;const palette=getSceneTheme(theme);
      document.body.dataset.uiTheme=palette.id;document.body.dataset.uiFamily=palette.family;
      for(const key of ['surface','raised','ink','muted','accent','onAccent','edge','chrome','chromeInk'])document.body.style.setProperty('--scene-'+key.replace(/[A-Z]/g,c=>'-'+c.toLowerCase()),palette[key]);
      document.querySelector('meta[name="theme-color"]')?.setAttribute('content',palette.chrome);
    }
    const f=getFeatures(getState());for(const b of [...nav.querySelectorAll('[data-feature]'),oracle])b.hidden=!f[b.dataset.feature];
    const naiwa=isNaiwa();
    hit.hidden=!naiwa&&!f.training;
    if(hit.dataset.character!==getPreferences().appearance?.character){
      hit.dataset.character=getPreferences().appearance?.character||'sisyphus';
      hit.setAttribute('aria-label',naiwa?'逗奶娃捧腹大笑':'点击人物，展开锤炼升级');
      hit.firstElementChild.textContent=naiwa?'戳戳奶娃':'锤炼 · 点击旅人';
      if(naiwa)hit.removeAttribute('aria-expanded');
      else hit.setAttribute('aria-expanded',String(active==='training'));
    }
    if(active&&!f[{assistant:'training'}[active]||active])closePanel({focus:false});
    const statuses=GODS.map(g=>getGodStatus(getState(),g.id)),ready=statuses.filter(s=>s.status==='ready').length,tasks=statuses.filter(s=>s.status==='active').length;
    $('oracle-summary').textContent=ready?`${ready} 项试炼可领取祝福`:tasks?`${tasks} 项嘱托正在进行`:'与神明交谈';$('oracle-count').textContent=ready||'';oracle.classList.toggle('ready',!!ready);
    if(active==='assistant')syncAssistant();
    if(active==='training'||active==='eternal'){const count=drawer.querySelectorAll('.upgrade-card').length,columns=Math.min(3,Math.max(1,count));drawer.style.setProperty('--training-columns',columns);drawer.style.setProperty('--drawer-width',columns*298+230+'px');}
    updateOrbit();positionActor();
  }
  function positionActor(){
    if(document.body.classList.contains('pet-mode'))return;const m=$('slope-rig')?.getScreenCTM();if(!m)return;const p=new DOMPoint(-62,-50).matrixTransform(m),scale=Math.hypot(m.a,m.b),width=110*scale,height=130*scale;
    hit.style.cssText=`left:${p.x-width/2}px;top:${p.y-height/2}px;width:${width}px;height:${height}px`;
    const stone=$('boulder-position').getScreenCTM(),scene=$('scene-art').getBoundingClientRect();
    if(stone){const b=new DOMPoint(0,0).matrixTransform(stone);$('height-pin').style.left=(b.x-scene.left)+'px';$('height-pin').style.top=(b.y-scene.top-70*scale)+'px';}
    orbit.style.setProperty('--actor-x',Math.round(p.x)+'px');
    orbit.style.setProperty('--actor-y',Math.round(p.y)+'px');
    orbit.style.setProperty('--rig-size',scale.toFixed(3));
  }
  return {openPanel,closePanel,update,positionActor,get active(){return active;}};
}
