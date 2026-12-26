/* Refactoring UI §2.1 / §3.6 / §4.2 / §5.7.
   Primary: currently worn gear and its benefit; secondary: replacements and enhancement;
   tertiary: rarity/tiers and salvage. Complete frames are a user requirement.
   Existing warm paper, mineral blue/green and ochre; 8/12/16/24 spacing.
   Original vector icon grammar: dark contour, material body, upper-left highlight,
   stitched or forged detail, rarity-coloured fitting. Deterministic; no game RNG. */
import {GEAR_SLOTS,RARITIES,getGearBonuses,getItemStatText,getEnhanceCost} from './gear.js';

const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt=n=>new Intl.NumberFormat('zh-CN',{maximumFractionDigits:1}).format(Number.isFinite(n)?n:0);
const rarityFor=id=>RARITIES.find(r=>r.id===id)||RARITIES[0];
const slotFor=id=>GEAR_SLOTS.find(s=>s.id===id)||GEAR_SLOTS[0];
const fitting={common:'#626953',uncommon:'#4c6f46',rare:'#476e88',epic:'#805987',legendary:'#88662b'};
const slotHints={boots:'让脚步更快',gloves:'让助推更有力',armor:'减轻陡坡阻力',garment:'积攒更多毅力'};

/** Reusable local artwork; decorative because adjacent text names the item. */
export function gearIcon(slot,rarity='common',{empty=false}={}) {
  const accent=empty?'#9c9d86':fitting[rarity]||fitting.common;
  const ink=empty?'#999c85':'#4b4e3d',leather=empty?'#d6d1be':'#ad7950',light=empty?'#e4dfce':'#d4aa72',shade=empty?'#c8c5b2':'#805a40',cloth=empty?'#d6d1be':'#74836a';
  const outline=`stroke="${ink}" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"`;
  const drawings={
    boots:`<path d="M20 8 39 11l-2 24c2 5 11 6 16 11l-1 9H14l-2-10 6-9Z" fill="${leather}" ${outline}/><path d="m20 8 19 3-1 8-20-2Z" fill="${accent}" ${outline}/><path d="m21 20 9 2-2 17 17 8-24-1-3-8Z" fill="${light}" stroke="none"/><path d="M13 47c9 1 20 3 39 0v8H14Z" fill="${shade}" ${outline}/><path d="m29 23 7 1m-8 6 7 1m-9 5 8 1m1 7 5 3M17 51h32" fill="none" ${outline}/><path d="m23 11 9 1m-14 29 2-17" stroke="#eee0b6" stroke-width="1.2" fill="none"/>`,
    gloves:`<path d="M18 48 14 31l-4-9c-1-4 4-6 6-3l5 7-3-16c-1-4 5-6 6-1l3 15V7c0-5 6-5 6 0l1 17 2-15c1-4 7-3 6 1l-2 16 4-11c2-4 7-2 5 2l-5 18-6 13Z" fill="${leather}" ${outline}/><path d="m20 28 9 3 9-3-2 13-13 2Z" fill="${light}" stroke="none"/><path d="M17 44 39 43l3 13-22 2Z" fill="${accent}" ${outline}/><path d="m19 48 20-1m-15 6 12-1M23 32l2 7m5-6 1 6m5-7-1 6" fill="none" stroke="${ink}" stroke-width="1.2"/><path d="m23 47 3 9m5-9 2 9" stroke="#e4cf9e" stroke-width="1" fill="none"/>`,
    armor:`<path d="m17 10 9-4q6 9 12 0l9 4 8 15-9 5-3 23-11 5-12-5-3-23-9-5Z" fill="${shade}" ${outline}/><path d="m21 12 5-3q6 9 12 0l5 3-2 14 3 25-12 5-12-5 3-25Z" fill="${light}" ${outline}/><path d="m20 14-3 15-10-5 9-14Z m24 0 3 15 10-5-9-14Z" fill="${accent}" ${outline}/><path d="M23 24q9-6 18 0l-2 10-7 5-7-5Z" fill="${leather}" ${outline}/><path d="M32 19v35m-10-9 10 3 10-3m-19-5 9 3 9-3" stroke="${ink}" stroke-width="1.2" fill="none"/><path d="m24 16-1 5m2 6 4-1m6 0 4 1" stroke="#f0d9a2" stroke-width="1.5" fill="none"/><path d="m28 25 4-4 4 4-4 6Z" fill="${accent}" stroke="${ink}" stroke-width="1"/>`,
    garment:`<path d="m21 8 7-3q4 5 8 0l7 3 13 11-8 12-6-5 5 30H17l5-30-6 5-8-12Z" fill="${cloth}" ${outline}/><path d="m22 11 6-4q4 6 8 0l6 4-6 19 6 24H22l5-25Z" fill="${light}" stroke="none"/><path d="m21 8 6 7-3 14-7 27h-5l9-34-5 9-8-12Z" fill="${accent}" ${outline}/><path d="m43 8-6 7 3 15 7 26h5l-9-34 5 9 8-12Z" fill="${shade}" ${outline}/><path d="M23 29h18l1 6H22Z" fill="${leather}" ${outline}/><path d="M29 29h6v6h-6Z" fill="${accent}" stroke="${ink}" stroke-width="1.1"/><path d="m26 40-2 12m14-12 2 12m-7-15v15" stroke="${ink}" stroke-width="1.1" fill="none"/>`,
  };
  const flourish=!empty&&rarity==='legendary'?`<path d="m49 5 1.5 4.5L55 11l-4.5 1.5L49 17l-1.5-4.5L43 11l4.5-1.5Z" fill="#d1af65" stroke="#8f713d" stroke-width="1"/>`:'';
  return `<svg class="gear-illustration ${empty?'gear-ghost':''}" viewBox="0 0 64 64" fill="none" aria-hidden="true" focusable="false"><ellipse cx="32" cy="58" rx="22" ry="3" fill="#776b4d" opacity=".14"/>${drawings[slot]||drawings.boots}${flourish}</svg>`;
}

function equipmentSlot(slot,gear) {
  const item=gear.inventory.find(i=>i.id===gear.equipped[slot.id]),r=rarityFor(item?.rarity);
  return `<div class="equipment-slot eq-slot ${item?'occupied':'empty'}" style="--rarity:${r.color};--gear-accent:${fitting[r.id]}"><button type="button" data-slot="${slot.id}" aria-label="查看${slot.name}装备"><span class="eq-slot-label">${slot.name}</span><span class="eq-slot-art">${gearIcon(slot.id,r.id,{empty:!item})}</span><strong>${item?esc(item.name):'尚未穿戴'}</strong><span class="eq-slot-rarity">${item?`${r.name} · 品阶 ${item.tier}`:slotHints[slot.id]}</span><small>${item?esc(getItemStatText(item)):'等待沿途拾取'}</small></button>${item?`<button type="button" class="unequip" data-unequip="${slot.id}" aria-label="卸下${slot.name}">卸下</button>`:''}</div>`;
}

function equipmentItem(item,gear) {
  const r=rarityFor(item.rarity),slot=slotFor(item.slot),worn=gear.equipped[item.slot]===item.id,other=gear.inventory.find(i=>i.id===gear.equipped[item.slot]),delta=item.value-(other?.value||0),cost=getEnhanceCost(item);
  const comparison=worn?'已穿戴 · 效果正在生效':other?`比当前${slot.name}${delta>=0?'提升':'减少'} ${fmt(Math.abs(delta)*100)}% 效果`:'此部位空着，穿戴后立即生效';
  return `<article class="item-card eq-item ${worn?'eq-equipped':''}" style="--rarity:${r.color};--gear-accent:${fitting[r.id]}"><div class="card-top eq-item-head"><span class="eq-item-art">${gearIcon(item.slot,item.rarity)}</span><div class="card-title"><h3>${esc(item.name)}${item.enhancement?` <span class="eq-plus">+${item.enhancement}</span>`:''}</h3><p><span class="eq-rarity">${r.name}</span> · ${slot.name} · 品阶 ${item.tier}</p></div></div><div class="item-effect">${esc(getItemStatText(item))}</div><p class="item-compare ${worn?'eq-worn':delta>0?'better':''}">${comparison}</p><div class="eq-enhancement" aria-label="强化 ${item.enhancement} / 5"><span>强化</span><span class="eq-pips" aria-hidden="true">${Array.from({length:5},(_,i)=>`<i class="${i<item.enhancement?'filled':''}"></i>`).join('')}</span><small>${item.enhancement} / 5</small></div><div class="item-actions"><button type="button" class="secondary eq-equip" data-equip="${item.id}" ${worn?'disabled':''}>${worn?'正在穿戴':'穿戴'}</button><button type="button" class="secondary" data-enhance="${item.id}" ${item.enhancement>=5||gear.fragments<cost?'disabled':''}>${item.enhancement>=5?'强化已满':`强化 · ${cost} 碎片`}</button><button type="button" class="text-button" data-salvage="${item.id}" ${worn?'disabled':''}>分解</button></div></article>`;
}

export function renderEquipment(state,{filter='all'}={}) {
  const gear=state.gear,items=gear.inventory.filter(i=>filter==='all'||i.slot===filter).slice().sort((a,b)=>b.value-a.value||b.tier-a.tier),wornCount=Object.values(gear.equipped).filter(Boolean).length,bonus=getGearBonuses(gear);
  return `<div class="gear-workbench"><p class="eq-intro">把路上的馈赠，穿在身上。</p><section class="gear-module eq-wardrobe" aria-label="身上穿戴"><div class="gear-module-title"><h3>身上穿戴</h3><span>${wornCount} / 4 部位</span></div><p class="eq-module-note">点选部位，查看可替换的装备。</p><div class="equipment-slots" id="equipment-doll"><svg id="equipment-portrait" viewBox="-115 -115 125 130" aria-hidden="true"></svg>${GEAR_SLOTS.map(slot=>equipmentSlot(slot,gear)).join('')}</div></section><section class="gear-module eq-benefits" aria-label="装备收益"><div class="gear-module-title"><h3>装备收益</h3><span>穿戴后立即生效</span></div><div id="equipment-summary" class="equipment-summary"><span>自动 +${fmt(bonus.speed*100)}%</span><span>手动 +${fmt(bonus.click*100)}%</span><span>毅力 +${fmt(bonus.income*100)}%</span><span>额外坡阻 −${fmt(bonus.slopeReduction*100)}%</span></div></section><section class="gear-module eq-inventory" aria-label="行囊装备"><div class="gear-module-title"><h3>行囊</h3><span><b id="inventory-count">${gear.inventory.length}</b> / 60 件</span></div><div class="inventory-toolbar"><span>强化碎片 <b id="fragment-count">${fmt(gear.fragments)}</b></span><button type="button" class="secondary" id="equip-best">一键择优</button></div><div class="inventory-filter" role="group" aria-label="筛选装备">${[{id:'all',name:'全部'},...GEAR_SLOTS].map(slot=>`<button type="button" data-filter="${slot.id}" aria-pressed="${filter===slot.id}">${slot.name}</button>`).join('')}</div><p class="eq-use-guide">「穿戴」立即提升能力；「强化」消耗碎片。分解闲置装备可获得碎片。</p><div class="rarity-legend" aria-label="装备稀有度">${RARITIES.map(r=>`<span style="--gear-accent:${fitting[r.id]}"><i aria-hidden="true"></i>${r.name}</span>`).join('')}</div><div class="eq-item-list">${items.length?items.map(item=>equipmentItem(item,gear)).join(''):`<div class="empty-inventory">${gearIcon(filter==='all'?'boots':filter,'common',{empty:true})}<h3>${filter==='all'?'行囊还很轻':'还没有这类装备'}</h3><p>继续向上，沿途会有新的馈赠。</p></div>`}</div></section></div>`;
}
