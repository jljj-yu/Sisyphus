// `2.8 One optional target on the actual trail. Its small ink label opens a
// secondary field guide. Only the guide has controls and collection counts.
// Use the mountain's ink, paper, chrome, accent and the existing art typeface.
import {cragArt} from './crag-art.js';
import {CRAGS,CRAG_BOND,cragsOpen,cragWins,cragTarget,chooseBond} from './crag-hunt.js';
import {getMountain} from './engine.js';
import {STONE} from './push-motion.js';
const book='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 6C9 4 6 3 2 4v15c4-1 7 0 10 2 3-2 6-3 10-2V4c-4-1-7 0-10 2v15M5 9l4 1m6 0 4-1"/></svg>';
const gem='<svg viewBox="0 0 32 32" aria-hidden="true"><path d="M3 14 12 4l11 2 6 9-14 14Z" fill="#c98e4d" stroke="#5e4032" stroke-width="2"/><path d="m4 14 9-9 9 2-10 7 3 13Z" fill="#fff1ad"/><path d="m12 14 11-8 5 9-13 13Z" fill="#eda85c"/><path d="m12 14 11-8 5 9Z" fill="#ffda79"/></svg>';
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
const num=n=>n>=1e6?n.toExponential(1):n.toLocaleString('zh-CN');
const text=(node,s)=>{if(node.textContent!==s)node.textContent=s;};
const shelf=`<svg class="crag-shelf" viewBox="0 0 100 30" aria-hidden="true" stroke="#323331" stroke-width="1.2" stroke-linejoin="round">
  <path fill="#525a54" d="M8 9L20 4 70 3 91 8 86 14 77 15 72 22 63 20 52 26 33 21 27 16 14 15Z"/>
  <path stroke="none" fill="#7c8171" d="M13 10L35 11 33 19 28 15 15 14ZM37 14L57 12 51 24 35 20ZM70 12L81 10 73 20 64 19Z"/>
  <path fill="#d3b979" d="M7 8Q18 0 48 3L72 2 94 8 83 11 66 10 47 13 25 10 12 11Z"/>
  <path stroke="none" fill="#f4d89a" d="M10 8L27 5 70 3 88 7 50 6 42 9Z"/>
  <path fill="#98785b" d="m13 18 4 1-1 4-4-2ZM81 18l4-1-3 5-2-1Z"/>
</svg>`;

function writeJournal(s){
  const h=s.crags;
  const pages=Object.entries(CRAGS).map(([id,c])=>`<button class="crag-page" data-bond="${id}" type="button" aria-pressed="false">
      <span class="crag-portrait">${cragArt(id)}</span>
      <span class="crag-entry"><strong>${c.name}</strong><small>${c.gift}</small><span class="crag-trait">${c.effect}</span></span>
      <span class="crag-rank"></span>
    </button>`).join('');
  return `<section id="crag-journal">
    <header><span class="eyebrow">山 路 见 闻</span><h2>山怪志</h2></header>
    <div class="crag-tally"><span>击败 <b data-count="wins"></b></span><span>精英 <b data-count="chiefs"></b></span><span>重击 <b data-count="heavy"></b></span></div>
    <label class="setting-row crag-enable"><span>沿途打怪<small>关闭后保留战况，照常爬山。</small></span><input id="crag-toggle" type="checkbox" ${h.enabled?'checked':''}></label>
    <p>巨石每 2.4 秒弹出一枚飞石。点山怪或「推一把」可加攻一次，金环亮时命中可打出重击。击败山怪获得毅力，每五只就有一只金冠精英，还会掉落装备碎片。</p>
    <h3>结伴上山</h3><p class="crag-tip" aria-live="polite">同一种山怪击败 ${CRAG_BOND} 次后，点它即可结伴。每次可带一位。</p>
    <div class="crag-pages">${pages}</div>
  </section>`;
}
function updateJournal(el,h){
  const wins=cragWins(h);
  for(const [tag,n] of Object.entries({wins,chiefs:Math.floor(wins/5),heavy:h.heavy}))text(el.querySelector('[data-count="'+tag+'"]'),num(n));
  for(const page of el.querySelectorAll('[data-bond]')){
    const id=page.dataset.bond,count=h.kills[id],selected=h.bond===id;
    page.disabled=count<CRAG_BOND;
    page.setAttribute('aria-pressed',String(selected));
    text(page.querySelector('.crag-rank'),selected?'同行中':page.disabled?count+' / '+CRAG_BOND:'邀同行');
    page.title=CRAGS[id].name+' · 已击败 '+num(count)+' 次';
  }
  if(h.bond)text(el.querySelector('.crag-tip'),CRAGS[h.bond].name+'与你同行，点其他已解锁的山怪可换伴。');
}

// World-space anchor in the current window, including the cover crop of a
// portrait display. Use the open sky on the far side when near the summit.
export function cragPlacement({w,h,x,y,r,pet,elite}){
  if(pet){
    const side=x>w*.644;
    return {x:w*(side?.168:.83),y:h*(side?.564:.441),size:w*(elite?.14:.122),side};
  }
  const narrow=w<=600,short=h<=560;
  const size=clamp(Math.min(w*.075,h*.11),narrow||short?60:70,102)*(elite?1.13:1);
  if(!narrow&&(short||(w<=930&&h<=700)))return {x:w*.258,y:h*.462,size:Math.min(size,h*.17),side:true};
  if(narrow){
    const side=x>w*.585;
    const compact=h<=720;
    const top=compact?Math.min(h*.51,291):Math.min(h*.44,315);
    return {x:side?65:w-65,y:clamp(y-r-size*.95,top,Math.max(top,h-159)),size:compact?size*.88:size,side};
  }
  const ahead=x+Math.max(2.3*size,r*3.2);
  const side=ahead>w-90||(ahead>w-295&&x>w*.53);
  const px=side?x-Math.max(3.15*size,4.65*r):ahead;
  const py=y-Math.max(size*(side?1.12:1.75),r*(side?1.65:2.7));
  const top=!side&&px>w-295?300+size*.5:166;
  return {x:clamp(px,w*.32,w-90),y:clamp(py,top,h-117),size,side};
}

export function createCrags({getState,getPet,openModal,save,onPush,blocked,reduced,onChime}){
  const shell=document.getElementById('pet-shell');
  const trail=document.createElement('div');
  trail.className='crag-scene';trail.hidden=true;
  trail.innerHTML=`<button type="button" class="crag-foe" aria-label="击打山怪">
    <i class="crag-ring"></i>${shelf}<span class="crag-drawing" aria-hidden="true"></span></button>
    <button id="crag-launch" type="button" title="翻开山怪志" aria-label="打开山怪志">
      <span class="crag-caption">${book}<span></span></span>
      <span class="crag-health"><i></i></span>
    </button>
    <span class="crag-tipline"></span><span class="crag-number" aria-hidden="true"></span>`;
  document.body.append(trail);
  const q=sel=>trail.querySelector(sel),foe=q('.crag-foe'),drawing=q('.crag-drawing'),launch=q('#crag-launch');
  const label=q('.crag-caption span'),meter=q('.crag-health i'),tip=q('.crag-tipline'),damage=q('.crag-number');
  const toggle=shell.querySelector('.pet-crags'),petSettings=shell.querySelector('.pet-settings');
  let stamp='',impact=null,leaving='',previous=null,visibility='',lastChanged='',journalStamp='';
  function applySetting(value){
    getState().crags.enabled=value;
    save();update();
  }
  function journal(){
    const s=getState();if(!cragsOpen(s))return;
    openModal(writeJournal(s));
    const el=document.getElementById('crag-journal');
    el.querySelector('#crag-toggle').onchange=e=>applySetting(e.target.checked);
    el.addEventListener('click',event=>{
      const page=event.target.closest('[data-bond]');if(!page||page.disabled)return;
      const h=getState().crags;
      if(chooseBond(h,page.dataset.bond)){
        onChime(462,.22);updateJournal(el,h);save();
      }
    });
    updateJournal(el,s.crags);
  }
  launch.onclick=()=>{if(!getPet().active)journal();};
  toggle.onchange=()=>applySetting(toggle.checked);
  foe.onclick=event=>{
    event.preventDefault();
    const s=getState();
    if(s.paused||blocked()||s.awaitingAscension||!s.crags.enabled||s.crags.rest>0||!cragsOpen(s))return;
    onPush();
  };
  function clearFX(){
    impact=null;stamp=leaving='';previous=null;
    for(const node of trail.querySelectorAll('.crag-shot,.crag-burst'))node.remove();
    for(const node of [damage,drawing])for(const a of node.getAnimations?.()||[])a.cancel();
    text(damage,'');
  }
  function animate(el,steps,options,remove=false){
    const a=el.animate(steps,options);
    if(remove){a.oncancel=a.onfinish=()=>el.remove();}
  }
  function strikeFX(hit,p){
    if(reduced())return;
    // Bring the chosen companion into the arc exactly when its gift matters.
    const bond=getState().crags.bond;
    const assisted=(bond==='moss'&&!hit.manual&&hit.damage===3)||
      (hit.critical&&(bond==='ember'||bond==='frost'))||(bond==='star'&&hit.fragments>1);
    const shot=trail.ownerDocument.createElement('i');
    shot.className=assisted?'crag-shot crag-aid':'crag-shot';
    shot.innerHTML=assisted?cragArt(bond):gem;
    if(assisted)shot.firstChild.style.scale=p.side?'1 1':'-1 1';
    trail.append(shot);
    const dx=p.bx-p.x,dy=p.by-p.y;
    const dist=Math.hypot(dx,dy)||1;
    const shrink=1-.75*p.r/dist;
    const from=`translate(${dx*shrink}px,${dy*shrink}px) scale(.62)`;
    const arc=`translate(${dx*shrink/2}px,${dy*shrink/2-p.size*.46}px) rotate(${assisted?0:110}deg)`;
    const ms=assisted?375:hit.manual?138:236;
    const land=assisted?'scale(.48)':'rotate(247deg) scale(.7)';
    animate(shot,[{transform:from},{transform:arc},{transform:land}],{duration:ms,easing:assisted?'ease-in-out':'ease-in'},true);
    const sparks=trail.ownerDocument.createElement('i');sparks.className='crag-burst';
    trail.append(sparks);
    animate(sparks,[{opacity:0,transform:'scale(.2)'},{opacity:1,transform:'scale(.93)',offset:.23},{opacity:0,transform:'scale(1.3)'}],{duration:315,delay:ms,fill:'both'},true);
    const dir=p.side?-1:1;
    for(const a of drawing.getAnimations())a.cancel();
    const recoil=`translate(${dir*(hit.critical?15:7)}%,-6%) rotate(${dir*9}deg)`;
    animate(drawing,[{transform:'none',opacity:1},{transform:recoil,opacity:.72,filter:'brightness(1.75)'},{transform:hit.won?'translateY(-24%) scale(.4)':'none',opacity:hit.won?0:1}],{delay:ms,duration:hit.won?365:245,fill:hit.won?'both':'none'});
    for(const a of damage.getAnimations())a.cancel();
    text(damage,(assisted?CRAGS[bond].gift+' ':hit.critical?'重击 ':'')+'−'+hit.damage);
    animate(damage,[{opacity:0,transform:'translateY(0)'},{opacity:1,transform:'translateY(-9px)',offset:.18},{opacity:1,offset:.62},{opacity:0,transform:'translateY(-32px)'}],{duration:710,delay:ms,fill:'both'});
  }
  function update(){
    const s=getState(),h=s.crags,pet=getPet().active,available=cragsOpen(s);
    const guide=document.getElementById('crag-journal');
    if(guide&&guide.closest('dialog')?.open){
      const stats=[cragWins(h),h.heavy,h.bond].join('/');
      if(stats!==journalStamp){updateJournal(guide,h);journalStamp=stats;}
    }
    const prefs=shell.querySelector('.pet-hunt-settings');
    prefs.hidden=!available;toggle.checked=h.enabled;
    const hidden=!available||!h.enabled||blocked()||s.awaitingAscension||(pet&&!petSettings.hidden);
    const mode=hidden?'hidden':(pet?'pet':'main')+s.cycle;
    if(mode!==visibility){
      visibility=mode;clearFX();
      trail.hidden=hidden;
      if(!hidden){
        if(pet)shell.insertBefore(trail,shell.querySelector('.pet-toolbar'));else document.body.append(trail);
        trail.classList.toggle('crag-mini',pet);
        launch.disabled=pet;
      }
    }
    if(hidden){impact=null;return;}
    const stone=pet?shell.querySelector('#pet-boulder-position'):document.getElementById('boulder-position');
    const m=stone?.getScreenCTM();
    if(!m)return;
    const view=pet?shell.getBoundingClientRect():{left:0,top:0,width:innerWidth,height:innerHeight};
    const bx=m.e-view.left,by=m.f-view.top,r=STONE.radius*Math.hypot(m.a,m.b);
    const target=cragTarget(s,getMountain(s).theme),resting=h.rest>0;
    const waitTarget=resting?(previous||target):target;
    const p={...cragPlacement({w:view.width,h:view.height,x:bx,y:by,r,pet,elite:waitTarget.elite}),bx,by,r};
    trail.style.left=p.x.toFixed(2)+'px';trail.style.top=p.y.toFixed(2)+'px';
    trail.style.setProperty('--size',p.size.toFixed(2)+'px');
    const id=waitTarget.kind,info=CRAGS[id],title=(waitTarget.elite?'精英 · ':'')+info.name;
    const weak=target.weak&&!resting;
    const key=[target.n,target.hp,weak,resting,s.paused,reduced(),title,h.bond,mode,p.side].join('/');
    if(lastChanged!==key||!stamp){
      lastChanged=key;
      if(!resting&&stamp!==id+target.n){
        stamp=id+target.n;
        drawing.getAnimations?.().forEach(a=>a.cancel());
        drawing.innerHTML=cragArt(id,target.elite);
        leaving='';
      }
      trail.classList.toggle('crag-weak',weak);
      trail.classList.toggle('crag-elite',waitTarget.elite);
      trail.classList.toggle('crag-ground',id==='moss'||id==='frost');
      trail.classList.toggle('crag-still',!!(s.paused||reduced()));
      trail.classList.toggle('crag-resting',resting);
      trail.classList.toggle('crag-far',p.side);
      foe.setAttribute('aria-disabled',String(!!(s.paused||resting)));
      if(resting){
        if(impact?.won)leaving='+'+num(impact.power)+' 毅力'+(impact.fragments?' · 碎片 +'+impact.fragments:'');
        text(label,leaving||'下一只正赶来');
        foe.title='下一只正赶来';
        text(tip,impact?.discovered?'已解锁结伴':'');
        foe.setAttribute('aria-label','等待下一只山怪');
      }else{
        previous=target;
        text(label,info.name);
        meter.style.width=target.hp/target.max*100+'%';
        const move=s.paused?'已暂停':weak?'金环 · 重击':target.n===0?'点山怪助推':target.n===1?'点名字看山怪志':'';
        text(tip,move);
        const desc=title+'，剩余 '+target.hp+' / '+target.max+'，'+(move||'点山怪或推石攻击');
        foe.setAttribute('aria-label',desc);foe.title=desc;
      }
    }
    if(impact){
      strikeFX(impact,p);
      if(impact.won&&impact.manual)onChime(impact.elite?644:524,.15);
      impact=null;
    }
  }
  return {update,journal,hit(event){impact=event;}};
}
