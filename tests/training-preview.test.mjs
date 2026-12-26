import test from 'node:test';
import assert from 'node:assert/strict';
import {trainingPreview} from '../dist/panels.js';
import {UPGRADES,createState,getMountain,getRates,upgradeBatchCost,buyUpgrade} from '../dist/engine.js';
import {processGearDrops,equipBest} from '../dist/gear.js';
import {getRouteState,chooseRoute} from '../dist/routes.js';

test('the preview follows all six actual purchases, including gear, route and diminishing returns',()=>{
  const state=createState(1207);
  state.cycle=state.rebirths=20;
  state.talents.resolve=3;
  const mountain=getMountain(state);
  state.height=mountain.height*.4;
  processGearDrops(state,0,.4);
  equipBest(state);
  const fork=getRouteState(state,mountain);
  assert.ok(chooseRoute(state,mountain,fork.options[0].id));
  for(const {id} of UPGRADES){
    state.unlockedUpgrades[id]=true;
    state.upgrades[id]=9;
  }
  for(const {id} of UPGRADES)for(const quantity of [1,10,100,'max']){
    const s=structuredClone(state);
    s.power=upgradeBatchCost(s,id,7);
    const copy=structuredClone(s);
    const {changes,target,quote}=trainingPreview(s,id,quantity);
    assert.deepEqual(s,copy,'forecasting must never spend power or mutate game state');
    assert.equal(quote.quantity,quantity===1?1:7);
    assert.equal(buyUpgrade(s,id,quantity),quote.quantity);
    assert.equal(s.upgrades[id],target);
    assert.equal(s.power,copy.power-quote.cost);
    const from=getRates(copy),to=getRates(s);
    assert.deepEqual(changes,['workSpeed','click','powerPerSecond','powerPerClick']
      .filter(key=>from[key]!==to[key]).map(key=>({key,before:from[key],after:to[key]})));
  }
});

test('locked, unaffordable and capped training do not promise a purchasable batch',()=>{
  const state=createState(1207);
  assert.deepEqual(trainingPreview(state,'legs').changes,[]);
  state.totalWork=60;
  state.power=0;
  const short=trainingPreview(state,'legs','max');
  assert.equal(short.quote.quantity,0);
  assert.equal(short.target,1);
  assert.deepEqual(short.changes.map(change=>change.key),['workSpeed']);
  state.power=1e5;
  state.upgrades.legs=short.info.cap-1;
  const last=trainingPreview(state,'legs',10);
  assert.equal(last.quote.quantity,1);
  assert.equal(last.target,last.info.cap);
  buyUpgrade(state,'legs',10);
  const full=trainingPreview(state,'legs',10);
  assert.equal(full.target,last.target);
  assert.deepEqual(full.changes,[]);
  assert.equal(full.quote.affordable,false);
});
