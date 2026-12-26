import test from 'node:test';
import assert from 'node:assert/strict';
import {petFocus,petBubble,petStatus,petCanDoze} from '../dist/pet-interaction.js';
import {MOUNTAINS} from '../dist/engine.js';
import {sampleRoad,supportPose} from '../dist/terrain.js';
import {samplePusher} from '../dist/push-motion.js';
import {sampleNaiwa} from '../dist/naiwa-motion.js';
import {sampleSkinMotion} from '../dist/skin-motion.js';
import {SKIN_RIGS} from '../dist/skin-rig-config.js';
const types=['sisyphus','naiwa','deepseek-whale','gpt-dragon'];

test('pet gaze uses face space and respects the slope and travel bounds',()=>{
  for(const type of types)for(const angle of [-27,-12,0,17]){
    const pose={angle,x:173,y:145};
    const rad=angle*Math.PI/180,c=Math.cos(rad),s=Math.sin(rad);
    function look(u,v){
      const x=u-(type==='sisyphus'?33:type==='naiwa'?57:42),y=v-74;
      return petFocus({x:pose.x+1.08*(x*c-y*s),y:pose.y+1.08*(x*s+y*c)},pose,type);
    }
    const center=look(0,0);
    assert.ok(Math.hypot(center.x,center.y)<1e-10);
    for(const d of [2,30,200,4000]){
      const before=look(-d,-d),after=look(d,d);
      assert.ok(before.x>=-1&&before.x<0&&before.y>=-1&&before.y<0);
      assert.ok(after.x>0&&after.x<=1&&after.y>0&&after.y<=1);
    }
  }
});

test('near the top the speech bubbles move downhill, away from the face and the title',()=>{
  for(const m of MOUNTAINS)for(let i=0;i<=98;i++){
    const x=sampleRoad(i/100,m.theme,'pet').x;
    const pose=supportPose(x,m.theme,1.08,'pet');
    for(const kind of ['stone','person','hare'])for(const human of [true,false]){
      const b=petBubble(kind,pose,human);
      assert.ok(b.x>=50&&b.x<=320&&b.y>=115&&b.y<=215);
      if(kind!=='hare'&&i>=60)assert.ok(b.side&&b.x<=pose.x-140);
    }
  }
});

test('every permitted nap starts with both feet planted for all four walkers',()=>{
  let opportunities=0;
  for(let i=0;i<600;i++){
    const p=i/600;
    if(!petCanDoze(p))continue;
    ++opportunities;
    const limbs=[samplePusher(p).legs,sampleNaiwa(p).limbs,...Object.values(SKIN_RIGS).map(r=>sampleSkinMotion(p,r).legs)];
    assert.equal(limbs.length,4);
    for(const pair of limbs)assert.ok(pair.every(leg=>leg.planted),String(p));
  }
  assert.ok(opportunities>=170&&opportunities<=182);
});

test('manual pause, a short nap, transitions, and manual summit confirmation are distinct',()=>{
  const s={paused:false,awaitingAscension:false};
  assert.equal(petStatus(s,'none',false),'自动推行中');
  assert.match(petStatus(s,'none',true),/自动锤炼/);
  assert.match(petStatus(s,'none',false,true),/进度照常/);
  assert.match(petStatus({...s,paused:true},'none',false,true),/暂停/);
  const top={...s,awaitingAscension:true};
  assert.match(petStatus(top,'rolling',false),/滚落/);
  assert.match(petStatus(top,'waiting',false),/待确认/);
  assert.match(petStatus(s,'departing',false),/新/);
});
