import test from 'node:test';
import assert from 'node:assert/strict';
import {createState,buyUpgrade,serialize,loadState,getRates,drainEvents,ascend} from '../dist/engine.js';
import {GODS,processEncounters,getGodStatus,claimGodQuest,restoreEncounterState} from '../dist/encounters.js';

const NOW=1800000000000;
function china(){const s=createState(NOW);s.cycle=1;s.rebirths=1;s.chapterId='china';s.power=1000;return s;}

test('a level objective observes only an encountered god, and actual training completes it',()=>{
  const s=china();s.upgrades.legs=5;s.upgradeMilestones.legs=5;
  processEncounters(s,0,.14,{chapterId:'china'});
  assert.equal(getGodStatus(s,'houtu').met,false);
  assert.equal(getGodStatus(s,'houtu').progress,0);
  assert.equal(claimGodQuest(s,'houtu'),false);
  processEncounters(s,.14,.15,{chapterId:'china'});
  assert.equal(getGodStatus(s,'houtu').status,'active');
  assert.match(getGodStatus(s,'houtu').progressText,/腿部力量 Lv\.5 \/ 6/);
  assert.equal(s.godJourney.quests.houtu.work,0);
  assert.equal(buyUpgrade(s,'legs'),1);
  assert.equal(getGodStatus(s,'houtu').status,'ready');
  assert.equal(s.godJourney.quests.houtu.upgradeLevel,6);
  assert.equal(drainEvents(s).filter(e=>e.type==='god-quest-ready'&&e.godId==='houtu').length,1);
  assert.equal(processEncounters(s,.15,.15,{chapterId:'china'}).filter(e=>e.type==='god-quest-ready').length,0);
});

test('recorded level progress is a maximum, survives rebirth, and can be claimed only once',()=>{
  const s=china();s.upgrades.legs=6;
  processEncounters(s,0,.15,{chapterId:'china'});
  assert.equal(getGodStatus(s,'houtu').status,'ready');
  s.awaitingAscension=true;ascend(s);
  assert.equal(s.upgrades.legs,0);
  const loaded=loadState(serialize(s,NOW),NOW).state;
  assert.equal(getGodStatus(loaded,'houtu').status,'ready');
  assert.equal(loaded.godJourney.quests.houtu.upgradeLevel,6);
  const power=loaded.power;
  assert.equal(claimGodQuest(loaded,'houtu'),true);
  assert.equal(loaded.power,power+70);
  assert.equal(loaded.boons.houtu,1);
  assert.ok(getRates(loaded).speed>getRates({...loaded,boons:{...loaded.boons,houtu:0}}).speed);
  assert.equal(claimGodQuest(loaded,'houtu'),false);
  assert.equal(loaded.power,power+70);
  assert.equal(drainEvents(loaded).filter(e=>e.type==='god-blessing'&&e.godId==='houtu').length,1);
});

test('level task retains its complete idle route and does not sum repeated level observations',()=>{
  const s=china();s.upgrades.legs=2;
  processEncounters(s,0,.15,{chapterId:'china'});
  for(let i=0;i<10;i++)processEncounters(s,.15,.15,{chapterId:'china',upgradeLevel:100});
  assert.equal(s.godJourney.quests.houtu.upgradeLevel,2);
  assert.equal(getGodStatus(s,'houtu').complete,false);
  processEncounters(s,.15,.25,{chapterId:'china',work:100});
  assert.equal(getGodStatus(s,'houtu').complete,true);
  assert.equal(s.godJourney.quests.houtu.upgradeLevel,2);
  assert.equal(claimGodQuest(s,'houtu'),true);
});

test('claim gives the described first blessing immediately, discarding any unearned injected level',()=>{
  const s=createState(NOW);s.height=180;s.totalWork=180;s.boons.hermes=5000;
  processEncounters(s,0,.55,{chapterId:'prologue'});
  processEncounters(s,.55,.65,{chapterId:'prologue',work:30});
  const before=getRates(s).speed;
  assert.match(getGodStatus(s,'hermes').rewardText,/Lv\.1/);
  assert.equal(claimGodQuest(s,'hermes'),true);
  assert.equal(s.boons.hermes,1);
  assert.ok(getRates(s).speed>before);
  const roundTrip=loadState(serialize(s,NOW),NOW).state;
  assert.equal(roundTrip.boons.hermes,1);
  assert.equal(claimGodQuest(roundTrip,'hermes'),false);
  assert.equal(roundTrip.pendingEvents.filter(e=>e.type==='god-blessing').length,0,'loading must not replay reward notifications');
});

test('old completed or claimed tasks keep their progress and never receive an automatic duplicate gift',()=>{
  const s=china();
  s.godJourney=restoreEncounterState({met:{houtu:{chapterId:'china',cycle:1,atRatio:.15}},quests:{houtu:{work:100}},unlocked:{}});
  assert.equal(getGodStatus(s,'houtu').status,'ready');
  assert.equal(claimGodQuest(s,'houtu'),true);
  s.boons.houtu=0;
  s.godJourney=restoreEncounterState(JSON.parse(JSON.stringify(s.godJourney)));
  assert.equal(getGodStatus(s,'houtu').status,'unlocked');
  assert.equal(claimGodQuest(s,'houtu'),false);
  assert.equal(s.boons.houtu,0,'a previously claimed reward is not restored after a reset');
  for(const god of GODS){assert.equal(typeof god.completionDialogue,'string');assert.ok(god.dialogue.length>=2);assert.match(god.guide,/领取祝福/);}
});
