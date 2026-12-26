import test from 'node:test';
import assert from 'node:assert/strict';
import {MOUNTAINS} from '../dist/engine.js';
import {heroOpen,trialStats} from '../dist/trial-builds.js';
import {
  STOPS,encounterStops,beginTrial,chapterEnd,chapterPrize,currentRoad,enemyInfo,enemyMove,restoreTrial,
  trialAction,trialArts,trialDrops,trialProfile,trialRoads,trialTick,
} from '../dist/trial.js';

const reload=profile=>restoreTrial(JSON.stringify(profile));
function start(seed=781){
  const p=trialProfile();
  assert.ok(beginTrial(p,'sisyphus',seed));
  return p;
}

function walkToEnemy(p){
  const r=p.run;
  assert.equal(r.phase,'walking');
  for(let i=0;i<80&&r.phase==='walking';i++){
    // Enter on a discrete push, before a fast build can auto-kill on arrival.
    if(encounterStops(r)[r.encounter]-r.progress<.04)trialAction(p,'push');
    else trialTick(p,.125);
  }
  assert.equal(r.phase,'fight');
  assert.equal(r.progress,encounterStops(r)[r.encounter]);
}

// Skip damage rolls only when testing menus. The full expedition below uses
// the public controls and game clock without changing any character or foe.
function win(p){
  walkToEnemy(p);
  p.run.enemy.hp=1;
  const event=trialAction(p,'push').find(e=>e.type==='win');
  assert.ok(event);
  return event;
}
function choose(p,i=0){
  assert.deepEqual(trialAction(p,'choose',i),[{type:'resume'}]);
  assert.equal(p.run.phase,'walking');
}
function assertWaiting(p){
  const saved=structuredClone(p);
  for(const event of [trialTick(p,3600),trialAction(p,'push'),trialAction(p,'guard'),
    trialAction(p,'choose',-1),trialAction(p,'choose',3),trialAction(p,'choose',.5)]){
    assert.deepEqual(event,[]);
  }
  assert.equal(beginTrial(p,'sisyphus',1234),false);
  assert.deepEqual(p,saved);
  assert.deepEqual(reload(p),saved);
}

test('bad data and locked characters cannot activate a run or overwrite one in progress',()=>{
  const fresh=trialProfile();
  for(const raw of ['{',null,{version:99}])assert.deepEqual(restoreTrial(raw),fresh);
  const active=start(),before=structuredClone(active);
  assert.equal(beginTrial(active,'sisyphus',91),false);
  assert.deepEqual(active,before);
  for(const edit of [{hero:'gpt-dragon'},{hero:'unknown'},{phase:'victory'},{encounter:2,route:-1}]){
    const broken=structuredClone(active);
    Object.assign(broken.run,edit);
    assert.equal(restoreTrial(broken).run,null);
  }
  const raw=structuredClone(active);
  raw.run.arts=['unknown','__proto__'];
  raw.run.hp=1e15;
  const restored=restoreTrial(raw);
  assert.deepEqual(restored.run.arts,[]);
  assert.equal(restored.run.hp,trialStats(restored.run).maxHp);
});

test('fork choice sets the route risks, mini-boss family and guaranteed school in both practice offers',()=>{
  const initial=start();
  win(initial);
  assert.equal(initial.run.phase,'path');
  const roads=trialRoads(initial.run);
  assert.deepEqual(trialRoads(reload(initial).run),roads);
  assert.deepEqual(roads.map(o=>o.school).sort(),['burst','echo','guard']);
  assert.equal(new Set(roads.map(o=>o.kind)).size,3);
  assert.equal(new Set(roads.map(o=>o.label)).size,3);
  for(const [i,road] of roads.entries()){
    const p=reload(initial),r=p.run;
    const max=trialStats(r).maxHp;
    r.hp=max*.5;
    choose(p,i);
    assert.deepEqual(currentRoad(r),road);
    assert.equal(r.hp,max*.5+max*road.heal);
    const foe=enemyInfo(r);
    assert.equal(foe.maxHp,Math.round(49*(road.heal?1.15:1)));
    assert.equal(foe.damage,Math.round(8*road.damage));
    assert.equal(foe.interval,3.5/road.tempo);
    win(p);
    for(let j=0;j<2;j++){
      assert.equal(r.phase,'art');
      const pool=trialArts(r);
      assert.deepEqual(trialArts(reload(p).run),pool);
      assert.equal(new Set(pool.map(a=>a.id)).size,3);
      const fit=pool.findIndex(a=>a.school===road.school);
      assert.notEqual(fit,-1);
      choose(p,fit);
      assert.equal(r.arts.at(-1),pool[fit].id);
      if(j===0){
        assert.equal(enemyInfo(r).tier,'mini');
        assert.equal(enemyInfo(r).kind,road.kind);
        win(p);choose(p);win(p);
      }
    }
  }
});

test('path, both practice stops, loot and the mountain pass wait indefinitely without resolving a new fight',()=>{
  const p=start();
  for(const phase of ['path','art','loot','art','pass']){
    win(p);assert.equal(p.run.phase,phase);
    assertWaiting(p);
    if(phase!=='pass')choose(p);
  }
  const built=structuredClone(p.run);
  assert.deepEqual(trialAction(p,'next'),[{type:'resume'}]);
  assert.equal(p.run.level,1);
  assert.equal(currentRoad(p.run),null);
  assert.equal(p.run.encounter,0);
  assert.equal(p.run.progress,0);
  assert.deepEqual(p.run.arts,built.arts);
  assert.deepEqual(p.run.equipment,built.equipment);
});

test('saving mid-fight preserves cooldowns, the enemy clock, damage rolls and subsequent choices',()=>{
  const p=start(0xffffffff);
  walkToEnemy(p);
  trialAction(p,'push');trialAction(p,'guard');trialTick(p,.15);
  const restored=reload(p);
  assert.deepEqual(restored,p);
  for(let i=0;i<160&&p.run.phase==='fight';i++){
    assert.deepEqual(trialTick(restored,.2),trialTick(p,.2));
    assert.deepEqual(trialAction(restored,'push'),trialAction(p,'push'));
    assert.deepEqual(restored,p);
  }
  assert.equal(p.run.phase,'path');
  assert.deepEqual(trialRoads(restored.run),trialRoads(p.run));
  choose(p,2);choose(restored,2);
  assert.deepEqual(enemyInfo(restored.run),enemyInfo(p.run));
});

test('a mistimed guard goes on cooldown, a timely parry cancels the attack and cannot be spammed',()=>{
  const p=start();
  walkToEnemy(p);
  const r=p.run;
  // Use a later, high-health foe so even a critical counter cannot end this fight.
  r.level=21;r.route=1;r.encounter=4;
  const info=enemyInfo(r);
  r.enemy={hp:info.maxHp,turn:0,time:.821};r.auto=0;
  assert.equal(enemyMove(r).open,false);
  assert.deepEqual(trialAction(p,'guard'),[{type:'early'}]);
  trialTick(p,.01);
  assert.ok(enemyMove(r).open);
  assert.deepEqual(trialAction(p,'guard'),[]);
  const hurt=trialTick(p,.82);
  assert.ok(hurt.some(e=>e.type==='injury'));
  assert.equal(r.parries,0);
  trialTick(p,.5);
  r.enemy.time=.82;
  const hp=r.hp,foeHp=r.enemy.hp,turn=r.enemy.turn;
  assert.ok(enemyMove(r).open);
  const counter=trialAction(p,'guard');
  assert.equal(counter[0].style,'parry');
  assert.ok(r.enemy.hp<foeHp);
  assert.equal(r.enemy.turn,turn+1);
  assert.equal(r.enemy.time,info.interval);
  assert.equal(r.parries,1);
  assert.deepEqual(trialAction(p,'guard'),[]);
  assert.ok(!trialTick(p,.83).some(e=>e.type==='injury'));
  assert.ok(r.hp>=hp);
});

test('mini-boss loot offers two different slots, replaces the chosen slot, or heals without taking an item',()=>{
  const p=start();
  win(p);choose(p);win(p);choose(p);win(p);
  assert.equal(p.run.phase,'loot');
  const drops=trialDrops(p.run);
  assert.deepEqual(trialDrops(reload(p).run),drops);
  assert.notEqual(drops[0].slot,drops[1].slot);
  for(const [i,item] of drops.entries()){
    const copy=reload(p),r=copy.run;
    // Simulate carrying an earlier item of the same slot.
    const previous=Array.from({length:32},(_,seed)=>trialDrops({...r,seed,level:5}))
      .flat().find(x=>x.slot===item.slot&&JSON.stringify(item)!==JSON.stringify(x));
    assert.ok(previous);
    r.equipment[previous.slot]=previous;
    const before=structuredClone(r.equipment);
    choose(copy,i);
    assert.deepEqual(r.equipment,{...before,[item.slot]:item});
    assert.deepEqual(reload(copy).run.equipment,r.equipment);
  }
  const max=trialStats(p.run).maxHp;
  p.run.hp=max*.5;
  const before=structuredClone(p.run.equipment);
  choose(p,2);
  assert.equal(p.run.hp,max*.75);
  assert.deepEqual(p.run.equipment,before);
});

test('idle defeat never auto-restarts, and a fresh attempt resets the build but retains hero unlocks',()=>{
  const p=start();
  for(const id of ['deepseek-whale','gpt-dragon','naiwa']){
    assert.equal(beginTrial(trialProfile(),id,0),false);
  }
  // Complete the prologue and the first enemy on Mount Tai to open two heroes.
  for(let i=0;i<4;i++){win(p);choose(p);}
  assert.equal(win(p).unlocked.length,1);
  assert.ok(heroOpen('gpt-dragon',p.meta));
  trialAction(p,'next');
  assert.equal(win(p).unlocked.length,1);
  assert.ok(heroOpen('deepseek-whale',p.meta));
  choose(p);walkToEnemy(p);
  const r=p.run;
  assert.ok(r.arts.length&&Object.values(r.equipment).some(Boolean));
  r.hp=1;r.enemy.time=.15;r.auto=0;
  assert.equal(trialTick(p,2)[0].type,'injury');
  assert.equal(r.hp,0);
  assert.equal(r.phase,'dead');
  const copy=reload(p);
  assert.deepEqual(copy,p);
  const meta={...p.meta};
  assert.deepEqual(trialTick(copy,2),[]);
  assert.deepEqual(trialAction(copy,'next'),[]);
  assert.deepEqual(trialAction(copy,'push'),[]);
  assert.deepEqual(copy,p);
  assert.ok(beginTrial(copy,'gpt-dragon',913));
  assert.equal(copy.run.level,0);
  assert.equal(copy.run.phase,'walking');
  assert.equal(copy.run.hero,'gpt-dragon');
  assert.equal(copy.run.hp,trialStats(copy.run).maxHp);
  assert.equal(copy.run.kills,0);
  assert.equal(copy.run.route,-1);
  assert.deepEqual(copy.run.arts,[]);
  assert.deepEqual(copy.run.relics,[]);
  assert.ok(Object.values(copy.run.equipment).every(x=>x===null));
  assert.deepEqual(copy.meta,{...meta,attempts:meta.attempts+1});
  assert.ok(heroOpen('deepseek-whale',reload(copy).meta));
});

test('a full run can win all 22 mountains using only public controls, facing 22 wardens, 5 gods and 5 chapter bosses',()=>{
  const p=start(8107),r=p.run,bosses=new Set(),ends=[0,4,12,14,21];
  const gods={0:'death',3:'ares',9:'hermes',13:'hades',20:'zeus'};
  assert.equal(MOUNTAINS.length,22);
  for(let level=0;level<22;level++){
    assert.equal(r.level,level);
    assert.equal(chapterEnd(level),ends.includes(level));
    for(let encounter=0;encounter<5;encounter++){
      assert.equal(r.encounter,encounter);
      walkToEnemy(p);
      const foe=enemyInfo(r);
      const god=encounter===3?gods[level]:undefined;
      const tier=god?'god':encounter===2?'mini':encounter===4&&ends.includes(level)?'boss':'normal';
      assert.equal(foe.tier,tier);
      assert.equal(foe.god,god);
      if(tier==='boss')bosses.add(foe.name);
      for(let step=0;step<1200&&r.phase==='fight';step++){
        if(enemyMove(r).open)trialAction(p,'guard');
        if(r.phase==='fight')trialAction(p,'push');
        if(r.phase==='fight')trialTick(p,.2);
      }
      assert.equal(r.phase,['path','art','loot','art',level===21?'victory':'pass'][encounter]);
      if(encounter<4)choose(p,encounter===2?level%2:level%3);
    }
    assert.equal(heroOpen('naiwa',p.meta),level>=2);
    assert.deepEqual(reload(p),p);
    if(level<21)trialAction(p,'next');
  }
  assert.equal(bosses.size,5);
  assert.deepEqual(r.relics,Object.values(gods));
  assert.equal(r.arts.length,44);
  assert.equal(r.kills,110);
  assert.equal(r.minis,22);
  assert.equal(r.bosses,5);
  assert.equal(p.meta.highest,22);
  assert.equal(p.meta.clears,1);
  const complete=structuredClone(p);
  trialAction(p,'next');trialTick(p,2);
  assert.deepEqual(p,complete);
});

test('a guardian reward is rare, stable across reloads and only collectible once',()=>{
  const p=start();
  for(const i of [1,0,1,2]){win(p);choose(p,i);}
  win(p);
  const item=chapterPrize(p.run),old=structuredClone(p.run.equipment);
  assert.ok(['rare','epic','legendary'].includes(item.rarity));
  assert.equal(item.school,currentRoad(p.run).school);
  assert.deepEqual(item,chapterPrize(reload(p).run));
  assert.equal(old[item.slot],null);
  trialAction(p,'claim');
  assert.equal(p.run.level,1);
  assert.deepEqual(p.run.equipment[item.slot],item);
  assert.deepEqual(reload(p),p);
  assert.deepEqual(trialAction(p,'claim'),[]);
  assert.equal(chapterPrize(p.run),null);
});

test('final guardian warns for a heavy third attack and has faster second phase',()=>{
  const p=start(),r=p.run;
  Object.assign(r,{level:21,encounter:4,route:0,progress:.979});
  trialTick(p,.2);
  const before=enemyMove(r);
  r.enemy.hp=enemyInfo(r).maxHp*.4;
  r.enemy.turn=2;
  const after=enemyMove(r);
  assert.ok(after.enraged&&after.heavy);
  assert.ok(after.damage>2*before.damage&&after.interval<before.interval);
  r.enemy.time=.5;
  const life=r.hp;
  trialAction(p,'guard');
  assert.equal(r.hp,life);
  assert.equal(r.parries,1);
});

test('ordinary ambushes vary by run and hill, survive resuming and leave landmarks fixed',()=>{
  const first=new Set(),middle=new Set(),late=new Set();
  for(let seed=1;seed<160;seed++){
    const p=start(seed),r=p.run,heights=encounterStops(r);
    assert.deepEqual(encounterStops(reload(p).run),heights);
    assert.equal(heights[2],.51);assert.equal(heights[3],.73);assert.equal(heights[4],.98);
    first.add(heights[0]);middle.add(heights[1]);
    for(let level=0;level<22;level++){
      const spots=encounterStops({...r,level});
      for(let i=1;i<spots.length;i++)assert.ok(spots[i]-spots[i-1]>.07);
      late.add(spots[3]);
    }
  }
  for(const all of [first,middle,late])assert.ok(all.size>40);
  const p=start();delete p.run.varyStops;
  p.run.progress=.099;
  const restored=reload(p);
  assert.deepEqual(encounterStops(restored.run),STOPS);
  trialTick(restored,.1);assert.equal(restored.run.progress,.1);
});
