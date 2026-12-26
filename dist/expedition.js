import {getMountain} from './engine.js';
import {chooseRoute, getRouteState, routePosition, travelFeatures} from './routes.js';
import {sampleRoadAt} from './terrain.js';
import {sceneArtwork} from './scenery.js';
import {createLetters} from './letters.js';

const $=id=>document.getElementById(id);
const integer=new Intl.NumberFormat('zh-CN',{maximumFractionDigits:1});
const stamp=['一','二','三'];
const drawings={
  auto:`<path d="M10 49q12-7 28-6T77 35q16-7 11-15c-6-8-17-3-15 5m-54 29c27-13 57 5 81-20q16-16 25-4c5 9-6 15-10 9M41 57q28-6 46 0c14 6 22-7 12-10M10 38q16-6 29-4t22-6c5-8-5-15-10-6"/>
    <path class="solid" d="M20 30q7-16 24-14-7 14-24 14m73-6q4-12 17-14-2 11-17 14m15 30q16-2 22 7-14 3-22-7"/>`,
  click:`<path class="wash" d="M7 60 33 37l7 5 20-23 6 3 7-9 17 23 8-6 31 29-28-14 9 9-41-26-29 25 7-15z"/>
    <path d="M6 61q12-7 28-26l7 7 21-24 5 3 6-10 18 26 8-8 32 31M22 57q14-5 23-13M73 13l-4 12-12 16 9-4-14 16 21-8 6-13 9 9M99 30l-2 9 12 15M37 62q15-10 33-9l12 1m-11 8q13-4 29-3"/><path class="solid" d="M74 14L63 34l8-5-9 13 13-9 2-10 6 3z"/>`,
  balance:`<path class="wash" d="M10 44Q68 4 126 44v10l-18-2Q69 9 30 52L9 55z"/>
    <path d="M6 46Q64 4 131 46M9 52Q66 9 128 52M28 53q37-44 81 0M14 41v-7m16 0v-8m19 3v-8m19 6v-8m20 10v-8m19 13v-8m16 15v-8M5 39Q70-3 132 39M10 59q20-3 44-2m-9 6q15-2 34-1m-5-7h19m-5 6q19-3 41 0M47 52l20-7 12 3 6-1"/>`,
  income:`<path d="M43 65Q62 29 92 14M35 58q-2-21-19-32 22 5 27 23M58 64q21-20 56-16-21 1-39 12M75 57l28-17m-78 20L9 53m89 6 24-3"/>
    <path class="solid" d="M40 54q-1-16-12-23-1 14 12 23m9-14q5-15-3-25-5 13 3 25m14-12q9-13 5-23-10 9-5 23m10-7q5-15 20-15-5 13-20 15m-3 4q13-9 26-4-10 9-26 4M56 38q15-10 30-6-14 11-30 6M47 52q9-12 26-9-10 9-26 9m57-26q7-9 17-7-6 8-17 7"/>`
};
function drawing(kind){
  return `<svg viewBox="0 0 136 74" class="route-drawing" aria-hidden="true"><circle class="halo" cx="68" cy="38" r="34"/><circle class="sun" cx="${kind==='click'?43:95}" cy="24" r="11"/><g stroke="currentColor" stroke-width="1.55" fill="none" stroke-linecap="round" stroke-linejoin="round">${drawings[kind]}</g></svg>`;
}
function routeSheet(peak,leg,advanced){
  const bound=integer.format(peak.height*leg.nextRatio)+' '+(peak.unit||'m');
  const choices=leg.options.map(o=>`<button class="trail-path" data-choice="${o.kind}" aria-pressed="${o.id===leg.selected?.id}">
    ${drawing(o.kind)}
    <span class="path-copy"><strong>${o.name}</strong><b>${o.effect}</b><span>${o.description}</span></span>
    <span class="take-route">${o.id===leg.selected?.id?'行进中':'走这条'}<i aria-hidden="true">${o.id===leg.selected?.id?' ✓':' ↗'}</i></span>
    </button>`).join('');
  const log=leg.history.filter(h=>h.key!==leg.key);
  return `<section id="route-dialog" aria-labelledby="path-title">
    <header style="--route-image:url('${sceneArtwork(peak.theme)}')">
      <span>${peak.name}　·　第${stamp[leg.index]}段</span>
      <h2 id="path-title">${advanced?'又到了一处岔路':'山路分岔'}</h2>
      <p>${leg.nextRatio<.98?'下个路口':'本段终点'}　${bound}</p>
    </header>
    <div class="route-body">
      <p class="route-hint">${leg.selected?'已选「'+leg.selected.name+'」':'当前沿主路前进'}，随时可改道。<span>加成持续到${leg.nextRatio<.98?'下个路口':'终点'}。</span></p>
      <div class="route-choices">${choices}</div>
      <svg class="route-branches" viewBox="0 0 600 48" preserveAspectRatio="none" aria-hidden="true">
       <path d="M100 2C100 22 300 12 300 41M300 2V41M500 2C500 22 300 12 300 41" fill="none" stroke="currentColor" stroke-dasharray="2 4" stroke-linecap="round" stroke-width="1.5"/>
       <path d="m300 32 7 7-7 7-7-7z" fill="currentColor"/>
      </svg>
      <button id="route-main">${leg.selected?'回到主路':'沿主路继续'}<small>无额外加成</small></button>
      ${log.length?`<details class="route-log"><summary>走过的支路 · ${log.length}</summary><ol>${log.map(h=>`<li><span>${getMountain({...h,legacyMountain:h.cycle===4&&h.theme==='alpine'?'olympus':null}).name} · 第${stamp[h.index]}段</span><b>${h.name}</b></li>`).join('')}</ol></details>`:''}
    </div></section>`;
}

export function createExpedition({getState,getPreferences,savePreferences,openModal,closePanel,toast,onChoose}){
  const marker=$('trail-marker');
  const sign=$('route-launch'),mail=$('letters-launch'),modal=$('modal');
  let current=null,priorState=null,priorHistory=null;
  function read(){
    const state=getState();
    return getRouteState(state,getMountain(state));
  }
  const letters=createLetters({getState,getPreferences,savePreferences,openModal,getRoute:()=>read().selected?.name||''});
  function display(advanced=false){
    const state=getState(),peak=getMountain(state),leg=read();
    if(!leg.unlocked||leg.finished)return;
    openModal(routeSheet(peak,leg,advanced));
    modal.scrollTop=0;
    const accept=option=>{
      // Auto-climbing can pass a fork between paint and click.
      const s=getState(),live=getMountain(s);
      if(routePosition(s,live).key!==leg.key||!chooseRoute(s,live,option?.id??null)){
        if(read().finished)modal.close();else display(true);
        return;
      }
      modal.close();onChoose();
      toast(option?option.name+' · '+option.effect:'沿主路继续前进');
    };
    for(const button of $('route-dialog').querySelectorAll('[data-choice]')){
      button.onclick=()=>accept(leg.options.find(o=>o.kind===button.dataset.choice));
    }
    $('route-main').onclick=()=>accept(null);
  }
  sign.onclick=()=>{closePanel();display();};
  mail.onclick=()=>{closePanel();letters.open();};

  // The marker stands at the next bend in the very same camera as the climber.
  // Fade it behind the stone instead of drawing another label over the player.
  function placeMarker(startX,endX,progress,scale,theme){
    if(!current?.unlocked||current.finished||endX<=startX){
      marker.style.display='none';return;
    }
    const {nextRatio,selected}=current;
    const remaining=(endX-startX)*(nextRatio-progress)/scale;
    if(remaining<72){marker.style.display='none';return;}
    const x=startX+(endX-startX)*nextRatio;
    const y=sampleRoadAt(x,theme,'main').y;
    marker.setAttribute('transform','translate('+x+' '+y+') scale('+Math.min(1,scale)+')');
    marker.style.display='';
    marker.style.opacity=String(Math.min(.97,(remaining-72)/46));
    marker.dataset.path=selected?.kind||'main';
  }

  function update(peak){
    const s=getState(),pos=routePosition(s,peak);
    const showMail=travelFeatures(s,peak).letters;
    if(mail.hidden===showMail)mail.hidden=!showMail;
    if(current?.key===pos.key&&current.finished===pos.finished&&priorState===s&&priorHistory===s.routes?.history)return current.selected?.kind;
    const passed=current?.unlocked&&pos.key!==current.key;
    current=getRouteState(s,peak);priorState=s;priorHistory=s.routes?.history;
    const {selected,finished,unlocked}=current;
    sign.hidden=!unlocked||finished;
    if(modal.open&&$('route-dialog')){
      if(sign.hidden)modal.close();
      else if(passed)display(true);
    }
    if(sign.hidden)return;
    const name=selected?.name||'山路分岔';
    const effect=selected?.effect||'三条支路可选';
    sign.querySelector('b').textContent=name;
    sign.querySelector('small').textContent=effect;
    sign.setAttribute('aria-label','山路分岔，'+(selected?name+'，':'')+effect+'，点击选路');
    sign.title='选路或改道';
    if(passed&&!document.hidden&&!document.body.classList.contains('reduce-motion')&&!matchMedia('(prefers-reduced-motion:reduce)').matches){
      sign.animate?.([{opacity:.5,transform:'translateY(-6px)'},{opacity:1,transform:'translateY(0)'}],{duration:640});
    }
    return selected?.kind;
  }
  return {update,placeMarker,selectedPath:()=>current?.finished?null:current?.selected};
}
