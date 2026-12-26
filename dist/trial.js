// The browser expedition owns its clock, RNG, hero and gear. No idle state is read or advanced here.
import {MOUNTAINS} from './engine.js';
import {getRouteState,createRoutes} from './routes.js';
import {GEAR_SLOTS} from './gear.js';
import {HEROES,ARTS,SCHOOLS,heroOpen,trialStats,trialLoot,restoreLoot} from './trial-builds.js';
import {characterById,normalizeAppearance} from './appearance-data.js';
import {MYTH,godForLevel} from './myth.js';

export const TRIAL_KEY='sisyphus.summit-trial.v1';
export const STOPS=[.10,.29,.51,.73,.98];
const families=['moss','ember','frost','star'];
const orders=['burst','echo','guard'];
const bossNames={
  prologue:['moss','苔冠 · 抱山君'],
  china:['ember','金顶 · 燃灯鸾'],
  world:['frost','雪线 · 寂角王'],
  solar:['star','星陨 · 逐日龙'],
  imagination:['star','终卷 · 吞星者']
};
const enemies={
  moss:['砾甲兽','断崖守卫','岩甲','首击仅造成七成伤害'],
  ember:['烬羽','赤翎将','燎原','每第三击威力加倍'],
  frost:['霜角','雪岭巡守','凛冬','命中会延后自动推击'],
  star:['星魇','幽星使','噬光','命中时汲取生命']
};
const risk=[
  {name:'窄脊',label:'险径',effect:'敌伤 +25% · 推击 +25%',attack:1.25,damage:1.25,tempo:1,heal:0},
  {name:'风口',label:'疾行',effect:'双方出手加快 20%',attack:1,damage:1,tempo:1.2,heal:0},
  {name:'清泉',label:'休整',effect:'即时回复 20% 体力 · 敌血 +15%',attack:1,damage:1,tempo:1,heal:.2}
];
const Num=(v,max,min=0)=>Number.isFinite(v)?Math.max(min,Math.min(v,max)):min;
const int=(v,max=1e7)=>Math.floor(Num(v,max));
function draw(seed,a,b=0){
  let h=(seed+Math.imul(a+1,0x6d2b79f5)+Math.imul(b+13,0x45d9f3b))>>>0;
  h=Math.imul(h^(h>>>16),0x7feb352d);h=Math.imul(h^(h>>>15),0x846ca68b);
  return (h^(h>>>16))>>>0;
}
function roll(run,key){return draw(run.seed,run.level,key);}
// Preserve saved heights for journeys in progress before v0.12. New hills
// use the run seed, independent of all choices, drops and combat rolls.
export function encounterStops(run){
  if(!run?.varyStops)return STOPS;
  const at=(index,spread)=>Math.round(STOPS[index]*1000+spread*(roll(run,1281+index)/2147483648-1))/1000;
  return [at(0,39),at(1,77),STOPS[2],godForLevel(run.level)?STOPS[3]:at(3,94),STOPS[4]];
}
function shuffle(items,seed){
  const out=items.slice();
  for(let i=out.length-1;i>0;i--){const j=draw(seed,i)%(i+1);[out[i],out[j]]=[out[j],out[i]];}
  return out;
}
export function chapterEnd(level){return MOUNTAINS[level]?.chapterId!==MOUNTAINS[level+1]?.chapterId;}
export function trialProfile(){
  return {version:1,meta:{kills:0,minis:0,bosses:0,clears:0,attempts:0,highest:0},run:null};
}
export function beginTrial(profile,hero,seed,stone){
  if(!HEROES.some(h=>h.id===hero)||!heroOpen(hero,profile.meta))return false;
  // Active runs cannot be wiped by a misclick on the character selection screen.
  if(profile.run&&!['dead','victory'].includes(profile.run.phase))return false;
  const r={hero,stone:normalizeAppearance({stone:stone||characterById(hero).defaultStone}).stone,seed:seed>>>0,varyStops:true,level:0,phase:'walking',progress:0,encounter:0,route:-1,
    arts:[],relics:[],equipment:Object.fromEntries(GEAR_SLOTS.map(s=>[s.id,null])),kills:0,minis:0,bosses:0,parries:0,attacks:0,elapsed:0,hp:0,cool:0,guardCool:0,auto:0,enemy:null};
  r.hp=trialStats(r).maxHp;
  profile.run=r;profile.meta.attempts++;return true;
}
export function trialRoads(r){
  const m=MOUNTAINS[r.level];
  const choices=getRouteState({cycle:r.level,rebirths:r.level,height:m.height*.36,routes:createRoutes(r.seed)},m).options;
  const order=shuffle(orders,roll(r,17)),risks=shuffle(risk,roll(r,23));
  return choices.map((option,i)=>({...risks[i],name:option.name,school:order[i],kind:families[(roll(r,6)+i)%4]}));
}
export function currentRoad(r){return r.route===-1?null:trialRoads(r)[r.route];}
export function trialArts(r){
  // At least one offer belongs to the chosen road. A player can still pivot schools.
  const shuffled=shuffle(ARTS,roll(r,40+r.encounter+10*r.route));
  const school=currentRoad(r)?.school;
  const offer=shuffled.find(art=>art.school===school);
  return shuffle([offer,...shuffled.filter(art=>art!==offer).slice(0,2)],roll(r,68+r.encounter));
}
export function trialDrops(r){
  const school=currentRoad(r)?.school||'burst';
  const first=trialLoot(roll(r,575+r.route),r.level,'mini',school);
  let second;
  for(let i=0;i<30;i++){
    second=trialLoot(roll(r,355+i),r.level,'mini',orders[(orders.indexOf(school)+1+roll(r,10)%2)%3]);
    if(first.slot!==second.slot)break;
  }
  return [first,second];
}
// A chapter guardian offers one rare piece from the road you chose. Prefer a
// free slot so an early two-piece build is possible without forcing a swap.
export function chapterPrize(r){
  if(r.phase!=='pass'||!chapterEnd(r.level))return null;
  const school=currentRoad(r)?.school||'guard';
  let item;
  for(let i=0;i<24;i++){
    item=trialLoot(roll(r,800+r.route*30+i),r.level,'boss',school);
    if(!r.equipment[item.slot])break;
  }
  return item;
}
export function enemyInfo(r){
  const i=r.encounter,level=r.level,m=MOUNTAINS[level];
  const road=currentRoad(r),god=i===3?godForLevel(level):null;
  // Let the first four mountains teach the timing before full encounter scaling.
  const ramp=Math.min(1,level/4);
  const hpScale=(1+level*.19+level*level*.009)*(road?.heal?1.15:1);
  const damageScale=(1+level*.088)*(road?.damage||1);
  if(god){
    return {kind:god.id,tier:'god',god:god.id,name:god.title+' · '+god.name,
      maxHp:Math.round((106+14*ramp)*(1+.9*ramp)*hpScale),damage:Math.round((11+3*ramp)*damageScale),
      interval:3.1/(road?.tempo||1),final:false,skill:god.skill,effect:god.effect};
  }
  const boss=i===4&&chapterEnd(level),mini=i===2,tier=boss?'boss':mini?'mini':'normal';
  const home=['mars','fuji','savanna','babel','huashan'].includes(m.theme)?'ember':
    ['snow','alpine','vinson','everest','denali'].includes(m.theme)?'frost':level>12?'star':'moss';
  const kind=boss?bossNames[m.chapterId][0]:mini?road?.kind||home:i===0?home:families[(roll(r,82)+i+r.route)%4];
  const info=enemies[kind],name=boss?bossNames[m.chapterId][1]:info[+mini];
  const growth=hpScale*(1+ramp*(boss?1.2:mini?.6:.4));
  const end=level===MOUNTAINS.length-1;
  const maxHp=Math.round((boss?(end?260:152):mini?90:([38,49,0,60,74][i]))*growth);
  const damage=Math.round((boss?16:mini?13:8)*damageScale);
  const interval=(boss?2.65:mini?3.1:3.5)/(road?.tempo||1);
  const final=boss&&end;
  return {kind,tier,name,maxHp,damage,interval,final,skill:final?'回卷':info[2],effect:final?'汲取生命，第三击伤害翻倍':info[3]};
}
export function enemyMove(r,info=enemyInfo(r)){
  const {time:remaining,turn}=r.enemy;
  const rage=info.tier==='boss'&&r.enemy.hp<=info.maxHp*.5;
  const fury=info.god==='ares'?Math.min(turn,4)*.15:0;
  const heavy=info.god==='zeus'?turn%2===1:(info.kind==='ember'||info.final)&&turn%3===2;
  // The interval starts after resolving this attack, even on a perfect parry.
  const fastReturn=info.god==='hermes'&&turn%2===0;
  return {enraged:rage||fury>0,heavy,remaining,open:remaining<=.82,
    interval:info.interval*(fastReturn?.5:rage?.78:1),
    damage:Math.round(info.damage*(heavy?2:1)*(rage?1.18:1+fury))};
}
function arrivals(r){
  const e=enemyInfo(r);
  r.progress=encounterStops(r)[r.encounter];r.phase='fight';
  r.enemy={hp:e.maxHp,time:e.interval,turn:0};
  r.auto=.85;r.guardCool=0;r.cool=0;
}
function walk(r,distance,events){
  r.progress+=distance;
  if(r.progress>=encounterStops(r)[r.encounter]-1e-8){arrivals(r);events.push({type:'arrive'});}
}
function refill(r,amount){r.hp=Math.min(trialStats(r).maxHp,r.hp+amount);}
function nextLeg(r){
  r.encounter++;r.phase='walking';r.cool=0;r.guardCool=0;r.enemy=null;
}
function victory(profile,e,events){
  const r=profile.run,meta=profile.meta;
  const locked=HEROES.filter(h=>!heroOpen(h.id,meta));
  r.kills++;meta.kills++;
  if(e.tier==='mini'){r.minis++;meta.minis++;}
  if(e.tier==='boss'){r.bosses++;meta.bosses++;}
  if(e.god&&!r.relics.includes(e.god))r.relics.push(e.god);
  refill(r,trialStats(r).heal);
  r.enemy=null;
  r.phase=['path','art','loot','art','pass'][r.encounter];
  if(r.phase==='pass'){
    meta.highest=Math.max(meta.highest,r.level+1);
    if(r.level===MOUNTAINS.length-1){r.phase='victory';meta.clears++;}
  }
  const unlocked=locked.filter(h=>heroOpen(h.id,meta)).map(h=>h.name);
  events.push({type:'win',name:e.name,unlocked,...(e.god?{god:e.god}:{})});
}
function strike(profile,events,style){
  const r=profile.run,stats=trialStats(r),foe=enemyInfo(r);
  const road=currentRoad(r),counter=style==='parry',reflected=style==='thorns';
  const critical=!reflected&&draw(r.seed,++r.attacks,3219)/4294967296<stats.crit;
  const raw=stats.power*(road?.attack||1)*(counter?2+stats.guard:style==='auto'?.85:1)*(critical?2:1);
  const shield=foe.kind==='moss'&&r.enemy.hp===foe.maxHp&&!counter?.7:1;
  const dmg=reflected?stats.thorns:Math.max(1,Math.round(raw*shield));
  const echo=reflected?0:Math.round(dmg*stats.echo);
  const dealt=Math.min(dmg+echo,r.enemy.hp);
  r.enemy.hp-=dealt;
  if(!reflected)refill(r,stats.siphon*dealt);
  events.push({type:'strike',style,dmg,echo,critical});
  if(r.enemy.hp<=0)victory(profile,foe,events);
}
function enemyTurn(profile,events){
  const r=profile.run,e=enemyInfo(r),move=enemyMove(r,e),stats=trialStats(r);
  const damage=Math.max(1,Math.round(move.damage*(1-stats.armor)));
  r.hp=Math.max(0,r.hp-damage);
  events.push({type:'injury',damage});
  if(!r.hp){r.phase='dead';return;}
  if(e.kind==='frost')r.auto-=.38;
  if(e.god==='death')r.auto-=.7;
  if(e.kind==='star')r.enemy.hp=Math.min(e.maxHp,r.enemy.hp+Math.ceil(damage*.5));
  if(e.god==='hades')r.enemy.hp=Math.min(e.maxHp,r.enemy.hp+damage);
  r.enemy.turn++;r.enemy.time=move.interval;
  if(stats.thorns>0)strike(profile,events,'thorns');
}
export function trialTick(profile,seconds){
  const r=profile.run,events=[];
  if(!r||!['walking','fight'].includes(r.phase))return events;
  const stats=trialStats(r),road=currentRoad(r),m=MOUNTAINS[r.level];
  let left=Num(seconds,2);
  // Resolve events on the same time boundaries even under slow rendering.
  while(left>1e-8&&['walking','fight'].includes(r.phase)){
    const interval=1.35/(stats.tempo*(road?.tempo||1));
    const speed=.052*(1+Math.min(1,stats.tempo-1)*.32)/(1+(m.slope-18)/135);
    const walking=r.phase==='walking';
    const dt=Math.min(left,walking?Math.max(0,(encounterStops(r)[r.encounter]-r.progress)/speed):Math.max(0,Math.min(interval-r.auto,r.enemy.time)));
    left-=dt;r.elapsed+=dt;r.cool=Math.max(0,r.cool-dt);r.guardCool=Math.max(0,r.guardCool-dt);
    if(walking){walk(r,dt*speed,events);continue;}
    r.auto+=dt;r.enemy.time-=dt;
    if(r.auto>=interval-1e-8){r.auto=0;strike(profile,events,'auto');}
    if(r.phase==='fight'&&r.enemy.time<1e-8)enemyTurn(profile,events);
  }
  return events;
}
export function trialAction(profile,action,choice){
  const r=profile.run,events=[];
  if(!r)return events;
  if(action==='push'&&r.cool<=0&&['walking','fight'].includes(r.phase)){
    r.cool=.42;
    if(r.phase==='walking'){events.push({type:'step'});walk(r,.045,events);}
    else strike(profile,events,'push');
  }else if(action==='guard'&&r.phase==='fight'&&!r.guardCool){
    const e=enemyInfo(r),move=enemyMove(r,e);
    if(!move.open){r.guardCool=1.25;events.push({type:'early'});}
    else{
      r.parries++;r.enemy.time=move.interval;r.enemy.turn++;r.guardCool=.42;
      strike(profile,events,'parry');
    }
  }else if(action==='choose'&&Number.isInteger(choice)){
    const before=trialStats(r);
    if(r.phase==='path'&&choice>=0&&choice<3){
      r.route=choice;refill(r,before.maxHp*currentRoad(r).heal);
    }else if(r.phase==='art'&&choice>=0&&choice<3)r.arts.push(trialArts(r)[choice].id);
    else if(r.phase==='loot'&&choice>=0&&choice<=2){
      if(choice===2)refill(r,before.maxHp*.25);
      else {const item=trialDrops(r)[choice];r.equipment[item.slot]=item;}
    }else return events;
    const after=trialStats(r);
    r.hp=Math.min(after.maxHp,Math.max(1,r.hp+after.maxHp-before.maxHp));
    nextLeg(r);events.push({type:'resume'});
  }else if((action==='next'||action==='claim')&&r.phase==='pass'){
    if(action==='claim'){
      const item=chapterPrize(r);
      if(!item)return events;
      const before=trialStats(r).maxHp;
      r.equipment[item.slot]=item;
      r.hp=Math.max(1,r.hp+trialStats(r).maxHp-before);
    }
    refill(r,trialStats(r).maxHp*(chapterEnd(r.level)?.55:.22));
    r.level++;r.varyStops=true;r.encounter=0;r.progress=0;r.route=-1;r.phase='walking';r.cool=r.guardCool=r.auto=0;
    events.push({type:'resume'});
  }
  return events;
}
export function restoreTrial(raw){
  const p=trialProfile();
  try{
    const saved=typeof raw==='string'?JSON.parse(raw):raw;
    if(saved?.version!==1)return p;
    for(const k in p.meta)p.meta[k]=int(saved.meta?.[k]);
    const s=saved.run;
    if(!s||!HEROES.some(h=>h.id===s.hero)||!heroOpen(s.hero,p.meta))return p;
    const r={hero:s.hero,stone:normalizeAppearance(s).stone,seed:int(s.seed,4294967295),level:int(s.level,21),encounter:int(s.encounter,4),
      route:Number.isInteger(s.route)&&s.route>=0&&s.route<=2?s.route:-1,arts:[],equipment:{},phase:s.phase,enemy:null};
    if(r.encounter&&r.route<0)return p;
    for(const k of ['kills','minis','bosses','parries','attacks'])r[k]=int(s[k]);
    r.elapsed=Num(s.elapsed,1e7);r.cool=Num(s.cool,.42);r.guardCool=Num(s.guardCool,1.25);r.auto=Num(s.auto,2,-1);
    r.arts=Array.isArray(s.arts)?s.arts.slice(0,44).filter(id=>ARTS.some(a=>a.id===id)):[];
    // A v1 run from before divine encounters has no relics. Never award one
    // retroactively or accept duplicates or future drops from a damaged save.
    const pastGod=r.encounter>3||(r.encounter===3&&r.phase==='art'&&s.hp>0);
    r.relics=Object.values(MYTH)
      .filter(g=>g.level<r.level||(g.level===r.level&&pastGod))
      .filter(g=>Array.isArray(s.relics)&&s.relics.includes(g.id))
      .map(g=>g.id);
    for(const {id} of GEAR_SLOTS){const item=restoreLoot(s.equipment?.[id]);r.equipment[id]=item?.slot===id?item:null;}
    const st=trialStats(r);
    if(s.varyStops===true)r.varyStops=true;
    const stops=encounterStops(r);
    r.hp=Num(s.hp,st.maxHp);r.progress=Num(s.progress,stops[r.encounter],stops[r.encounter-1]||0);
    const reward=['path','art','loot','art',r.level===21?'victory':'pass'][r.encounter];
    if(!['fight','walking','dead',reward].includes(r.phase))return p;
    if(!r.hp)r.phase='dead';
    if(r.phase==='fight'||r.phase==='dead'){
      const e=enemyInfo(r);r.enemy={hp:Num(s.enemy?.hp,e.maxHp,1),time:Num(s.enemy?.time,e.interval),turn:int(s.enemy?.turn)};
    }
    p.run=r;
  }catch{}
  return p;
}
