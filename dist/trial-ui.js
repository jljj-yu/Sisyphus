import {createStoneRest} from './stone-rest.js';
import {throwShard} from './impact.js';
import {createSoundscape} from './soundscape.js';
import {filmPortrait} from './king.js';
import {MOUNTAINS} from './engine.js';
import {createMountainArt} from './mountain-art.js';
import {sceneArtwork} from './scenery.js';
import {getSceneTheme} from './scene-theme.js';
import {roadSVGPath,roadPalette,supportPose} from './terrain.js';
import {createAppearance} from './appearance.js';
import {characterById} from './appearance-data.js';
import {createNaiwaAnimator} from './naiwa.js';
import {strideTurn,addPush,releasePush,fallingStone} from './stone-motion.js';
import {STONE} from './push-motion.js';
import {TRIAL_KEY,encounterStops,beginTrial,restoreTrial,enemyInfo,enemyMove,trialTick,trialAction,currentRoad,chapterEnd} from './trial.js';
import {trialStats} from './trial-builds.js';
import {trialArt} from './trial-art.js';
import {approachPlan,trialFoePlacement,foeBeat} from './foe-motion.js';
import {heroSheet,trialSheet,glyph} from './trial-sheets.js';
import {MYTH,godForLevel} from './myth.js';
import {createGodArt,relicIcon} from './myth-ui.js';

const $=id=>document.getElementById(id);
const active=r=>r&&['walking','fight'].includes(r.phase);
const cssPoint=(e,x,y)=>{e.style.left=x+'px';e.style.top=y+'px';};
const newSeed=()=>crypto.getRandomValues(new Uint32Array(1))[0];
function read(key){try{return localStorage.getItem(key);}catch{return null;}}
const banner=`
  <div id="tr-bg"></div><div id="tr-scene"></div>
  <div id="tr-flash" aria-hidden="true"></div>
  <div id="tr-head">
    <div id="tr-return"><a id="tr-home" title="保存并返回挂机" aria-label="保存并返回挂机"><svg viewBox="0 0 24 24"><path d="M21 12H3m8-8-8 8 8 8"/></svg>回到挂机</a><button id="tr-music" type="button">${glyph("volume")}</button></div>
    <div id="tr-tools"><button data-do="bag">${glyph('garment')}本局行装</button><button data-do="pause" aria-label="暂停与玩法说明">${glyph('pause')}</button></div>
  </div>
  <div id="tr-place"><span id="tr-chapter"></span><h2 id="tr-title"></h2><div id="tr-distance"></div></div>
  <div id="tr-track"></div>
  <button id="tr-foe" data-do="push" hidden><div id="tr-enemy-art"></div></button>
  <div id="tr-foe-label" hidden><div id="tr-foe-tier"></div><strong id="tr-foe-name"></strong>
    <div class="tr-bar"><i id="tr-enemy-health"></i></div><small id="tr-foe-next"></small>
    <div id="tr-god-skill"></div><div id="tr-god-quote"></div></div>
  <div id="tr-life"><span id="tr-hero"></span><b id="tr-heart"></b><div class="tr-bar"><i id="tr-health"></i></div><small id="tr-record"></small></div>
  <div id="tr-controls">
    <span id="tr-hint"></span>
    <button id="tr-push" data-do="push">${glyph('arms')}推一把 <kbd>空格</kbd></button>
    <button id="tr-guard" data-do="guard">${glyph('shield')}<span>格挡</span><kbd>F</kbd></button>
  </div>
  <div id="tr-legend"></div>
  <div id="tr-menu"></div>
  <div id="tr-notice" role="status"></div>
  <div id="tr-no-save" hidden>浏览器存储不可用，关闭后将无法续玩。</div>
  <div id="tr-overlay" hidden><section id="tr-sheet" tabindex="-1" role="dialog" aria-modal="true" aria-labelledby="tr-sheet-title"></section></div>`;

export function startTrialUI(){
  // Use the original scene rig and art, without booting a second idle clock.
  const root=document.createElement('main');
  root.id='trial';root.innerHTML=banner;
  document.body.className='tr-browser';document.querySelector('.shell').hidden=true;
  document.body.append(root);document.title='山巅试炼 · 永恒之坡';
  const layer=$('actor-layer');$('tr-scene').append(layer);
  const terrain=createMountainArt(),canvas=$('mountain-road-art');
  const home=new URL(location.href);home.searchParams.delete('trial');$('tr-home').href=home.href;
  const score=createSoundscape('trial',$('tr-music'),notify);
  const profile=restoreTrial(read(TRIAL_KEY));
  let r=profile.run,selected=r?.hero||'sisyphus',stone=r?.stone||characterById(selected).defaultStone;
  let reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  try{reduced||=!!JSON.parse(read('sisyphus.preferences.v1'))?.reducedMotion;}catch{}
  document.body.classList.toggle('reduce-motion',reduced);
  const ap=createAppearance({getPreferences:()=>({appearance:{character:selected,stone}})});
  const setRest=createStoneRest($('combat-thrust'));
  let lastHud=0;
  let page=active(r)?'pause':'',view='',theme='',lastEnemy='',newHeroes=[],lastSave=0,stamp=0,turn=0,roll=0,pulse=0,gait=0,fall=0;
  let offerSince=0,width=0,height=0,pose,heroPoint,enemyPoint,noticeTimer,hitTimer,drawn=-1;
  let godArt=null,finishAt=0;
  const menu=$('tr-menu'),sheet=$('tr-sheet'),mob=$('tr-foe'),label=$('tr-foe-label'),guard=$('tr-guard');
  function save(){
    try{localStorage.setItem(TRIAL_KEY,JSON.stringify(profile));$('tr-no-save').hidden=true;}catch{$('tr-no-save').hidden=false;}
    lastSave=performance.now();
  }
  function notify(msg,spring=false){
    const n=$('tr-notice');
    n.textContent=msg;
    n.classList.toggle('tr-spring',spring);
    if(spring){
      const face=document.createElement('img');
      face.alt='河神阿索波斯';face.src=filmPortrait('river');
      n.prepend(face);
    }
    n.classList.add('on');
    clearTimeout(noticeTimer);noticeTimer=setTimeout(()=>n.classList.remove('on'),2000);
  }
  let sceneKey='';
  function setMountain(){
    const peak=MOUNTAINS[r?.level||0],key=[r?.seed,r?.level,r?.varyStops].join('/');
    if(sceneKey===key)return;
    sceneKey=key;
    theme=peak.theme;drawn=-1;
    const palette=getSceneTheme(theme);
    for(const key of ['chrome','surface','ink','raised','accent','edge','muted'])root.style.setProperty('--tr-'+key,palette[key]);
    root.dataset.family=palette.family;terrain.update(theme);
    $('tr-bg').style.backgroundImage='url("'+sceneArtwork(theme)+'")';
    const road=roadSVGPath(theme,'main'),colors=roadPalette(theme);
    for(const key of ['body','surface','strata'])$('rolling-road-'+key).setAttribute('d',road[key]);
    $('rolling-road-body').setAttribute('fill',colors.earth);$('rolling-road-surface').setAttribute('stroke',colors.light);
    $('tr-chapter').textContent=peak.chapterName+'　·　第 '+((r?.level||0)+1)+' 山';
    $('tr-title').textContent=peak.name;
    const god=godForLevel(r?.level||0);
    $('tr-track').innerHTML=`<i></i>`+encounterStops(r).map((p,i)=>{
      const divine=i===3&&god;
      const title=divine?god.title+' · '+god.name:i===2?'小首领':i===4&&chapterEnd(r?.level||0)?'章末首领':'山怪';
      const icon=divine?'star':i===2?'shield':i===4?'mountain':'';
      return `<span style="left:${100*p}%" class="${icon?'tr-large':''} ${divine?'tr-divine':''}" title="${title}">${icon?glyph(icon):''}</span>`;
    }).join('');
  }
  // The silhouette travels down the actual trail before becoming clickable.
  // Reuse it on arrival so the wing and paw cycles never jump back to frame 0.
  const scout=document.createElement('div');
  scout.className='tr-scout';scout.hidden=true;scout.setAttribute('aria-hidden','true');mob.before(scout);
  function enemyReaction(ev){
    if(godArt||reduced||mob.hidden)return;
    const kind=mob.dataset.kind;
    if(ev.type==='injury')foeBeat(mob,kind,'attack');
    if(ev.type==='strike')foeBeat(mob,kind,ev.style==='parry'?'parry':ev.critical?'heavy':'hit',ev.style==='parry'?320:260);
    if(ev.type==='win'){
      mob.classList.remove('is-winding');
      foeBeat(mob,kind,'defeat',260);
    }
  }
  function drawFoe(host,e,plan){
    host.dataset.kind=e.kind;
    host.dataset.tier=e.tier;
    host.style.setProperty('--pace',(1.32+plan.tempo*.73).toFixed(2)+'s');
    host.innerHTML=trialArt(e.kind,e.tier,theme);
  }
  function foeLayout(diameter,x,top,stops){
    const id=r&&[r.seed,r.level,r.encounter,r.route].join('-');
    const fight=r?.phase==='fight';
    const plan=r&&approachPlan(r.seed,r.level,r.encounter,r.route);
    const approach=r?1-(stops[r.encounter]-r.progress)/plan.lead:0;
    if(!fight&&(reduced||r?.phase!=='walking'||approach<=0)){scout.hidden=true;return;}
    if(!fight&&scout.dataset.id!==id){
      const e=enemyInfo(r);
      if(e.god){scout.hidden=true;return;}
      drawFoe(scout,e,plan);scout.dataset.id=id;
    }
    const node=fight?mob:scout;
    scout.hidden=fight;
    const {kind,tier}=node.dataset;
    const spot=trialFoePlacement({width,height,diameter,x,top,theme,plan,kind,tier,approach:fight?1:approach});
    node.style.width=spot.size+'px';
    node.style.setProperty('--ridge-pitch',spot.pitch.toFixed(2)+'deg');
    cssPoint(node,spot.px,spot.foot);
    if(!fight){
      node.style.opacity=Math.min(1,approach*2.25);
      return;
    }
    root.classList.toggle('tr-tight-name',!godArt&&
      spot.labelY<(height<=610&&width>=560?221:312)&&(width<=680||spot.labelX<width*.50+92));
    if(godArt){
      godArt.place(spot.size,spot.slope);
      godArt.paint(0,r.enemy.time);
    }else cssPoint(label,spot.labelX,spot.labelY);
    enemyPoint={x:spot.px,y:spot.foot-spot.size*.48};
  }
  function layout(){
    const progress=r?.progress||0;
    if(drawn===progress&&width===root.clientWidth&&height===root.clientHeight)return;
    width=root.clientWidth;height=root.clientHeight;
    if(!width||!height)return;
    drawn=progress;
    const scale=width/1000,portrait=width<670,short=height<480,choosing=!r;
    const diameter=choosing?Math.min(width*.185,height*.25,194):Math.min(Math.max(width*.115,65),height*.189,154);
    const rigScale=diameter/(86*scale);
    const x=choosing?(portrait?494:302):(portrait?291:255)+progress*(portrait?148:205);
    pose={...supportPose(x,theme,rigScale),rigScale};
    const y=height*(choosing?(portrait?.29:.70):((short?.71:.678)-progress*.056));
    const top=pose.y-y/scale;
    canvas.style.transform='translateY('+(-top*scale)+'px)';
    layer.setAttribute('viewBox',`0 ${top} 1000 ${height/scale}`);
    $('actor').setAttribute('transform',`translate(${pose.x} ${pose.y})`);
    $('slope-rig').setAttribute('transform',`rotate(${pose.angle}) scale(${rigScale})`);
    ap.setGround(theme,pose,true);
    const stops=encounterStops(r);
    foeLayout(diameter,x,top,stops);
    const angle=pose.angle*Math.PI/180,unit=diameter/(2*STONE.radius);
    heroPoint={x:x*scale+unit*(STONE.x*Math.cos(angle)-STONE.y*Math.sin(angle)),
      y:y+unit*(STONE.x*Math.sin(angle)+STONE.y*Math.cos(angle)),diameter};
    $('tr-track').firstChild.style.width=(progress*100)+'%';
    [...$('tr-track').querySelectorAll('span')].forEach((node,i)=>node.classList.toggle('done',stops[i]<=progress+1e-6));
    if(r){
      const m=MOUNTAINS[r.level],road=currentRoad(r);
      $('tr-distance').textContent=`${Math.round(progress*m.height).toLocaleString('zh-CN')} / ${Math.round(m.height).toLocaleString('zh-CN')} ${m.unit}${road?'　·　'+road.name:''}`;
    }
  }
  function renderEnemy(){
    const fight=r?.phase==='fight',e=fight?enemyInfo(r):null;
    mob.hidden=label.hidden=!fight;
    root.classList.toggle('tr-divine-fight',!!e?.god);
    if(!fight){lastEnemy='';godArt=null;return;}
    const key=[r.seed,r.level,r.encounter,r.route].join('-');
    if(key===lastEnemy)return;
    lastEnemy=key;drawn=-1;
    const god=MYTH[e.god],host=$('tr-enemy-art');
    if(god){
      godArt=createGodArt(host,god.id,reduced);
      label.style.removeProperty('left');label.style.removeProperty('top');
      $('tr-foe-tier').textContent='神明首领　·　'+god.title;
      $('tr-foe-name').textContent=god.name;
      $('tr-god-skill').textContent=e.skill+' · '+e.effect;
      $('tr-god-quote').textContent='「'+god.quote+'」';
      $('tr-legend').innerHTML=`${relicIcon(god.id)}<span>击败可得 · ${god.relic}<br>${god.bonus}</span>`;
    }else{
      const plan=approachPlan(r.seed,r.level,r.encounter,r.route);
      if(scout.dataset.id===key&&scout.firstChild){
        host.replaceChildren(scout.firstChild);delete scout.dataset.id;
        host.style.setProperty('--pace',scout.style.getPropertyValue('--pace'));
      }else drawFoe(host,e,plan);
      $('tr-foe-tier').textContent={normal:'山怪',mini:'小首领',boss:'章末首领'}[e.tier]+' · '+e.skill;
      $('tr-foe-name').textContent=e.name;
      $('tr-legend').textContent=e.skill+' · '+e.effect;
    }
    mob.dataset.kind=e.kind;
    mob.dataset.tier=label.dataset.tier=e.tier;
    mob.setAttribute('aria-label','推击'+e.name);
    mob.title=e.name+' · '+e.effect;
  }
  function updateHUD(){
    if(!r)return;
    const s=trialStats(r);
    $('tr-heart').textContent=`${Math.ceil(r.hp)} / ${s.maxHp}`;
    $('tr-health').style.width=(100*r.hp/s.maxHp)+'%';
    $('tr-health').classList.toggle('low',r.hp<s.maxHp*.3);
    $('tr-hero').textContent=characterById(r.hero).name;
    $('tr-record').textContent=`击败 ${r.kills}　修行 ${r.arts.length}　装备 ${Object.values(r.equipment).filter(Boolean).length}/4`;
    const fighting=r.phase==='fight';
    guard.disabled=!fighting;
    const hint=$('tr-hint');
    if(fighting){
      const e=enemyInfo(r),move=enemyMove(r,e),ready=move.open&&!r.guardCool;
      $('tr-enemy-health').style.width=(r.enemy.hp/e.maxHp*100)+'%';
      $('tr-foe-next').textContent=`${Math.ceil(r.enemy.hp)} / ${e.maxHp}　${move.heavy?'重击':move.enraged?'狂怒':'攻击'} ${move.remaining.toFixed(1)}s`;
      mob.classList.toggle('is-heavy',move.heavy);
      guard.classList.toggle('ready',ready);label.classList.toggle('warning',move.open);mob.classList.toggle('is-winding',move.open);mob.classList.toggle('is-enraged',move.enraged);
      guard.querySelector('span').textContent=ready?'反击！':r.guardCool?`${r.guardCool.toFixed(1)} 秒`:'格挡';
      guard.style.setProperty('--charge',Math.max(0,1-move.remaining/e.interval)*100+'%');
      hint.textContent=ready?'现在格挡，反制这一击！':r.guardCool?'收势中，继续推石':e.god?'点击神明推击，金光亮起时格挡':'点山怪助推，金光亮起时格挡';
    }else{
      const god=r.encounter===3&&godForLevel(r.level);
      hint.textContent=god?'前方 · '+god.title+' '+god.name:'自动前进中，点击助推';
      $('tr-legend').textContent=r.encounter===2?'前方 · 小首领':r.encounter===4&&chapterEnd(r.level)?'前方 · 章末首领':'';
      guard.classList.remove('ready');guard.querySelector('span').textContent='格挡';guard.style.setProperty('--charge','0%');
    }
    $('tr-push').style.setProperty('--charge',(1-r.cool/.42)*100+'%');
  }
  function refresh(force=false){
    const next=page||(r?r.phase:'select');
    if(next===view&&!force)return;
    if(next!=='fight')ap.resetCombat();
    const prior=view;view=next;root.dataset.view=view;
    setMountain();ap.apply();renderEnemy();layout();updateHUD();
    const panel=!!r&&(!!page||!active(r));
    root.classList.toggle('in-menu',!r);root.classList.toggle('has-sheet',panel);
    $('tr-overlay').hidden=!panel;
    menu.hidden=!!r;
    for(const id of ['tr-tools','tr-life','tr-controls','tr-legend','tr-track','tr-place'])$(id).hidden=!r;
    for(const id of ['tr-head','tr-controls','tr-foe'])$(id).inert=panel;
    if(!r){
      menu.innerHTML=heroSheet(profile,ap,selected,stone);
      createNaiwaAnimator(menu,'trial-hero-naiwa')(0,0,null,-1,false,true);
      sheet.innerHTML='';
    }else if(panel){
      offerSince=performance.now();sheet.dataset.type=view;sheet.innerHTML=trialSheet(profile,view);
      if(['path','loot','art','pass'].includes(view))sheet.insertAdjacentHTML('beforeend',`<div class="tr-decision"><button data-do="bag">${glyph('garment')}查看本局行装</button><button data-do="home">保存并返回挂机</button></div>`);
      if(view==='bag'||view==='pause')sheet.insertAdjacentHTML('afterbegin',`<button aria-label="关闭并继续" class="tr-x" data-do="resume">${glyph('close')}</button>`);
      if(newHeroes.length&&!page)sheet.insertAdjacentHTML('afterbegin',`<div class="tr-unlock">${glyph('star')} 已解锁 · ${newHeroes.join('、')}　下局可用</div>`);
      $('tr-overlay').scrollTop=0;sheet.focus({preventScroll:true});
    }else{
      sheet.innerHTML='';
      if(prior==='walking'&&view==='fight'&&!godArt&&enemyInfo(r).tier!=='normal')notify(enemyInfo(r).tier==='boss'?'章末首领现身':'小首领现身');
    }
    save();
  }
  function burst(target,text,type){
    if(!target)return;
    const b=document.createElement('strong');b.className='tr-number '+type;b.textContent=text;
    cssPoint(b,target.x,target.y-(type==='hurt'?0:24));$('tr-scene').append(b);setTimeout(()=>b.remove(),850);
  }
  function contactPoint(outgoing){
    const dx=enemyPoint.x-heroPoint.x,dy=enemyPoint.y-heroPoint.y;
    const k=Math.min(.8,heroPoint.diameter*(outgoing?.59:.42)/(Math.hypot(dx,dy)||1));
    return {x:heroPoint.x+k*dx,y:heroPoint.y+k*dy};
  }
  function throwStone(reverse,delay=245,critical=false,parry=false){
    if(reduced||!heroPoint||!enemyPoint)return;
    const edge=contactPoint(!reverse);
    if(reverse&&godArt){godArt.shoot($('tr-scene'),enemyPoint,edge);return;}
    const start=reverse?enemyPoint:edge,end=reverse?edge:enemyPoint;
    throwShard($('tr-scene'),start,end,reverse?'hostile':parry?'parry':stone,delay,critical||parry);
  }
  function handle(events){
    if(!events.length)return;
    for(const ev of events){
      enemyReaction(ev);
      godArt?.react(ev);
      if(ev.type==='win'){
        newHeroes=ev.unlocked;
        if(!reduced){
          // Commit the win immediately. Allow the final swing to connect before the reward.
          finishAt=performance.now()+470;
          if(godArt)mob.animate([{opacity:1},{opacity:0}],{duration:170,delay:292});
        }
        continue;
      }
      if(ev.type==='resume')newHeroes=[];
      if(ev.type==='step'||ev.type==='strike')terrain.push();
      if(ev.type==='step'){roll=addPush(roll);score.hit('step');}
      if(ev.type==='arrive')roll=0;
      if(ev.type==='early'&&!reduced)ap.combat('guard');
      if(ev.type==='early')notify('格挡早了，等护盾亮金再按');
      if(ev.type==='injury'){
        if(!reduced)ap.combat('injury');
        score.hit('injury',reduced?0:.085);
        throwStone(true,125);burst(heroPoint,'−'+ev.damage,'hurt');
        if(!reduced)$('tr-flash').animate([{opacity:.9},{opacity:0}],{duration:430});
      }
      if(ev.type==='strike'){
        const lag=reduced?0:ev.style==='parry'?320:260;
        if(!reduced&&ev.style!=='thorns')ap.combat(ev.style,ev.critical);
        score.hit(ev.style,lag/1000);
        pulse=1;
        const tag=ev.style==='parry'?'反击 ':ev.style==='thorns'?'反伤 ':ev.critical?'暴击 ':'';
        if(ev.style==='parry'&&!reduced){
          const shield=document.createElement('i');shield.className='tr-parry';
          const edge=contactPoint(false);
          cssPoint(shield,edge.x,edge.y);shield.innerHTML=glyph('shield');
          $('tr-scene').append(shield);setTimeout(()=>shield.remove(),480);
        }
        throwStone(false,lag,ev.critical,ev.style==='parry');
        const point=enemyPoint;
        setTimeout(()=>{if(view!=='fight'||page)return;burst(point,tag+ev.dmg+(ev.echo?' +'+ev.echo:''),tag?'heavy':'');mob.classList.add('is-hit');clearTimeout(hitTimer);hitTimer=setTimeout(()=>mob.classList.remove('is-hit'),180);},lag);
      }
    }
    if(finishAt){save();return;}
    if(!reduced&&['pass','victory','dead'].includes(r.phase)&&!fall)fall=performance.now();
    if(!fall)refresh();else updateHUD();
    save();
  }
  function restart(){
    if(!beginTrial(profile,selected,newSeed(),stone))return;
    r=profile.run;drawn=-1;turn=roll=gait=pulse=0;page='';newHeroes=[];stamp=performance.now();
    refresh(true);
  }
  function dispatch(action,btn){
    if(fall||finishAt)return;
    if(action==='home'){save();location.href=home.href;return;}
    if(action==='hero'||action==='stone'){
      if(action==='hero'){selected=btn.dataset.id;stone=characterById(selected).defaultStone;}
      else stone=btn.dataset.id;
      refresh(true);return;
    }
    if(action==='again'||action==='start'){restart();return;}
    if(action==='select'||(action==='discard'&&page==='abandon')){
      if(action==='discard'||['dead','victory'].includes(r?.phase)){
        r=profile.run=null;page='';drawn=-1;newHeroes=[];refresh(true);
      }
      return;
    }
    if(action==='bag'||action==='pause'||action==='abandon'){page=action;refresh();return;}
    if(action==='resume'){page='';stamp=performance.now();refresh();return;}
    if(!page&&r){
      const path=r.phase==='path'&&action==='choose';
      const hp=r.hp;
      handle(trialAction(profile,action,Number(btn?.dataset.index)));
      // The god of the spring greets the party on the existing healing road.
      if(path&&r.phase==='walking'&&currentRoad(r)?.heal&&typeof Path2D!=='undefined'){
        const restored=Math.ceil(r.hp)-Math.ceil(hp);
        notify('河神 · 阿索波斯　'+(restored?'体力 +'+restored:'体力已满')+'\n「那眼泉水，至今未涸。」',true);
      }
    }
  }
  root.addEventListener('click',e=>{
    const btn=e.target.closest('[data-do]');
    if(e.isTrusted&&btn?.dataset.do==='choose'&&performance.now()-offerSince<300)return;
    if(btn&&!btn.disabled)dispatch(btn.dataset.do,btn);
    else if(!page&&e.target.closest('#tr-scene')&&r?.phase==='fight')dispatch('push');
  });
  document.addEventListener('keydown',e=>{
    if(e.repeat||e.altKey||e.ctrlKey||e.metaKey)return;
    if(e.key==='Escape'&&(active(r)||page==='bag')){e.preventDefault();dispatch(page?'resume':'pause');return;}
    if(!page&&active(r)&&(e.code==='Space'||e.code==='KeyF')){
      if(e.target.matches('#tr-tools button')&&e.code==='Space')return;
      e.preventDefault();dispatch(e.code==='Space'?'push':'guard');
    }
  });
  function suspend(){
    if(active(r)&&!page&&!fall){page='pause';refresh();}
    save();
  }
  document.addEventListener('visibilitychange',()=>{if(document.hidden)suspend();stamp=performance.now();});
  window.addEventListener('pagehide',suspend);
  function frame(t){
    const dt=stamp?Math.min(.25,Math.max(0,t-stamp)/1000):0;stamp=t;
    if(!document.hidden&&r&&active(r)&&!page&&!fall)handle(trialTick(profile,dt));
    if(finishAt&&t>=finishAt){
      finishAt=0;ap.resetCombat();mob.hidden=label.hidden=true;godArt=null;
      roll=pulse=0;drawn=-1;
      if(['pass','victory'].includes(r.phase))fall=t;
      else refresh(true);
    }
    if(!finishAt)layout();
    if(fall){
      const f=Math.min(1,Math.max(0,(t-fall)/1050));
      const b=fallingStone(f,turn,theme,false,pose);
      $('boulder-position').setAttribute('transform',`translate(${b.x} ${b.y})`);$('boulder').setAttribute('transform',`rotate(${b.angle})`);
      ap.react(f,theme,false,pose);
      if(f>=1){
        fall=0;ap.resetReaction();
        $('boulder-position').setAttribute('transform',`translate(${STONE.x} ${STONE.y})`);
        refresh(true);
      }
    }else if(!page&&(!r||active(r)||finishAt)){
      if(godArt&&!document.hidden)godArt.paint(dt,r.enemy?.time??3);
      if(!reduced){
        const prev=gait;
        const fighting=r?.phase==='fight'||!!finishAt;
        if(!fighting)gait=(gait+dt*(r?.phase==='walking'?.64:.22))%1;
        const spin=releasePush(roll,dt,false);roll-=spin;turn=(turn+strideTurn(selected,prev,gait)+spin)%360;
        pulse*=Math.exp(-6*dt);ap.setPhase(gait,pulse,fighting);
        $('boulder').setAttribute('transform',`rotate(${turn})`);
      }
      if(r&&!finishAt){if(t-lastHud>50){updateHUD();lastHud=t;}if(t-lastSave>2000)save();}
    }
    setRest(!fall&&(r?.phase==='fight'||finishAt>0),theme,pose,ap.combatOffset.x,reduced);
    terrain.frame(t,{progress:r?.progress||0,phase:gait,paused:!!page||!!fall||!r||!active(r)||document.hidden,reduced,walking:r?.phase==='walking'});
    requestAnimationFrame(frame);
  }
  refresh();document.documentElement.dataset.gameReady='true';requestAnimationFrame(frame);
}
