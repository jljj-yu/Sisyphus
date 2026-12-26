import test from 'node:test';
import assert from 'node:assert/strict';
import {createState,getMountain,getRates,loadState,MOUNTAINS,serialize,tick} from '../dist/engine.js';
import {getRouteState,routePosition} from '../dist/routes.js';
import {petRouteSheet,takePetRoute} from '../dist/pet-routes.js';

const time=1_800_000_000_000;
function journey(cycle=0,ratio=.36){
  const s=createState(time);
  s.cycle=s.rebirths=cycle;
  s.height=ratio*getMountain(s).height;
  s.totalWork=cycle?1000:ratio*300;
  return s;
}

test('the miniature offers exactly the current three paths and main road for every mountain',()=>{
  for(let cycle=0;cycle<MOUNTAINS.length;cycle++){
    const s=journey(cycle),m=getMountain(s);
    const leg=getRouteState(s,m);
    for(const choice of [...leg.options,null]){
      assert.ok(takePetRoute(s,m,leg.key,choice?.id??null));
      const sheet=petRouteSheet(getRouteState(s,m));
      assert.equal(sheet.match(/data-pet-route=/g).length,4);
      assert.equal(sheet.match(/aria-pressed="true"/g).length,1);
      assert.ok(sheet.includes(`data-pet-route="${choice?.id??''}" data-leg="${leg.key}" aria-pressed="true"`));
      for(const o of leg.options){
        assert.ok(sheet.includes(o.name));
        assert.ok(sheet.includes(o.effect));
      }
      assert.ok(sheet.includes(cycle?'加成至40%':'加成至70%'));
    }
  }
});

test('auto climbing cannot apply stale pet choices, including return-to-main, to a new stretch',()=>{
  const s=journey(0,.69999),m=getMountain(s),old=getRouteState(s,m);
  tick(s,1);
  const fork=getRouteState(s,m);
  assert.notEqual(fork.key,old.key);
  assert.ok(petRouteSheet(fork).includes('加成至终点'));
  assert.ok(takePetRoute(s,m,fork.key,fork.options[0].id));
  const before=structuredClone(s);
  assert.equal(takePetRoute(s,m,old.key,old.options[0].id),false);
  assert.equal(takePetRoute(s,m,old.key,null),false);
  assert.deepEqual(s,before);
  s.awaitingAscension=true;
  assert.equal(takePetRoute(s,m,fork.key,null),false);
  const start=journey(0,.32);
  assert.equal(takePetRoute(start,m,routePosition(start,m).key,null),false);
});

test('switching paths in the pet flows back to the same save and leaves equipment and crag collection intact',()=>{
  const s=journey(),m=getMountain(s);
  tick(s,18);
  const original=getRates(s),snapshot=structuredClone(s),leg=getRouteState(s,m);
  const chosen=leg.options.find(path=>path.auto>1);
  assert.ok(takePetRoute(s,m,leg.key,chosen.id));
  assert.ok(getRates(s).speed>original.speed);
  assert.deepEqual(s.gear,snapshot.gear);
  assert.deepEqual(s.crags,snapshot.crags);
  const saved=loadState(serialize(s,time),time).state;
  assert.equal(getRouteState(saved,m).selected?.id,chosen.id);
  assert.ok(takePetRoute(s,m,leg.key,null));
  assert.deepEqual(s,snapshot);
});
