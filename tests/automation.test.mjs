import test from 'node:test';
import assert from 'node:assert/strict';
import {createState,UPGRADES,getUpgradeInfo,buyUpgrade,getRates,drainEvents} from '../dist/engine.js';
import {getGodStatus} from '../dist/encounters.js';
import {normalizeAutomationPreferences,runAutoTraining} from '../dist/automation.js';

const enabled = {enabled: true, strategy: 'balanced', reserve: 0};
const empty = {purchased: 0, spent: 0, ids: []};
function started() {
  const state = createState(1800000000000);
  state.totalWork = 60; state.height = 60; state.power = 10000;
  return state;
}
function advanced() {
  const state = started(); state.cycle = 21; state.rebirths = 21;
  for (const item of UPGRADES) { state.unlockedUpgrades[item.id] = true; state.upgradeMilestones[item.id] = 30; }
  return state;
}

test('automation preferences are opt-in and normalize malformed saved settings', () => {
  for (const source of [null, undefined, 'yes', [], {enabled:'true',strategy:'unknown',reserve:NaN}]) {
    assert.deepEqual(normalizeAutomationPreferences(source),{enabled:false,strategy:'balanced',reserve:0});
  }
  const input = {enabled:true,strategy:'income',reserve:120,arbitrary:true};
  assert.deepEqual(normalizeAutomationPreferences(input),{enabled:true,strategy:'income',reserve:120});
  assert.equal(input.arbitrary,true);
  assert.equal(normalizeAutomationPreferences({reserve:-5}).reserve,0);
  assert.equal(normalizeAutomationPreferences({reserve:Infinity}).reserve,0);
});

test('disabled, new-player, paused, and summit states never spend or discover anything', () => {
  for (const [state,settings] of [[started(),{}],[createState(),enabled],[{...started(),paused:true},enabled],[{...started(),awaitingAscension:true},enabled]]) {
    const before = JSON.stringify(state);
    assert.deepEqual(runAutoTraining(state,settings),empty);
    assert.equal(JSON.stringify(state),before);
  }
});

test('reserve is respected exactly and an unaffordable prerequisite waits for savings', () => {
  const state = started(); state.power = 125;
  const first = runAutoTraining(state,{...enabled,reserve:100});
  assert.equal(first.purchased,1);assert.equal(first.spent,25);assert.equal(state.power,100);
  assert.deepEqual(runAutoTraining(state,{...enabled,reserve:100}),empty);
  // Arms is cheaper than the next leg level, but balanced progression is still
  // preparing the previous ability's eight-level threshold.
  state.power = 24;
  assert.deepEqual(runAutoTraining(state,enabled),empty);
  assert.equal(state.power,24);
});

test('balanced automation opens abilities at the existing 80% milestone, never before', () => {
  const state = started();
  assert.equal(runAutoTraining(state,enabled,{maxPurchases:7}).purchased,7);
  assert.equal(state.upgrades.legs,7);assert.equal(getUpgradeInfo(state,'arms').unlocked,false);
  const unlock = runAutoTraining(state,enabled,{maxPurchases:1});
  assert.deepEqual(unlock.ids,['legs']);assert.equal(getUpgradeInfo(state,'arms').unlocked,true);
  assert.equal(state.upgrades.arms,0);
  runAutoTraining(state,enabled,{maxPurchases:8});
  assert.equal(state.upgrades.arms,8);assert.equal(getUpgradeInfo(state,'stone').unlocked,false,'chapter gate still applies');
  assert.equal(state.upgrades.stone,0);
  assert.ok(drainEvents(state).some(event=>event.type==='upgrade-unlocked'&&event.id==='arms'));
  state.cycle=1;state.rebirths=1;
  runAutoTraining(state,enabled,{maxPurchases:10});
  assert.ok(state.upgrades.stone>0,'newly eligible ability participates without a manual refresh');
});

test('live purchases have a strict per-call budget and never overdraw currency', () => {
  const state = advanced();state.power=1e8;
  const first = runAutoTraining(state,enabled);
  assert.equal(first.purchased,12);assert.equal(state.power,1e8-first.spent);
  assert.equal(new Set(first.ids).size,first.ids.length);
  const second = runAutoTraining(state,enabled,{maxPurchases:1000000});
  assert.equal(second.purchased,60);
  assert.deepEqual(runAutoTraining(state,enabled,{maxPurchases:0}),empty);
  state.power=24;
  const before=state.power,result=runAutoTraining(state,enabled);
  assert.ok(result.spent<=before);assert.ok(state.power>=0);
});

test('speed and income strategies select different useful upgrades from the same unlocked state', () => {
  const speedState=advanced(), incomeState=advanced();
  const speedBefore=getRates(speedState),incomeBefore=getRates(incomeState);
  const speed=runAutoTraining(speedState,{...enabled,strategy:'speed'},{maxPurchases:1});
  const income=runAutoTraining(incomeState,{...enabled,strategy:'income'},{maxPurchases:1});
  assert.equal(speed.purchased,1);assert.equal(income.purchased,1);
  assert.notDeepEqual(speed.ids,income.ids);
  assert.ok(getRates(speedState).workSpeed>speedBefore.workSpeed);
  assert.ok(getRates(incomeState).powerPerSecond>incomeBefore.powerPerSecond);
  const speedGain=getRates(speedState).workSpeed/speedBefore.workSpeed-1;
  const incomeSpeedGain=getRates(incomeState).workSpeed/incomeBefore.workSpeed-1;
  assert.ok(speedGain/speed.spent>incomeSpeedGain/income.spent);
});

test('a capped ability is never purchased and no manual click or permanent currency is consumed', () => {
  const state=started();state.power=1e8;state.sparks=30;
  buyUpgrade(state,'legs','max');buyUpgrade(state,'arms','max');
  const before = structuredClone(state);
  assert.deepEqual(runAutoTraining(state,enabled),empty);
  assert.equal(state.upgrades.legs,getUpgradeInfo(state,'legs').cap);
  assert.equal(state.upgrades.arms,getUpgradeInfo(state,'arms').cap);
  assert.deepEqual(state.boons,before.boons);assert.deepEqual(state.talents,before.talents);
  assert.equal(state.sparks,before.sparks);assert.equal(state.totalClicks,before.totalClicks);
  assert.equal(state.height,before.height);
});

test('automatic training counts for a met god task but does not claim or buy the blessing', () => {
  const state=advanced();
  state.godJourney.met.athena={chapterId:'world',cycle:5,atRatio:.15};
  state.godJourney.quests.athena={work:0,power:0,clicks:0,purchases:0,equipment:0,progress:0,seconds:0,complete:false,claimed:false};
  const beforeBoons=structuredClone(state.boons),beforeTalents=structuredClone(state.talents);
  runAutoTraining(state,enabled,{maxPurchases:2});
  assert.equal(getGodStatus(state,'athena').status,'ready');
  assert.notEqual(state.godJourney.unlocked.athena,true);
  assert.deepEqual(state.boons,beforeBoons);assert.deepEqual(state.talents,beforeTalents);
});

test('historic unlock milestones survive a reset without forcing the prerequisite again', () => {
  const state=started();state.cycle=1;state.rebirths=1;
  state.upgradeMilestones.legs=8;state.upgradeMilestones.arms=8;
  state.unlockedUpgrades.arms=true;state.unlockedUpgrades.stone=true;
  const result=runAutoTraining(state,enabled,{maxPurchases:12});
  assert.ok(result.ids.includes('stone'),'existing unlocks remain useful after reset');
  assert.ok(state.upgrades.arms<8,'does not re-buy a manual-only prerequisite merely to unlock stone again');
  assert.ok(state.power>=0);
});
