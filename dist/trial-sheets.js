import {MOUNTAINS} from './engine.js';
import {GEAR_SLOTS,RARITIES} from './gear.js';
import {gearIcon} from './equipment-ui.js';
import {characterById} from './appearance-data.js';
import {STONE_SKINS,renderStoneSkin} from './stone-skins.js';
import {HEROES,ARTS,SCHOOLS,heroOpen,trialStats} from './trial-builds.js';
import {trialRoads,trialArts,trialDrops,chapterPrize,chapterEnd,enemyInfo,currentRoad} from './trial.js';
import {trialArt} from './trial-art.js';
import {MYTH,godForLevel} from './myth.js';
import {relicIcon} from './myth-ui.js';

export const glyph=name=>`<svg aria-hidden="true"><use href="#i-${name}"/></svg>`;
const marks={burst:'bolt',echo:'wing',guard:'shield'};
const schoolTag=s=>`<span class="tr-insignia" data-school="${s}">${glyph(marks[s])}${SCHOOLS[s].name}</span>`;
const pct=v=>Math.round(v*1000)/10+'%';
const metric=n=>Math.round(n*10)/10;
const headline=(k,title,sub)=>`<span class="tr-kicker">${k}</span><h2 id="tr-sheet-title">${title}</h2><p class="tr-intro">${sub}</p>`;
const confirm=(action,label)=>`<button class="tr-action" data-do="${action}">${label}</button>`;
const artCount=(r,id)=>r.arts.filter(a=>a===id).length;
const condition=(id,m)=>id==='deepseek-whale'?`击败山怪　${m.kills} / 6`:id==='gpt-dragon'?`击败章末首领　${m.bosses} / 1`:`击败小首领　${m.minis} / 3`;
export function heroSheet(profile,ap,selected,stone){
  const m=profile.meta,h=HEROES.find(x=>x.id===selected),unlocked=heroOpen(h.id,m);
  const portrait=(id)=>ap.characterPreview(characterById(id),'trial-hero-'+id);
  return `<div class="tr-pick">
    <span class="tr-kicker">永恒之坡　·　独立冒险</span>
    <h1>山巅试炼</h1>
    <p>五章，二十二座山。选路修行，挑战五位神明，夺取他们的神物。</p>
    <div class="tr-roster">${HEROES.map(hero=>`<button type="button" data-do="hero" data-id="${hero.id}" aria-pressed="${hero.id===h.id}" class="${heroOpen(hero.id,m)?'':'locked'}" aria-label="${hero.name}，${heroOpen(hero.id,m)?hero.trait:condition(hero.id,m)}">
      <span>${portrait(hero.id)}</span><b>${hero.name}</b>${heroOpen(hero.id,m)?'':glyph('lock')}</button>`).join('')}</div>
    <div class="tr-trait"><h3>${h.name}<small>${h.trait}</small></h3>
    <p>${h.description}</p></div>
    <div class="tr-stones"><span>巨石</span>${STONE_SKINS.map(s=>`<button data-do="stone" data-id="${s.id}" aria-pressed="${stone===s.id}" title="${s.name}" aria-label="${s.name}"><svg viewBox="-46 -46 92 92">${renderStoneSkin(s.id,'trial-rock-'+s.id)}</svg></button>`).join('')}<span>${STONE_SKINS.find(s=>s.id===stone).name}</span></div>
    ${unlocked?confirm('start',m.attempts?'从无名之丘再出发':'从无名之丘出发'):`<p class="tr-lock">${glyph('lock')}${condition(h.id,m)}</p>`}
    <p class="tr-footnote">${m.attempts?`已出发 ${m.attempts} 次　·　最高通过 ${m.highest} 座山`:'战败可重开，角色解锁永久保留。'}　与挂机存档独立</p>
  </div>`;
}
function equipmentLine(item){
  const rarity=RARITIES.find(q=>q.id===item.rarity),slot=GEAR_SLOTS.find(s=>s.id===item.slot);
  return `<div class="tr-piece">${gearIcon(item.slot,item.rarity)}<div><small>${rarity.name} · ${slot.name} · ${SCHOOLS[item.school].name}</small><b>${item.name}</b><span>${item.description}</span></div></div>`;
}
function relics(r){
  const owned=r.relics.map(id=>MYTH[id]);
  if(!owned.length)return '';
  return `<section class="tr-relics"><h3>随身神物　${owned.length} / ${Object.keys(MYTH).length}</h3>
    <small>本局自动生效，不占装备位</small>
    <div>${owned.map(g=>`<div class="tr-relic">${relicIcon(g.id)}<div><small>${g.name}</small><b>${g.relic}</b><span>${g.bonus}</span></div></div>`).join('')}</div></section>`;
}
function artHeading(r,god){
  // Derive the reward from saved progress as well as a live victory. Restoring
  // a run in the choice screen never needs to award the relic a second time.
  if(r.encounter===3&&god&&r.relics.includes(god.id)){
    return `<span class="tr-kicker">击败${god.title} · ${god.name}</span>
      <div class="tr-relic-award" role="status">${relicIcon(god.id)}<div>
      <h2 id="tr-sheet-title">获得${god.relic}</h2>
      <b>${god.bonus}</b><span>本局生效，不占装备位</span></div></div>
      <p class="tr-intro">再选一门修行，带着神物继续上山。</p>`;
  }
  return headline(currentRoad(r).name+'　·　修行','将这一击，化为本领','三选一，效果持续到本局结束。同一门修行可叠加，多件同流派装备能激活套装。');
}
function readout(r){
  const s=trialStats(r),h=HEROES.find(h=>h.id===r.hero),road=currentRoad(r);
  const rows=[['推击',metric(s.power*(road?.attack||1))],['体力',Math.ceil(r.hp)+' / '+s.maxHp],['自动间隔',metric(1.35/(s.tempo*(road?.tempo||1)))+' 秒'],['减伤',pct(s.armor)],['暴击',pct(s.crit)],['追加伤害',pct(s.echo)],['反击','×'+metric(2+s.guard)],['反伤',metric(s.thorns)],['击杀回复',metric(s.heal)],['吸血',pct(s.siphon)]];
  const items=Object.values(r.equipment).filter(Boolean);
  return `${headline('本局行装',h.name+' · '+h.trait,h.description)}
    ${road?`<div class="tr-read-road">${road.name}　${road.effect}</div>`:''}
    <div class="tr-stats">${rows.map(([k,v])=>`<span>${k}<b>${v}</b></span>`).join('')}</div>
    ${relics(r)}
    <div class="tr-book"><div><h3>随身装备</h3>${GEAR_SLOTS.map(s=>r.equipment[s.id]?equipmentLine(r.equipment[s.id]):`<div class="tr-piece empty">${gearIcon(s.id,'common',{empty:true})}${s.name} · 未穿戴</div>`).join('')}</div>
    <div><h3>修行与流派</h3>${Object.keys(SCHOOLS).map(id=>{
      const n=items.filter(x=>x.school===id).length;
      const trained=ARTS.filter(a=>a.school===id&&r.arts.includes(a.id));
      return `<section class="tr-set ${n>=2?'achieved':''}">${schoolTag(id)}<small>${n>=2?'套装生效':`装备 ${n} / 2`}</small>
      <p>${SCHOOLS[id].bonus}</p>${trained.map(a=>`<p><b>${a.name} ×${artCount(r,a.id)}</b>　${a.description}</p>`).join('')}</section>`;
    }).join('')}</div></div>${confirm('resume','回到山路')}`;
}
const pick=(i,school,inner)=>`<button class="tr-offer" data-school="${school}" data-do="choose" data-index="${i}">${inner}</button>`;
export function trialSheet(profile,view){
  const r=profile.run,m=MOUNTAINS[r.level],h=HEROES.find(h=>h.id===r.hero);
  const god=godForLevel(r.level);
  const summary=`<div class="tr-counts"><span>山怪<b>${r.kills}</b></span><span>小首领<b>${r.minis}</b></span><span>章末首领<b>${r.bosses}</b></span><span>反击<b>${r.parries}</b></span></div>`;
  switch(view){
    case 'bag':return readout(r);
    case 'pause':return `${headline('试炼暂停',m.name,'离开后本局停在这里。下次进入试炼可继续，挂机进度单独保存。')}${summary}
      ${god&&r.encounter===3?`<p class="tr-tip">${god.title} · ${god.name}　${god.skill} · ${god.effect}<br>击败可得${god.relic}，${god.bonus}。</p>`:''}
      <p class="tr-tip">接战时，坡上的挡石会托住回滚的巨石。角色会自动出击，也可点对手或按空格助推。敌人蓄力的最后 0.82 秒会亮起金光，此时点击格挡或按 F，能免伤并立即反击。</p>
      ${confirm('resume','继续试炼')}<div class="tr-pair"><button data-do="home">保存并返回挂机</button><button data-do="abandon">放弃本局</button></div>`;
    case 'abandon':return `${headline('放弃本局','回到无名之丘？','本局修行、装备和神物将清空，已解锁的角色与挂机存档都会保留。')}${confirm('resume','继续当前试炼')}<button class="tr-link" data-do="discard">确认放弃，重新选人</button>`;
    case 'path':return `${headline(m.name+'　·　山路分岔','你想沿哪条路走？','每条路决定这座山的小首领与掉落倾向。修行时必有一项属于所选流派。')}
      <div class="tr-offers">${trialRoads(r).map((o,i)=>pick(i,o.school,`<div class="tr-ill">${trialArt(o.kind,'mini',m.theme)}</div>
      <h3>${o.name}</h3>${schoolTag(o.school)}<p>${o.effect}</p><small>小首领 · ${enemyInfo({...r,encounter:2,route:i}).name}</small>`)).join('')}</div>`;
    case 'art':return `${artHeading(r,god)}
      <div class="tr-offers">${trialArts(r).map((a,i)=>pick(i,a.school,`<div class="tr-sigil">${glyph(marks[a.school])}</div><h3>${a.name}</h3>${schoolTag(a.school)}<p>${a.description}</p><small>${artCount(r,a.id)?`第 ${artCount(r,a.id)+1} 重`:'初次修习'}</small>`)).join('')}</div>`;
    case 'loot':return `${headline('小首领已击败　·　战利品','带哪一件上路？','选中即穿戴，替换原部位装备。两件同流派装备可获得额外效果。')}
      ${god?`<div class="tr-divine-ahead">${relicIcon(god.id)}<span>前方 · ${god.title} ${god.name}<br>击败可得${god.relic}，${god.bonus}</span></div>`:''}
      <div class="tr-offers tr-loot">${trialDrops(r).map((item,i)=>{
        const worn=r.equipment[item.slot],pair=Object.values(r.equipment).some(g=>g&&g.slot!==item.slot&&g.school===item.school);
        return pick(i,item.school,`${equipmentLine(item)}<p>${pair?'激活套装 · ':'两件套 · '}${SCHOOLS[item.school].bonus}</p><small>${worn?'将替换 '+worn.name+' · '+worn.description:'此部位空闲'}</small>`);
      }).join('')}</div><button class="tr-link" data-do="choose" data-index="2">放弃装备，回复 25% 体力</button>`;
    case 'pass':{
      const boss=chapterEnd(r.level),prize=chapterPrize(r),worn=prize&&r.equipment[prize.slot];
      const take=prize?`<div class="tr-prize">${equipmentLine(prize)}<small>${worn?'将替换 '+worn.name+' · '+worn.description:'章末战利品 · 空位可穿戴'}</small></div>
        ${confirm('claim','穿戴并前往下一山')}<br><button class="tr-link" data-do="next">不拿装备，前往 ${MOUNTAINS[r.level+1].name}</button>`:confirm('next','前往 '+MOUNTAINS[r.level+1].name);
      return `${headline(boss?'章末首领已击败':'越过山口',m.name+' · 已通过',`${heroLine(r)}。补充 ${boss?55:22}% 体力，保留本局装备和修行。`)}
      ${summary}${take}`;
    }
    case 'victory':
    case 'dead':return `${headline(m.chapterName,view==='dead'?'巨石又滚回了山脚':'站在宇宙的书脊上',view==='dead'?`${h.name}在${m.name}被${enemyInfo(r).name}击败。已解锁的旅人会留在营地。`:'你推过了全部二十二座山，击败了五位章末首领。')}
      ${summary}${relics(r)}<p class="tr-tip">${heroLine(r)}。本局装备、修行和神物将在重开时清空，挂机进度不变。</p>
      ${confirm('again','从第一座山重新开始')}<div class="tr-pair"><button data-do="select">重新选择旅人</button><button data-do="home">返回挂机</button></div>`;
  }
}
function heroLine(r){
  const lines=Object.keys(SCHOOLS).map(s=>[SCHOOLS[s].name,ARTS.filter(a=>a.school===s).reduce((n,a)=>n+artCount(r,a.id),0)]).filter(x=>x[1]);
  return lines.length?'本局修行　'+lines.map(([k,n])=>k+' ×'+n).join('　'):'旅程才刚刚开始';
}
