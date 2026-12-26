import test from 'node:test';
import assert from 'node:assert/strict';
import {sampleFallTiming} from '../dist/fall-timing.js';
import {ascend,createState,loadState,serialize,tick} from '../dist/engine.js';

const start=1_800_000_000_000;
const rolling={phase:'rolling',due:start+1600,frameStart:start,autoAscend:true,pet:true};

test('one stalled frame finishes both transitions and only credits time after departure',()=>{
  for(const [pet,duration] of [[true,2200],[false,4100]]){
    const now=start+10000;
    const timing=sampleFallTiming({...rolling,pet,now});
    assert.deepEqual(timing,{landed:true,leave:true,finished:true,until:start+duration,activeFrom:start+duration});
    const state=createState(start);
    state.awaitingAscension=true;
    ascend(state);
    tick(state,(now-timing.activeFrom)/1000);
    assert.equal(state.cycle,1);
    assert.equal(state.totalTime,(10000-duration)/1000);
    assert.ok(state.height>0);
  }
});

test('late first frame keeps the original departure deadline, including exact boundaries',()=>{
  const before=sampleFallTiming({...rolling,now:start+1599});
  assert.ok(!before.landed&&!before.leave&&!before.finished);
  const late=sampleFallTiming({...rolling,now:start+1900});
  assert.ok(late.landed&&late.leave&&!late.finished);
  assert.equal(late.activeFrom,start+1900);
  assert.equal(late.until,start+2200);
  const departing={...rolling,phase:'departing',due:late.until,frameStart:start+1900};
  for(const now of [start+2199,start+2200,start+4000]){
    const result=sampleFallTiming({...departing,now});
    assert.ok(!result.landed&&!result.leave);
    assert.equal(result.finished,now>=late.until);
    assert.equal(result.activeFrom,Math.min(now,late.until));
  }
  assert.equal(sampleFallTiming({...departing,frameStart:start+3000,now:start+4000}).activeFrom,start+3000);
});

test('manual waiting and enabling auto-ascend from settings never retroactively advance',()=>{
  const now=start+125000;
  for(const phase of ['rolling','waiting']){
    const waiting=sampleFallTiming({...rolling,phase,now,autoAscend:false});
    assert.ok(!waiting.leave&&!waiting.finished);
    assert.equal(waiting.activeFrom,now);
    const enabled=sampleFallTiming({...rolling,phase,now,frameStart:undefined});
    assert.ok(enabled.leave&&!enabled.finished);
    assert.equal(enabled.until,now+600);
    assert.equal(enabled.activeFrom,now);
  }
  assert.equal(sampleFallTiming({...rolling,phase:'waiting',now}).until,now+600);
});

test('offline settlement excludes the transition without awarding another reset',()=>{
  const now=start+90000;
  const timing=sampleFallTiming({...rolling,now});
  const state=createState(start);
  state.awaitingAscension=true;
  ascend(state);
  const resumed=loadState(serialize(state,timing.activeFrom),now);
  assert.equal(resumed.state.cycle,1);
  assert.equal(resumed.state.totalSparks,state.totalSparks);
  assert.equal(resumed.offline.processedSeconds,87.8);
});
