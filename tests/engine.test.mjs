import test from 'node:test';
import assert from 'node:assert/strict';
import {
  SAVE_VERSION, MOUNTAINS, UPGRADES, GODS, createState, getRates, getMountain,
  getSlopeInfo, getUpgradeInfo, upgradeCost, upgradeBatchCost, getUpgradeQuote,
  boonCost, buyUpgrade, buyBoon, buyTalent, push, tick, ascend, loadState,
  serialize, OFFLINE_LIMIT, drainEvents, recordAction, getFeatures, FEATURE_MILESTONES,
} from '../dist/engine.js';
import { restoreGearState, getGearBonuses } from '../dist/gear.js';
import { restoreEncounterState, isGodUnlocked, claimGodQuest, getGodStatus } from '../dist/encounters.js';

const NOW = 1_800_000_000_000;
const almost = (a, b, tolerance = 1e-6) => assert.ok(Math.abs(a-b) < tolerance * Math.max(1,Math.abs(a),Math.abs(b)), `${a} != ${b}`);
const oldSave = (overrides = {}) => ({ version:2, height:0, power:30, sparks:0, totalSparks:0, cycle:0, rebirths:0,
  upgrades:{legs:0,arms:0,stone:0}, boons:{zeus:0,hermes:0,demeter:0,athena:0}, talents:{resolve:0,abundance:0,memory:0},
  totalHeight:0,totalWork:0,totalClicks:0,totalTime:0, paused:false,autoAscend:true,lastSaved:NOW,...overrides });

// Fixtures for established-player systems. Opening behavior is tested separately.
function startedState() {
  const state = createState(NOW);
  state.features.auto = true; state.features.training = true;
  return state;
}

function unlockAll(state) {
  state.cycle = 21;
  for (const item of UPGRADES) { state.unlockedUpgrades[item.id] = true; state.upgradeMilestones[item.id] = 30; }
}

test('a new game only moves on a push, with no idle income or purchasable training', () => {
  const s=createState(NOW);
  assert.equal(s.version,SAVE_VERSION); assert.equal(s.power,30); assert.equal(s.paused,false);
  assert.deepEqual(Object.values(getFeatures(s)),Array(8).fill(false));
  assert.equal(getRates(s).speed,0);assert.equal(getRates(s).powerPerSecond,0);
  assert.equal(getUpgradeInfo(s,'legs').unlocked,false);
  assert.equal(buyUpgrade(s,'legs'),0);assert.equal(buyUpgrade(s,'arms'),0);
  assert.deepEqual(tick(s,3600),[]);assert.equal(s.height,0);assert.equal(s.power,30);
  const raw=serialize(s,NOW),loaded=loadState(raw,NOW+8*3600000);
  assert.equal(loaded.state.height,0);assert.equal(loaded.state.power,30);
  assert.equal(loaded.offline.available,false);assert.equal(loaded.offline.processedSeconds,0);
  assert.ok(push(s)>0);assert.equal(s.totalClicks,1);assert.equal(getFeatures(s).auto,false);
  const stalePause=loadState(JSON.stringify({...createState(NOW),paused:true}),NOW).state;
  assert.equal(stalePause.paused,false);assert.ok(push(stalePause)>0);
});

test('20 and 60 work milestones reveal auto and training once, persist, and survive rebirth', () => {
  const s=createState(NOW);
  for(let i=0;i<10;i++)push(s);
  assert.ok(s.totalWork<FEATURE_MILESTONES.auto);assert.equal(getFeatures(s).auto,false);
  push(s);assert.equal(getFeatures(s).auto,true);assert.ok(getRates(s).speed>0);
  assert.equal(getFeatures(s).training,false);assert.equal(buyUpgrade(s,'legs'),0);
  const initialEvents=drainEvents(s).filter(e=>e.type==='feature-unlocked');
  assert.deepEqual(initialEvents.map(e=>e.id),['auto']);
  const toTraining=(FEATURE_MILESTONES.training-s.totalWork)/getRates(s).workSpeed;
  tick(s,toTraining);almost(s.totalWork,60);assert.equal(getFeatures(s).training,true);
  assert.equal(getUpgradeInfo(s,'legs').unlocked,true);assert.equal(buyUpgrade(s,'legs'),1);
  assert.deepEqual(drainEvents(s).filter(e=>e.type==='feature-unlocked').map(e=>e.id),['training']);
  const roundTrip=loadState(serialize(s,NOW),NOW).state;
  assert.equal(getFeatures(roundTrip).auto,true);assert.equal(getFeatures(roundTrip).training,true);
  assert.deepEqual(drainEvents(roundTrip),[]);
  tick(s,1e6);ascend(s);
  for(const name of ['auto','training','eternal','journey','terrain','batch'])assert.equal(getFeatures(s)[name],true,name);
});

test('fresh tutorial progress survives reload and online/offline milestone crossings agree', () => {
  const source=createState(NOW);
  for(let i=0;i<10;i++)push(source);
  const frozen=loadState(serialize(source,NOW),NOW+3600000);
  almost(frozen.state.height,source.height);assert.equal(getFeatures(frozen.state).auto,false);
  assert.equal(frozen.state.totalClicks,10);assert.equal(frozen.offline.work,0);
  push(source);drainEvents(source);
  const raw=serialize(source,NOW),fine=loadState(raw,NOW).state;
  const events=tick(source,200);
  for(let i=0;i<2000;i++)tick(fine,.1);
  const offline=loadState(raw,NOW+200000).state;
  for(const comparison of [fine,offline]){
    almost(source.height,comparison.height);almost(source.power,comparison.power);
    assert.deepEqual(source.gear,comparison.gear);
    assert.deepEqual(getFeatures(source),getFeatures(comparison));
    assert.deepEqual(source.godJourney.met,comparison.godJourney.met);
    assert.deepEqual(source.godJourney.triggers,comparison.godJourney.triggers);
    for(const [id,quest] of Object.entries(source.godJourney.quests))for(const [key,value] of Object.entries(quest)){
      if(typeof value==='number')almost(value,comparison.godJourney.quests[id][key]);
      else assert.equal(value,comparison.godJourney.quests[id][key]);
    }
  }
  assert.equal(events.filter(e=>e.type==='feature-unlocked'&&e.id==='training').length,1);
  assert.equal(getFeatures(offline).training,true);assert.equal(getFeatures(offline).gear,true);
  assert.deepEqual(drainEvents(offline),[]);
});

test('equipment and gods appear only after actual first-run discoveries', () => {
  const s=createState(NOW);while(!getFeatures(s).auto)push(s);
  tick(s,(119-s.height)/getRates(s).speed);
  assert.equal(getFeatures(s).training,true);assert.equal(getFeatures(s).gear,false);assert.equal(getFeatures(s).gods,false);
  push(s);assert.equal(getFeatures(s).gear,true);assert.equal(getFeatures(s).gods,false);
  tick(s,(164-s.height)/getRates(s).speed);
  assert.equal(getFeatures(s).gods,false);
  push(s);assert.equal(getFeatures(s).gods,true);
  const ids=drainEvents(s).filter(e=>e.type==='feature-unlocked').map(e=>e.id);
  assert.equal(ids.filter(id=>id==='gear').length,1);assert.equal(ids.filter(id=>id==='gods').length,1);
  s.gear.inventory=[];s.gear.equipped={};
  assert.equal(getFeatures(loadState(serialize(s,NOW),NOW).state).gear,true,'discovery stays visible even after salvaging all gear');
});

test('v3 active players keep automation and training; untouched saves receive the new opening', () => {
  for(const overrides of [{height:1,totalWork:1},{totalClicks:1},{upgrades:{legs:1}},{totalTime:1},{paused:true}]){
    const legacy={...createState(NOW),...overrides,version:3};delete legacy.features;
    const s=loadState(JSON.stringify(legacy),NOW).state;
    assert.equal(getFeatures(s).auto,true);assert.equal(getFeatures(s).training,true);
    assert.equal(getUpgradeInfo(s,'legs').unlocked,true);
  }
  const untouched={...createState(NOW),version:3,unlockedUpgrades:{legs:true}};delete untouched.features;
  const s=loadState(JSON.stringify(untouched),NOW+3600000).state;
  assert.equal(getFeatures(s).auto,false);assert.equal(s.height,0);
});

test('a steeper authored slope slows the same effort, while armor reduces only extra resistance', () => {
  const s=startedState(), peak=getMountain(s);
  const easy={...peak,slope:20}, steep={...peak,slope:60};
  assert.ok(getRates(s,easy).workSpeed > getRates(s,steep).workSpeed);
  assert.ok(getRates(s,easy).workClick > getRates(s,steep).workClick);
  const before=getSlopeInfo(s,steep);
  almost(before.pathLength,peak.height/Math.sin(Math.PI/3));
  s.gear=restoreGearState({inventory:[{id:'gear-1',slot:'armor',rarity:'legendary',tier:30}],equipped:{armor:'gear-1'},rngSeed:12});
  const after=getSlopeInfo(s,steep);
  assert.ok(after.resistance<before.resistance); assert.ok(after.resistance>=1);
  assert.ok(after.reduction>0);
  assert.match(after.designNote,/设计坡度/);
});

test('upgrade unlocks use permanent milestone thresholds instead of moving stage caps', () => {
  const s=startedState();s.power=1e8;
  assert.equal(buyUpgrade(s,'legs',8),8);
  assert.equal(getUpgradeInfo(s,'arms').unlocked,true);
  assert.equal(buyUpgrade(s,'arms',8),8);
  assert.equal(getUpgradeInfo(s,'stone').unlocked,false);
  s.height=294;s.awaitingAscension=true;ascend(s);
  assert.equal(s.upgrades.legs,0);assert.equal(s.upgradeMilestones.legs,8);
  assert.equal(getUpgradeInfo(s,'stone').unlocked,true);
  assert.equal(getUpgradeInfo(s,'arms').unlockTarget,8);
  s.cycle=50;
  assert.equal(getUpgradeInfo(s,'arms').unlockTarget,8);
  assert.ok(getUpgradeInfo(s,'legs').cap>2000);
  assert.ok(drainEvents(s).some(e=>e.type==='upgrade-unlocked'));
});

test('batch pricing is atomic, exact, capped, and maximum affordable never overdraws', () => {
  const s=startedState();s.power=1000;
  const quote=getUpgradeQuote(s,'legs',10);
  const before=s.power;
  assert.equal(buyUpgrade(s,'legs',10),quote.quantity);
  assert.equal(s.power,before-quote.cost);
  assert.ok(s.power>=0);assert.ok(s.upgrades.legs<=getUpgradeInfo(s,'legs').cap);
  assert.equal(buyUpgrade(s,'missing','max'),0);
  assert.equal(buyUpgrade(s,'__proto__',1),0);
  s.power=1e10;
  const remaining=10-s.upgrades.legs;
  assert.equal(buyUpgrade(s,'legs','max'),remaining);
  assert.equal(upgradeCost(s,'legs'),Infinity);
  assert.equal(buyUpgrade(s,'legs',10),0);
});

test('thousand-level prices stay polynomial and bulk gains remain meaningful', () => {
  const s=startedState();s.cycle=60;s.power=1e9;
  const price=upgradeBatchCost(s,'legs',1000);
  assert.ok(price>0&&price<2e7);
  assert.equal(buyUpgrade(s,'legs',1000),1000);
  assert.equal(s.power,1e9-price);
  const next=getUpgradeInfo(s,'legs');
  assert.ok(next.nextRelativeGain<0.01);
  const before=getRates(s).workSpeed;
  assert.equal(buyUpgrade(s,'legs',100),100);
  assert.ok(getRates(s).workSpeed/before>1.02);
  assert.ok(getUpgradeInfo(s,'legs').cap>=1000);
});

test('each new training row improves its advertised passive or manual role', () => {
  const s=startedState();unlockAll(s);s.power=1e9;
  for(const item of UPGRADES){
    const before=getRates(s);assert.equal(buyUpgrade(s,item.id),1);const after=getRates(s);
    const key=item.id==='arms'?'workClick':'workSpeed';assert.ok(after[key]>before[key],item.id);
    assert.match(getUpgradeInfo(s,item.id).nextEffect,/下一级/);
  }
});

test('god purchases require meeting, completing and claiming the encounter task', () => {
  const s=startedState();s.power=1000;
  assert.equal(buyBoon(s,'hermes'),false);assert.equal(boonCost(s,'hermes'),Infinity);
  tick(s,350);
  assert.equal(getGodStatus(s,'hermes').met,true);
  assert.equal(getGodStatus(s,'hermes').complete,true);
  assert.equal(isGodUnlocked(s,'hermes'),false);
  assert.equal(claimGodQuest(s,'hermes'),true);
  const before=getRates(s).workSpeed;
  assert.equal(buyBoon(s,'hermes'),true);assert.ok(getRates(s).workSpeed>before);
});

test('locked injected blessing levels confer no effect and all acquired gods cap at five', () => {
  const s=startedState();s.power=1e8;const base=getRates(s).workClick;
  s.boons.zeus=5;assert.equal(getRates(s).workClick,base);
  s.godJourney=restoreEncounterState(null,Object.fromEntries(GODS.map(g=>[g.id,1])));
  // Explicitly restore only the original four gods, as the migration contract allows.
  assert.equal(isGodUnlocked(s,'zeus'),true);
  s.boons.zeus=0;
  for(let i=0;i<5;i++)assert.equal(buyBoon(s,'zeus'),true);
  assert.equal(buyBoon(s,'zeus'),false);assert.equal(boonCost(s,'zeus'),Infinity);
});

test('long ticks and small ticks agree across gear drops, changing speed and god quests', () => {
  const large=startedState(), small=startedState();
  const events=tick(large,350);
  for(let i=0;i<3500;i++)tick(small,0.1);
  almost(large.height,small.height);almost(large.power,small.power);almost(large.totalWork,small.totalWork);
  assert.deepEqual(large.gear,small.gear);
  assert.equal(getGodStatus(large,'hermes').complete,getGodStatus(small,'hermes').complete);
  assert.ok(events.some(e=>e.type==='gear'));
  assert.ok(events.some(e=>e.type==='god-encounter'));
});

test('summit stops at 98%, awards once, and preserves equipment, tasks, talents and unlocks', () => {
  const s=startedState();s.sparks=4;buyTalent(s,'resolve');s.power=1e6;buyUpgrade(s,'legs',8);
  const events=tick(s,1e6);assert.equal(s.height,294);assert.equal(s.awaitingAscension,true);
  assert.ok(events.some(e=>e.type==='summit'));
  const gear=JSON.stringify(s.gear), journey=JSON.stringify(s.godJourney), work=s.totalWork;
  assert.equal(push(s),0);assert.deepEqual(tick(s,100),[]);
  const result=ascend(s);assert.ok(result.sparks>=3);
  assert.equal(s.height,0);assert.equal(s.upgrades.legs,0);assert.equal(s.talents.resolve,1);
  assert.equal(s.unlockedUpgrades.arms,true);assert.equal(s.upgradeMilestones.legs,8);
  assert.equal(JSON.stringify(s.gear),gear);assert.equal(JSON.stringify(s.godJourney),journey);
  assert.equal(s.totalWork,work);assert.equal(ascend(s),null);
});

test('notification queue is bounded and draining or reloading never replays notifications', () => {
  const s=startedState();s.power=1e8;buyUpgrade(s,'legs',8);tick(s,1e6);
  const events=drainEvents(s);assert.ok(events.length>0&&events.length<=32);assert.deepEqual(drainEvents(s),[]);
  s.pendingEvents=Array.from({length:30},(_,i)=>({type:'demo',i}));recordAction(s,{equipment:1});
  const loaded=loadState(serialize(s,NOW),NOW).state;assert.deepEqual(drainEvents(loaded),[]);
});

test('pause freezes clicking, ticks and offline simulation', () => {
  const s=startedState();s.paused=true;
  assert.equal(push(s),0);assert.deepEqual(tick(s,100),[]);
  const {state,offline}=loadState(serialize(s,NOW),NOW+24*3600*1000);
  assert.equal(state.height,0);assert.equal(state.power,30);assert.equal(offline.processedSeconds,0);
  assert.equal(offline.gearCount,0);
});

test('offline multi-mountain settlement matches fine online steps including gear and quests', () => {
  const source=startedState();buyUpgrade(source,'legs');
  const raw=serialize(source,NOW);const online=loadState(raw,NOW).state;
  const total=7200;let elapsed=0;
  while(elapsed<total-1e-7){
    const before=online.totalTime;tick(online,Math.min(1,total-elapsed));
    const used=online.totalTime-before;elapsed+=used;
    if(online.awaitingAscension)ascend(online);
    else if(used<1e-8)throw Error('stalled');
  }
  const settled=loadState(raw,NOW+total*1000);
  assert.ok(settled.offline.cycles>=1);
  assert.equal(settled.state.cycle,online.cycle);
  almost(settled.state.height,online.height);almost(settled.state.power,online.power);almost(settled.state.totalWork,online.totalWork);
  assert.deepEqual(settled.state.gear,online.gear);
  assert.ok(settled.offline.gearCount>=4);assert.ok(settled.offline.encounters>=1);
  almost(settled.offline.processedSeconds,total);
});

test('offline caps at eight hours without double-credit, while manual ascension waits', () => {
  const raw=serialize(startedState(),NOW);
  const limited=loadState(raw,NOW+OFFLINE_LIMIT*1000);
  const long=loadState(raw,NOW+OFFLINE_LIMIT*10000);
  assert.equal(long.offline.capped,true);almost(long.state.height,limited.state.height);
  assert.equal(long.state.cycle,limited.state.cycle);
  const again=loadState(serialize(long.state,NOW+OFFLINE_LIMIT*10000),NOW+OFFLINE_LIMIT*10000);
  assert.equal(again.offline.work,0);assert.equal(again.offline.gearCount,0);
  const manual=startedState();manual.autoAscend=false;
  const waiting=loadState(serialize(manual,NOW),NOW+3600*1000);
  assert.equal(waiting.state.height,294);assert.equal(waiting.state.cycle,0);assert.equal(waiting.state.sparks,0);
});

test('v1 real mountain migration preserves identity, resources and owned upgrades', () => {
  const peaks=[['first-hill',300,0],['taishan',1545,1],['olympus',2918,4],['fuji',3776,5],['everest',8848.86,12],['olympus-mons',21900,13],['rheasilvia',22000,14]];
  for(const [cycle,[id,height,index]]of peaks.entries()){
    const raw=oldSave({version:1,cycle,height:height*.42,power:987,sparks:41,totalSparks:99,
      upgrades:{legs:88,arms:33,stone:22},boons:{zeus:2,hermes:3,demeter:0,athena:1},talents:{resolve:8,abundance:5,memory:2}});
    const s=loadState(JSON.stringify(raw),NOW).state;
    assert.equal(s.version,SAVE_VERSION);assert.equal(s.cycle,index);assert.equal(s.rebirths,cycle);assert.equal(getMountain(s).id,id);
    almost(s.height/getMountain(s).height,.42);assert.equal(s.power,987);assert.equal(s.sparks,41);
    assert.equal(s.upgrades.legs,88);assert.equal(s.talents.resolve,8);assert.equal(s.totalWorkEstimated,true);
    assert.equal(getUpgradeInfo(s,'stone').unlocked,true);assert.equal(isGodUnlocked(s,'zeus'),true);
    assert.equal(s.boons.zeus,2);
  }
});

test('v2 and v3 migrations retain progression, equipment, claimed gods and legacy mountain transitions', () => {
  const original=startedState();tick(original,100);
  original.cycle=12;original.rebirths=4;original.power=800;
  const v2={...JSON.parse(serialize(original,NOW)),version:2};
  const restored=loadState(JSON.stringify(v2),NOW).state;
  assert.equal(restored.cycle,12);assert.equal(restored.rebirths,4);assert.equal(restored.power,800);
  assert.deepEqual(restored.gear,original.gear);
  assert.equal(restored.unlockedUpgrades.arms,true);assert.equal(restored.unlockedUpgrades.stone,true);
  const roundTrip=loadState(serialize(restored,NOW),NOW).state;
  assert.deepEqual(roundTrip.upgradeMilestones,restored.upgradeMilestones);
  assert.deepEqual(roundTrip.godJourney,restored.godJourney);
  const legacy=loadState(JSON.stringify(oldSave({version:1,cycle:2,height:2918*.98})),NOW).state;
  assert.equal(getMountain(legacy).id,'olympus');ascend(legacy);
  assert.equal(getMountain(legacy).id,'fuji');assert.equal(legacy.rebirths,3);
});

test('corrupt, future-dated and hostile saves cannot create negative or non-finite rates', () => {
  for(const raw of ['bad','null','[]','{}','{"version":99}',null])assert.equal(loadState(raw,NOW).state.power,30);
  const s=loadState(JSON.stringify({...startedState(),power:-9,height:-10,cycle:-2,rebirths:Infinity,
    upgrades:{legs:'oops',arms:1e90,stone:null},talents:{resolve:1e10},lastSaved:NOW+1e6}),NOW);
  assert.equal(s.state.power,0);assert.equal(s.state.height,0);assert.equal(s.offline.seconds,0);
  assert.equal(s.state.upgrades.arms,5000);
  for(const key of ['speed','click','workSpeed','powerPerSecond'])assert.ok(Number.isFinite(getRates(s.state)[key]));
});

test('experience remains bounded, work is consistent across units, and every authored mountain has a slope', () => {
  const s=startedState();s.rebirths=1000000;
  assert.equal(getRates(s).experience,4);
  const before=s.totalWork;const rates=getRates(s);tick(s,1);almost(s.totalWork-before,rates.workSpeed);
  assert.equal(MOUNTAINS.length,22);
  for(const peak of MOUNTAINS){assert.ok(peak.slope>=8&&peak.slope<=75);assert.ok(peak.effort>0);if(peak.chapterId==='imagination'){assert.equal(peak.unit,'阶');assert.match(peak.scaleLabel,/虚构/);}}
  s.cycle=1000000;assert.ok(Number.isFinite(getRates(s).speed));assert.equal(getRates(s).experience,4);
});

test('ordinary purchases unlock the entire training path and meet the new pacing target using earned currency', async () => {
  const {simulateRoute}=await import('./balance-report.mjs');
  const result=simulateRoute({checkEvery:10});
  assert.equal(result.rows.length,22);
  assert.ok(result.rows[0].seconds>=120&&result.rows[0].seconds<=240);
  // Purchases are sampled every 10s; permit one cadence beyond the 20-minute target.
  for(const row of result.rows.slice(1))assert.ok(row.seconds>=600&&row.seconds<=1210,`${row.name}: ${row.seconds}s`);
  for(const item of UPGRADES)assert.equal(result.state.unlockedUpgrades[item.id],true,item.id);
  assert.ok(result.state.upgradeMilestones.legs>=100);
});
