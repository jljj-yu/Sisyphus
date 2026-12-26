import {UPGRADES,GODS,TALENTS,MOUNTAINS,getMountain,getRates,getFeatures,getUpgradeInfo,getUpgradeQuote,upgradeCost,boonCost,talentCost,buyUpgrade,buyBoon,buyTalent,recordAction} from './engine.js';
import {GEAR_SLOTS,RARITIES,getGearBonuses,equipItem,unequipItem,equipBest,salvageItem,getItemStatText,enhanceItem,getEnhanceCost} from './gear.js';
import {renderEquipment} from './equipment-ui.js';
import {normalizeAutomationPreferences} from './automation.js';
import {getGodStatus,claimGodQuest} from './encounters.js';

const $=id=>document.getElementById(id);
const icon=id=>`<svg aria-hidden="true"><use href="#i-${id}"/></svg>`;
const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt=n=>new Intl.NumberFormat('zh-CN',{maximumFractionDigits:1}).format(Number.isFinite(n)?n:0);
const amount=n=>!Number.isFinite(n)?'已满级':n>=1e9?`${fmt(n/1e8)}亿`:n>=1e5?`${fmt(n/1e4)}万`:fmt(n);
const symbols={legs:'legs',arms:'arms',stone:'stone',breath:'wing',core:'shield',will:'star',boots:'boots',gloves:'glove',armor:'shield',garment:'garment',zeus:'bolt',hermes:'wing',demeter:'leaf',athena:'shield',houtu:'mountain',kuafu:'sun',helios:'sun',selene:'moon',morpheus:'wing',mnemosyne:'leaf',resolve:'flame',abundance:'leaf',memory:'star'};
const rarity=id=>RARITIES.find(r=>r.id===id)||RARITIES[0];
// Original 2 × 2 pixel atlas: Zeus, Hermes, Demeter, Athena.
const olympians=new Set(['zeus','hermes','demeter','athena']);
const godPortrait=g=>olympians.has(g.id)?`<span class="god-portrait god-portrait--${g.id}" role="img" aria-label="${esc(g.name)}的原创像素形象"></span>`:`<span class="card-icon">${icon(symbols[g.id]||'star')}</span>`;

// Quote first: a batch can stop at either the current cap or the available budget.
// Compare the real rate calculators so terrain, route choices, gear and boons count.
export function trainingPreview(state,id,quantity=1,before=getRates(state)) {
  const info=getUpgradeInfo(state,id),quote=getUpgradeQuote(state,id,quantity);
  const count=quote.quantity||Number(info.unlocked&&info.level<info.cap);
  const target=info.level+count;
  const after=count?getRates({...state,upgrades:{...state.upgrades,[id]:target}}):before;
  const changes=['workSpeed','click','powerPerSecond','powerPerClick']
    .filter(key=>after[key]>before[key])
    .map(key=>({key,before:before[key],after:after[key]}));
  return {info,quote,target,changes};
}
const rateNumber=new Intl.NumberFormat('zh-CN',{maximumFractionDigits:2});
const rateText=n=>n>=1e8?`${rateNumber.format(n/1e8)}亿`:n>=1e5?`${rateNumber.format(n/1e4)}万`:rateNumber.format(n);
function trainingEffects({info,changes},unit) {
  const labels={workSpeed:['自动推行','步/秒'],click:['手动推行',unit+'/次'],powerPerSecond:['自动毅力','/秒'],powerPerClick:['手推毅力','/次']};
  if(!changes.length)return `<span class="training-complete">${esc(info.effectText)}</span>`;
  return changes.map(({key,before,after})=>{
    const [name,suffix]=labels[key],from=rateText(before),to=rateText(after);
    // Late-game increments can be smaller than one displayed decimal place.
    const value=to===from?`+${((after/before-1)*100).toFixed(2)}%`:to;
    return `<span class="training-change"><span>${name}</span><span>${from}</span><i>→</i><strong>${value}</strong><small>${to===from?'':esc(suffix)}</small></span>`;
  }).join('');
}

export function createPanels({getState,isBlocked,onChanged,onNotice,onTab,onTalk,onBlessing,getAutomation=()=>({}),onAutomation=()=>{}}) {
  let tab='training',quantity=1,filter='all',stamp='';
  const panel=$('growth-panel');
  const changed=message=>{update();onChanged();if(message)onNotice(message);};
  const tabOrder=['training','gear','gods','eternal'];
  const availableTabs=()=>{const features=getFeatures(getState());return tabOrder.filter(id=>features[id]);};
  const visibleUpgrades=()=>UPGRADES.filter(u=>getUpgradeInfo(getState(),u.id).unlocked);
  const visibleGods=()=>GODS.filter(g=>{const status=getGodStatus(getState(),g.id);return status.met||status.unlocked;});
  function syncTabs() {
    const tabs=availableTabs();
    if(tabs.length&&!tabs.includes(tab)){tab=tabs[0];onTab(tab);}
    if(!getFeatures(getState()).batch)quantity=1;
    document.querySelectorAll('[data-tab]').forEach(button=>{
      const visible=tabs.includes(button.dataset.tab),selected=visible&&button.dataset.tab===tab;
      button.hidden=!visible;button.disabled=!visible;button.setAttribute('aria-selected',String(selected));button.tabIndex=selected?0:-1;
    });
    document.querySelector('.tabs').hidden=tabs.length<=1;
    if(tabs.length)panel.setAttribute('aria-labelledby',`tab-${tab}`);else panel.removeAttribute('aria-labelledby');
    return tabs;
  }
  const signature=()=>{
    const s=getState(),features=getFeatures(s),common=[tab,features,getAutomation()];
    if(tab==='gear')return JSON.stringify([...common,filter,s.gear.inventory.map(i=>[i.id,i.slot,i.rarity,i.tier,i.value,i.enhancement]),s.gear.equipped]);
    if(tab==='gods')return JSON.stringify([...common,visibleGods().map(g=>[g.id,getGodStatus(s,g.id).status])]);
    if(tab==='training')return JSON.stringify([...common,visibleUpgrades().map(u=>{const i=getUpgradeInfo(s,u.id);return [u.id,i.cap]})]);
    return JSON.stringify(common);
  };
  function training() {
    const s=getState(),features=getFeatures(s);
    const batch=features.batch?`<div class="batch-controls" role="group" aria-label="购买升级数量"><span>每次锤炼</span>${[1,10,100,'max'].map(q=>`<button data-quantity="${q}" aria-pressed="${q===quantity}">${q==='max'?'最大':`×${q}`}</button>`).join('')}</div>`:'<p class="panel-intro">用推石积攒的毅力锤炼身体。升级后立即生效。</p>';
    return `<div class="training-summary">${batch}<p class="next-discovery" id="next-discovery"></p></div>
      <div class="training-cards" id="training-cards" role="group" aria-label="已解锁的锤炼能力">${visibleUpgrades().map(u=>{
        const i=getUpgradeInfo(s,u.id);
        return `<article class="upgrade-card training-card" data-upgrade="${u.id}">
          <div class="card-top"><span class="card-icon">${icon(symbols[u.id])}</span><div class="card-title"><h3>${esc(u.name)}</h3></div>
          <span class="level" title="当前等级 / 本关上限"><b id="level-${u.id}">${i.level}</b> / ${i.cap} 级</span></div>
          <div class="training-progress" aria-hidden="true" id="progress-${u.id}"></div>
          <div class="upgrade-effect" id="effect-${u.id}"></div>
          <div class="card-bottom"><span class="effect" id="batch-${u.id}"></span><button class="buy-button" data-buy="${u.id}" data-kind="training" aria-label="升级${esc(u.name)}" aria-describedby="batch-${u.id} effect-${u.id} cost-${u.id}">${icon('flame')}<span id="cost-${u.id}"></span><span class="buy-label">升级</span></button></div>
        </article>`;
      }).join('')}</div>`;
  }
  const title=$('growth-title');
  title.insertAdjacentHTML('afterend',`<div class="training-nav" hidden role="group" aria-label="浏览锤炼能力">
    <button type="button" data-step="-1" aria-controls="training-cards" aria-label="上一项能力">‹</button>
    <span aria-live="polite"></span>
    <button type="button" data-step="1" aria-controls="training-cards" aria-label="下一项能力">›</button></div>`);
  const nav=title.nextElementSibling,paintedTraining=new WeakMap();
  function syncTrainingNav() {
    const cards=$('training-cards');
    nav.hidden=!cards||!cards.clientWidth||cards.scrollWidth<=cards.clientWidth+1;
    if(nav.hidden)return;
    const width=cards.firstElementChild.getBoundingClientRect().width;
    const total=cards.children.length,first=Math.round(cards.scrollLeft/width)+1;
    const last=Math.min(total,first+Math.round(cards.clientWidth/width)-1);
    const range=`${first===last?first:first+'–'+last} / ${total}`;
    if(nav.querySelector('span').textContent!==range)nav.querySelector('span').textContent=range;
    nav.firstElementChild.disabled=first<=1;
    nav.lastElementChild.disabled=last>=total;
  }
  const navResize=new ResizeObserver(syncTrainingNav);
  nav.addEventListener('click',event=>{
    const step=Number(event.target.closest('button')?.dataset.step),cards=$('training-cards');
    if(!step||!cards)return;
    const width=cards.firstElementChild.getBoundingClientRect().width;
    const reduced=document.body.classList.contains('reduce-motion')||matchMedia('(prefers-reduced-motion: reduce)').matches;
    cards.scrollTo({left:(Math.round(cards.scrollLeft/width)+step)*width,behavior:reduced?'instant':'smooth'});
  });
  function updateTraining(s) {
    const next=UPGRADES.find(u=>!getUpgradeInfo(s,u.id).unlocked),hint=$('next-discovery');
    hint.hidden=!next;
    if(next) {
      const highest=Math.max(s.upgrades[next.prerequisite]||0,s.upgradeMilestones[next.prerequisite]||0);
      const name=UPGRADES.find(u=>u.id===next.prerequisite)?.name;
      const stage=s.cycle<next.unlockStage?`<span>抵达${esc(MOUNTAINS[next.unlockStage]?.name)}</span>`:'';
      const text=`<strong>下一项 · ${esc(next.name)}</strong><span>${esc(name)}最高 ${highest} / ${next.unlockTarget} 级</span>${stage}`;
      if(hint.innerHTML!==text)hint.innerHTML=text;
    }
    const before=getRates(s),unit=getMountain(s).unit||'m',blocked=isBlocked();
    const rates=[before.workSpeed,before.click,before.powerPerSecond,before.powerPerClick,unit].join(',');
    for(const {id} of visibleUpgrades()){
      const preview=trainingPreview(s,id,quantity,before),{info,quote,target}=preview;
      const button=panel.querySelector(`[data-buy="${id}"]`),level=$(`level-${id}`),progress=$(`progress-${id}`);
      const capped=info.level>=info.cap,cost=quote.quantity?quote.cost:upgradeCost(s,id);
      const shortage=quote.affordable||capped?0:Math.ceil(cost-s.power);
      // Income ticks don't change the preview until a different level is affordable.
      const key=[rates,info.level,target,quote.quantity,shortage,blocked].join(',');
      if(paintedTraining.get(button)===key)continue;
      paintedTraining.set(button,key);
      level.textContent=info.level;
      progress.style.setProperty('--level-current',info.level/info.cap*100+'%');
      progress.style.setProperty('--level-preview',target/info.cap*100+'%');
      const effect=$(`effect-${id}`),text=trainingEffects(preview,unit);
      effect.innerHTML=text;
      $(`cost-${id}`).textContent=capped?'已达上限':amount(cost);
      $(`batch-${id}`).textContent=capped?(info.cap<info.maxLevel?'下一关提高上限':'') :quote.affordable?`升至 ${target} 级`:`还差 ${amount(shortage)} 毅力`;
      button.disabled=blocked||!quote.affordable||!quote.quantity;
      button.title=capped?'已达本关上限':!quote.affordable?'毅力不足，继续攀登即可积攒':`花费 ${fmt(cost)} 毅力`;
      button.querySelector('.buy-label').textContent=capped?'':quote.quantity>1?`升 ${quote.quantity} 级`:'升级';
    }
  }
  function equipment() {return renderEquipment(getState(),{filter});}
  function divine() {
    const s=getState();
    return `<p class="panel-intro">${esc(getMountain(s).chapterName)}<br>与神明交谈，完成嘱托后领取首级祝福。</p>`+visibleGods().map(g=>{
      const status=getGodStatus(s,g.id),quest=status.quest;
      return `<article class="upgrade-card god-card ${g.id} ${olympians.has(g.id)?'has-portrait':''}"><div class="card-top">${godPortrait(g)}<div class="card-title"><h3>${esc(g.name)}</h3><p>${esc(g.epithet||status.regionLabel)}</p></div><span class="god-status ${status.status}" id="god-status-${g.id}">${{unmet:'尚未相遇',active:'试炼中',ready:'可领取',unlocked:'已结缘'}[status.status]}</span></div><blockquote class="god-quote">“${esc(g.dialogue?.[0]||g.encounter)}”</blockquote><button class="talk-button" data-talk="${g.id}">与${esc(g.name)}交谈 →</button><p class="card-description">${esc(g.description)}</p><p class="region-label">${esc(status.regionLabel||g.regionLabel||'沿途奇遇')}</p>${!status.unlocked?`<div class="quest-card"><h4>${esc(quest?.title||'神明的试炼')}</h4><p>${esc(quest?.description||'继续攀登，完成神明的嘱托。')}</p><div class="thin-track"><i id="quest-progress-${g.id}"></i></div><span class="quest-progress-text" id="quest-text-${g.id}"></span><button class="claim-button" data-claim="${g.id}" ${status.complete?'':'disabled'}>${status.complete?'任务完成 · 领取祝福':'试炼进行中'}</button></div>`:`<div class="card-bottom"><span class="effect" id="effect-${g.id}"></span><button class="buy-button" data-buy="${g.id}" data-kind="gods" aria-label="获取${esc(g.name)}祝福">${icon('flame')}<span id="cost-${g.id}"></span><span class="buy-label">祈愿</span></button></div><span class="boon-level">祝福 Lv. <b id="level-${g.id}">${s.boons[g.id]||0}</b> / 5</span>`}</article>`;
    }).join('');
  }
  function eternal() {
    const s=getState();
    return `<div class="eternal-banner">${icon('star')}<p>巨石会坠落，成长不会。<br>持有 <strong id="talent-sparks">${fmt(s.sparks)}</strong> 星火。</p></div>`+TALENTS.map(t=>`<article class="upgrade-card eternal-card" data-upgrade="${t.id}"><div class="card-top"><span class="card-icon">${icon(symbols[t.id])}</span><div class="card-title"><h3>${esc(t.name)}</h3><p>跨越轮回 · 永久生效</p></div><span class="level">Lv. <b id="level-${t.id}">0</b></span></div><p class="card-description">${esc(t.description)}</p><div class="card-bottom"><span class="effect">永久成长</span><button class="buy-button" data-buy="${t.id}" data-kind="eternal" aria-label="永久强化${esc(t.name)}">${icon('star')}<span id="cost-${t.id}"></span><span class="buy-label">铭刻</span></button></div></article>`).join('');
  }
  function render() {
    const tabs=syncTabs();stamp=signature();
    panel.closest('.growth-column').dataset.panel=tab;
    const scroll=$('training-cards')?.scrollLeft||0;
    navResize.disconnect();nav.hidden=true;
    if(!tabs.length){panel.replaceChildren();$('growth-tip').textContent='';return;}
    panel.innerHTML=({training,gear:equipment,gods:divine,eternal}[tab])();
    if(tab==='training') {
      const cards=$('training-cards');
      cards.addEventListener('scroll',syncTrainingNav,{passive:true});
      navResize.observe(cards);
      if(scroll)cards.scrollLeft=scroll;
    }
    $('growth-tip').textContent={training:getFeatures(getState()).eternal?'本轮等级重置；解锁资格与历史锤炼记录永久保留。':'推石积攒毅力，锤炼让脚步更有力量。',gear:'装备与碎片跨轮回保留。满背包时自动回收较弱装备。',gods:'试炼进度与结缘资格永久保留；每轮重新祈愿。',eternal:'力量与产出立即提升；前世之忆于下轮启程生效。'}[tab];
    update(false);
  }
  function update(check=true) {
    const tabs=syncTabs();
    if(check&&stamp!==signature()){render();return;}
    if(!tabs.length)return;
    const s=getState(),features=getFeatures(s);
    if(tab==='gear') {
      const bonus=getGearBonuses(s.gear);$('equipment-summary').innerHTML=`<span>自动 +${fmt(bonus.speed*100)}%</span><span>手动 +${fmt(bonus.click*100)}%</span><span>毅力 +${fmt(bonus.income*100)}%</span><span>额外坡阻 −${fmt(bonus.slopeReduction*100)}%</span>`;$('fragment-count').textContent=fmt(s.gear.fragments);
      for(const button of panel.querySelectorAll('[data-enhance]')){const item=s.gear.inventory.find(i=>i.id===button.dataset.enhance);button.disabled=isBlocked()||item.enhancement>=5||s.gear.fragments<getEnhanceCost(item);}
      return;
    }
    if(tab==='training'){updateTraining(s);return;}
    for(const definition of tab==='gods'?visibleGods():TALENTS){
      if(tab==='gods'){
        const status=getGodStatus(s,definition.id);
        if(!status.unlocked){if(status.met){$(`quest-progress-${definition.id}`).style.width=`${Math.min(100,status.target?status.progress/status.target*100:0)}%`;$(`quest-text-${definition.id}`).textContent=status.progressText||`${fmt(status.progress)} / ${fmt(status.target)}`;const button=panel.querySelector(`[data-claim="${definition.id}"]`);button.disabled=!status.complete||isBlocked();button.textContent=status.complete?'任务完成 · 领取祝福':'试炼进行中';}continue;}
      }
      const id=definition.id,level=(tab==='gods'?s.boons:s.talents)[id]||0,cost=(tab==='gods'?boonCost:talentCost)(s,id),button=panel.querySelector(`[data-buy="${id}"]`);$(`level-${id}`).textContent=level;$(`cost-${id}`).textContent=amount(cost);button.disabled=isBlocked()||!Number.isFinite(cost)||(tab==='gods'?s.power:s.sparks)<cost;if(tab==='gods')$(`effect-${id}`).textContent=level>=5?'祝福圆满':level?'祝福正在生效':'可用毅力祈愿';
    }
    if($('talent-sparks'))$('talent-sparks').textContent=fmt(s.sparks);
  }
  function setTab(next) {
    if(!availableTabs().includes(next))return false;
    tab=next;onTab(tab);render();return true;
  }
  document.querySelectorAll('[data-tab]').forEach(button=>{
    button.addEventListener('click',()=>setTab(button.dataset.tab));button.addEventListener('keydown',event=>{
      if(!['ArrowLeft','ArrowRight','Home','End'].includes(event.key))return;
      const tabs=availableTabs();if(tabs.length<2)return;
      event.preventDefault();const i=tabs.indexOf(tab),next=event.key==='Home'?0:event.key==='End'?tabs.length-1:(i+(event.key==='ArrowRight'?1:tabs.length-1))%tabs.length;
      setTab(tabs[next]);$(`tab-${tabs[next]}`).focus();
    });
  });
  panel.addEventListener('click',event=>{
    const button=event.target.closest('button');if(!button||button.disabled)return;
    const s=getState(),d=button.dataset,features=getFeatures(s);
    if(!availableTabs().includes(tab))return;
    if(d.quantity){
      if(!features.batch)return;
      quantity=d.quantity==='max'?'max':Number(d.quantity);
      panel.querySelectorAll('[data-quantity]').forEach(choice=>choice.setAttribute('aria-pressed',String(choice===button)));
      update();return;
    }
    if(d.filter||d.slot){filter=d.filter||d.slot;render();return;}
    if(d.talk){onTalk?.(d.talk);return;}
    if(isBlocked())return;
    if(d.buy){const n=(d.kind==='training'?buyUpgrade(s,d.buy,quantity):d.kind==='gods'?buyBoon(s,d.buy):buyTalent(s,d.buy));if(n){const name=[...UPGRADES,...GODS,...TALENTS].find(x=>x.id===d.buy).name;changed(`${name}${d.kind==='training'?`提升 ${n} 级`:'已提升'}。`);}return;}
    if(d.claim){if(claimGodQuest(s,d.claim)){const god=GODS.find(g=>g.id===d.claim);changed(`任务完成，你已获得${god.name}的祝福！`);onBlessing?.(god);}return;}
    let success=false,message='';
    if(d.equip){success=equipItem(s,d.equip);message='装备已穿戴，效果立即生效。';}
    if(d.unequip){success=unequipItem(s,d.unequip);message='装备已放回行囊。';}
    if(d.salvage){success=salvageItem(s,d.salvage);message='装备已分解，碎片可用于强化。';}
    if(d.enhance){success=enhanceItem(s,d.enhance);message='装备已强化，继续陪你攀登。';}
    if(button.id==='equip-best'){success=equipBest(s);message=success?'已为各部位穿戴效果最好的装备。':'目前已穿戴最佳装备。';if(!success)onNotice(message);}
    if(success){recordAction(s,{equipment:1});changed(message);}
  });
  panel.addEventListener('change',event=>{const key=event.target.dataset.autoSetting;if(!key||!getFeatures(getState()).training)return;const next={...normalizeAutomationPreferences(getAutomation()),[key]:key==='enabled'?event.target.checked:key==='reserve'?Number(event.target.value):event.target.value};onAutomation(normalizeAutomationPreferences(next));});
  return {render,update,setTab};
}
